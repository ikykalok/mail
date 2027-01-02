package com.ikykalok.mail.notifications

import android.content.Context
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.NetworkType
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import com.ikykalok.mail.data.AppDatabase
import com.ikykalok.mail.data.MailApiClient
import com.ikykalok.mail.data.SecurePrefs
import com.ikykalok.mail.data.toEntity
import com.ikykalok.mail.rust.RustCoreBridge
import java.util.concurrent.TimeUnit

class MailSyncWorker(
    appContext: Context,
    params: WorkerParameters,
) : CoroutineWorker(appContext, params) {

    override suspend fun doWork(): Result {
        val prefs = SecurePrefs(applicationContext)
        val token = prefs.authToken ?: return Result.success()
        val api = MailApiClient { token }

        return runCatching {
            // Silently refresh all saved accounts on this device
            val allTokens = prefs.getAllTokens()
            if (allTokens.isNotEmpty()) {
                runCatching { api.batchHeartbeat(allTokens) }
            }

            val res = api.listEmails(folder = "inbox", filter = "all")
            val dao = AppDatabase.get(applicationContext).mailDao()
            dao.upsertEmails(res.emails.map { it.toEntity() })

            val lastNotified = prefs.lastNotifiedEpoch
            var newest = lastNotified
            for (email in res.emails) {
                if (!email.isRead && email.receivedAt > lastNotified) {
                    val otp = email.otpCode ?: RustCoreBridge.extractOtp(
                        email.subject,
                        email.snippet,
                        null,
                    ).otpCode
                    NotificationHelper.showMailNotification(
                        context = applicationContext,
                        emailId = email.id,
                        senderName = email.fromName,
                        subject = email.subject,
                        otpCode = otp,
                    )
                    if (email.receivedAt > newest) {
                        newest = email.receivedAt
                    }
                }
            }
            if (newest > lastNotified) {
                prefs.lastNotifiedEpoch = newest
            }
            Result.success()
        }.getOrElse {
            Result.retry()
        }
    }

    companion object {
        private const val WORK_NAME = "my_mail_background_sync"

        fun schedule(context: Context) {
            val constraints = Constraints.Builder()
                .setRequiredNetworkType(NetworkType.CONNECTED)
                .build()
            val req = PeriodicWorkRequestBuilder<MailSyncWorker>(15, TimeUnit.MINUTES)
                .setConstraints(constraints)
                .build()
            WorkManager.getInstance(context).enqueueUniquePeriodicWork(
                WORK_NAME,
                ExistingPeriodicWorkPolicy.KEEP,
                req,
            )
        }
    }
}
