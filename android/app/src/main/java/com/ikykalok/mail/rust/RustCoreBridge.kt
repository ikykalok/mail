package com.ikykalok.mail.rust

/**
 * Facade over the UniFFI-generated native Rust bindings (`libmy_mail_core.so`).
 */
object RustCoreBridge {
    fun extractOtp(subject: String, textBody: String, htmlBody: String?): OtpExtractionResult {
        return extractOtpFromEmail(subject, textBody, htmlBody)
    }

    fun sanitizeEmailHtml(html: String, allowExternalImages: Boolean): SanitizedEmailHtml {
        return sanitizeHtml(html, allowExternalImages)
    }

    fun countdown(expiresAtEpoch: Long, nowEpoch: Long = System.currentTimeMillis() / 1000L): CountdownBreakdown {
        return computeCountdown(expiresAtEpoch, nowEpoch)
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
