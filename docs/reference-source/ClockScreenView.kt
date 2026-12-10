package dev.witec.clockscreensaver

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Typeface
import android.os.Handler
import android.os.Looper
import android.util.AttributeSet
import android.view.View
import androidx.core.content.res.ResourcesCompat
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Locale
import kotlin.math.cos
import kotlin.math.max
import kotlin.math.sin

/**
 * Direct port of pages/index.vue: renders HH : MM SS on one baseline-aligned
 * line, a date line below it, and applies the same circular burn-in drift
 * algorithm as burnoutPreventionSettings + the updateCircularMotion()
 * function in the original.
 */
class ClockScreenView @JvmOverloads constructor(
    context: Context,
    attrs: AttributeSet? = null
) : View(context, attrs) {

    var forceRealTime: Boolean = false
    private val prefs = Prefs.get(context)
    private val handler = Handler(Looper.getMainLooper())
    private val density = resources.displayMetrics.density

    private val hoursPaint = textPaint()
    private val colonPaint = textPaint()
    private val minutesPaint = textPaint()
    private val secondsPaint = textPaint()
    private val datePaint = textPaint()

    private var hoursStr = "00"
    private var minutesStr = "00"
    private var secondsStr = "00"
    private var dateStr = ""

    // Burn-in drift state
    private val startTimeMs = System.currentTimeMillis()
    private var driftX = 0f
    private var driftY = 0f

    private val dateFormat = SimpleDateFormat("EEEE, dd MMMM yyyy", Locale.ENGLISH)

    private val secondTicker = object : Runnable {
        override fun run() {
            updateTime()
            invalidate()
            handler.postDelayed(this, 1000)
        }
    }

    private val driftTicker = object : Runnable {
        override fun run() {
            updateDrift()
            invalidate()
            handler.postDelayed(this, 10_000)
        }
    }

    private fun textPaint() = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.WHITE
        textAlign = Paint.Align.LEFT
    }

    private fun updateTime() {
        val now = Calendar.getInstance()
        if (prefs.dummyData && !forceRealTime) {
            hoursStr = "88"
            minutesStr = "88"
            secondsStr = "88"
        } else {
            hoursStr = "%02d".format(now.get(Calendar.HOUR_OF_DAY))
            minutesStr = "%02d".format(now.get(Calendar.MINUTE))
            secondsStr = "%02d".format(now.get(Calendar.SECOND))
        }
        dateStr = dateFormat.format(now.time)
    }

    private fun updateDrift() {
        if (!prefs.burnoutEnabled) {
            driftX = 0f
            driftY = 0f
            return
        }
        val radiusPx = prefs.burnoutRadiusUnits * 4f * density
        val cycleSeconds = max(prefs.burnoutCycleMinutes * 60, 1)
        val elapsedSeconds = max((System.currentTimeMillis() - startTimeMs) / 1000.0, 5.0)
        val angle = (elapsedSeconds / cycleSeconds) * (Math.PI * 2)
        driftX = (cos(angle) * radiusPx).toFloat()
        driftY = (sin(angle) * radiusPx).toFloat()
    }

    /** Re-reads all preferences; call after returning from settings. */
    fun refreshSettings() {
        val clockTypeface = ResourcesCompat.getFont(context, Fonts.byName(prefs.clockFontName).resId)
        val dateTypeface = ResourcesCompat.getFont(context, Fonts.byName(prefs.dateFontName).resId)
        listOf(hoursPaint, colonPaint, minutesPaint, secondsPaint).forEach { it.typeface = clockTypeface }
        datePaint.typeface = dateTypeface

        // Mirrors stores/themeSettings.ts: "dark" = black bg / white text,
        // "light" = white bg / black text, "auto" follows the system setting.
        val isDark = when (prefs.theme) {
            "light" -> false
            "dark" -> true
            else -> {
                val uiMode = resources.configuration.uiMode and
                    android.content.res.Configuration.UI_MODE_NIGHT_MASK
                uiMode == android.content.res.Configuration.UI_MODE_NIGHT_YES
            }
        }
        val fg = if (isDark) Color.WHITE else Color.BLACK
        val bg = if (isDark) Color.BLACK else Color.WHITE
        listOf(hoursPaint, colonPaint, minutesPaint, secondsPaint, datePaint).forEach { it.color = fg }
        setBackgroundColor(bg)

        updateTime()
        updateDrift()
        invalidate()
    }

    override fun onAttachedToWindow() {
        super.onAttachedToWindow()
        refreshSettings()
        handler.post(secondTicker)
        handler.post(driftTicker)
    }

    override fun onDetachedFromWindow() {
        super.onDetachedFromWindow()
        handler.removeCallbacks(secondTicker)
        handler.removeCallbacks(driftTicker)
    }

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        val w = width.toFloat()
        val h = height.toFloat()
        if (w <= 0f || h <= 0f) return

        fun vw(pct: Float) = pct / 100f * w
        fun vh(pct: Float) = pct / 100f * h

        hoursPaint.textSize = vw(prefs.hoursFontSizeVw)
        minutesPaint.textSize = vw(prefs.minutesFontSizeVw)
        colonPaint.textSize = vw(prefs.minutesDotsFontSizeVw)
        secondsPaint.textSize = vw(prefs.secondsFontSizeVw)
        datePaint.textSize = vw(prefs.dateFontSizeVw)

        val dotsMarginPx = vw(prefs.minutesDotsMarginVw)
        val secondsLeftPaddingPx = vw(prefs.secondsLeftPaddingVw)
        val secondsBoxWidthPx = vw(prefs.secondsWidthVw)
        val dateTopMarginPx = vh(prefs.dateTopMarginVh)
        val dateBottomMarginPx = vh(prefs.dateBottomMarginVh)

        val hoursWidth = hoursPaint.measureText(hoursStr)
        val colonWidth = colonPaint.measureText(":")
        val minutesWidth = minutesPaint.measureText(minutesStr)
        val colonSegmentWidth = dotsMarginPx + colonWidth + dotsMarginPx
        val clockLineWidth = hoursWidth + colonSegmentWidth + minutesWidth + secondsBoxWidthPx

        val hoursFm = hoursPaint.fontMetrics
        val colonFm = colonPaint.fontMetrics
        val minutesFm = minutesPaint.fontMetrics
        val secondsFm = secondsPaint.fontMetrics
        val clockAscent = maxOf(-hoursFm.ascent, -colonFm.ascent, -minutesFm.ascent, -secondsFm.ascent)
        val clockDescent = maxOf(hoursFm.descent, colonFm.descent, minutesFm.descent, secondsFm.descent)
        val clockLineHeight = clockAscent + clockDescent

        val dateWidth = if (dateStr.isNotEmpty()) datePaint.measureText(dateStr) else 0f
        val dateFm = datePaint.fontMetrics
        val dateAscent = -dateFm.ascent
        val dateDescent = dateFm.descent
        val dateLineHeight = if (dateStr.isNotEmpty()) dateAscent + dateDescent else 0f

        val blockHeight = clockLineHeight + dateTopMarginPx + dateLineHeight + dateBottomMarginPx
        val blockTop = (h - blockHeight) / 2f + driftY
        val centerX = w / 2f + driftX

        // --- Clock line ---
        val clockBaselineY = blockTop + clockAscent
        var x = centerX - clockLineWidth / 2f
        canvas.drawText(hoursStr, x, clockBaselineY, hoursPaint)
        x += hoursWidth + dotsMarginPx
        canvas.drawText(":", x, clockBaselineY, colonPaint)
        x += colonWidth + dotsMarginPx
        canvas.drawText(minutesStr, x, clockBaselineY, minutesPaint)
        x += minutesWidth + secondsLeftPaddingPx
        canvas.drawText(secondsStr, x, clockBaselineY, secondsPaint)

        // --- Date line ---
        if (dateStr.isNotEmpty()) {
            val dateBaselineY = blockTop + clockLineHeight + dateTopMarginPx + dateAscent
            val dateX = centerX - dateWidth / 2f
            canvas.drawText(dateStr, dateX, dateBaselineY, datePaint)
        }
    }
}
