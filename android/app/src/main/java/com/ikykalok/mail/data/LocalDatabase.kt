package com.ikykalok.mail.data

import android.content.Context
import androidx.room.Dao
import androidx.room.Database
import androidx.room.Entity
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.PrimaryKey
import androidx.room.Query
import androidx.room.Room
import androidx.room.RoomDatabase
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json

private val dbJson = Json { ignoreUnknownKeys = true }

@Entity(tableName = "cached_emails")
data class EmailEntity(
    @PrimaryKey val id: String,
    val fromName: String,
    val fromAddress: String,
    val toAddress: String,
    val subject: String,
    val snippet: String,
    val otpCode: String?,
    val verificationUrl: String?,
    val otpExpiresAt: Long?,
    val trackersBlocked: Int,
    val hasExternalImages: Boolean,
    val isRead: Boolean,
    val isStarred: Boolean,
    val folder: String,
    val isImportant: Boolean,
    val hasAttachments: Boolean,
    val senderVerified: Boolean,
    val attachmentsJson: String,
    val receivedAt: Long,
)

@Entity(tableName = "cached_otps")
data class OtpEntity(
    @PrimaryKey val id: String,
    val emailId: String,
    val code: String,
    val verificationUrl: String?,
    val senderName: String,
    val senderAddress: String,
    val subject: String,
    val createdAt: Long,
    val expiresAt: Long,
)

@Dao
interface MailDao {
    @Query("SELECT * FROM cached_emails ORDER BY receivedAt DESC")
    suspend fun getAllEmails(): List<EmailEntity>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertEmails(emails: List<EmailEntity>)

    @Query("DELETE FROM cached_emails WHERE id = :id")
    suspend fun deleteEmail(id: String)

    @Query("DELETE FROM cached_emails")
    suspend fun clearEmails()

    @Query("SELECT * FROM cached_otps WHERE expiresAt > :now ORDER BY createdAt DESC")
    suspend fun getActiveOtps(now: Long): List<OtpEntity>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertOtps(otps: List<OtpEntity>)

    @Query("DELETE FROM cached_otps WHERE id = :id")
    suspend fun deleteOtp(id: String)

    @Query("DELETE FROM cached_otps")
    suspend fun clearOtps()
}

@Database(entities = [EmailEntity::class, OtpEntity::class], version = 2, exportSchema = false)
abstract class AppDatabase : RoomDatabase() {
    abstract fun mailDao(): MailDao

    companion object {
        @Volatile
        private var INSTANCE: AppDatabase? = null

        fun get(context: Context): AppDatabase {
            return INSTANCE ?: synchronized(this) {
                INSTANCE ?: Room.databaseBuilder(
                    context.applicationContext,
                    AppDatabase::class.java,
                    "my_mail_cache.db",
                ).fallbackToDestructiveMigration().build().also { INSTANCE = it }
            }
        }
    }
}

fun EmailSummary.toEntity() = EmailEntity(
    id = id,
    fromName = fromName,
    fromAddress = fromAddress,
    toAddress = toAddress,
    subject = subject,
    snippet = snippet,
    otpCode = otpCode,
    verificationUrl = verificationUrl,
    otpExpiresAt = otpExpiresAt,
    trackersBlocked = trackersBlocked,
    hasExternalImages = hasExternalImages,
    isRead = isRead,
    isStarred = isStarred,
    folder = folder,
    isImportant = isImportant,
    hasAttachments = hasAttachments,
    senderVerified = senderVerified,
    attachmentsJson = dbJson.encodeToString(attachments),
    receivedAt = receivedAt,
)

fun EmailEntity.toSummary() = EmailSummary(
    id = id,
    fromName = fromName,
    fromAddress = fromAddress,
    toAddress = toAddress,
    subject = subject,
    snippet = snippet,
    otpCode = otpCode,
    verificationUrl = verificationUrl,
    otpExpiresAt = otpExpiresAt,
    trackersBlocked = trackersBlocked,
    hasExternalImages = hasExternalImages,
    isRead = isRead,
    isStarred = isStarred,
    folder = folder,
    isImportant = isImportant,
    hasAttachments = hasAttachments,
    senderVerified = senderVerified,
    attachments = runCatching { dbJson.decodeFromString<List<AttachmentMeta>>(attachmentsJson) }.getOrDefault(emptyList()),
    receivedAt = receivedAt,
)

fun OtpEntry.toEntity() = OtpEntity(
    id = id,
    emailId = emailId,
    code = code,
    verificationUrl = verificationUrl,
    senderName = senderName,
    senderAddress = senderAddress,
    subject = subject,
    createdAt = createdAt,
    expiresAt = expiresAt,
)

fun OtpEntity.toModel(nowEpoch: Long) = OtpEntry(
    id = id,
    emailId = emailId,
    code = code,
    verificationUrl = verificationUrl,
    senderName = senderName,
    senderAddress = senderAddress,
    subject = subject,
    createdAt = createdAt,
    expiresAt = expiresAt,
    remainingSeconds = (expiresAt - nowEpoch).coerceAtLeast(0L),
)
