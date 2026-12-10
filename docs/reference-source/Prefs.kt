package dev.witec.clockscreensaver

import android.content.Context
import android.content.SharedPreferences

/**
 * Direct port of stores/clockSettings.ts, stores/dateSettings.ts,
 * stores/burnoutPreventionSettings.ts and stores/themeSettings.ts.
 * Sizes are stored as vw/vh-style percentages (0-50), exactly like the
 * original, and resolved to pixels at draw time based on screen width/height.
 */
class Prefs private constructor(context: Context) {
    private val sp: SharedPreferences =
        context.applicationContext.getSharedPreferences("clock_screensaver_prefs", Context.MODE_PRIVATE)

    companion object {
        @Volatile private var instance: Prefs? = null
        fun get(context: Context): Prefs =
            instance ?: synchronized(this) {
                instance ?: Prefs(context).also { instance = it }
            }
    }

    // ---- Clock settings (stores/clockSettings.ts) ----
    var clockFontName: String
        get() = sp.getString("clock_font", "Orbitron") ?: "Orbitron"
        set(v) = sp.edit().putString("clock_font", v).apply()

    var hoursFontSizeVw: Float
        get() = sp.getFloat("hours_font_size", 20f)
        set(v) = sp.edit().putFloat("hours_font_size", v).apply()

    var minutesFontSizeVw: Float
        get() = sp.getFloat("minutes_font_size", 20f)
        set(v) = sp.edit().putFloat("minutes_font_size", v).apply()

    var minutesDotsFontSizeVw: Float
        get() = sp.getFloat("minutes_dots_font_size", 20f)
        set(v) = sp.edit().putFloat("minutes_dots_font_size", v).apply()

    var minutesDotsMarginVw: Float
        get() = sp.getFloat("minutes_dots_margin", 0f)
        set(v) = sp.edit().putFloat("minutes_dots_margin", v).apply()

    var secondsFontSizeVw: Float
        get() = sp.getFloat("seconds_font_size", 9f)
        set(v) = sp.edit().putFloat("seconds_font_size", v).apply()

    var secondsLeftPaddingVw: Float
        get() = sp.getFloat("seconds_left_padding", 0f)
        set(v) = sp.edit().putFloat("seconds_left_padding", v).apply()

    var secondsWidthVw: Float
        get() = sp.getFloat("seconds_width", 17f)
        set(v) = sp.edit().putFloat("seconds_width", v).apply()

    var dummyData: Boolean
        get() = sp.getBoolean("dummy_data", false)
        set(v) = sp.edit().putBoolean("dummy_data", v).apply()

    /** Setting hours size also updates minutes + minutes-dots size, matching Clock.vue's updateHoursFontSize */
    fun setHoursMinutesSize(vw: Float) {
        sp.edit()
            .putFloat("hours_font_size", vw)
            .putFloat("minutes_font_size", vw)
            .putFloat("minutes_dots_font_size", vw)
            .apply()
    }

    // ---- Date settings (stores/dateSettings.ts) ----
    var dateFontName: String
        get() = sp.getString("date_font", "Nova Mono") ?: "Nova Mono"
        set(v) = sp.edit().putString("date_font", v).apply()

    var dateFontSizeVw: Float
        get() = sp.getFloat("date_font_size", 5.5f)
        set(v) = sp.edit().putFloat("date_font_size", v).apply()

    var dateTopMarginVh: Float
        get() = sp.getFloat("date_top_margin", 0f)
        set(v) = sp.edit().putFloat("date_top_margin", v).apply()

    var dateBottomMarginVh: Float
        get() = sp.getFloat("date_bottom_margin", 0f)
        set(v) = sp.edit().putFloat("date_bottom_margin", v).apply()

    // ---- Burnout protection (stores/burnoutPreventionSettings.ts) ----
    var burnoutEnabled: Boolean
        get() = sp.getBoolean("burnout_enabled", true)
        set(v) = sp.edit().putBoolean("burnout_enabled", v).apply()

    /** "radios" in the original (1-50 slider) — converted to dp as units * 4 at draw time */
    var burnoutRadiusUnits: Int
        get() = sp.getInt("burnout_radius", 6)
        set(v) = sp.edit().putInt("burnout_radius", v).apply()

    /** Full drift cycle time, in minutes */
    var burnoutCycleMinutes: Int
        get() = sp.getInt("burnout_cycle_minutes", 5)
        set(v) = sp.edit().putInt("burnout_cycle_minutes", v).apply()

    // ---- Theme (stores/themeSettings.ts) ----
    // "auto" | "light" | "dark"
    var theme: String
        get() = sp.getString("theme", "dark") ?: "dark"
        set(v) = sp.edit().putString("theme", v).apply()

    var keepAwake: Boolean
        get() = sp.getBoolean("keep_awake", true)
        set(v) = sp.edit().putBoolean("keep_awake", v).apply()

    // ---- App-specific: auto-launch fallback screensaver when charging ----
    var autoLaunchOnCharge: Boolean
        get() = sp.getBoolean("auto_launch_on_charge", true)
        set(v) = sp.edit().putBoolean("auto_launch_on_charge", v).apply()
}
