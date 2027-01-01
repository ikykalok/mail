package com.ikykalok.mail.rust

import uniffi.my_mail_core.computeCountdown as nativeComputeCountdown
import uniffi.my_mail_core.extractOtpFromEmail as nativeExtractOtpFromEmail
import uniffi.my_mail_core.hashCacheKey as nativeHashCacheKey
import uniffi.my_mail_core.sanitizeHtml as nativeSanitizeHtml
import uniffi.my_mail_core.scoreEmailMatch as nativeScoreEmailMatch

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
 * Facade over the UniFFI-generated native Rust bindings (`libmy_mail_core.so`).
 */
object RustCoreBridge {
    fun extractOtp(subject: String, textBody: String, htmlBody: String?): RustOtpResult {
        val res = nativeExtractOtpFromEmail(subject, textBody, htmlBody)
        return RustOtpResult(
            otpCode = res.otpCode,
            verificationUrl = res.verificationUrl,
        )
    }

    fun sanitizeEmailHtml(html: String, allowExternalImages: Boolean): RustSanitizedHtml {
        val res = nativeSanitizeHtml(html, allowExternalImages)
        return RustSanitizedHtml(
            safeHtml = res.safeHtml,
            trackersBlocked = res.trackersBlocked.toInt(),
            externalImagesBlocked = res.externalImagesBlocked.toInt(),
        )
    }

    fun countdown(expiresAtEpoch: Long, nowEpoch: Long = System.currentTimeMillis() / 1000L): RustCountdown {
        val res = nativeComputeCountdown(expiresAtEpoch, nowEpoch)
        return RustCountdown(
            days = res.days.toInt(),
            hours = res.hours.toInt(),
            minutes = res.minutes.toInt(),
            seconds = res.seconds.toInt(),
            expired = res.expired,
        )
    }

    fun cacheKey(input: String): String {
        return nativeHashCacheKey(input)
    }

    fun scoreEmail(
        query: String,
        subject: String,
        sender: String,
        snippet: String,
        otpCode: String?,
    ): Int {
        return nativeScoreEmailMatch(query, subject, sender, snippet, otpCode).toInt()
    }
}
