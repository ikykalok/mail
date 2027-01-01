package com.ikykalok.mail.notifications

import android.content.BroadcastReceiver
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.widget.Toast
import androidx.core.app.NotificationManagerCompat

class CopyOtpReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val otp = intent.getStringExtra(EXTRA_OTP) ?: return
        val notifId = intent.getIntExtra(EXTRA_NOTIF_ID, -1)

        val clipboard = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
        clipboard.setPrimaryClip(ClipData.newPlainText("My Mail OTP", otp))

        Toast.makeText(context, "Copied OTP $otp", Toast.LENGTH_SHORT).show()
        if (notifId != -1) {
            NotificationManagerCompat.from(context).cancel(notifId)
        }
    }

    companion object {
        const val EXTRA_OTP = "extra_otp"
        const val EXTRA_NOTIF_ID = "extra_notif_id"
    }
}
