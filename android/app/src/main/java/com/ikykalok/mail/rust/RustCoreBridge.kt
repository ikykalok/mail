package com.ikykalok.mail.rust

data class RustOtpResult(
    val otpCode: String?,
    val verificationUrl: String?,
)

data class RustSanitizedHtml(
    val safeHtml: String,
    val trackersBlocked: Int,
    val externalImagesBlocked: Int,
)

data class RustCountdown(
    val days: Int,
    val hours: Int,
    val minutes: Int,
    val seconds: Int,
    val expired: Boolean,
)

/**
 * Facade over the UniFFI-generated native Rust bindings (`com.ikykalok.mail.rust.my_mail_core.kt` + `libmy_mail_core.so`).
 */
object RustCoreBridge {
    fun extractOtp(subject: String, textBody: String, htmlBody: String?): RustOtpResult {
        val res = extractOtpFromEmail(subject, textBody, htmlBody)
        return RustOtpResult(
            otpCode = res.otpCode,
            verificationUrl = res.verificationUrl,
        )
    }

    fun sanitizeEmailHtml(html: String, allowExternalImages: Boolean): RustSanitizedHtml {
        val res = sanitizeHtml(html, allowExternalImages)
        return RustSanitizedHtml(
            safeHtml = res.safeHtml,
            trackersBlocked = res.trackersBlocked.toInt(),
            externalImagesBlocked = res.externalImagesBlocked.toInt(),
        )
    }

    fun countdown(expiresAtEpoch: Long, nowEpoch: Long = System.currentTimeMillis() / 1000L): RustCountdown {
        val res = computeCountdown(expiresAtEpoch, nowEpoch)
        return RustCountdown(
            days = res.days.toInt(),
            hours = res.hours.toInt(),
            minutes = res.minutes.toInt(),
            seconds = res.seconds.toInt(),
            expired = res.expired,
        )
    }

    fun cacheKey(input: String): String {
        return hashCacheKey(input)
    }

    fun scoreEmail(
        query: String,
        subject: String,
        sender: String,
        snippet: String,
        otpCode: String?,
    ): Int {
        return scoreEmailMatch(query, subject, sender, snippet, otpCode).toInt()
    }
}
