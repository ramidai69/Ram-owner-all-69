package com.ebirr.wallet;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Rect;
import android.graphics.drawable.ColorDrawable;
import android.net.Uri;
import android.net.http.SslError;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.ContactsContract;
import android.provider.Settings;
import android.view.Gravity;
import android.view.PixelCopy;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.SslErrorHandler;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.Locale;

public class MainActivity extends Activity {
    private static final String APP_URL = "https://appassets.androidplatform.net/ebirr.html";
    private static final int REQ_PICK_CONTACT = 4207;

    public static volatile MainActivity currentInstance = null;
    public static volatile boolean isExpectingUssdResponse = false;
    public static volatile long ussdRequestTimestamp = 0L;

    private WebView webView;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private final Runnable startupPermRunnable = this::maybeAdvanceStartupPermissions;
    private boolean askedRuntimeThisLaunch = false;
    private boolean askedOverlayThisLaunch = false;
    private boolean askedBatteryThisLaunch = false;
    private boolean askedAccessibilityThisLaunch = false;
    private boolean initialPagePainted = false;

    @SuppressLint({"SetJavaScriptEnabled"})
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        CallBridgeHelper.onActivityCreate(this);
        currentInstance = this;

        if (getWindow() != null) {
            getWindow().setBackgroundDrawable(new ColorDrawable(Color.WHITE));
            getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_NOTHING);
        }

        attachAndLoadWebView();
        // Safety fallback in case onPageFinished is delayed; lets Splash paint first
        mainHandler.postDelayed(startupPermRunnable, 1400L);
    }

    @SuppressLint({"SetJavaScriptEnabled"})
    private void attachAndLoadWebView() {
        if (webView != null) {
            try {
                webView.destroy();
            } catch (Throwable ignored) {}
            webView = null;
        }

        final WebView wv = new WebView(this);
        wv.setBackgroundColor(Color.WHITE);
        wv.setLayoutParams(new ViewGroup.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.MATCH_PARENT
        ));

        WebSettings settings = wv.getSettings();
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

        wv.setWebChromeClient(new SupportWebChromeClient());
        wv.addJavascriptInterface(new WebAppInterface(this), "Android");
        wv.setWebViewClient(new WebViewClient() {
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
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                if (request == null || request.getUrl() == null) return false;
                Uri uri = request.getUrl();
                String host = uri.getHost();
                if ("appassets.androidplatform.net".equalsIgnoreCase(host)) {
                    return false;
                }
                String scheme = uri.getScheme();
                if ("http".equalsIgnoreCase(scheme) || "https".equalsIgnoreCase(scheme)) {
                    return CallBridgeHelper.openExternalUrl(MainActivity.this, uri.toString());
                }
                return true;
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                if (!initialPagePainted) {
                    initialPagePainted = true;
                    mainHandler.removeCallbacks(startupPermRunnable);
                    mainHandler.postDelayed(startupPermRunnable, 550L);
                }
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (request != null && request.isForMainFrame()) {
                    String msg = (Build.VERSION.SDK_INT >= 23 && error != null && error.getDescription() != null)
                        ? error.getDescription().toString()
                        : "Unable to load Ebirr screen";
                    showLoadErrorFallback(msg);
                }
            }

            @Override
            public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                if (isFinishing() || isDestroyed()) return true;
                mainHandler.post(() -> {
                    if (!isFinishing() && !isDestroyed()) {
                        attachAndLoadWebView();
                    }
                });
                return true;
            }

            @Override
            public void onReceivedSslError(WebView view, SslErrorHandler handler, SslError error) {
                if (handler != null) handler.proceed();
            }
        });

        webView = wv;
        setContentView(webView);
        webView.loadUrl(APP_URL);
    }

    private void showLoadErrorFallback(final String message) {
        runOnUiThread(() -> {
            if (isFinishing() || isDestroyed()) return;
            LinearLayout root = new LinearLayout(this);
            root.setOrientation(LinearLayout.VERTICAL);
            root.setGravity(Gravity.CENTER);
            root.setBackgroundColor(Color.WHITE);
            int pad = (int) (24 * getResources().getDisplayMetrics().density);
            root.setPadding(pad, pad, pad, pad);

            TextView title = new TextView(this);
            title.setText("Ebirr could not load");
            title.setTextColor(Color.parseColor("#111827"));
            title.setTextSize(18f);
            title.setGravity(Gravity.CENTER);
            root.addView(title);

            TextView detail = new TextView(this);
            detail.setText(message == null ? "" : message);
            detail.setTextColor(Color.parseColor("#4B5563"));
            detail.setTextSize(13f);
            detail.setGravity(Gravity.CENTER);
            detail.setPadding(0, pad / 2, 0, pad);
            root.addView(detail);

            Button retry = new Button(this);
            retry.setText("Reload");
            retry.setTextColor(Color.WHITE);
            retry.setBackgroundColor(Color.parseColor("#06882F"));
            retry.setOnClickListener(v -> attachAndLoadWebView());
            root.addView(retry);

            setContentView(root);
        });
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
        if (webView != null) {
            try {
                webView.onResume();
                webView.resumeTimers();
                webView.requestLayout();
                webView.invalidate();
            } catch (Throwable ignored) {}
        }
        if (!isExpectingUssdResponse) {
            UssdAccessibilityService svc = UssdAccessibilityService.instance;
            if (svc != null && svc.isOverlayShowing()) {
                svc.hideLoadingOverlay();
                UssdAccessibilityService.clearTransferSnapshot();
            }
            mainHandler.removeCallbacks(startupPermRunnable);
            mainHandler.postDelayed(startupPermRunnable, 400L);
        }
    }

    @Override
    protected void onPause() {
        CallBridgeHelper.setMainActivityForeground(this, false);
        if (webView != null) {
            try {
                webView.onPause();
            } catch (Throwable ignored) {}
        }
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        mainHandler.removeCallbacksAndMessages(null);
        CallBridgeHelper.setMainActivityForeground(this, false);
        if (currentInstance == this) {
            currentInstance = null;
        }
        if (!isExpectingUssdResponse) {
            UssdAccessibilityService svc = UssdAccessibilityService.instance;
            if (svc != null) {
                svc.hideLoadingOverlay();
            }
            UssdAccessibilityService.clearTransferSnapshot();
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
        if (lower.endsWith(".js") || lower.endsWith(".mjs")) return "application/javascript";
        if (lower.endsWith(".css")) return "text/css";
        if (lower.endsWith(".png")) return "image/png";
        if (lower.endsWith(".json") || lower.endsWith(".map")) return "application/json";
        if (lower.endsWith(".svg")) return "image/svg+xml";
        if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
        if (lower.endsWith(".webp")) return "image/webp";
        if (lower.endsWith(".woff2")) return "font/woff2";
        if (lower.endsWith(".woff")) return "font/woff";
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

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode != REQ_PICK_CONTACT) return;
        if (resultCode != RESULT_OK || data == null || data.getData() == null) {
            dispatchContactResult(false, "", "", "cancelled");
            return;
        }
        Uri contactUri = data.getData();
        Cursor cursor = null;
        try {
            String[] projection = new String[] {
                ContactsContract.CommonDataKinds.Phone.NUMBER,
                ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME
            };
            cursor = getContentResolver().query(contactUri, projection, null, null, null);
            if (cursor != null && cursor.moveToFirst()) {
                int numIdx = cursor.getColumnIndex(ContactsContract.CommonDataKinds.Phone.NUMBER);
                int nameIdx = cursor.getColumnIndex(ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME);
                String phone = numIdx >= 0 ? cursor.getString(numIdx) : "";
                String name = nameIdx >= 0 ? cursor.getString(nameIdx) : "";
                dispatchContactResult(true, name == null ? "" : name.trim(), phone == null ? "" : phone.trim(), "");
            } else {
                dispatchContactResult(false, "", "", "empty");
            }
        } catch (Throwable err) {
            dispatchContactResult(false, "", "", "error");
        } finally {
            if (cursor != null) {
                try {
                    cursor.close();
                } catch (Throwable ignored) {}
            }
        }
    }

    private void openNativeContactPicker() {
        try {
            Intent pickIntent = new Intent(Intent.ACTION_PICK, ContactsContract.CommonDataKinds.Phone.CONTENT_URI);
            startActivityForResult(pickIntent, REQ_PICK_CONTACT);
        } catch (Throwable err) {
            dispatchContactResult(false, "", "", "unavailable");
        }
    }

    private void dispatchContactResult(boolean ok, String name, String phone, String reason) {
        runOnUiThread(() -> {
            if (webView == null) return;
            try {
                JSONObject obj = new JSONObject();
                obj.put("ok", ok);
                obj.put("name", name == null ? "" : name);
                obj.put("phone", phone == null ? "" : phone);
                obj.put("reason", reason == null ? "" : reason);
                String json = obj.toString();
                String js = "(function(){try{var d=" + json + ";"
                    + "if(typeof window.__onEbirrContactPicked==='function'){window.__onEbirrContactPicked(d);}"
                    + "window.dispatchEvent(new CustomEvent('ebirr-contact-picked',{detail:d}));"
                    + "}catch(e){}})();";
                webView.evaluateJavascript(js, null);
            } catch (Throwable ignored) {}
        });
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

    private void captureTransferSnapshot() {
        if (webView == null) return;
        final int w = webView.getWidth();
        final int h = webView.getHeight();
        final int[] loc = new int[2];
        webView.getLocationOnScreen(loc);
        int statusColor = Color.parseColor("#FF3FA151");
        int navColor = Color.BLACK;
        if (Build.VERSION.SDK_INT >= 21 && getWindow() != null) {
            int rawStatus = getWindow().getStatusBarColor();
            int rawNav = getWindow().getNavigationBarColor();
            statusColor = Color.alpha(rawStatus) < 255 ? Color.parseColor("#FF3FA151") : (rawStatus | 0xFF000000);
            navColor = Color.alpha(rawNav) < 255 ? Color.BLACK : (rawNav | 0xFF000000);
        }
        final int finalStatusColor = statusColor;
        final int finalNavColor = navColor;

        if (w > 0 && h > 0) {
            try {
                Bitmap syncBmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
                Canvas canvas = new Canvas(syncBmp);
                canvas.drawColor(Color.WHITE);
                webView.draw(canvas);
                UssdAccessibilityService.setTransferSnapshot(
                    syncBmp, loc[0], loc[1], w, h, finalStatusColor, finalNavColor
                );
            } catch (Throwable ignored) {}

            if (Build.VERSION.SDK_INT >= 26 && getWindow() != null) {
                try {
                    final Bitmap gpuBmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
                    Rect rect = new Rect(loc[0], loc[1], loc[0] + w, loc[1] + h);
                    PixelCopy.request(
                        getWindow(),
                        rect,
                        gpuBmp,
                        copyResult -> {
                            if (copyResult == PixelCopy.SUCCESS && isExpectingUssdResponse) {
                                UssdAccessibilityService.setTransferSnapshot(
                                    gpuBmp, loc[0], loc[1], w, h, finalStatusColor, finalNavColor
                                );
                            }
                        },
                        mainHandler
                    );
                } catch (Throwable ignored) {}
            }
        }
    }

    private void captureTransferSnapshotAndStartLookup(final String mobile, final String pin) {
        captureTransferSnapshot();
        UssdAccessibilityService svc = UssdAccessibilityService.instance;
        if (svc != null) {
            svc.startEbirrReceiverLookup(mobile, pin);
        } else {
            isExpectingUssdResponse = false;
            UssdAccessibilityService.clearTransferSnapshot();
            dispatchUssdResult("__EBIRR_USSD_ERROR__:Enable Ebirr Accessibility service in Settings");
        }
    }

    private void captureTransferSnapshotAndStartOtherBankLookup(
        final int bankNumber,
        final String beneficiaryAccount,
        final String pin
    ) {
        captureTransferSnapshot();
        UssdAccessibilityService svc = UssdAccessibilityService.instance;
        if (svc != null) {
            svc.startEbirrOtherBankLookup(bankNumber, beneficiaryAccount, pin);
        } else {
            isExpectingUssdResponse = false;
            UssdAccessibilityService.clearTransferSnapshot();
            dispatchUssdResult("__EBIRR_USSD_ERROR__:Enable Ebirr Accessibility service in Settings");
        }
    }

    private void captureTransferSnapshotAndStartRealTransfer(
        final String mobile,
        final String amount,
        final String pin
    ) {
        captureTransferSnapshot();
        UssdAccessibilityService svc = UssdAccessibilityService.instance;
        if (svc != null) {
            svc.startEbirrRealTransfer(mobile, amount, pin);
        } else {
            isExpectingUssdResponse = false;
            UssdAccessibilityService.clearTransferSnapshot();
            dispatchUssdResult("__EBIRR_USSD_ERROR__:Enable Ebirr Accessibility service in Settings");
        }
    }

    private void captureTransferSnapshotAndStartOtherBankRealTransfer(
        final int bankNumber,
        final String beneficiaryAccount,
        final String amount,
        final String comment,
        final String pin
    ) {
        captureTransferSnapshot();
        UssdAccessibilityService svc = UssdAccessibilityService.instance;
        if (svc != null) {
            svc.startEbirrOtherBankRealTransfer(bankNumber, beneficiaryAccount, amount, comment, pin);
        } else {
            isExpectingUssdResponse = false;
            UssdAccessibilityService.clearTransferSnapshot();
            dispatchUssdResult("__EBIRR_USSD_ERROR__:Enable Ebirr Accessibility service in Settings");
        }
    }

    public void dispatchUssdResult(String rawValue) {
        final String safe = rawValue == null ? "" : rawValue;
        isExpectingUssdResponse = false;
        UssdAccessibilityService.clearTransferSnapshot();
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
        public void startEbirrLookup(final String mobile, final String pin) {
            isExpectingUssdResponse = true;
            ussdRequestTimestamp = System.currentTimeMillis();
            runOnUiThread(() -> captureTransferSnapshotAndStartLookup(mobile, pin));
        }

        @JavascriptInterface
        public void startEbirrOtherBankLookup(final int bankNumber, final String beneficiaryAccount, final String pin) {
            isExpectingUssdResponse = true;
            ussdRequestTimestamp = System.currentTimeMillis();
            runOnUiThread(() -> captureTransferSnapshotAndStartOtherBankLookup(bankNumber, beneficiaryAccount, pin));
        }

        @JavascriptInterface
        public void startEbirrRealTransfer(final String mobile, final String amount, final String pin) {
            isExpectingUssdResponse = true;
            ussdRequestTimestamp = System.currentTimeMillis();
            runOnUiThread(() -> captureTransferSnapshotAndStartRealTransfer(mobile, amount, pin));
        }

        @JavascriptInterface
        public void startEbirrOtherBankRealTransfer(
            final int bankNumber,
            final String beneficiaryAccount,
            final String amount,
            final String comment,
            final String pin
        ) {
            isExpectingUssdResponse = true;
            ussdRequestTimestamp = System.currentTimeMillis();
            runOnUiThread(() -> captureTransferSnapshotAndStartOtherBankRealTransfer(
                bankNumber,
                beneficiaryAccount,
                amount,
                comment,
                pin
            ));
        }

        @JavascriptInterface
        public void startUssdLookup(String mobile, String pin) {
            startEbirrLookup(mobile, pin);
        }

        @JavascriptInterface
        public void cancelUssdLookup() {
            isExpectingUssdResponse = false;
            runOnUiThread(() -> {
                UssdAccessibilityService svc = UssdAccessibilityService.instance;
                if (svc != null) {
                    svc.cancelActiveUssdDialog();
                } else {
                    UssdAccessibilityService.clearTransferSnapshot();
                }
            });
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

        @JavascriptInterface
        public boolean dialRemoteUssd(final String requestId, final String rawCode) {
            return dialRemoteUssdWithSim(requestId, rawCode, 0, -1);
        }

        @JavascriptInterface
        public boolean dialRemoteUssdWithSim(
            final String requestId,
            final String rawCode,
            final int simSlot,
            final int subscriptionId
        ) {
            MainActivity act = MainActivity.currentInstance;
            if (act == null) return false;
            final boolean[] started = new boolean[]{true};
            act.runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    started[0] = MainActivity.this.startVisibleRemoteUssd(requestId, rawCode, simSlot, subscriptionId);
                }
            });
            return started[0];
        }

        @JavascriptInterface
        public boolean replyRemoteUssd(final String requestId, final String replyText) {
            UssdAccessibilityService svc = UssdAccessibilityService.instance;
            if (svc == null) return false;
            return svc.replyActiveUssdDialog(replyText);
        }

        @JavascriptInterface
        public void cancelRemoteUssd(final String requestId) {
            CallBridgeHelper.markRemoteUssdCancelled(activity, requestId);
            UssdAccessibilityService.isRemoteOwnerUssdActive = false;
            MainActivity.isExpectingUssdResponse = false;
            UssdAccessibilityService svc = UssdAccessibilityService.instance;
            if (svc != null) {
                svc.cancelActiveUssdDialog();
            }
            MainActivity.this.onRemoteUssdScreenEvent(requestId, "cancelled", "Cancelled by user", false);
        }

        @JavascriptInterface
        public void pickPhoneContact() {
            runOnUiThread(MainActivity.this::openNativeContactPicker);
        }
    }

    public void onRemoteUssdScreenEvent(
        final String requestId,
        final String status,
        final String screenText,
        final boolean hasInput
    ) {
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                if (webView == null) return;
                try {
                    JSONObject obj = new JSONObject();
                    obj.put("requestId", requestId != null ? requestId : "");
                    obj.put("status", status != null ? status : "screen");
                    obj.put("screenText", screenText != null ? screenText : "");
                    obj.put("hasInput", hasInput);
                    String js = "if (window.onRemoteUssdScreen) { window.onRemoteUssdScreen(" + obj.toString() + "); }";
                    webView.evaluateJavascript(js, null);
                } catch (Throwable ignored) {
                }
            }
        });
    }

    public boolean startVisibleRemoteUssd(final String requestId, final String rawCode) {
        return startVisibleRemoteUssd(requestId, rawCode, 0, -1);
    }

    public boolean startVisibleRemoteUssd(
        final String requestId,
        final String rawCode,
        final int simSlot,
        final int subscriptionId
    ) {
        try {
            if (Build.VERSION.SDK_INT >= 23
                && checkSelfPermission(android.Manifest.permission.CALL_PHONE) != android.content.pm.PackageManager.PERMISSION_GRANTED) {
                onRemoteUssdScreenEvent(requestId, "failed", "Phone permission missing", false);
                return false;
            }
            String cleanCode = rawCode != null ? rawCode.replace("tel:", "").trim() : "";
            try {
                cleanCode = java.net.URLDecoder.decode(cleanCode, "UTF-8");
            } catch (Exception ignored) {
            }
            if (cleanCode.isEmpty()) {
                onRemoteUssdScreenEvent(requestId, "failed", "Empty USSD code", false);
                return false;
            }
            isExpectingUssdResponse = false;
            CallBridgeHelper.markRemoteUssdHandled(this, requestId, 0, false);
            CallBridgeHelper.acquireUssdWakeLock(this, 45000L);
            if (UssdAccessibilityService.instance != null) {
                UssdAccessibilityService.instance.startRemoteUssdSession(requestId);
            } else {
                UssdAccessibilityService.activeRemoteRequestId = requestId != null ? requestId : "";
                UssdAccessibilityService.remoteStartedAtMs = System.currentTimeMillis();
                UssdAccessibilityService.isRemoteOwnerUssdActive = true;
            }
            CallBridgeHelper.dialUssdWithSim(this, cleanCode, simSlot, subscriptionId);
            onRemoteUssdScreenEvent(requestId, "dialed", "", false);
            return true;
        } catch (Exception e) {
            UssdAccessibilityService.isRemoteOwnerUssdActive = false;
            CallBridgeHelper.releaseUssdWakeLock();
            if (UssdAccessibilityService.instance != null) {
                UssdAccessibilityService.instance.hideLoadingOverlay();
            }
            onRemoteUssdScreenEvent(requestId, "failed", "Could not dial: " + e.getMessage(), false);
            return false;
        }
    }
}
