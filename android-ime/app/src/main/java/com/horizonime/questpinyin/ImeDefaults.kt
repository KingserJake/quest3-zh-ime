package com.horizonime.questpinyin

import android.content.Context

object ImeDefaults {
    const val CURVATURE_HINT_DEG = 18
    const val GLASS_OPACITY = 0.72f
    const val KEY_HEIGHT_DP = 48
    const val SOUND_ENABLED = true
    const val CANDIDATES_PER_PAGE = 7
    const val ENABLE_INITIALS = true
    const val ENABLE_FREQ_LEARNING = true

    const val FUZZY_Z_ZH = true
    const val FUZZY_C_CH = true
    const val FUZZY_S_SH = true
    const val FUZZY_N_L = false
    const val FUZZY_F_H = false
    const val FUZZY_AN_ANG = true
    const val FUZZY_EN_ENG = true
    const val FUZZY_IN_ING = true
}

data class ImePreferences(
    val enableInitials: Boolean = ImeDefaults.ENABLE_INITIALS,
    val enableFreqLearning: Boolean = ImeDefaults.ENABLE_FREQ_LEARNING,
    val fuzzyZZh: Boolean = ImeDefaults.FUZZY_Z_ZH,
    val fuzzyCCh: Boolean = ImeDefaults.FUZZY_C_CH,
    val fuzzySSh: Boolean = ImeDefaults.FUZZY_S_SH,
    val fuzzyNL: Boolean = ImeDefaults.FUZZY_N_L,
    val fuzzyFH: Boolean = ImeDefaults.FUZZY_F_H,
    val fuzzyAnAng: Boolean = ImeDefaults.FUZZY_AN_ANG,
    val fuzzyEnEng: Boolean = ImeDefaults.FUZZY_EN_ENG,
    val fuzzyInIng: Boolean = ImeDefaults.FUZZY_IN_ING
) {
    companion object {
        private const val PREFS_NAME = "horizon_pinyin_prefs"

        fun load(context: Context): ImePreferences {
            val sp = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            return ImePreferences(
                enableInitials = sp.getBoolean("initials", ImeDefaults.ENABLE_INITIALS),
                enableFreqLearning = sp.getBoolean("freq", ImeDefaults.ENABLE_FREQ_LEARNING),
                fuzzyZZh = sp.getBoolean("z_zh", ImeDefaults.FUZZY_Z_ZH),
                fuzzyCCh = sp.getBoolean("c_ch", ImeDefaults.FUZZY_C_CH),
                fuzzySSh = sp.getBoolean("s_sh", ImeDefaults.FUZZY_S_SH),
                fuzzyNL = sp.getBoolean("n_l", ImeDefaults.FUZZY_N_L),
                fuzzyFH = sp.getBoolean("f_h", ImeDefaults.FUZZY_F_H),
                fuzzyAnAng = sp.getBoolean("an_ang", ImeDefaults.FUZZY_AN_ANG),
                fuzzyEnEng = sp.getBoolean("en_eng", ImeDefaults.FUZZY_EN_ENG),
                fuzzyInIng = sp.getBoolean("in_ing", ImeDefaults.FUZZY_IN_ING)
            )
        }

        fun save(context: Context, prefs: ImePreferences) {
            context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE).edit()
                .putBoolean("initials", prefs.enableInitials)
                .putBoolean("freq", prefs.enableFreqLearning)
                .putBoolean("z_zh", prefs.fuzzyZZh)
                .putBoolean("c_ch", prefs.fuzzyCCh)
                .putBoolean("s_sh", prefs.fuzzySSh)
                .putBoolean("n_l", prefs.fuzzyNL)
                .putBoolean("f_h", prefs.fuzzyFH)
                .putBoolean("an_ang", prefs.fuzzyAnAng)
                .putBoolean("en_eng", prefs.fuzzyEnEng)
                .putBoolean("in_ing", prefs.fuzzyInIng)
                .apply()
        }
    }
}
