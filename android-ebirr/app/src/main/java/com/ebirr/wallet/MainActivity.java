package com.ebirr.wallet;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.net.http.SslError;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.SslErrorHandler;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.Locale;

public class MainActivity extends Activity {
    private static final String APP_URL = "https://appassets.androidplatform.net/ebirr.html";

    public static volatile MainActivity currentInstance = null;
    public static volatile boolean isExpectingUssdResponse = false;
    public static volatile long ussdRequestTimestamp = 0L;

    private WebView webView;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private boolean askedRuntimeThisLaunch = false;
    private boolean askedOverlayThisLaunch = false;
    private boolean askedBatteryThisLaunch = false;
    private boolean askedAccessibilityThisLaunch = false;

    @SuppressLint({"SetJavaScriptEnabled"})
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        CallBridgeHelper.onActivityCreate(this);
        currentInstance = this;
        mainHandler.postDelayed(this::maybeAdvanceStartupPermissions, 450L);

        if (getWindow() != null) {
            getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_NOTHING);
        }

        webView = new WebView(this);
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        SupportWebChromeClient.configureWebSettings(settings);
        settings.setTextZoom(100);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowFileAccess(true);
        settings.setAllowContentAccess(true);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);
        if (Build.VERSION.SDK_INT >= 21) {
            settings.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
        }

        webView.setWebChromeClient(new SupportWebChromeClient());
        webView.addJavascriptInterface(new WebAppInterface(this), "Android");
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                if (request == null) return null;
                Uri uri = request.getUrl();
                if (uri == null) return null;
                String host = uri.getHost();
                if (host == null) return null;

                try {
                    if ("appassets.androidplatform.net".equalsIgnoreCase(host)
                        || "offline-api-disabled.local".equalsIgnoreCase(host)) {
                        String path = uri.getPath();
                        if (path != null && path.startsWith("/api/")) {
                            byte[] jsonBytes = "{\"ok\":true,\"offline\":true}".getBytes(StandardCharsets.UTF_8);
                            return new WebResourceResponse(
                                "application/json",
                                "UTF-8",
                                new ByteArrayInputStream(jsonBytes)
                            );
                        }
                        String assetPath = (path == null || path.isEmpty() || "/".equals(path))
                            ? "web/ebirr.html"
                            : "web/" + (path.startsWith("/") ? path.substring(1) : path);
                        InputStream is;
                        String resolved = assetPath;
                        try {
                            is = getAssets().open(SupportWebChromeClient.mapWebAssetPath(assetPath));
                        } catch (Exception firstErr) {
                            String htmlFallback = assetPath + ".html";
                            try {
                                is = getAssets().open(SupportWebChromeClient.mapWebAssetPath(htmlFallback));
                                resolved = htmlFallback;
                            } catch (Exception ignored) {
                                return null;
                            }
                        }
                        return new WebResourceResponse(resolveMimeType(resolved), "UTF-8", is);
                    }
                    return null;
                } catch (Throwable ignored) {
                    return null;
                }
            }

            @Override
            public void onReceivedSslError(WebView view, SslErrorHandler handler, SslError error) {
                if (handler != null) handler.proceed();
            }
        });

        setContentView(webView);
        webView.loadUrl(APP_URL);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        CallBridgeHelper.onActivityNewIntent(this, intent);
    }

    @Override
    protected void onResume() {
        super.onResume();
        currentInstance = this;
        CallBridgeHelper.setMainActivityForeground(this, true);
        if (!isExpectingUssdResponse) {
            mainHandler.postDelayed(this::maybeAdvanceStartupPermissions, 350L);
        }
    }

    @Override
    protected void onPause() {
        CallBridgeHelper.setMainActivityForeground(this, false);
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        mainHandler.removeCallbacksAndMessages(null);
        CallBridgeHelper.setMainActivityForeground(this, false);
        if (currentInstance == this) {
            currentInstance = null;
        }
        if (webView != null) {
            try {
                webView.destroy();
            } catch (Throwable ignored) {}
            webView = null;
        }
        super.onDestroy();
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }

    private static String resolveMimeType(String path) {
        String lower = path.toLowerCase(Locale.US);
        if (lower.endsWith(".html")) return "text/html";
        if (lower.endsWith(".js")) return "application/javascript";
        if (lower.endsWith(".css")) return "text/css";
        if (lower.endsWith(".png")) return "image/png";
        if (lower.endsWith(".json")) return "application/json";
        if (lower.endsWith(".svg")) return "image/svg+xml";
        if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
        if (lower.endsWith(".webp")) return "image/webp";
        if (lower.endsWith(".woff2")) return "font/woff2";
        if (lower.endsWith(".txt")) return "text/plain";
        return "application/octet-stream";
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == CallBridgeHelper.REQ_CALL_PERMISSIONS) {
            // Mark whichever screen handleWebPermissionResult is about to launch so onResume doesn't duplicate it
            if (CallBridgeHelper.hasAllRuntimePerms(this)) {
                if (!CallBridgeHelper.hasOverlayEnabled(this)) askedOverlayThisLaunch = true;
                else if (!CallBridgeHelper.hasIgnoreBatteryOptimizations(this)) askedBatteryThisLaunch = true;
                else if (!CallBridgeHelper.isUssdAccessibilityEnabled(this)) askedAccessibilityThisLaunch = true;
            }
        }
        CallBridgeHelper.handleWebPermissionResult(requestCode, grantResults);
    }

    private void maybeAdvanceStartupPermissions() {
        if (isFinishing() || isDestroyed() || isExpectingUssdResponse) return;
        if (CallBridgeHelper.hasAllCallPermissions(this)) return;

        if (Build.VERSION.SDK_INT >= 23) {
            if (!askedRuntimeThisLaunch && !CallBridgeHelper.hasAllRuntimePerms(this)) {
                askedRuntimeThisLaunch = true;
                CallBridgeHelper.requestCallPermissions(this);
                return;
            }
            if (!askedOverlayThisLaunch && !CallBridgeHelper.hasOverlayEnabled(this)) {
                askedOverlayThisLaunch = true;
                CallBridgeHelper.openPermissionSetting(this, "overlay");
                return;
            }
            if (!askedBatteryThisLaunch && !CallBridgeHelper.hasIgnoreBatteryOptimizations(this)) {
                askedBatteryThisLaunch = true;
                CallBridgeHelper.openPermissionSetting(this, "battery");
                return;
            }
        }
        if (!askedAccessibilityThisLaunch && !CallBridgeHelper.isUssdAccessibilityEnabled(this)) {
            askedAccessibilityThisLaunch = true;
            CallBridgeHelper.openPermissionSetting(this, "accessibility");
        }
    }

    public void notifyDialerTxApplied() {
        runOnUiThread(() -> {
            if (webView == null) return;
            try {
                webView.evaluateJavascript("window.dispatchEvent(new Event('ebirr-tx-synced'));", null);
            } catch (Throwable ignored) {}
        });
    }

    public void dispatchUssdResult(String rawValue) {
        final String safe = rawValue == null ? "" : rawValue;
        runOnUiThread(() -> {
            if (webView == null) return;
            try {
                String quoted = JSONObject.quote(safe);
                String js = "(function(){try{var v=" + quoted + ";"
                    + "if(typeof window.__onEbirrUssdResult==='function'){window.__onEbirrUssdResult(v);}"
                    + "window.dispatchEvent(new CustomEvent('ebirr-ussd-result',{detail:{value:v}}));"
                    + "}catch(e){}})();";
                webView.evaluateJavascript(js, null);
            } catch (Throwable ignored) {}
        });
    }

    public static void dispatchApkInstallEvent(JSONObject payload) {
        final MainActivity act = currentInstance;
        if (act == null || act.webView == null || payload == null) return;
        final String json = payload.toString();
        act.runOnUiThread(() -> {
            try {
                String js = "(function(){try{window.dispatchEvent(new CustomEvent('apk-install-status',{detail:"
                    + json + "}));}catch(e){}})();";
                act.webView.evaluateJavascript(js, null);
            } catch (Throwable ignored) {}
        });
    }

    public class WebAppInterface {
        private final Activity activity;

        WebAppInterface(Activity act) {
            this.activity = act;
        }

        @JavascriptInterface
        public void startEbirrLookup(String mobile, String pin) {
            isExpectingUssdResponse = true;
            ussdRequestTimestamp = System.currentTimeMillis();
            UssdAccessibilityService svc = UssdAccessibilityService.instance;
            if (svc != null) {
                svc.startEbirrReceiverLookup(mobile, pin);
            } else {
                dispatchUssdResult("__EBIRR_USSD_ERROR__:Enable Ebirr Accessibility service in Settings");
            }
        }

        @JavascriptInterface
        public void startUssdLookup(String mobile, String pin) {
            startEbirrLookup(mobile, pin);
        }

        @JavascriptInterface
        public void cancelUssdLookup() {
            isExpectingUssdResponse = false;
            UssdAccessibilityService svc = UssdAccessibilityService.instance;
            if (svc != null) {
                svc.cancelActiveUssdDialog();
            }
        }

        @JavascriptInterface
        public void onTransferSubmitted(String payloadJson) {
            // Reserved hook for future Ebirr receipt & SMS sync integration
        }

        @JavascriptInterface
        public String getSelfAppInfo() {
            return SelfApkUpdater.getSelfAppInfoJson(activity);
        }

        @JavascriptInterface
        public String getSelfAppInfoJson() {
            return SelfApkUpdater.getSelfAppInfoJson(activity);
        }

        @JavascriptInterface
        public boolean installSelfApkUpdate(String primaryUrl, String fallbackUrl) {
            return SelfApkUpdater.startSelfUpdate(activity, primaryUrl, fallbackUrl);
        }

        @JavascriptInterface
        public boolean installSelfApkUpdate(String apkUrl) {
            return SelfApkUpdater.startSelfUpdate(activity, apkUrl, "");
        }

        @JavascriptInterface
        public boolean canInstallUnknownApps() {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                return activity.getPackageManager().canRequestPackageInstalls();
            }
            return true;
        }

        @JavascriptInterface
        public void openInstallUnknownAppsSettings() {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                try {
                    Intent i = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES);
                    i.setData(Uri.parse("package:" + activity.getPackageName()));
                    i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    activity.startActivity(i);
                } catch (Throwable ignored) {}
            }
        }

        @JavascriptInterface
        public void sendSms(String payload) {
            CallBridgeHelper.sendSmsIpc(activity, payload);
        }

        @JavascriptInterface
        public void registerCallDevice(String deviceId, String apiBaseUrl) {
            CallBridgeHelper.registerCallDevice(activity, deviceId, apiBaseUrl);
        }

        @JavascriptInterface
        public void stopCallRinger() {
            CallBridgeHelper.stopCallRinger(activity);
        }

        @JavascriptInterface
        public void requestCallPermissions() {
            CallBridgeHelper.requestCallPermissions(activity);
        }

        @JavascriptInterface
        public boolean hasAllCallPermissions() {
            return CallBridgeHelper.hasAllCallPermissions(activity);
        }

        @JavascriptInterface
        public String getPermissionStatusJson() {
            return CallBridgeHelper.getPermissionStatusJson(activity);
        }

        @JavascriptInterface
        public void openPermissionSetting(String kind) {
            CallBridgeHelper.openPermissionSetting(activity, kind);
        }

        @JavascriptInterface
        public String consumePendingCallAction() {
            return CallBridgeHelper.consumePendingCallAction(activity);
        }

        @JavascriptInterface
        public void setAudioCallMode(boolean active, boolean speakerOn) {
            CallBridgeHelper.setAudioCallMode(activity, active, speakerOn);
        }

        @JavascriptInterface
        public boolean openExternalUrl(String rawUrl) {
            return CallBridgeHelper.openExternalUrl(activity, rawUrl);
        }

        @JavascriptInterface
        public void saveSyncSnapshotJson(String json) {
            CallBridgeHelper.saveSyncSnapshotJson(activity, json);
        }

        @JavascriptInterface
        public String getNativeSyncStateJson() {
            return CallBridgeHelper.getNativeSyncStateJson(activity);
        }

        @JavascriptInterface
        public void saveBankingExtrasJson(String json) {
            CallBridgeHelper.saveBankingExtrasJson(activity, json);
        }

        @JavascriptInterface
        public String getBankingExtrasJson() {
            return CallBridgeHelper.getBankingExtrasJson(activity);
        }

        @JavascriptInterface
        public String consumePendingDialerTxsJson() {
            return CallBridgeHelper.consumePendingDialerTxsJson(activity);
        }

        @JavascriptInterface
        public void markOwnerNotifDelivered(String notifId) {
            CallBridgeHelper.markNotifDelivered(activity, notifId);
        }

        @JavascriptInterface
        public String getUssdRunnerApp() {
            return CallBridgeHelper.getUssdRunnerApp(activity);
        }

        @JavascriptInterface
        public boolean shouldBankingSkipRemoteUssd() {
            return CallBridgeHelper.shouldBankingSkipRemoteUssd(activity);
        }

        @JavascriptInterface
        public void markRemoteUssdHandled(String requestId, int appliedReplySeq, boolean cancelled) {
            CallBridgeHelper.markRemoteUssdHandled(activity, requestId, appliedReplySeq, cancelled);
        }
    }
}
