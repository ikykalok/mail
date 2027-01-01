package com.ikykalok.mail.data

import kotlinx.serialization.Serializable

@Serializable
data class UserProfile(
    val id: String,
    val fullName: String,
    val username: String,
    val email: String,
    val createdAt: Long,
    val lastActiveAt: Long,
    val expiresAt: Long,
    val remainingSeconds: Long,
    val totalReceived: Int = 0,
    val trackersBlocked: Int = 0,
)

@Serializable
data class UserStats(
    val unreadCount: Int = 0,
    val activeOtpCount: Int = 0,
    val totalReceived: Int = 0,
    val trackersBlocked: Int = 0,
)

@Serializable
data class AuthResponse(
    val token: String,
    val user: UserProfile,
    val activityDays: List<String> = emptyList(),
)

@Serializable
data class MeResponse(
    val user: UserProfile,
    val stats: UserStats,
    val activityDays: List<String> = emptyList(),
)

@Serializable
data class HeartbeatResponse(
    val ok: Boolean,
    val user: UserProfile,
    val expiresAt: Long,
    val remainingSeconds: Long,
    val activityDays: List<String> = emptyList(),
)

@Serializable
data class CheckUsernameResponse(
    val available: Boolean,
    val username: String,
    val email: String,
    val reason: String? = null,
)

@Serializable
data class EmailSummary(
    val id: String,
    val fromName: String,
    val fromAddress: String,
    val toAddress: String,
    val subject: String,
    val snippet: String,
    val otpCode: String? = null,
    val verificationUrl: String? = null,
    val otpExpiresAt: Long? = null,
    val trackersBlocked: Int = 0,
    val hasExternalImages: Boolean = false,
    val isRead: Boolean = false,
    val isStarred: Boolean = false,
    val receivedAt: Long,
)

@Serializable
data class EmailDetail(
    val id: String,
    val fromName: String,
    val fromAddress: String,
    val toAddress: String,
    val subject: String,
    val snippet: String,
    val textBody: String,
    val htmlBody: String? = null,
    val otpCode: String? = null,
    val verificationUrl: String? = null,
    val otpExpiresAt: Long? = null,
    val trackersBlocked: Int = 0,
    val hasExternalImages: Boolean = false,
    val isRead: Boolean = true,
    val isStarred: Boolean = false,
    val receivedAt: Long,
)

@Serializable
data class EmailsListResponse(
    val emails: List<EmailSummary>,
    val unreadCount: Int = 0,
    val lastActiveAt: Long = 0,
    val serverTime: Long = 0,
)

@Serializable
data class EmailDetailResponse(
    val email: EmailDetail,
)

@Serializable
data class EmailPatchResponse(
    val email: EmailSummary,
)

@Serializable
data class OtpEntry(
    val id: String,
    val emailId: String,
    val code: String,
    val verificationUrl: String? = null,
    val senderName: String,
    val senderAddress: String,
    val subject: String,
    val createdAt: Long,
    val expiresAt: Long,
    val remainingSeconds: Long,
)

@Serializable
data class OtpListResponse(
    val otps: List<OtpEntry>,
    val serverTime: Long = 0,
)

@Serializable
data class PushTestResponse(
    val ok: Boolean,
    val sampleOtp: String = "482910",
)

@Serializable
data class ApiErrorResponse(
    val error: String? = null,
    val code: String? = null,
)
