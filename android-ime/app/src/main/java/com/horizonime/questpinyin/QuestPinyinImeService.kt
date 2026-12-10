package com.horizonime.questpinyin

import android.inputmethodservice.InputMethodService
import android.os.Build
import android.util.TypedValue
import android.view.Gravity
import android.view.KeyEvent
import android.view.SoundEffectConstants
import android.view.View
import android.view.inputmethod.EditorInfo
import android.widget.Button
import android.widget.HorizontalScrollView
import android.widget.LinearLayout
import android.widget.TextView
import androidx.core.content.ContextCompat

/**
 * Horizon 中文输入法 — Meta Quest 3 (Horizon OS) 中文全拼输入法服务
 * 针对手柄双射线与手势直接戳击优化键帽尺寸、对比度与候选词点击热区。
 */
class QuestPinyinImeService : InputMethodService() {

    private lateinit var engine: PinyinEngine
    private lateinit var rootView: View
    private lateinit var composingTextView: TextView
    private lateinit var candidateContainer: LinearLayout
    private lateinit var candidateScroll: HorizontalScrollView
    private lateinit var rowsContainer: LinearLayout

    private val rawBuffer = StringBuilder()
    private var isChineseMode = true
    private var isShiftActive = false
    private var isSymbolMode = false
    private var currentCandidates: List<PinyinEngine.Candidate> = emptyList()

    private val qwertyRows = listOf(
        listOf("q", "w", "e", "r", "t", "y", "u", "i", "o", "p"),
        listOf("a", "s", "d", "f", "g", "h", "j", "k", "l"),
        listOf("SHIFT", "z", "x", "c", "v", "b", "n", "m", "DEL"),
        listOf("SYM", "LANG", "，", "SPACE", "。", "ENTER")
    )

    private val symbolRows = listOf(
        listOf("1", "2", "3", "4", "5", "6", "7", "8", "9", "0"),
        listOf("，", "。", "？", "！", "、", "：", "；", "“", "”", "…"),
        listOf("（", "）", "【", "】", "《", "》", "/", "@", "DEL"),
        listOf("SYM", "LANG", "—", "SPACE", "-", "ENTER")
    )

    override fun onCreate() {
        super.onCreate()
        engine = PinyinEngine(applicationContext)
        engine.loadDictionaryAsync()
    }

    override fun onCreateInputView(): View {
        rootView = layoutInflater.inflate(R.layout.ime_keyboard_view, null)
        composingTextView = rootView.findViewById(R.id.tv_composing_pinyin)
        candidateContainer = rootView.findViewById(R.id.ll_candidate_container)
        candidateScroll = rootView.findViewById(R.id.hsv_candidates)
        rowsContainer = rootView.findViewById(R.id.ll_keyboard_rows)

        renderKeyboardRows()
        refreshCandidates()
        return rootView
    }

    override fun onStartInput(attribute: EditorInfo?, restarting: Boolean) {
        super.onStartInput(attribute, restarting)
        rawBuffer.clear()
        currentCandidates = emptyList()
        if (::candidateContainer.isInitialized) {
            refreshCandidates()
        }
    }

    override fun onFinishInput() {
        super.onFinishInput()
        rawBuffer.clear()
        currentCandidates = emptyList()
    }

    private fun renderKeyboardRows() {
        rowsContainer.removeAllViews()
        val layoutRows = if (isSymbolMode) symbolRows else qwertyRows
        val keyHeightPx = dpToPx(ImeDefaults.KEY_HEIGHT_DP)
        val keyMarginPx = dpToPx(3)

        for (rowKeys in layoutRows) {
            val rowLayout = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                ).apply {
                    topMargin = dpToPx(4)
                }
            }

            for (code in rowKeys) {
                val weight = when (code) {
                    "SPACE" -> 3.8f
                    "ENTER" -> 1.8f
                    "SHIFT", "DEL" -> 1.5f
                    "SYM", "LANG" -> 1.25f
                    else -> 1.0f
                }

                val btn = Button(this).apply {
                    isAllCaps = false
                    text = formatKeyLabel(code)
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
                    setTextColor(ContextCompat.getColor(context, R.color.horizon_text_primary))
                    background = ContextCompat.getDrawable(
                        context,
                        if (code == "ENTER") R.drawable.bg_key_action else R.drawable.bg_key_cap
                    )
                    layoutParams = LinearLayout.LayoutParams(0, keyHeightPx, weight).apply {
                        setMargins(keyMarginPx, 0, keyMarginPx, 0)
                    }
                    setPadding(0, 0, 0, 0)
                    setOnClickListener {
                        if (ImeDefaults.SOUND_ENABLED) {
                            it.playSoundEffect(SoundEffectConstants.CLICK)
                        }
                        handleKeyTap(code)
                    }
                }
                rowLayout.addView(btn)
            }
            rowsContainer.addView(rowLayout)
        }
    }

    private fun formatKeyLabel(code: String): String = when (code) {
        "SHIFT" -> if (isShiftActive) "SHIFT" else "Shift"
        "DEL" -> "退格"
        "SYM" -> if (isSymbolMode) "返回" else "符"
        "LANG" -> if (isChineseMode) "中文" else "EN"
        "SPACE" -> if (isChineseMode) "全拼空格" else "Space"
        "ENTER" -> "回车"
        "，" -> if (isChineseMode) "，" else ","
        "。" -> if (isChineseMode) "。" else "."
        else -> if (code.length == 1 && code[0].isLetter()) {
            if (isChineseMode || isShiftActive) code.uppercase() else code.lowercase()
        } else {
            code
        }
    }

    private fun handleKeyTap(code: String) {
        val ic = currentInputConnection ?: return

        when (code) {
            "DEL" -> {
                if (rawBuffer.isNotEmpty()) {
                    rawBuffer.deleteCharAt(rawBuffer.length - 1)
                    refreshCandidates()
                } else {
                    ic.deleteSurroundingText(1, 0)
                }
            }
            "SPACE" -> {
                if (isChineseMode && rawBuffer.isNotEmpty()) {
                    if (currentCandidates.isNotEmpty()) {
                        commitCandidate(currentCandidates.first())
                    } else {
                        ic.commitText(rawBuffer.toString(), 1)
                        rawBuffer.clear()
                        refreshCandidates()
                    }
                } else {
                    ic.commitText(" ", 1)
                }
            }
            "ENTER" -> {
                if (rawBuffer.isNotEmpty()) {
                    ic.commitText(rawBuffer.toString(), 1)
                    rawBuffer.clear()
                    refreshCandidates()
                } else {
                    ic.sendKeyEvent(KeyEvent(KeyEvent.ACTION_DOWN, KeyEvent.KEYCODE_ENTER))
                    ic.sendKeyEvent(KeyEvent(KeyEvent.ACTION_UP, KeyEvent.KEYCODE_ENTER))
                }
            }
            "LANG" -> {
                if (rawBuffer.isNotEmpty()) {
                    ic.commitText(rawBuffer.toString(), 1)
                    rawBuffer.clear()
                }
                isChineseMode = !isChineseMode
                renderKeyboardRows()
                refreshCandidates()
            }
            "SHIFT" -> {
                isShiftActive = !isShiftActive
                renderKeyboardRows()
            }
            "SYM" -> {
                if (rawBuffer.isNotEmpty()) {
                    ic.commitText(rawBuffer.toString(), 1)
                    rawBuffer.clear()
                }
                isSymbolMode = !isSymbolMode
                renderKeyboardRows()
                refreshCandidates()
            }
            "，", "。" -> {
                val out = if (isChineseMode) code else if (code == "，") "," else "."
                if (rawBuffer.isNotEmpty() && currentCandidates.isNotEmpty()) {
                    ic.commitText(currentCandidates.first().word + out, 1)
                    engine.recordUsage(currentCandidates.first().word)
                    rawBuffer.clear()
                    refreshCandidates()
                } else {
                    ic.commitText(out, 1)
                }
            }
            else -> {
                if (!isSymbolMode && isChineseMode && code.length == 1 && code[0].isLetter()) {
                    if (rawBuffer.length < 36) {
                        rawBuffer.append(code.lowercase())
                        refreshCandidates()
                    }
                } else {
                    val out = if (!isSymbolMode && isShiftActive) code.uppercase() else code
                    ic.commitText(out, 1)
                    if (isShiftActive) {
                        isShiftActive = false
                        renderKeyboardRows()
                    }
                }
            }
        }
    }

    private fun refreshCandidates() {
        val ic = currentInputConnection
        val raw = rawBuffer.toString()

        if (raw.isEmpty()) {
            composingTextView.text = if (isChineseMode) "全拼就绪 · Horizon OS" else "English Ready"
            candidateContainer.removeAllViews()
            currentCandidates = emptyList()
            ic?.finishComposingText()
            return
        }

        val prefs = ImePreferences.load(applicationContext)
        val result = engine.query(raw, prefs)
        currentCandidates = result.candidates
        composingTextView.text = result.displayPinyin
        ic?.setComposingText(result.displayPinyin, 1)

        candidateContainer.removeAllViews()
        candidateScroll.scrollTo(0, 0)

        result.candidates.take(24).forEachIndexed { idx, candidate ->
            val tv = TextView(this).apply {
                text = "${idx + 1}. ${candidate.word}"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
                setTextColor(
                    ContextCompat.getColor(
                        context,
                        if (idx == 0) R.color.horizon_accent_blue else R.color.horizon_text_primary
                    )
                )
                setPadding(dpToPx(12), dpToPx(8), dpToPx(12), dpToPx(8))
                setOnClickListener { commitCandidate(candidate) }
            }
            candidateContainer.addView(tv)
        }
    }

    private fun commitCandidate(candidate: PinyinEngine.Candidate) {
        val ic = currentInputConnection ?: return
        ic.commitText(candidate.word, 1)
        engine.recordUsage(candidate.word)
        val consumed = candidate.matchedLength.coerceAtMost(rawBuffer.length)
        rawBuffer.delete(0, consumed)
        refreshCandidates()
    }

    private fun dpToPx(dp: Int): Int {
        return TypedValue.applyDimension(
            TypedValue.COMPLEX_UNIT_DIP,
            dp.toFloat(),
            resources.displayMetrics
        ).toInt()
    }
}
