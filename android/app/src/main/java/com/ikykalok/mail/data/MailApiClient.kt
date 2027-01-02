package com.ikykalok.mail.data

import android.content.Context
import android.os.Environment
import com.ikykalok.mail.BuildConfig
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.Response
import okhttp3.sse.EventSource
import okhttp3.sse.EventSourceListener
import okhttp3.sse.EventSources
import java.io.File
import java.net.URLEncoder
import java.util.concurrent.TimeUnit

class ApiException(val statusCode: Int, message: String, val code: String? = null) : Exception(message)

class MailApiClient(private val tokenProvider: () -> String?) {
    val json = Json { ignoreUnknownKeys = true; encodeDefaults = true }

    private val client = OkHttpClient.Builder()
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(35, TimeUnit.SECONDS)
        .writeTimeout(35, TimeUnit.SECONDS)
        .build()

    private val sseClient = OkHttpClient.Builder()
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(0, TimeUnit.SECONDS)
        .build()

    private val baseUrl = BuildConfig.API_BASE_URL.trimEnd('/')
    private val jsonMediaType = "application/json; charset=utf-8".toMediaType()

    private suspend inline fun <reified T> execute(request: Request): T = withContext(Dispatchers.IO) {
        client.newCall(request).execute().use { resp ->
            val raw = resp.body?.string().orEmpty()
            if (!resp.isSuccessful) {
                val errObj = runCatching { json.decodeFromString<ApiErrorResponse>(raw) }.getOrNull()
                throw ApiException(resp.code, errObj?.error ?: "HTTP ${resp.code}", errObj?.code)
            }
            json.decodeFromString<T>(raw)
        }
    }

    private fun buildRequest(
        path: String,
        method: String = "GET",
        bodyJson: String? = null,
        overrideToken: String? = null,
    ): Request {
        val builder = Request.Builder().url("$baseUrl$path")
        (overrideToken ?: tokenProvider())?.let { builder.header("Authorization", "Bearer $it") }
        builder.header("X-Device-Name", "android-${android.os.Build.MODEL}")
        when (method) {
            "POST" -> builder.post((bodyJson ?: "{}").toRequestBody(jsonMediaType))
            "PUT" -> builder.put((bodyJson ?: "{}").toRequestBody(jsonMediaType))
            "PATCH" -> builder.patch((bodyJson ?: "{}").toRequestBody(jsonMediaType))
            "DELETE" -> builder.delete(bodyJson?.toRequestBody(jsonMediaType))
            else -> builder.get()
        }
        return builder.build()
    }

    suspend fun checkUsername(username: String): CheckUsernameResponse {
        val encoded = URLEncoder.encode(username, "UTF-8")
        return execute(buildRequest("/api/v1/auth/check-username?username=$encoded"))
    }

    suspend fun signup(fullName: String, username: String, password: String): AuthResponse {
        val body = json.encodeToString(mapOf("fullName" to fullName, "username" to username, "password" to password))
        return execute(buildRequest("/api/v1/auth/signup", "POST", body))
    }

    suspend fun login(identifier: String, password: String): AuthResponse {
        val body = json.encodeToString(mapOf("identifier" to identifier, "password" to password))
        return execute(buildRequest("/api/v1/auth/login", "POST", body))
    }

    suspend fun logout(overrideToken: String? = null) {
        runCatching { execute<Map<String, Boolean>>(buildRequest("/api/v1/auth/logout", "POST", overrideToken = overrideToken)) }
    }

    suspend fun me(overrideToken: String? = null): MeResponse =
        execute(buildRequest("/api/v1/auth/me", overrideToken = overrideToken))

    suspend fun batchHeartbeat(tokens: List<String>): BatchHeartbeatResponse {
        if (tokens.isEmpty()) return BatchHeartbeatResponse()
        val body = json.encodeToString(mapOf("tokens" to tokens))
        return execute(buildRequest("/api/v1/auth/batch-heartbeat", "POST", body))
    }

    suspend fun deleteAccount() {
        execute<Map<String, String>>(buildRequest("/api/v1/auth/account", "DELETE"))
    }

    suspend fun listEmails(
        folder: String = "inbox",
        filter: String = "all",
        query: String = "",
        sort: String = "newest",
        limit: Int = 60,
    ): EmailsListResponse {
        val fEnc = URLEncoder.encode(folder, "UTF-8")
        val filtEnc = URLEncoder.encode(filter, "UTF-8")
        val qEnc = URLEncoder.encode(query, "UTF-8")
        val sEnc = URLEncoder.encode(sort, "UTF-8")
        return execute(buildRequest("/api/v1/emails?folder=$fEnc&filter=$filtEnc&q=$qEnc&sort=$sEnc&limit=$limit"))
    }

    suspend fun getEmail(id: String): EmailDetailResponse = execute(buildRequest("/api/v1/emails/$id"))

    suspend fun patchEmail(
        id: String,
        isRead: Boolean? = null,
        isStarred: Boolean? = null,
        isImportant: Boolean? = null,
        folder: String? = null,
    ): EmailPatchResponse {
        val obj = buildJsonObject {
            if (isRead != null) put("isRead", JsonPrimitive(isRead))
            if (isStarred != null) put("isStarred", JsonPrimitive(isStarred))
            if (isImportant != null) put("isImportant", JsonPrimitive(isImportant))
            if (folder != null) put("folder", JsonPrimitive(folder))
        }
        return execute(buildRequest("/api/v1/emails/$id", "PATCH", obj.toString()))
    }

    suspend fun moveEmail(id: String, folder: String): EmailPatchResponse {
        val body = json.encodeToString(mapOf("folder" to folder))
        return execute(buildRequest("/api/v1/emails/$id/move", "PATCH", body))
    }

    suspend fun deleteEmail(id: String) {
        execute<Map<String, String>>(buildRequest("/api/v1/emails/$id", "DELETE"))
    }

    fun buildGmailOAuthUrl(ownerToken: String? = null): String {
        val base = "$baseUrl/api/v1/gmail/oauth/start?platform=android"
        return if (!ownerToken.isNullOrBlank()) {
            "$base&ownerToken=${URLEncoder.encode(ownerToken, "UTF-8")}"
        } else {
            base
        }
    }

    suspend fun exchangeGmailCode(code: String): AuthResponse {
        val body = json.encodeToString(mapOf("code" to code))
        return execute(buildRequest("/api/v1/gmail/oauth/exchange", "POST", body))
    }

    suspend fun sendEmail(
        payload: SendEmailRequest,
        provider: String = "itsalok",
        overrideToken: String? = null,
    ): SendEmailResponse {
        val endpoint = if (provider == "gmail") "/api/v1/gmail/send" else "/api/v1/emails/send"
        return execute(buildRequest(endpoint, "POST", json.encodeToString(payload), overrideToken = overrideToken))
    }

    suspend fun createDraft(payload: DraftRequest): DraftResponse {
        return execute(buildRequest("/api/v1/drafts", "POST", json.encodeToString(payload)))
    }

    suspend fun updateDraft(id: String, payload: DraftRequest): DraftResponse {
        return execute(buildRequest("/api/v1/drafts/$id", "PUT", json.encodeToString(payload)))
    }

    suspend fun deleteDraft(id: String) {
        execute<Map<String, Boolean>>(buildRequest("/api/v1/drafts/$id", "DELETE"))
    }

    suspend fun downloadAttachment(context: Context, attachment: AttachmentMeta): Result<File> =
        withContext(Dispatchers.IO) {
            runCatching {
                val req = buildRequest("/api/v1/attachments/${attachment.id}")
                client.newCall(req).execute().use { resp ->
                    if (!resp.isSuccessful) error("Download failed (${resp.code})")
                    val bytes = resp.body?.bytes() ?: error("Empty attachment")
                    val dir = context.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS) ?: context.filesDir
                    val safeName = attachment.filename.replace(Regex("[^a-zA-Z0-9._-]"), "_")
                    val out = File(dir, safeName)
                    out.writeBytes(bytes)
                    out
                }
            }
        }

    suspend fun listOtps(): OtpListResponse = execute(buildRequest("/api/v1/otps"))

    suspend fun deleteOtp(id: String) {
        execute<Map<String, String>>(buildRequest("/api/v1/otps/$id", "DELETE"))
    }

    suspend fun analyzeAi(emailId: String): AiAnalysis {
        val body = json.encodeToString(mapOf("emailId" to emailId))
        return execute(buildRequest("/api/v1/ai/analyze", "POST", body))
    }

    suspend fun listFolders(): FoldersResponse = execute(buildRequest("/api/v1/folders"))

    suspend fun createFolder(name: String, icon: String = "folder"): FolderCreateResponse {
        val body = json.encodeToString(mapOf("name" to name, "icon" to icon))
        return execute(buildRequest("/api/v1/folders", "POST", body))
    }

    suspend fun deleteFolder(id: String) {
        execute<Map<String, Boolean>>(buildRequest("/api/v1/folders/$id", "DELETE"))
    }

    suspend fun listTasks(): TasksResponse = execute(buildRequest("/api/v1/tasks"))

    suspend fun createTask(
        title: String,
        notes: String? = null,
        dueDate: String? = null,
        priority: String = "normal",
        linkedEmailId: String? = null,
    ): TaskSingleResponse {
        val obj = buildJsonObject {
            put("title", JsonPrimitive(title))
            if (notes != null) put("notes", JsonPrimitive(notes))
            if (dueDate != null) put("dueDate", JsonPrimitive(dueDate))
            put("priority", JsonPrimitive(priority))
            if (linkedEmailId != null) put("linkedEmailId", JsonPrimitive(linkedEmailId))
        }
        return execute(buildRequest("/api/v1/tasks", "POST", obj.toString()))
    }

    suspend fun patchTask(id: String, isCompleted: Boolean): TaskSingleResponse {
        val body = buildJsonObject { put("isCompleted", JsonPrimitive(isCompleted)) }.toString()
        return execute(buildRequest("/api/v1/tasks/$id", "PATCH", body))
    }

    suspend fun deleteTask(id: String) {
        execute<Map<String, Boolean>>(buildRequest("/api/v1/tasks/$id", "DELETE"))
    }

    suspend fun listEvents(): CalendarEventsResponse = execute(buildRequest("/api/v1/calendar"))

    suspend fun createEvent(
        title: String,
        description: String? = null,
        startAt: Long,
        endAt: Long,
        location: String? = null,
        color: String = "blue",
        linkedEmailId: String? = null,
    ): CalendarEventSingleResponse {
        val obj = buildJsonObject {
            put("title", JsonPrimitive(title))
            if (description != null) put("description", JsonPrimitive(description))
            put("startAt", JsonPrimitive(startAt))
            put("endAt", JsonPrimitive(endAt))
            if (location != null) put("location", JsonPrimitive(location))
            put("color", JsonPrimitive(color))
            if (linkedEmailId != null) put("linkedEmailId", JsonPrimitive(linkedEmailId))
        }
        return execute(buildRequest("/api/v1/calendar", "POST", obj.toString()))
    }

    suspend fun deleteEvent(id: String) {
        execute<Map<String, Boolean>>(buildRequest("/api/v1/calendar/$id", "DELETE"))
    }

    suspend fun getStorage(): StorageInfo = execute(buildRequest("/api/v1/storage"))

    suspend fun testPush(): PushTestResponse = execute(buildRequest("/api/v1/push/test", "POST"))

    fun openInboxStream(sinceEpoch: Long, onEmail: (EmailSummary) -> Unit): EventSource? {
        val token = tokenProvider() ?: return null
        val req = Request.Builder()
            .url("$baseUrl/api/v1/emails/stream?since=$sinceEpoch")
            .header("Authorization", "Bearer $token")
            .header("Accept", "text/event-stream")
            .build()

        return EventSources.createFactory(sseClient).newEventSource(
            req,
            object : EventSourceListener() {
                override fun onEvent(eventSource: EventSource, id: String?, type: String?, data: String) {
                    if (type == "new_email") {
                        runCatching { json.decodeFromString<EmailSummary>(data) }.onSuccess(onEmail)
                    }
                }

                override fun onFailure(eventSource: EventSource, t: Throwable?, response: Response?) {
                    // Caller handles reconnects
                }
            },
        )
    }
}
