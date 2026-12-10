package com.horizonime.questpinyin

import android.content.Context
import java.io.BufferedReader
import java.io.InputStreamReader
import kotlin.concurrent.thread

class PinyinEngine(private val context: Context) {

    data class Candidate(
        val word: String,
        val pinyin: String,
        val matchedLength: Int,
        val score: Int
    )

    data class QueryResult(
        val displayPinyin: String,
        val candidates: List<Candidate>
    )

    private data class PhraseEntry(
        val syllables: List<String>,
        val joined: String,
        val initials: String,
        val word: String,
        val weight: Int
    )

    private val singleCharMap = HashMap<String, String>()
    private val phraseByJoined = HashMap<String, MutableList<PhraseEntry>>()
    private val phraseByInitials = HashMap<String, MutableList<PhraseEntry>>()
    private val allPhrases = ArrayList<PhraseEntry>()
    private val learnedFreq = HashMap<String, Int>()
    @Volatile
    private var isLoaded = false

    fun loadDictionaryAsync() {
        if (isLoaded) return
        thread(start = true, name = "HorizonPinyinDictLoader") {
            try {
                context.assets.open("pinyin_dict.tsv").use { stream ->
                    BufferedReader(InputStreamReader(stream, Charsets.UTF_8)).useLines { lines ->
                        lines.forEach { line ->
                            if (line.isBlank() || line.startsWith("#")) return@forEach
                            val parts = line.split("\t")
                            if (parts.size < 4) return@forEach
                            val type = parts[0]
                            val py = parts[1].trim().lowercase()
                            val value = parts[2].trim()
                            val weight = parts[3].toIntOrNull() ?: 500
                            if (type == "S") {
                                singleCharMap[py] = value
                            } else if (type == "P") {
                                val syls = py.split(" ").filter { it.isNotEmpty() }
                                val joined = syls.joinToString("")
                                val initials = syls.map { it.first() }.joinToString("")
                                val entry = PhraseEntry(syls, joined, initials, value, weight)
                                allPhrases.add(entry)
                                phraseByJoined.getOrPut(joined) { mutableListOf() }.add(entry)
                                if (initials.length >= 2) {
                                    phraseByInitials.getOrPut(initials) { mutableListOf() }.add(entry)
                                }
                            }
                        }
                    }
                }
                isLoaded = true
            } catch (_: Exception) {
                // Fallback safely if asset missing
            }
        }
    }

    fun recordUsage(word: String) {
        synchronized(learnedFreq) {
            learnedFreq[word] = (learnedFreq[word] ?: 0) + 1
        }
    }

    fun query(rawInput: String, prefs: ImePreferences): QueryResult {
        val clean = rawInput.lowercase().filter { it in 'a'..'z' }
        if (clean.isEmpty()) return QueryResult("", emptyList())

        val segments = segmentPinyin(clean)
        val displayPinyin = segments.joinToString("'")
        val scoreMap = LinkedHashMap<String, Candidate>()

        fun putCandidate(word: String, py: String, matchedLen: Int, baseScore: Int) {
            val boost = if (prefs.enableFreqLearning) (learnedFreq[word] ?: 0) * 65 else 0
            val total = baseScore + boost
            val prev = scoreMap[word]
            if (prev == null || total > prev.score) {
                scoreMap[word] = Candidate(word, py, matchedLen, total)
            }
        }

        // 1. Exact & fuzzy full-phrase matches
        val fuzzyJoinedList = expandSyllableSequence(segments, prefs, 24)
        for (variant in fuzzyJoinedList) {
            val exactBonus = if (variant == clean) 80 else 0
            phraseByJoined[variant]?.forEach { m ->
                putCandidate(m.word, m.syllables.joinToString("'"), clean.length, 1400 + m.weight + exactBonus)
            }
        }

        // 2. Prefix completion for multi-character phrases
        if (clean.length >= 2) {
            for (phrase in allPhrases) {
                if (phrase.joined.startsWith(clean) && phrase.joined != clean) {
                    val penalty = (phrase.joined.length - clean.length) * 20
                    putCandidate(phrase.word, phrase.syllables.joinToString("'"), clean.length, 1120 + phrase.weight - penalty)
                }
            }
        }

        // 3. Abbreviated initials (简拼)
        if (prefs.enableInitials && clean.length >= 2) {
            phraseByInitials[clean]?.forEach { m ->
                putCandidate(m.word, m.syllables.joinToString("'"), clean.length, 1220 + m.weight)
            }
        }

        // 4. First syllable single characters (with fuzzy variants)
        val firstSyl = segments.firstOrNull()
        if (firstSyl != null && singleCharMap.containsKey(firstSyl)) {
            val variants = expandFuzzySyllable(firstSyl, prefs)
            variants.forEachIndexed { vIdx, syl ->
                val chars = singleCharMap[syl].orEmpty()
                val penalty = if (vIdx == 0) 0 else 140
                chars.forEachIndexed { idx, ch ->
                    putCandidate(ch.toString(), syl, firstSyl.length, 880 - penalty - idx * 18)
                }
            }
        }

        val sorted = scoreMap.values.sortedByDescending { it.score }.take(36)
        return QueryResult(displayPinyin, sorted)
    }

    private fun segmentPinyin(input: String): List<String> {
        val result = ArrayList<String>()
        var i = 0
        while (i < input.length) {
            var matched = false
            val maxLen = minOf(6, input.length - i)
            for (len in maxLen downTo 1) {
                val sub = input.substring(i, i + len)
                if (singleCharMap.containsKey(sub)) {
                    result.add(sub)
                    i += len
                    matched = true
                    break
                }
            }
            if (!matched) {
                result.add(input.substring(i, i + 1))
                i += 1
            }
        }
        return result
    }

    private fun expandFuzzySyllable(syllable: String, prefs: ImePreferences): List<String> {
        val set = LinkedHashSet<String>()
        set.add(syllable)

        fun swapPrefix(a: String, b: String) {
            for (s in set.toList()) {
                if (s.startsWith(a) && !s.startsWith(b)) {
                    val c = b + s.removePrefix(a)
                    if (singleCharMap.containsKey(c)) set.add(c)
                } else if (s.startsWith(b)) {
                    val c = a + s.removePrefix(b)
                    if (singleCharMap.containsKey(c)) set.add(c)
                }
            }
        }

        fun swapSuffix(a: String, b: String) {
            for (s in set.toList()) {
                if (s.endsWith(a) && !s.endsWith(b)) {
                    val c = s.removeSuffix(a) + b
                    if (singleCharMap.containsKey(c)) set.add(c)
                } else if (s.endsWith(b)) {
                    val c = s.removeSuffix(b) + a
                    if (singleCharMap.containsKey(c)) set.add(c)
                }
            }
        }

        if (prefs.fuzzyZZh) swapPrefix("z", "zh")
        if (prefs.fuzzyCCh) swapPrefix("c", "ch")
        if (prefs.fuzzySSh) swapPrefix("s", "sh")
        if (prefs.fuzzyNL) swapPrefix("n", "l")
        if (prefs.fuzzyFH) swapPrefix("f", "h")
        if (prefs.fuzzyAnAng) swapSuffix("an", "ang")
        if (prefs.fuzzyEnEng) swapSuffix("en", "eng")
        if (prefs.fuzzyInIng) swapSuffix("in", "ing")

        return set.toList()
    }

    private fun expandSyllableSequence(
        syllables: List<String>,
        prefs: ImePreferences,
        cap: Int
    ): List<String> {
        var combos = listOf("")
        for (syl in syllables) {
            val variants = if (singleCharMap.containsKey(syl)) expandFuzzySyllable(syl, prefs) else listOf(syl)
            val next = ArrayList<String>()
            outer@ for (prefix in combos) {
                for (v in variants) {
                    next.add(prefix + v)
                    if (next.size >= cap) break@outer
                }
            }
            combos = next
        }
        return combos
    }
}
