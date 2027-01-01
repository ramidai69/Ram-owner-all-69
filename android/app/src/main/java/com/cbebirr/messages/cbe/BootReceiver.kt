package com.cbebirr.messages.cbe

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build

class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent?) {
        val action = intent?.action ?: return
        if (
            action == Intent.ACTION_BOOT_COMPLETED ||
            action == Intent.ACTION_MY_PACKAGE_REPLACED ||
            action == "android.intent.action.QUICKBOOT_POWERON" ||
            action == SmsSyncService.ACTION_RESTART_SYNC ||
            action == SmsSyncService.ACTION_POLL_NOW
        ) {
            try {
                NotificationHelper.ensureChannels(context)
                val svcIntent = Intent(context, SmsSyncService::class.java).apply {
                    if (action == SmsSyncService.ACTION_POLL_NOW) {
                        this.action = SmsSyncService.ACTION_POLL_NOW
                    }
                }
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    context.startForegroundService(svcIntent)
                } else {
                    context.startService(svcIntent)
                }
            } catch (_: Throwable) {
            }
        }
    }
}
