package com.ikykalok.mail.data

import android.content.Context
import android.content.SharedPreferences
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json

class SecurePrefs(context: Context) {
    private val json = Json { ignoreUnknownKeys = true }

    private val prefs: SharedPreferences = run {
        val masterKey = MasterKey.Builder(context)
            .setKeyScheme(MasterKey.KeyScheme.AES256_GCM)
            .build()
        EncryptedSharedPreferences.create(
            context,
            "my_mail_secure_prefs",
            masterKey,
            EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
            EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM,
        )
    }

    init {
        migrateLegacyAccountIfNeeded()
    }

    private fun migrateLegacyAccountIfNeeded() {
        val currentList = getAccounts()
        if (currentList.isEmpty()) {
            val legacyToken = prefs.getString(KEY_TOKEN, null)
            val legacyUser = getUser()
            if (!legacyToken.isNullOrBlank() && legacyUser != null) {
                saveAccounts(listOf(SavedAccount(token = legacyToken, user = legacyUser, unreadCount = 0)))
                activeUserId = legacyUser.id
            }
        }
    }

    var authToken: String?
        get() {
            val active = activeAccount
            return active?.token ?: prefs.getString(KEY_TOKEN, null)
        }
        set(value) {
            prefs.edit().apply {
                if (value == null) remove(KEY_TOKEN) else putString(KEY_TOKEN, value)
            }.apply()
        }

    var activeUserId: String?
        get() = prefs.getString(KEY_ACTIVE_USER_ID, null)
        set(value) {
            prefs.edit().apply {
                if (value == null) remove(KEY_ACTIVE_USER_ID) else putString(KEY_ACTIVE_USER_ID, value)
            }.apply()
        }

    var onboardingSeen: Boolean
        get() = prefs.getBoolean(KEY_ONBOARDING, true)
        set(value) = prefs.edit().putBoolean(KEY_ONBOARDING, value).apply()

    var lastNotifiedEpoch: Long
        get() = prefs.getLong(KEY_LAST_NOTIFIED, 0L)
        set(value) = prefs.edit().putLong(KEY_LAST_NOTIFIED, value).apply()

    val activeAccount: SavedAccount?
        get() {
            val all = getAccounts()
            if (all.isEmpty()) return null
            val activeId = activeUserId
            return all.firstOrNull { it.user.id == activeId } ?: all.first()
        }

    fun getAccounts(): List<SavedAccount> {
        val raw = prefs.getString(KEY_ACCOUNTS_JSON, null) ?: return emptyList()
        return runCatching { json.decodeFromString<List<SavedAccount>>(raw) }.getOrDefault(emptyList())
    }

    private fun saveAccounts(list: List<SavedAccount>) {
        prefs.edit().putString(KEY_ACCOUNTS_JSON, json.encodeToString(list)).apply()
    }

    fun upsertAccount(account: SavedAccount, makeActive: Boolean = true): List<SavedAccount> {
        val existing = getAccounts().filterNot { it.user.id == account.user.id || it.user.email == account.user.email }
        val updated = listOf(account) + existing
        saveAccounts(updated)
        if (makeActive) {
            activeUserId = account.user.id
            authToken = account.token
            saveUser(account.user)
        }
        return updated
    }

    fun updateAccountUnread(userId: String, unread: Int, updatedUser: UserProfile? = null): List<SavedAccount> {
        val updated = getAccounts().map { acc ->
            if (acc.user.id == userId) {
                acc.copy(unreadCount = unread, user = updatedUser ?: acc.user)
            } else {
                acc
            }
        }
        saveAccounts(updated)
        if (updatedUser != null && userId == activeUserId) {
            saveUser(updatedUser)
        }
        return updated
    }

    fun switchAccount(userId: String): SavedAccount? {
        val target = getAccounts().firstOrNull { it.user.id == userId } ?: return null
        activeUserId = target.user.id
        authToken = target.token
        saveUser(target.user)
        return target
    }

    fun removeAccount(userId: String): List<SavedAccount> {
        val next = getAccounts().filterNot { it.user.id == userId }
        saveAccounts(next)
        if (next.isEmpty()) {
            clearSession()
        } else {
            val first = next.first()
            activeUserId = first.user.id
            authToken = first.token
            saveUser(first.user)
        }
        return next
    }

    fun getAllTokens(): List<String> = getAccounts().map { it.token }.distinct()

    fun saveUser(user: UserProfile?) {
        prefs.edit().apply {
            if (user == null) remove(KEY_USER) else putString(KEY_USER, json.encodeToString(user))
        }.apply()
    }

    fun getUser(): UserProfile? {
        val raw = prefs.getString(KEY_USER, null) ?: return null
        return runCatching { json.decodeFromString<UserProfile>(raw) }.getOrNull()
    }

    fun clearSession() {
        prefs.edit()
            .remove(KEY_TOKEN)
            .remove(KEY_USER)
            .remove(KEY_ACCOUNTS_JSON)
            .remove(KEY_ACTIVE_USER_ID)
            .remove(KEY_LAST_NOTIFIED)
            .apply()
    }

    companion object {
        private const val KEY_TOKEN = "auth_token"
        private const val KEY_USER = "user_profile"
        private const val KEY_ACCOUNTS_JSON = "saved_accounts_v2"
        private const val KEY_ACTIVE_USER_ID = "active_user_id_v2"
        private const val KEY_ONBOARDING = "onboarding_seen"
        private const val KEY_LAST_NOTIFIED = "last_notified_epoch"
    }
}
