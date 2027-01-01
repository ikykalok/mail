package com.ikykalok.mail.data

import com.ikykalok.mail.BuildConfig
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.Response
import okhttp3.sse.EventSource
import okhttp3.sse.EventSourceListener
import okhttp3.sse.EventSources
import java.net.URLEncoder
import java.util.concurrent.TimeUnit

class ApiException(val statusCode: Int, message: String, val code: String? = null) : Exception(message)

class MailApiClient(private val tokenProvider: () -> String?) {
    val json = Json { ignoreUnknownKeys = true }

    private val client = OkHttpClient.Builder()
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(35, TimeUnit.SECONDS)
        .writeTimeout(15, TimeUnit.SECONDS)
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

    private fun buildRequest(path: String, method: String = "GET", bodyJson: String? = null): Request {
        val builder = Request.Builder().url("$baseUrl$path")
        tokenProvider()?.let { builder.header("Authorization", "Bearer $it") }
        builder.header("X-Device-Name", "android-${android.os.Build.MODEL}")
        when (method) {
            "POST" -> builder.post((bodyJson ?: "{}").toRequestBody(jsonMediaType))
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

    suspend fun logout() {
        runCatching { execute<Map<String, Boolean>>(buildRequest("/api/v1/auth/logout", "POST")) }
    }

    suspend fun me(): MeResponse = execute(buildRequest("/api/v1/auth/me"))

    suspend fun heartbeat(): HeartbeatResponse = execute(buildRequest("/api/v1/heartbeat", "POST"))

    suspend fun deleteAccount() {
        execute<Map<String, String>>(buildRequest("/api/v1/auth/account", "DELETE"))
    }

    suspend fun listEmails(filter: String = "all", query: String = ""): EmailsListResponse {
        val qEnc = URLEncoder.encode(query, "UTF-8")
        return execute(buildRequest("/api/v1/emails?filter=$filter&q=$qEnc&limit=60"))
    }

    suspend fun getEmail(id: String): EmailDetailResponse = execute(buildRequest("/api/v1/emails/$id"))

    suspend fun patchEmail(id: String, isRead: Boolean? = null, isStarred: Boolean? = null): EmailPatchResponse {
        val map = buildMap<String, Boolean> {
            if (isRead != null) put("isRead", isRead)
            if (isStarred != null) put("isStarred", isStarred)
        }
        return execute(buildRequest("/api/v1/emails/$id", "PATCH", json.encodeToString(map)))
    }

    suspend fun deleteEmail(id: String) {
        execute<Map<String, String>>(buildRequest("/api/v1/emails/$id", "DELETE"))
    }

    suspend fun listOtps(): OtpListResponse = execute(buildRequest("/api/v1/otps"))

    suspend fun deleteOtp(id: String) {
        execute<Map<String, String>>(buildRequest("/api/v1/otps/$id", "DELETE"))
    }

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
                    // Caller / WorkManager handles reconnects
                }
            },
        )
    }
}
