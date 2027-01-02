package com.ikykalok.mail.data

import kotlinx.serialization.Serializable

@Serializable
data class UserProfile(
    val id: String,
    val fullName: String,
    val username: String,
    val email: String,
    val provider: String = "itsalok",
    val avatarUrl: String? = null,
    val retentionPolicy: String = "permanent",
    val createdAt: Long = 0L,
    val lastActiveAt: Long = 0L,
    val expiresAt: Long = 0L,
    val remainingSeconds: Long = 0L,
    val totalReceived: Int = 0,
    val trackersBlocked: Int = 0,
) {
    val isGmail: Boolean
        get() = provider == "gmail" || email.endsWith("@gmail.com", ignoreCase = true)
}

@Serializable
data class UserStats(
    val unreadCount: Int = 0,
    val activeOtpCount: Int = 0,
    val totalReceived: Int = 0,
    val trackersBlocked: Int = 0,
)

@Serializable
data class SavedAccount(
    val token: String,
    val user: UserProfile,
    val unreadCount: Int = 0,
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
data class BatchHeartbeatResponse(
    val ok: Boolean = true,
    val refreshedCount: Int = 0,
    val expiredEmails: List<String> = emptyList(),
)

@Serializable
data class CheckUsernameResponse(
    val available: Boolean,
    val username: String,
    val email: String,
    val reason: String? = null,
)

@Serializable
data class AttachmentMeta(
    val id: String,
    val filename: String,
    val contentType: String = "application/octet-stream",
    val sizeBytes: Long = 0L,
)

@Serializable
data class AttachmentUpload(
    val filename: String,
    val contentType: String,
    val contentBase64: String,
)

@Serializable
data class EmailSummary(
    val id: String,
    val fromName: String,
    val fromAddress: String,
    val toAddress: String,
    val toAddresses: String? = null,
    val ccAddresses: String? = null,
    val subject: String,
    val snippet: String,
    val otpCode: String? = null,
    val verificationUrl: String? = null,
    val otpExpiresAt: Long? = null,
    val trackersBlocked: Int = 0,
    val hasExternalImages: Boolean = false,
    val isRead: Boolean = false,
    val isStarred: Boolean = false,
    val folder: String = "inbox",
    val isImportant: Boolean = false,
    val aiSummary: String? = null,
    val hasAttachments: Boolean = false,
    val senderVerified: Boolean = false,
    val inReplyTo: String? = null,
    val threadId: String? = null,
    val attachments: List<AttachmentMeta> = emptyList(),
    val receivedAt: Long,
)

@Serializable
data class EmailDetail(
    val id: String,
    val fromName: String,
    val fromAddress: String,
    val toAddress: String,
    val toAddresses: String? = null,
    val ccAddresses: String? = null,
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
    val folder: String = "inbox",
    val isImportant: Boolean = false,
    val aiSummary: String? = null,
    val hasAttachments: Boolean = false,
    val senderVerified: Boolean = false,
    val inReplyTo: String? = null,
    val threadId: String? = null,
    val attachments: List<AttachmentMeta> = emptyList(),
    val receivedAt: Long,
)

@Serializable
data class EmailsListResponse(
    val emails: List<EmailSummary> = emptyList(),
    val unreadCount: Int = 0,
    val otpCount: Int = 0,
    val totalCount: Int = 0,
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
data class SendEmailRequest(
    val to: List<String>,
    val cc: List<String> = emptyList(),
    val bcc: List<String> = emptyList(),
    val subject: String,
    val bodyText: String,
    val bodyHtml: String? = null,
    val inReplyTo: String? = null,
    val threadId: String? = null,
    val draftId: String? = null,
    val attachments: List<AttachmentUpload> = emptyList(),
)

@Serializable
data class SendEmailResponse(
    val ok: Boolean = true,
    val id: String = "",
    val deliveryStatus: String = "delivered",
    val sentVia: String? = null,
    val internalDelivered: List<String> = emptyList(),
    val missingInternal: List<String> = emptyList(),
    val notice: String? = null,
)

@Serializable
data class DraftRequest(
    val to: List<String> = emptyList(),
    val cc: List<String> = emptyList(),
    val bcc: List<String> = emptyList(),
    val subject: String = "",
    val bodyText: String = "",
)

@Serializable
data class DraftResponse(
    val ok: Boolean = true,
    val id: String,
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
    val otps: List<OtpEntry> = emptyList(),
    val serverTime: Long = 0,
)

@Serializable
data class MailFolder(
    val id: String,
    val name: String,
    val icon: String = "folder",
    val sortOrder: Int = 0,
    val count: Int = 0,
)

@Serializable
data class FoldersResponse(
    val folders: List<MailFolder> = emptyList(),
)

@Serializable
data class FolderCreateResponse(
    val folder: MailFolder,
)

@Serializable
data class TaskItem(
    val id: String,
    val title: String,
    val notes: String? = null,
    val dueDate: String? = null,
    val isCompleted: Boolean = false,
    val priority: String = "normal",
    val linkedEmailId: String? = null,
    val createdAt: Long = 0L,
)

@Serializable
data class TasksResponse(
    val tasks: List<TaskItem> = emptyList(),
)

@Serializable
data class TaskSingleResponse(
    val task: TaskItem,
)

@Serializable
data class CalendarEventItem(
    val id: String,
    val title: String,
    val description: String? = null,
    val startAt: Long,
    val endAt: Long,
    val location: String? = null,
    val color: String = "blue",
    val linkedEmailId: String? = null,
    val createdAt: Long = 0L,
)

@Serializable
data class CalendarEventsResponse(
    val events: List<CalendarEventItem> = emptyList(),
)

@Serializable
data class CalendarEventSingleResponse(
    val event: CalendarEventItem,
)

@Serializable
data class SuggestedTaskDto(
    val title: String,
    val dueDate: String? = null,
)

@Serializable
data class SuggestedEventDto(
    val title: String,
    val startAt: Long,
    val endAt: Long,
)

@Serializable
data class AiAnalysis(
    val isImportant: Boolean = false,
    val importanceReason: String = "",
    val summaryBullets: List<String> = emptyList(),
    val quickReplies: List<String> = emptyList(),
    val suggestedTask: SuggestedTaskDto? = null,
    val suggestedEvent: SuggestedEventDto? = null,
)

@Serializable
data class StorageInfo(
    val usedBytes: Long = 0L,
    val limitBytes: Long = 52_428_800L,
    val plan: String = "100% Free",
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
