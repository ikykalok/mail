package com.ikykalok.mail

import android.app.Application
import com.ikykalok.mail.notifications.NotificationHelper

class MyMailApp : Application() {
    override fun onCreate() {
        super.onCreate()
        NotificationHelper.ensureChannel(this)
    }
}
