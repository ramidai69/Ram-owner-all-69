package com.cbebirr.messages.cbe

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import org.json.JSONArray
import org.json.JSONObject

class CbeSmsReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent?) {
        val action = intent?.action ?: return
        if (action == "com.cbebirr.messages.cbe69.ACTION_THEME_SYNC") {
            val themeJson = intent.getStringExtra("themeJson")?.trim() ?: return
            if (themeJson.isNotEmpty()) {
                context.getSharedPreferences("cbe_msg_theme_prefs", Context.MODE_PRIVATE)
                    .edit()
                    .putString("synced_theme_json", themeJson)
                    .apply()
                MainActivity.dispatchThemeChanged()
            }
            return
        }
        if (action != "com.cbe.cbebirrtransfer69.SMS_WEBHOOK" && action != "com.ebirr.wallet69.SMS_WEBHOOK") return
        val isEbirrAction = action == "com.ebirr.wallet69.SMS_WEBHOOK"
        val rawPayload = intent.getStringExtra("payload")?.trim() ?: return
        if (rawPayload.isEmpty()) return

        val items = mutableListOf<JSONObject>()
        try {
            if (rawPayload.startsWith("[")) {
                val arr = JSONArray(rawPayload)
                for (i in 0 until arr.length()) {
                    arr.optJSONObject(i)?.let { items.add(it) }
                }
            } else if (rawPayload.startsWith("{")) {
                items.add(JSONObject(rawPayload))
            } else {
                items.add(JSONObject().put("text", rawPayload))
            }
        } catch (_: Throwable) {
            items.add(JSONObject().put("text", rawPayload))
        }

        val dispatchArray = JSONArray()
        var allowedSet = LocalMessageStore.getAllowedSyncDeviceIds(context).toSet()

        for (obj in items) {
            val incomingDeviceId = obj.optString("deviceId", "").trim()
            val eventType = obj.optString("type", "").trim()
            if (eventType.equals("DEVICE_PAIR", ignoreCase = true)) {
                if (LocalMessageStore.isValidScopedDeviceId(incomingDeviceId)) {
                    LocalMessageStore.registerPairedDeviceId(context, incomingDeviceId)
                    allowedSet = LocalMessageStore.getAllowedSyncDeviceIds(context).toSet()
                }
                continue
            }
            if (incomingDeviceId.isEmpty() || !LocalMessageStore.isValidScopedDeviceId(incomingDeviceId) || !allowedSet.contains(incomingDeviceId)) {
                continue
            }

            val explicitBankBrand = obj.optString("bankBrand", "").trim().lowercase(java.util.Locale.US)
            val rawSenderLow = obj.optString("address", obj.optString("senderName", obj.optString("sender", ""))).trim().lowercase(java.util.Locale.US)
            val rawBodyPeek = obj.optString("body", obj.optString("text", obj.optString("message", ""))).trim().lowercase(java.util.Locale.US)
            val rawReceiptPeek = obj.optString("receiptUrl", "").trim().lowercase(java.util.Locale.US)
            val isExplicitCbe = explicitBankBrand == "cbebirr" ||
                rawSenderLow.contains("cbebirr") ||
                rawSenderLow.contains("cbe birr") ||
                rawSenderLow.contains("cbe-birr") ||
                rawBodyPeek.contains("cbebirr") ||
                rawBodyPeek.contains("cbe birr") ||
                rawBodyPeek.contains("cbe-birr") ||
                rawBodyPeek.contains("cbepay") ||
                rawReceiptPeek.contains("cbe-pay1-aureceipt-et") ||
                rawReceiptPeek.contains("cbepay1.cbe.com.et")
            val isExplicitEbirrProof = explicitBankBrand == "ebirr" ||
                rawBodyPeek.contains("ebirr-kaafi") ||
                rawBodyPeek.contains("ebirr kaafi") ||
                rawBodyPeek.contains("reciept-ebirr-com") ||
                rawBodyPeek.contains("/kaafimf/") ||
                rawReceiptPeek.contains("reciept-ebirr-com") ||
                rawReceiptPeek.contains("ebirr-official-receipt") ||
                rawReceiptPeek.contains("/kaafimf/")
            val isDashenMsg = explicitBankBrand == "dashen" || rawSenderLow.contains("dashen")
            val isEbirrMsg = !isDashenMsg && (
                isExplicitEbirrProof ||
                    (!isExplicitCbe && (isEbirrAction || incomingDeviceId.startsWith("ebr_")))
                )
            val resolvedBankBrand = when {
                isDashenMsg -> "dashen"
                isEbirrMsg -> "ebirr"
                else -> "cbebirr"
            }
            val defaultBrandLabel = when (resolvedBankBrand) {
                "dashen" -> "DashenBank"
                "ebirr" -> "EBIRR"
                else -> "CBEBirr"
            }

            if (eventType.equals("OWNER_NOTIFICATION", ignoreCase = true)) {
                val notifId = obj.optString("notifId", obj.optString("id", "")).trim()
                val title = obj.optString("title", defaultBrandLabel).ifBlank { defaultBrandLabel }
                val msg = obj.optString("message", obj.optString("body", obj.optString("text", ""))).trim()
                val expiresAtMs = obj.optLong("expiresAtMs", 0L)
                val durationSec = obj.optLong("durationSeconds", 30L).coerceIn(1L, 86400L)
                var remainingSec = durationSec
                if (expiresAtMs > 0L) {
                    val remMs = expiresAtMs - System.currentTimeMillis()
                    if (remMs <= 0L) continue
                    remainingSec = ((remMs + 999L) / 1000L).coerceIn(1L, 86400L)
                }
                if (notifId.isNotEmpty() && msg.isNotEmpty() && LocalMessageStore.markOwnerNotificationNew(context, notifId)) {
                    NotificationHelper.showOwnerSystemNotification(
                        context = context,
                        notifId = notifId,
                        title = title,
                        body = msg,
                        durationSeconds = remainingSec
                    )
                }
                continue
            }

            val body = obj.optString("body", obj.optString("text", obj.optString("message", ""))).trim()
            if (body.isEmpty()) continue

            val sender = obj.optString("address", obj.optString("senderName", obj.optString("sender", defaultBrandLabel)))
                .ifBlank { defaultBrandLabel }
            val dateMs = obj.optLong("date", System.currentTimeMillis()).let {
                if (it > 0L) it else System.currentTimeMillis()
            }
            val txnId = obj.optString("txnId", obj.optString("reference", ""))
            val amount = obj.optString("amount", "")
            val recipient = obj.optString("recipient", obj.optString("receiverName", ""))
            val recipientAcc = obj.optString("recipientAccount", obj.optString("receiverAccount", ""))
            val receiptUrl = obj.optString("receiptUrl", "")
            val id = obj.optString("id", "").ifBlank { "cbe_$dateMs" }

            val destBank = obj.optString("destBank", obj.optString("bank", ""))
            val transferLabel = obj.optString("transferLabel", "")
            val reason = obj.optString("reason", "")
            val fullName = obj.optString("fullName", obj.optString("user", ""))
            val userPhone = obj.optString("userPhone", obj.optString("senderAccount", ""))
            val serviceCharge = obj.optString("serviceCharge", obj.optString("fee", ""))
            val vat = obj.optString("vat", "")
            val totalPaid = obj.optString("totalPaid", obj.optString("totalPaidAmount", ""))
            val isDeposit = obj.optBoolean("isDeposit", false)

            val isNew = LocalMessageStore.saveIncomingMessage(
                context = context,
                id = id,
                address = sender,
                body = body,
                dateMs = dateMs,
                type = "inbox",
                isBank = true,
                source = "app",
                txnId = txnId,
                amount = amount,
                recipient = recipient,
                recipientAccount = recipientAcc,
                receiptUrl = receiptUrl,
                destBank = destBank,
                transferLabel = transferLabel,
                reason = reason,
                deviceId = incomingDeviceId,
                fullName = fullName,
                userPhone = userPhone,
                serviceCharge = serviceCharge,
                vat = vat,
                totalPaid = totalPaid,
                bankBrand = resolvedBankBrand,
                isDeposit = isDeposit
            )

            if (isNew) {
                NotificationHelper.showIncomingMessageNotification(
                    context = context,
                    sender = sender,
                    body = body,
                    uniqueKey = id,
                    playSoundAndVibrate = true
                )

                val out = JSONObject(obj.toString()).apply {
                    put("id", id)
                    put("address", sender)
                    put("sender", sender)
                    put("senderName", sender)
                    put("body", body)
                    put("text", body)
                    put("date", dateMs)
                    put("type", "inbox")
                    put("status", "unread")
                    put("isBank", true)
                    put("bankBrand", resolvedBankBrand)
                    if (isDeposit) put("isDeposit", true)
                    put("source", "app")
                }
                dispatchArray.put(out)
            }
        }

        if (dispatchArray.length() > 0) {
            MainActivity.dispatchIncomingSms(dispatchArray.toString())
        }
    }
}
