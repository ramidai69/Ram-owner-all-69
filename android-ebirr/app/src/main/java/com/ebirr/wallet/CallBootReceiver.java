package com.ebirr.wallet;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public class CallBootReceiver extends BroadcastReceiver {
    public static final String ACTION_RESTART_CALL_SYNC = "com.ebirr.wallet69.RESTART_CALL_SYNC";

    @Override
    public void onReceive(Context context, Intent intent) {
        if (context == null) return;
        CallBridgeHelper.startCallServiceIfReady(context.getApplicationContext());
    }
}
