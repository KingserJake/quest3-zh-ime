package com.horizonime.questpinyin

import android.content.Intent
import android.os.Bundle
import android.provider.Settings
import android.view.inputmethod.InputMethodManager
import android.widget.Button
import android.widget.CheckBox
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity

class SettingsActivity : AppCompatActivity() {

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_settings)

        var prefs = ImePreferences.load(this)

        val cbInitials = findViewById<CheckBox>(R.id.cb_initials)
        val cbFuzzyZZh = findViewById<CheckBox>(R.id.cb_fuzzy_z_zh)
        val cbFuzzyCCh = findViewById<CheckBox>(R.id.cb_fuzzy_c_ch)
        val cbFuzzySSh = findViewById<CheckBox>(R.id.cb_fuzzy_s_sh)
        val cbFuzzyNL = findViewById<CheckBox>(R.id.cb_fuzzy_n_l)

        cbInitials.isChecked = prefs.enableInitials
        cbFuzzyZZh.isChecked = prefs.fuzzyZZh
        cbFuzzyCCh.isChecked = prefs.fuzzyCCh
        cbFuzzySSh.isChecked = prefs.fuzzySSh
        cbFuzzyNL.isChecked = prefs.fuzzyNL

        fun persist() {
            prefs = prefs.copy(
                enableInitials = cbInitials.isChecked,
                fuzzyZZh = cbFuzzyZZh.isChecked,
                fuzzyCCh = cbFuzzyCCh.isChecked,
                fuzzySSh = cbFuzzySSh.isChecked,
                fuzzyNL = cbFuzzyNL.isChecked
            )
            ImePreferences.save(this, prefs)
        }

        listOf(cbInitials, cbFuzzyZZh, cbFuzzyCCh, cbFuzzySSh, cbFuzzyNL).forEach { box ->
            box.setOnCheckedChangeListener { _, _ -> persist() }
        }

        findViewById<Button>(R.id.btn_open_ime_picker).setOnClickListener {
            val imm = getSystemService(INPUT_METHOD_SERVICE) as InputMethodManager
            imm.showInputMethodPicker()
        }

        findViewById<Button>(R.id.btn_open_system_settings).setOnClickListener {
            try {
                startActivity(Intent(Settings.ACTION_INPUT_METHOD_SETTINGS))
            } catch (_: Exception) {
                Toast.makeText(
                    this,
                    "Horizon OS 限制直接打开系统输入法页，请使用 ADB 命令启用。",
                    Toast.LENGTH_LONG
                ).show()
            }
        }
    }
}
