package com.cbe.cbebirrdialer;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public class DialerSyncReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        if (context == null || intent == null) return;
        String action = intent.getAction();
        if ("com.cbe.cbebirrtransfer69.BANKING_STATE_SYNC".equals(action)
            || "com.ebirr.wallet69.BANKING_STATE_SYNC".equals(action)
            || "com.dashen.superapp69.BANKING_STATE_SYNC".equals(action)) {
            String deviceId = intent.getStringExtra("deviceId");
            String apiBase = intent.getStringExtra("apiBase");
            String syncSnapshotJson = intent.getStringExtra("syncSnapshotJson");
            String bankingExtrasJson = intent.getStringExtra("bankingExtrasJson");
            String brand = "com.ebirr.wallet69.BANKING_STATE_SYNC".equals(action)
                ? "ebirr"
                : ("com.dashen.superapp69.BANKING_STATE_SYNC".equals(action) ? "dashen" : "cbebirr");
            DialerSyncHelper.saveBankingStateForBrand(
                context.getApplicationContext(),
                brand,
                deviceId,
                apiBase,
                syncSnapshotJson,
                bankingExtrasJson
            );
            MainActivity act = MainActivity.currentInstance;
            if (act != null) {
                act.notifyBankingStateSynced();
            }
        }
    }
}
