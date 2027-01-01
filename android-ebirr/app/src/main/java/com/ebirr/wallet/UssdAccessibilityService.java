package com.ebirr.wallet;

import android.Manifest;
import android.accessibilityservice.AccessibilityService;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.res.ColorStateList;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.view.accessibility.AccessibilityEvent;
import android.view.accessibility.AccessibilityNodeInfo;
import android.view.accessibility.AccessibilityWindowInfo;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ProgressBar;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Silent Ebirr (*602#) Send Money receiver-name lookup Accessibility Service.
 * Uses the same proven TYPE_ACCESSIBILITY_OVERLAY snapshot + FLAG_NOT_FOCUSABLE (776)
 * + 1m long-press cancel + robust telecom root/recheck architecture as CBEBirr.
 *
 * Navigates: *602# -> 1 (Ebirr Kaafi) -> <PIN> -> 2 (Send Money) -> <Mobile> -> 1 (probe)
 * Reads receiver name from confirmation dialog, immediately cancels (Cancel / 2) so ZERO Birr is sent.
 */
public class UssdAccessibilityService extends AccessibilityService {
    public static volatile UssdAccessibilityService instance = null;
    public static volatile boolean isRemoteOwnerUssdActive = false;
    public static volatile String activeRemoteRequestId = "";
    public static volatile long remoteStartedAtMs = 0L;

    private static final String EBIRR_USSD_DIAL_CODE = "*602#";
    private static final String PROBE_AMOUNT_P2P = "1";
    private static final String PROBE_AMOUNT_BANK = "5";
    private static final String PROBE_COMMENT_BANK = "ok";
    private static final long LOOKUP_TIMEOUT_MS = 40_000L;
    private static final long BANK_LOOKUP_TIMEOUT_MS = 55_000L;
    private static final long STEP_RETRY_MS = 2_400L;
    private static final long RECHECK_INTERVAL_MS = 550L;
    private static final long MIN_CAPTURE_INTERVAL_MS = 180L;
    private static final long CANCEL_LONG_PRESS_MS = 60_000L;
    private static final int MAX_BANK_PAGE_HOPS = 12;

    private static final int MODE_P2P = 0;
    private static final int MODE_OTHER_BANK = 1;

    private static final int EBIRR_GREEN = Color.parseColor("#FF3FA151");
    // FLAG_NOT_FOCUSABLE (8) | FLAG_LAYOUT_IN_SCREEN (256) | FLAG_LAYOUT_NO_LIMITS (512) = 776
    private static final int OVERLAY_WINDOW_FLAGS = 776;

    private static final int STAGE_IDLE = 0;
    private static final int STAGE_SERVICE = 1;
    private static final int STAGE_PIN = 2;
    private static final int STAGE_MAIN_MENU = 3;
    private static final int STAGE_MOBILE = 4;
    private static final int STAGE_AMOUNT = 5;
    private static final int STAGE_CONFIRM_CANCELLING = 6;
    private static final int STAGE_KAAFIMF_MENU = 7;
    private static final int STAGE_BANK_LIST = 8;
    private static final int STAGE_BENEFICIARY_ACCOUNT = 9;
    private static final int STAGE_COMMENT = 10;

    private static final String[] SEND_BUTTON_LABELS = new String[]{
        "Send", "SEND", "Reply", "REPLY", "OK", "Ok", "Submit", "Confirm", "ላክ", "እሺ"
    };
    private static final String[] CANCEL_BUTTON_LABELS = new String[]{
        "Cancel", "CANCEL", "No", "NO", "Dismiss", "Close", "ይቅር", "ዝጋ"
    };
    private static final String[] DISMISS_ALERT_LABELS = new String[]{
        "OK", "Ok", "ok", "Cancel", "CANCEL", "Dismiss", "Close", "No", "እሺ", "ይቅር", "ዝጋ"
    };
    private static final String[] OK_ONLY_LABELS = new String[]{
        "OK", "Ok", "ok", "Dismiss", "Close", "እሺ", "ዝጋ"
    };

    // Matches both P2P and Other Bank confirmations:
    // "Are you sure to transfer ETB1 to Abdu Sirag Seid(251965848508, reward: (3 )) ?"
    // "Are you sure you want to transfer ETB5 to MR AYIMEN NIGATU YIMAM(1000829453154) ?"
    private static final Pattern CONFIRM_NAME_PATTERN = Pattern.compile(
        "(?is)are\\s+you\\s+sure\\s+(?:you\\s+want\\s+)?to\\s+transfer\\s+(?:ETB|Birr|Br\\.?)?\\s*[0-9.,]+\\s+to\\s+(.+?)\\s*(?:\\(|,\\s*charges|\\?)"
    );

    // Real P2P success popup:
    // "<-EBIRR-KAAFI- >\n Transfer-Id: 803042027002, You have successfully transferred ETB1 to Abdu Sirag Seid(965848508) at 28/12/26 17:48:26, Your Balance is ETB7.94."
    private static final Pattern P2P_SUCCESS_PATTERN = Pattern.compile(
        "(?is)transfer[\\s\\-]*id\\s*:\\s*(\\d+).*?transferred\\s+(?:ETB|Birr|Br\\.?)?\\s*([0-9.,]+)\\s+to\\s+(.+?)\\s*\\(([^)]*)\\)\\s+at\\s+(\\d{2}/\\d{2}/\\d{2}\\s+\\d{2}:\\d{2}:\\d{2}).*?balance\\s+is\\s+(?:ETB|Birr|Br\\.?)?\\s*([0-9.,]+)"
    );

    // Real Other Bank success popup:
    // "<-EBIRR-KAAFI- > Transfer ID: 803042010954, You have successfully transferred ETB5 Charges: ETB0.02 with VAT: ETB0.00 to bank account No: 1000829453154 ( ), your balance is ETB8.95"
    private static final Pattern BANK_SUCCESS_PATTERN = Pattern.compile(
        "(?is)transfer[\\s\\-]*id\\s*:\\s*(\\d+).*?transferred\\s+(?:ETB|Birr|Br\\.?)?\\s*([0-9.,]+)(?:\\s+charges\\s*:\\s*(?:ETB|Birr|Br\\.?)?\\s*([0-9.,]+))?(?:\\s+with\\s+vat\\s*:\\s*(?:ETB|Birr|Br\\.?)?\\s*([0-9.,]+))?\\s+to\\s+bank\\s+account\\s+no\\s*:\\s*(\\S+)(?:\\s*\\(([^)]*)\\))?.*?balance\\s+is\\s+(?:ETB|Birr|Br\\.?)?\\s*([0-9.,]+)"
    );

    private static volatile Bitmap pendingSnapshotBitmap = null;
    private static volatile int pendingSnapLeft = 0;
    private static volatile int pendingSnapTop = 0;
    private static volatile int pendingSnapWidth = 0;
    private static volatile int pendingSnapHeight = 0;
    private static volatile int pendingStatusBarColor = EBIRR_GREEN;
    private static volatile int pendingNavBarColor = Color.BLACK;

    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private volatile boolean lookupActive = false;
    private volatile boolean sawUssdDialog = false;
    private volatile boolean replyPending = false;
    private volatile long replyPendingAtMs = 0L;
    private volatile long lastCapturedTime = 0L;
    private volatile int activeStage = STAGE_IDLE;
    private volatile int lookupMode = MODE_P2P;
    private volatile boolean executeRealTransfer = false;
    private volatile boolean confirmYesSent = false;
    private volatile String transferAmount = "";
    private volatile String transferComment = "";
    private volatile String lastConfirmedName = "";
    private volatile int targetBankNumber = 0;
    private volatile int beneficiaryAttempts = 0;
    private volatile int bankPageAttempts = 0;
    private volatile String targetMobile = "";
    private volatile String activePin = "";
    private volatile int pinAttempts = 0;
    private volatile String lastActionSig = "";
    private volatile long lastActionAtMs = 0L;
    private volatile long lookupStartedAtMs = 0L;
    private volatile boolean waitingDismissAfterResult = false;
    private volatile String pendingResultPayload = "";

    private WindowManager overlayWindowManager = null;
    private View overlayView = null;
    private ImageView snapshotImageView = null;
    private boolean overlayIsTransferSnapshotMode = false;

    private volatile long lastTelecomEventAtMs = 0L;
    private volatile long lastRemoteSentTime = 0L;
    private volatile String lastRemoteScreenText = "";
    private volatile String lastTelecomBaseText = "";
    private volatile String lastAppendedNotifText = "";
    private final List<String> remoteNotifLines = new ArrayList<>();
    private volatile boolean sawRemoteDialog = false;
    private volatile boolean waitingPostCloseNotifications = false;
    private volatile long remotePostCloseWindowUntilMs = 0L;

    private final Runnable delayedFinishRemoteUssdRunnable = new Runnable() {
        @Override
        public void run() {
            finishRemoteUssdNow("Completed");
        }
    };

    private final Runnable remoteWatchdogRunnable = new Runnable() {
        @Override
        public void run() {
            if (!isRemoteOwnerUssdActive) {
                return;
            }
            long now = System.currentTimeMillis();
            if (now - remoteStartedAtMs > 120000L) {
                finishRemoteUssdNow("Timed out");
                return;
            }
            if (waitingPostCloseNotifications) {
                captureRemoteUssdScreenIfPresent(null);
                if (waitingPostCloseNotifications && now >= remotePostCloseWindowUntilMs) {
                    finishRemoteUssdNow("Completed");
                    return;
                }
                mainHandler.postDelayed(this, 600L);
                return;
            }
            boolean hasVisibleTelecom = captureRemoteUssdScreenIfPresent(null);
            if (!hasVisibleTelecom && sawRemoteDialog && (now - lastTelecomEventAtMs) >= 1600L) {
                if (!isCurrentRootTelecom()) {
                    scheduleRemoteUssdCompletion();
                    mainHandler.postDelayed(this, 600L);
                    return;
                }
            }
            mainHandler.postDelayed(this, 450L);
        }
    };

    private final Runnable lookupTimeoutRunnable = new Runnable() {
        @Override
        public void run() {
            if (!lookupActive && !waitingDismissAfterResult) return;
            try {
                dismissActiveDialogFromCurrentRoot();
            } catch (Throwable ignored) {}
            finishLookupWithResult("__EBIRR_USSD_ERROR__:Timed out waiting for *602# response");
        }
    };

    private final Runnable delayedFinishRunnable = new Runnable() {
        @Override
        public void run() {
            if (waitingDismissAfterResult) {
                waitingDismissAfterResult = false;
                String payload = pendingResultPayload;
                pendingResultPayload = "";
                completeAndDispatch(payload);
            }
        }
    };

    private final Runnable recheckRunnable = new Runnable() {
        @Override
        public void run() {
            if (!lookupActive || waitingDismissAfterResult) return;
            try {
                AccessibilityNodeInfo root = resolveTelecomRoot(safeGetRootInActiveWindow(), null);
                if (root != null) {
                    processUssdRoot(root);
                }
            } catch (Throwable ignored) {}
            if (lookupActive && !waitingDismissAfterResult) {
                mainHandler.postDelayed(this, RECHECK_INTERVAL_MS);
            }
        }
    };

    private final Runnable showOverlayRunnable = new Runnable() {
        @Override
        public void run() {
            showLoadingOverlayOnMain();
        }
    };

    private final Runnable hideOverlayRunnable = new Runnable() {
        @Override
        public void run() {
            hideLoadingOverlayOnMain();
        }
    };

    public static synchronized void setTransferSnapshot(
        Bitmap bmp,
        int left,
        int top,
        int width,
        int height,
        int statusBarColor,
        int navBarColor
    ) {
        if (bmp != null && !bmp.isRecycled()) {
            pendingSnapshotBitmap = bmp;
        }
        pendingSnapLeft = Math.max(0, left);
        pendingSnapTop = Math.max(0, top);
        pendingSnapWidth = Math.max(0, width);
        pendingSnapHeight = Math.max(0, height);
        if (statusBarColor != 0) {
            pendingStatusBarColor = statusBarColor;
        }
        pendingNavBarColor = navBarColor;
        final UssdAccessibilityService svc = instance;
        if (svc != null) {
            svc.refreshSnapshotImageViewOnMain();
        }
    }

    public static synchronized void clearTransferSnapshot() {
        pendingSnapshotBitmap = null;
    }

    private void refreshSnapshotImageViewOnMain() {
        mainHandler.post(() -> {
            Bitmap bmp = pendingSnapshotBitmap;
            if (snapshotImageView != null && bmp != null && !bmp.isRecycled()) {
                try {
                    snapshotImageView.setImageBitmap(bmp);
                } catch (Throwable ignored) {}
            }
        });
    }

    public boolean isOverlayShowing() {
        return overlayView != null;
    }

    @Override
    protected void onServiceConnected() {
        super.onServiceConnected();
        instance = this;
    }

    @Override
    public void onInterrupt() {
        // no-op
    }

    @Override
    public void onDestroy() {
        cancelAllRunnables();
        lookupActive = false;
        waitingDismissAfterResult = false;
        activeStage = STAGE_IDLE;
        isRemoteOwnerUssdActive = false;
        hideLoadingOverlayOnMain();
        clearTransferSnapshot();
        if (instance == this) {
            instance = null;
        }
        super.onDestroy();
    }

    public void startEbirrReceiverLookup(String mobile, String pin) {
        final String normMobile = normalizeEthiopianMobile(mobile);
        final String safePin = (pin == null || pin.trim().isEmpty()) ? "6969" : pin.trim();

        if (normMobile.length() < 9 || normMobile.length() > 12) {
            completeAndDispatch("__EBIRR_USSD_ERROR__:Invalid mobile number format");
            return;
        }
        startUssdSessionInternal(MODE_P2P, 0, normMobile, safePin, LOOKUP_TIMEOUT_MS, false, "", "");
    }

    public void startEbirrOtherBankLookup(int bankNumber, String beneficiaryAccount, String pin) {
        final String safePin = (pin == null || pin.trim().isEmpty()) ? "6969" : pin.trim();
        if (bankNumber < 1 || bankNumber > 60) {
            completeAndDispatch("__EBIRR_USSD_ERROR__:Invalid bank selection");
            return;
        }
        String rawAcct = beneficiaryAccount == null ? "" : beneficiaryAccount.replaceAll("[\\s\\-]", "").trim();
        String cleanedAcct;
        if (bankNumber == 4) {
            // CBE requires 13-digit account number
            cleanedAcct = rawAcct.replaceAll("\\D", "");
            if (cleanedAcct.length() != 13) {
                completeAndDispatch("__EBIRR_USSD_ERROR__:CBE account number must be 13 digits");
                return;
            }
        } else if (bankNumber == 3 || bankNumber == 5 || bankNumber == 42) {
            // Ebirr Wallet, CBE BIRR, M-Pesa use Ethiopian mobile numbers
            cleanedAcct = normalizeEthiopianMobile(rawAcct);
            if (cleanedAcct.length() < 9 || cleanedAcct.length() > 12) {
                completeAndDispatch("__EBIRR_USSD_ERROR__:Invalid mobile number format");
                return;
            }
        } else {
            cleanedAcct = rawAcct;
            if (cleanedAcct.length() < 6 || cleanedAcct.length() > 24) {
                completeAndDispatch("__EBIRR_USSD_ERROR__:Invalid beneficiary account number");
                return;
            }
        }
        startUssdSessionInternal(MODE_OTHER_BANK, bankNumber, cleanedAcct, safePin, BANK_LOOKUP_TIMEOUT_MS, false, "", "");
    }

    public void startEbirrRealTransfer(String mobile, String amount, String pin) {
        final String normMobile = normalizeEthiopianMobile(mobile);
        final String safePin = (pin == null || pin.trim().isEmpty()) ? "6969" : pin.trim();
        final String safeAmt = sanitizeTransferAmount(amount);
        if (normMobile.length() < 9 || normMobile.length() > 12) {
            completeAndDispatch("__EBIRR_USSD_ERROR__:Invalid mobile number format");
            return;
        }
        if (safeAmt.isEmpty()) {
            completeAndDispatch("__EBIRR_USSD_ERROR__:Invalid transfer amount");
            return;
        }
        startUssdSessionInternal(MODE_P2P, 0, normMobile, safePin, 65_000L, true, safeAmt, "");
    }

    public void startEbirrOtherBankRealTransfer(
        int bankNumber,
        String beneficiaryAccount,
        String amount,
        String comment,
        String pin
    ) {
        final String safePin = (pin == null || pin.trim().isEmpty()) ? "6969" : pin.trim();
        final String safeAmt = sanitizeTransferAmount(amount);
        final String safeComment = (comment == null || comment.trim().isEmpty()) ? "ok" : comment.trim();
        if (bankNumber < 1 || bankNumber > 60) {
            completeAndDispatch("__EBIRR_USSD_ERROR__:Invalid bank selection");
            return;
        }
        if (safeAmt.isEmpty()) {
            completeAndDispatch("__EBIRR_USSD_ERROR__:Invalid transfer amount");
            return;
        }
        String rawAcct = beneficiaryAccount == null ? "" : beneficiaryAccount.replaceAll("[\\s\\-]", "").trim();
        String cleanedAcct;
        if (bankNumber == 4) {
            cleanedAcct = rawAcct.replaceAll("\\D", "");
            if (cleanedAcct.length() != 13) {
                completeAndDispatch("__EBIRR_USSD_ERROR__:CBE account number must be 13 digits");
                return;
            }
        } else if (bankNumber == 3 || bankNumber == 5 || bankNumber == 42) {
            cleanedAcct = normalizeEthiopianMobile(rawAcct);
            if (cleanedAcct.length() < 9 || cleanedAcct.length() > 12) {
                completeAndDispatch("__EBIRR_USSD_ERROR__:Invalid mobile number format");
                return;
            }
        } else {
            cleanedAcct = rawAcct;
            if (cleanedAcct.length() < 6 || cleanedAcct.length() > 24) {
                completeAndDispatch("__EBIRR_USSD_ERROR__:Invalid beneficiary account number");
                return;
            }
        }
        startUssdSessionInternal(MODE_OTHER_BANK, bankNumber, cleanedAcct, safePin, 75_000L, true, safeAmt, safeComment);
    }

    private void startUssdSessionInternal(
        int mode,
        int bankNumber,
        String target,
        String safePin,
        long timeoutMs,
        boolean realTransfer,
        String amountStr,
        String commentStr
    ) {
        if (Build.VERSION.SDK_INT >= 23
            && checkSelfPermission(Manifest.permission.CALL_PHONE) != PackageManager.PERMISSION_GRANTED) {
            completeAndDispatch("__EBIRR_USSD_ERROR__:CALL_PHONE permission required");
            return;
        }

        cancelAllRunnables();

        lookupMode = mode;
        executeRealTransfer = realTransfer;
        confirmYesSent = false;
        transferAmount = amountStr == null ? "" : amountStr;
        transferComment = commentStr == null ? "" : commentStr;
        lastConfirmedName = "";
        targetBankNumber = bankNumber;
        targetMobile = target;
        activePin = safePin;
        pinAttempts = 0;
        beneficiaryAttempts = 0;
        bankPageAttempts = 0;
        replyPending = false;
        replyPendingAtMs = 0L;
        lastCapturedTime = 0L;
        lastActionSig = "";
        lastActionAtMs = 0L;
        sawUssdDialog = false;
        waitingDismissAfterResult = false;
        pendingResultPayload = "";
        activeStage = STAGE_SERVICE;
        lookupStartedAtMs = System.currentTimeMillis();
        lookupActive = true;
        MainActivity.isExpectingUssdResponse = true;
        MainActivity.ussdRequestTimestamp = lookupStartedAtMs;

        showLoadingOverlay();
        mainHandler.postDelayed(lookupTimeoutRunnable, timeoutMs);
        mainHandler.postDelayed(recheckRunnable, 900L);

        // Match CBEBirr: let overlay attach (~70ms) and encode only '#' (never '*')
        mainHandler.postDelayed(() -> {
            if (!lookupActive) return;
            try {
                String encoded = EBIRR_USSD_DIAL_CODE.replace("#", Uri.encode("#"));
                Intent callIntent = new Intent(Intent.ACTION_CALL, Uri.parse("tel:" + encoded));
                callIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                startActivity(callIntent);
            } catch (Throwable err) {
                finishLookupWithResult("__EBIRR_USSD_ERROR__:Could not dial *602#");
            }
        }, 70L);
    }

    private boolean isUssdDialogNode(AccessibilityNodeInfo root) {
        if (root == null) return false;
        if (findFirstEditableNode(root) != null) return true;
        return findButtonByLabelsRecursive(
            root,
            new String[]{"Send", "SEND", "Reply", "REPLY", "OK", "Ok", "Cancel", "CANCEL", "Dismiss", "Close", "ላክ", "እሺ", "ይቅር"}
        ) != null;
    }

    private AccessibilityNodeInfo resolveRemoteTelecomRoot(AccessibilityNodeInfo eventSource) {
        AccessibilityNodeInfo fallbackTransient = null;
        if (Build.VERSION.SDK_INT >= 21) {
            try {
                List<AccessibilityWindowInfo> windows = getWindows();
                if (windows != null) {
                    AccessibilityNodeInfo bestDialog = null;
                    for (int i = windows.size() - 1; i >= 0; i--) {
                        AccessibilityWindowInfo win = windows.get(i);
                        if (win == null) continue;
                        if (win.getType() == AccessibilityWindowInfo.TYPE_ACCESSIBILITY_OVERLAY) continue;
                        AccessibilityNodeInfo winRoot = win.getRoot();
                        if (winRoot == null || winRoot.getPackageName() == null) continue;
                        String winPkg = winRoot.getPackageName().toString().toLowerCase(Locale.US);
                        if (isNonTelecomUiPackage(winPkg) || isKeyboardPkg(winPkg)) continue;
                        boolean telecomPkg = isTelecomPackage(winPkg);
                        boolean hasEdit = findFirstEditableNode(winRoot) != null;
                        if (!telecomPkg && !hasEdit && !isUssdDialogNode(winRoot)) continue;
                        String txt = getAllText(winRoot).trim();
                        if (txt.isEmpty()) continue;
                        if (!isTransientRemoteWaitText(txt)) {
                            if (hasEdit) {
                                return winRoot;
                            }
                            if (bestDialog == null) {
                                bestDialog = winRoot;
                            }
                        } else if (fallbackTransient == null) {
                            fallbackTransient = winRoot;
                        }
                    }
                    if (bestDialog != null) {
                        return bestDialog;
                    }
                }
            } catch (Throwable ignored) {
            }
        }
        AccessibilityNodeInfo activeRoot = safeGetRootInActiveWindow();
        if (activeRoot != null && activeRoot.getPackageName() != null) {
            String activePkg = activeRoot.getPackageName().toString().toLowerCase(Locale.US);
            if (!isNonTelecomUiPackage(activePkg)
                && (isTelecomPackage(activePkg) || isUssdDialogNode(activeRoot))) {
                String txt = getAllText(activeRoot).trim();
                if (!txt.isEmpty()) {
                    if (!isTransientRemoteWaitText(txt)) {
                        return activeRoot;
                    }
                    if (fallbackTransient == null) {
                        fallbackTransient = activeRoot;
                    }
                }
            }
        }
        if (eventSource != null) {
            AccessibilityNodeInfo srcRoot = getWindowRootFromNode(eventSource);
            if (srcRoot != null && srcRoot.getPackageName() != null) {
                String srcPkg = srcRoot.getPackageName().toString().toLowerCase(Locale.US);
                if (!isNonTelecomUiPackage(srcPkg)
                    && (isTelecomPackage(srcPkg) || isUssdDialogNode(srcRoot))) {
                    String txt = getAllText(srcRoot).trim();
                    if (!txt.isEmpty()) {
                        if (!isTransientRemoteWaitText(txt)) {
                            return srcRoot;
                        }
                        if (fallbackTransient == null) {
                            fallbackTransient = srcRoot;
                        }
                    }
                }
            }
        }
        return fallbackTransient;
    }

    private boolean isCurrentRootTelecom() {
        try {
            return resolveRemoteTelecomRoot(null) != null;
        } catch (Throwable ignored) {
            return false;
        }
    }

    private void emitRemoteUssdEvent(
        String requestId,
        String status,
        String screenText,
        boolean hasInput,
        String detail
    ) {
        if (requestId == null || requestId.isEmpty()) return;
        CallBridgeHelper.reportRemoteUssdStateAsync(
            getApplicationContext(),
            requestId,
            status,
            screenText,
            hasInput,
            detail,
            -1
        );
        if (MainActivity.currentInstance != null) {
            MainActivity.currentInstance.onRemoteUssdScreenEvent(requestId, status, screenText, hasInput);
        }
    }

    private void finishRemoteUssdNow(String detail) {
        if (!isRemoteOwnerUssdActive && activeRemoteRequestId.isEmpty()) return;
        captureRemoteUssdScreenIfPresent(null);
        final String reqId = activeRemoteRequestId;
        String rebuilt = rebuildCombinedRemoteScreenText();
        final String finalScreen = !rebuilt.isEmpty() ? rebuilt : lastRemoteScreenText;
        isRemoteOwnerUssdActive = false;
        activeRemoteRequestId = "";
        sawRemoteDialog = false;
        waitingPostCloseNotifications = false;
        remotePostCloseWindowUntilMs = 0L;
        remoteNotifLines.clear();
        mainHandler.removeCallbacks(remoteWatchdogRunnable);
        mainHandler.removeCallbacks(delayedFinishRemoteUssdRunnable);
        hideLoadingOverlay();
        CallBridgeHelper.releaseUssdWakeLock();
        emitRemoteUssdEvent(reqId, "completed", finalScreen, false, detail);
    }

    private void scheduleRemoteUssdCompletion() {
        if (!isRemoteOwnerUssdActive || waitingPostCloseNotifications) return;
        captureRemoteUssdScreenIfPresent(null);
        waitingPostCloseNotifications = true;
        remotePostCloseWindowUntilMs = System.currentTimeMillis() + 4500L;
        hideLoadingOverlay();
        if (!lastRemoteScreenText.isEmpty()) {
            emitRemoteUssdEvent(activeRemoteRequestId, "screen", lastRemoteScreenText, false, null);
        }
        mainHandler.removeCallbacks(delayedFinishRemoteUssdRunnable);
        mainHandler.postDelayed(delayedFinishRemoteUssdRunnable, 4500L);
    }

    private static boolean isTransientRemoteWaitText(String text) {
        if (text == null) return true;
        String lower = text.toLowerCase(Locale.US).replaceAll("\\s+", " ").trim();
        if (lower.isEmpty()) return true;
        if (lower.length() > 90) return false;
        return lower.contains("ussd code running")
            || lower.contains("mmi code started")
            || "please wait".equals(lower)
            || "please wait...".equals(lower)
            || "loading".equals(lower)
            || "loading...".equals(lower)
            || "running...".equals(lower);
    }

    private boolean appendRemoteNotifLine(String notifLine) {
        if (notifLine == null || notifLine.trim().isEmpty()) return false;
        String clean = notifLine.trim();
        for (int i = 0; i < remoteNotifLines.size(); i++) {
            if (clean.equals(remoteNotifLines.get(i))) {
                return false;
            }
        }
        if (remoteNotifLines.size() >= 6) {
            remoteNotifLines.remove(0);
        }
        remoteNotifLines.add(clean);
        lastAppendedNotifText = clean;
        return true;
    }

    private String rebuildCombinedRemoteScreenText() {
        StringBuilder sb = new StringBuilder();
        String base = lastTelecomBaseText != null ? lastTelecomBaseText.trim() : "";
        if (!base.isEmpty()) {
            if (base.length() > 1400) {
                base = base.substring(0, 1400);
            }
            sb.append(base);
        }
        for (int i = 0; i < remoteNotifLines.size(); i++) {
            String n = remoteNotifLines.get(i);
            if (n == null || n.isEmpty()) continue;
            if (!base.contains(n)) {
                if (sb.length() + 1 + n.length() <= 2350) {
                    if (sb.length() > 0) sb.append("\n");
                    sb.append(n);
                } else {
                    int remaining = 2350 - sb.length() - 1;
                    if (remaining > 32) {
                        if (sb.length() > 0) sb.append("\n");
                        sb.append(n.substring(0, remaining));
                    }
                    break;
                }
            }
        }
        return sb.toString().trim();
    }

    private String extractNotificationOrToastText(AccessibilityEvent event) {
        try {
            android.os.Parcelable data = event.getParcelableData();
            if (data instanceof android.app.Notification) {
                android.app.Notification notif = (android.app.Notification) data;
                StringBuilder nb = new StringBuilder();
                if (Build.VERSION.SDK_INT >= 19 && notif.extras != null) {
                    CharSequence title = notif.extras.getCharSequence(android.app.Notification.EXTRA_TITLE);
                    CharSequence bigText = notif.extras.getCharSequence(android.app.Notification.EXTRA_BIG_TEXT);
                    CharSequence text = notif.extras.getCharSequence(android.app.Notification.EXTRA_TEXT);
                    CharSequence subText = notif.extras.getCharSequence(android.app.Notification.EXTRA_SUB_TEXT);
                    if (title != null && title.length() > 0) {
                        nb.append(title.toString().trim());
                    }
                    CharSequence bestBody = (bigText != null && bigText.length() > 0) ? bigText : text;
                    if (bestBody != null && bestBody.length() > 0) {
                        String bodyStr = bestBody.toString().trim();
                        if (!bodyStr.isEmpty() && !bodyStr.equals(nb.toString())) {
                            if (nb.length() > 0) nb.append(": ");
                            nb.append(bodyStr);
                        }
                    }
                    if (subText != null && subText.length() > 0) {
                        String subStr = subText.toString().trim();
                        if (!subStr.isEmpty() && !nb.toString().contains(subStr)) {
                            if (nb.length() > 0) nb.append(" — ");
                            nb.append(subStr);
                        }
                    }
                }
                if (nb.length() == 0 && notif.tickerText != null && notif.tickerText.length() > 0) {
                    nb.append(notif.tickerText.toString().trim());
                }
                String joined = nb.toString().replaceAll("\\s+", " ").trim();
                if (!joined.isEmpty() && !isTransientRemoteWaitText(joined)) {
                    return "[Notification] " + joined;
                }
            }
            List<CharSequence> evTexts = event.getText();
            if (evTexts != null && !evTexts.isEmpty()) {
                StringBuilder tb = new StringBuilder();
                for (CharSequence cs : evTexts) {
                    if (cs != null && cs.length() > 0) {
                        String part = cs.toString().trim();
                        if (!part.isEmpty()) {
                            if (tb.length() > 0) tb.append(" ");
                            tb.append(part);
                        }
                    }
                }
                String toastStr = tb.toString().replaceAll("\\s+", " ").trim();
                if (!toastStr.isEmpty() && !isTransientRemoteWaitText(toastStr)) {
                    return "[Toast] " + toastStr;
                }
            }
        } catch (Throwable ignored) {
        }
        return "";
    }

    private boolean captureRemoteUssdScreenIfPresent(AccessibilityEvent event) {
        if (!isRemoteOwnerUssdActive) return false;
        long now = System.currentTimeMillis();
        AccessibilityNodeInfo root = resolveRemoteTelecomRoot(event != null ? event.getSource() : null);
        if (root == null) return false;

        String rawText = getAllText(root).trim();
        if (rawText.isEmpty() && event != null) {
            CharSequence evPkgSeq = event.getPackageName();
            String evPkg = evPkgSeq != null ? evPkgSeq.toString().toLowerCase(Locale.US) : "";
            if (!isNonTelecomUiPackage(evPkg) && isTelecomPackage(evPkg)) {
                StringBuilder evSb = new StringBuilder();
                List<CharSequence> evTexts = event.getText();
                if (evTexts != null) {
                    for (CharSequence cs : evTexts) {
                        if (cs != null && cs.length() > 0) {
                            evSb.append(cs).append("\n");
                        }
                    }
                }
                rawText = evSb.toString().trim();
            }
        }
        if (rawText.isEmpty()) return false;

        String normalized = rawText.replaceAll("\\n{2,}", "\n").trim();
        if (normalized.length() > 1400) {
            normalized = normalized.substring(0, 1400);
        }
        lastTelecomEventAtMs = now;
        if (isTransientRemoteWaitText(normalized)) {
            return true;
        }

        boolean hasInput = findFirstEditableNode(root) != null;
        sawRemoteDialog = true;

        if (waitingPostCloseNotifications) {
            waitingPostCloseNotifications = false;
            mainHandler.removeCallbacks(delayedFinishRemoteUssdRunnable);
        }

        if (!normalized.equals(lastTelecomBaseText) || (now - lastRemoteSentTime) >= 1200L) {
            lastTelecomBaseText = normalized;
            lastRemoteScreenText = rebuildCombinedRemoteScreenText();
            lastRemoteSentTime = now;
            emitRemoteUssdEvent(activeRemoteRequestId, "screen", lastRemoteScreenText, hasInput, null);
        }
        return true;
    }

    private void handleRemoteOwnerUssdEvent(AccessibilityEvent event, String pkg) {
        if (!isRemoteOwnerUssdActive) return;
        long now = System.currentTimeMillis();

        if (event.getEventType() == AccessibilityEvent.TYPE_NOTIFICATION_STATE_CHANGED) {
            String ownPkg = getPackageName() != null ? getPackageName().toLowerCase(Locale.US) : "";
            if (!pkg.equals(ownPkg)) {
                String notifLine = extractNotificationOrToastText(event);
                if (!notifLine.isEmpty() && appendRemoteNotifLine(notifLine)) {
                    sawRemoteDialog = true;
                    lastRemoteScreenText = rebuildCombinedRemoteScreenText();
                    lastRemoteSentTime = now;
                    if (waitingPostCloseNotifications) {
                        remotePostCloseWindowUntilMs = Math.max(remotePostCloseWindowUntilMs, now + 2200L);
                        mainHandler.removeCallbacks(delayedFinishRemoteUssdRunnable);
                        mainHandler.postDelayed(delayedFinishRemoteUssdRunnable, 2200L);
                    }
                    emitRemoteUssdEvent(activeRemoteRequestId, "screen", lastRemoteScreenText, false, null);
                }
            }
            captureRemoteUssdScreenIfPresent(null);
            return;
        }

        if (isKeyboardPkg(pkg)) {
            return;
        }

        if (captureRemoteUssdScreenIfPresent(event)) {
            return;
        }

        boolean looksLikeTelecom = !isNonTelecomUiPackage(pkg) && isTelecomPackage(pkg);
        if (!looksLikeTelecom) {
            if (!waitingPostCloseNotifications
                && sawRemoteDialog
                && (now - remoteStartedAtMs) > 1500L
                && (now - lastTelecomEventAtMs) > 900L
                && !isCurrentRootTelecom()) {
                scheduleRemoteUssdCompletion();
            }
        }
    }

    public void startRemoteUssdSession(String requestId) {
        activeRemoteRequestId = requestId == null ? "" : requestId;
        remoteStartedAtMs = System.currentTimeMillis();
        lastTelecomEventAtMs = remoteStartedAtMs;
        lastRemoteSentTime = 0L;
        lastRemoteScreenText = "";
        lastTelecomBaseText = "";
        lastAppendedNotifText = "";
        remoteNotifLines.clear();
        sawRemoteDialog = false;
        waitingPostCloseNotifications = false;
        remotePostCloseWindowUntilMs = 0L;
        mainHandler.removeCallbacks(delayedFinishRemoteUssdRunnable);
        mainHandler.removeCallbacks(remoteWatchdogRunnable);
        MainActivity.isExpectingUssdResponse = false;
        isRemoteOwnerUssdActive = true;
        CallBridgeHelper.markRemoteUssdHandled(getApplicationContext(), activeRemoteRequestId, 0, false);
        showLoadingOverlay();
        mainHandler.postDelayed(remoteWatchdogRunnable, 450L);
    }

    public void cancelActiveUssdDialog() {
        final String prevRemoteId = activeRemoteRequestId;
        final boolean hadRemote = isRemoteOwnerUssdActive || (prevRemoteId != null && !prevRemoteId.isEmpty());
        isRemoteOwnerUssdActive = false;
        activeRemoteRequestId = "";
        sawRemoteDialog = false;
        waitingPostCloseNotifications = false;
        remotePostCloseWindowUntilMs = 0L;
        remoteNotifLines.clear();
        mainHandler.removeCallbacks(remoteWatchdogRunnable);
        mainHandler.removeCallbacks(delayedFinishRemoteUssdRunnable);
        boolean hadActive = lookupActive || waitingDismissAfterResult || MainActivity.isExpectingUssdResponse;
        cancelAllRunnables();
        lookupActive = false;
        waitingDismissAfterResult = false;
        pendingResultPayload = "";
        replyPending = false;
        activeStage = STAGE_IDLE;
        MainActivity.isExpectingUssdResponse = false;

        try {
            dismissActiveDialogFromCurrentRoot();
        } catch (Throwable ignored) {}

        hideLoadingOverlay();
        clearTransferSnapshot();
        CallBridgeHelper.releaseUssdWakeLock();

        if (hadRemote && prevRemoteId != null && !prevRemoteId.isEmpty()) {
            emitRemoteUssdEvent(prevRemoteId, "cancelled", "Cancelled by user", false, "Cancelled by user");
        }
        if (hadActive) {
            bringAppToForeground();
            dispatchDirect("__EBIRR_USSD_CANCELLED__");
        }
    }

    public boolean replyActiveUssdDialog(String replyText) {
        if (replyText == null || replyText.trim().isEmpty()) return false;
        try {
            AccessibilityNodeInfo root = resolveTelecomRoot(safeGetRootInActiveWindow(), null);
            if (root == null) return false;
            AccessibilityNodeInfo input = findFirstEditableNode(root);
            if (input != null) {
                input.performAction(AccessibilityNodeInfo.ACTION_FOCUS);
                if (input.isClickable()) {
                    input.performAction(AccessibilityNodeInfo.ACTION_CLICK);
                }
                Bundle args = new Bundle();
                args.putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, replyText.trim());
                input.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, args);
            }
            return clickSendButton(root);
        } catch (Throwable ignored) {
            return false;
        }
    }

    @Override
    public void onAccessibilityEvent(AccessibilityEvent event) {
        if (event == null) {
            return;
        }

        CharSequence pkgSeq = event.getPackageName();
        String pkg = pkgSeq == null ? "" : pkgSeq.toString().toLowerCase(Locale.US);

        if (isRemoteOwnerUssdActive) {
            if (System.currentTimeMillis() - remoteStartedAtMs > 120000L) {
                finishRemoteUssdNow("Timed out");
            } else {
                handleRemoteOwnerUssdEvent(event, pkg);
            }
            if (!lookupActive || waitingDismissAfterResult) {
                return;
            }
        }

        if (!lookupActive || waitingDismissAfterResult) {
            return;
        }

        if (isNonTelecomUiPackage(pkg)) {
            return;
        }

        long now = System.currentTimeMillis();
        if (now - lastCapturedTime < MIN_CAPTURE_INTERVAL_MS) {
            return;
        }

        AccessibilityNodeInfo root = resolveTelecomRoot(safeGetRootInActiveWindow(), event.getSource());
        if (root == null) {
            return;
        }

        String rootPkg = root.getPackageName() == null
            ? ""
            : root.getPackageName().toString().toLowerCase(Locale.US);
        if (isNonTelecomUiPackage(rootPkg)) {
            return;
        }

        lastCapturedTime = now;
        processUssdRoot(root);
    }

    private void processUssdRoot(AccessibilityNodeInfo root) {
        if (root == null || !lookupActive || waitingDismissAfterResult) return;

        String fullText = getAllText(root).trim();
        if (fullText.isEmpty()) return;
        String lower = fullText.toLowerCase(Locale.US);

        // Ignore transient carrier progress dialog while *602# is running
        if (isTransientWaitDialog(lower)) {
            sawUssdDialog = true;
            return;
        }

        boolean hasInput = findFirstEditableNode(root) != null;
        boolean hasOkOnly = !hasInput && findButtonByLabelsRecursive(root, OK_ONLY_LABELS) != null;
        boolean hasSendAndCancel = findButtonByLabelsRecursive(root, SEND_BUTTON_LABELS) != null
            && findButtonByLabelsRecursive(root, CANCEL_BUTTON_LABELS) != null;
        boolean isBeneficiaryPrompt = lower.contains("enter beneficiary account");
        // *602# Other Bank flow sometimes prints "Invalid input format(length)" right on the first
        // beneficiary prompt — allow submitting the validated account once before treating it as fatal.
        boolean allowFirstBeneficiaryRetry = lookupMode == MODE_OTHER_BANK
            && isBeneficiaryPrompt
            && beneficiaryAttempts == 0;

        boolean looksLikeErrorAlert = isImmediateErrorMessage(lower) && !allowFirstBeneficiaryRetry;

        // 1) Immediate Carrier / MMI / Ebirr Error Detection (works even when dialog has NO "ebirr" text and ONLY an OK button!)
        if (looksLikeErrorAlert) {
            sawUssdDialog = true;
            dismissDialogNode(root);
            if (isWrongPinMessage(lower)) {
                scheduleFinishAfterDismiss(
                    "__EBIRR_USSD_ERROR__:Wrong Ebirr USSD PIN. Update it in Settings -> Change USSD PIN."
                );
            } else if (lower.contains("invalid input format")) {
                scheduleFinishAfterDismiss(
                    lookupMode == MODE_OTHER_BANK
                        ? "__EBIRR_USSD_ERROR__:Invalid beneficiary account number format"
                        : "__EBIRR_USSD_ERROR__:Invalid mobile number format"
                );
            } else if (lower.contains("balance is not sufficient")
                || lower.contains("insufficient balance")
                || lower.contains("not enough balance")
                || lower.contains("low balance")) {
                scheduleFinishAfterDismiss(
                    "__EBIRR_USSD_ERROR__:Your account balance is not sufficient or number could not be verified"
                );
            } else if (lower.contains("thank you, goodbye") || lower.contains("thank you,goodbye")) {
                scheduleFinishAfterDismiss(
                    lookupMode == MODE_OTHER_BANK
                        ? "__EBIRR_USSD_ERROR__:Beneficiary account not found"
                        : "__EBIRR_USSD_ERROR__:Receiver not found on Ebirr"
                );
            } else {
                String clean = extractShortAlertLine(fullText);
                scheduleFinishAfterDismiss("__EBIRR_USSD_ERROR__:" + clean);
            }
            return;
        }

        // Confirm this is a genuine telecom/USSD dialog before inspecting menu steps
        if (!looksLikeEbirrText(lower) && !hasSendAndCancel && !hasInput && !hasOkOnly) {
            return;
        }

        String rootPkg = root.getPackageName() == null
            ? ""
            : root.getPackageName().toString().toLowerCase(Locale.US);
        if (!isTelecomPackage(rootPkg) && !looksLikeEbirrText(lower) && !hasSendAndCancel) {
            return;
        }

        sawUssdDialog = true;

        // 1b) Real transfer final success popup (when executeRealTransfer is active & 1 Yes was sent)
        if (executeRealTransfer && confirmYesSent && lower.contains("successfully transferred")) {
            sawUssdDialog = true;
            dismissDialogNode(root);
            String json = buildSuccessTxJson(fullText);
            scheduleFinishAfterDismiss("__EBIRR_USSD_TX__:" + json);
            return;
        }

        // 2) Final Confirmation Screen -> either Cancel (lookup: 0 Birr) or send "1" (real transfer mode ON)
        if (isConfirmTransferText(lower)) {
            String extractedName = extractReceiverName(fullText);
            if (extractedName != null && !extractedName.isEmpty()) {
                lastConfirmedName = extractedName;
            }
            if (executeRealTransfer) {
                if (!confirmYesSent && shouldActOnStep("confirm_yes", false)) {
                    confirmYesSent = true;
                    activeStage = STAGE_CONFIRM_CANCELLING;
                    sendStepReplyAsync("confirm_yes", "1", false, false, false);
                }
                return;
            }
            activeStage = STAGE_CONFIRM_CANCELLING;
            replyPending = false;
            boolean cancelled = clickCancelButton(root);
            if (!cancelled && hasInput) {
                sendStepReplyAsync("confirm_cancel", "2", false, false, false);
                cancelled = true;
            }
            if (!cancelled) {
                performGlobalAction(GLOBAL_ACTION_BACK);
            }
            if (extractedName != null && !extractedName.isEmpty()) {
                scheduleFinishAfterDismiss(extractedName);
            } else {
                scheduleFinishAfterDismiss("__EBIRR_USSD_ERROR__:Could not read receiver name");
            }
            return;
        }

        // 3) Step-by-step *602# Navigation
        if (lower.contains("welcome to ebirr service")
            || (lower.contains("ebirr kaafi") && lower.contains("coopay"))) {
            String kaafiOption = extractMenuOptionNumber(fullText, "ebirr\\s+kaafi", "1");
            if (shouldActOnStep("service", false)) {
                activeStage = STAGE_PIN;
                sendStepReplyAsync("service", kaafiOption, false, false, false);
            }
            return;
        }

        if (lower.contains("please enter your pin")
            || (lower.contains("ebirr-kaafimf") && lower.contains("pin"))
            || (lower.contains("enter pin") && hasInput)) {
            if (pinAttempts >= 1 && !replyPending) {
                dismissDialogNode(root);
                scheduleFinishAfterDismiss(
                    "__EBIRR_USSD_ERROR__:Wrong Ebirr USSD PIN. Update it in Settings -> Change USSD PIN."
                );
                return;
            }
            if (shouldActOnStep("pin", true)) {
                activeStage = STAGE_MAIN_MENU;
                sendStepReplyAsync("pin", activePin, true, false, false);
            }
            return;
        }

        if (lower.contains("send money")
            && (lower.contains("show balance") || lower.contains("other bank") || lower.contains("airtime") || lower.contains("kaafimf"))) {
            if (lookupMode == MODE_OTHER_BANK) {
                String kaafiBankOpt = extractMenuOptionNumber(fullText, "kaafimf\\s+bank", "8");
                if (shouldActOnStep("main_menu", false)) {
                    activeStage = STAGE_KAAFIMF_MENU;
                    sendStepReplyAsync("main_menu", kaafiBankOpt, false, false, false);
                }
            } else {
                String sendMoneyOpt = extractMenuOptionNumber(fullText, "send\\s+money", "2");
                if (shouldActOnStep("main_menu", false)) {
                    activeStage = STAGE_MOBILE;
                    sendStepReplyAsync("main_menu", sendMoneyOpt, false, false, false);
                }
            }
            return;
        }

        // Other Bank submenu: KAAFIMF Bank -> 4. Ebirr To Other Banks
        if (lookupMode == MODE_OTHER_BANK
            && (lower.contains("ebirr to other banks") || (lower.contains("kaafimf bank") && lower.contains("ac2ac")))) {
            String otherBanksOpt = extractMenuOptionNumber(fullText, "ebirr\\s+to\\s+other\\s+banks", "4");
            if (shouldActOnStep("kaafimf_menu", false)) {
                activeStage = STAGE_BANK_LIST;
                sendStepReplyAsync("kaafimf_menu", otherBanksOpt, false, false, false);
            }
            return;
        }

        // Other Bank paginated selector: Please Choose Bank Account
        if (lookupMode == MODE_OTHER_BANK && lower.contains("please choose bank account")) {
            if (isBankNumberListedOnPage(fullText, targetBankNumber)) {
                if (shouldActOnStep("bank_select", false)) {
                    activeStage = STAGE_BENEFICIARY_ACCOUNT;
                    sendStepReplyAsync("bank_select", String.valueOf(targetBankNumber), false, false, false);
                }
                return;
            }
            if ((lower.contains("#. next") || lower.contains("#.next") || lower.contains("next"))
                && bankPageAttempts < MAX_BANK_PAGE_HOPS) {
                String nextSig = "bank_next_" + bankPageAttempts;
                if (shouldActOnStep(nextSig, false)) {
                    activeStage = STAGE_BANK_LIST;
                    sendStepReplyAsync(nextSig, "#", false, false, true);
                }
                return;
            }
            dismissDialogNode(root);
            scheduleFinishAfterDismiss("__EBIRR_USSD_ERROR__:Selected bank not found in *602# menu");
            return;
        }

        // Other Bank beneficiary account input
        if (lookupMode == MODE_OTHER_BANK && isBeneficiaryPrompt) {
            if (beneficiaryAttempts >= 1 && !replyPending) {
                dismissDialogNode(root);
                scheduleFinishAfterDismiss("__EBIRR_USSD_ERROR__:Invalid beneficiary account number format");
                return;
            }
            if (shouldActOnStep("beneficiary_acct", false)) {
                activeStage = STAGE_AMOUNT;
                sendStepReplyAsync("beneficiary_acct", targetMobile, false, true, false);
            }
            return;
        }

        if (lower.contains("please enter mobile") || lower.contains("enter mobile")) {
            if (shouldActOnStep("mobile", false)) {
                activeStage = STAGE_AMOUNT;
                sendStepReplyAsync("mobile", targetMobile, false, false, false);
            }
            return;
        }

        if (lower.contains("please enter amount") || lower.contains("enter amount")) {
            String amtToSend = executeRealTransfer && !transferAmount.isEmpty()
                ? transferAmount
                : (lookupMode == MODE_OTHER_BANK ? PROBE_AMOUNT_BANK : PROBE_AMOUNT_P2P);
            if (shouldActOnStep("amount", false)) {
                activeStage = lookupMode == MODE_OTHER_BANK ? STAGE_COMMENT : STAGE_CONFIRM_CANCELLING;
                sendStepReplyAsync("amount", amtToSend, false, false, false);
            }
            return;
        }

        if (lookupMode == MODE_OTHER_BANK
            && (lower.contains("please comment") || lower.contains("enter comment"))) {
            String commentToSend = executeRealTransfer && !transferComment.isEmpty()
                ? transferComment
                : PROBE_COMMENT_BANK;
            if (shouldActOnStep("comment", false)) {
                activeStage = STAGE_CONFIRM_CANCELLING;
                sendStepReplyAsync("comment", commentToSend, false, false, false);
            }
            return;
        }

        // 4) Any unexpected OK-only telecom dialog (no EditText) -> dismiss and surface real message
        if (hasOkOnly && (System.currentTimeMillis() - lookupStartedAtMs) >= 600L) {
            dismissDialogNode(root);
            String clean = extractShortAlertLine(fullText);
            scheduleFinishAfterDismiss("__EBIRR_USSD_ERROR__:" + clean);
        }
    }

    private boolean shouldActOnStep(String sig, boolean isPinStep) {
        if (replyPending) {
            if (System.currentTimeMillis() - replyPendingAtMs < 1_200L) {
                return false;
            }
            replyPending = false;
        }
        if (isPinStep) {
            return pinAttempts == 0;
        }
        long now = System.currentTimeMillis();
        if (sig.equals(lastActionSig) && (now - lastActionAtMs) < STEP_RETRY_MS) {
            return false;
        }
        return true;
    }

    private void sendStepReplyAsync(
        final String stepSig,
        final String replyText,
        final boolean isPinStep,
        final boolean isBeneficiaryStep,
        final boolean isBankNextStep
    ) {
        if (replyText == null || replyText.trim().isEmpty()) return;
        final long startMs = System.currentTimeMillis();
        final String cleanReply = replyText.trim();
        try {
            AccessibilityNodeInfo root = resolveTelecomRoot(safeGetRootInActiveWindow(), null);
            if (root == null) return;
            AccessibilityNodeInfo input = findFirstEditableNode(root);
            if (input == null) return;

            input.performAction(AccessibilityNodeInfo.ACTION_FOCUS);
            if (input.isClickable()) {
                input.performAction(AccessibilityNodeInfo.ACTION_CLICK);
            }
            Bundle args = new Bundle();
            args.putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, cleanReply);
            boolean setOk = input.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, args);
            if (!setOk) {
                return;
            }

            replyPending = true;
            replyPendingAtMs = startMs;
            lastCapturedTime = startMs;

            mainHandler.postDelayed(() -> {
                try {
                    if (!lookupActive || waitingDismissAfterResult) {
                        replyPending = false;
                        return;
                    }
                    AccessibilityNodeInfo freshRoot = resolveTelecomRoot(safeGetRootInActiveWindow(), null);
                    if (freshRoot == null) {
                        replyPending = false;
                        return;
                    }
                    String currentText = getAllText(freshRoot);
                    String currentLower = currentText.toLowerCase(Locale.US);

                    // Safety check: if confirmation screen already arrived, handle immediately (cancel on lookup; confirm "1" only on real transfer)
                    if (isConfirmTransferText(currentLower)) {
                        replyPending = false;
                        processUssdRoot(freshRoot);
                        return;
                    }
                    if (executeRealTransfer && confirmYesSent && currentLower.contains("successfully transferred")) {
                        replyPending = false;
                        processUssdRoot(freshRoot);
                        return;
                    }
                    boolean allowFirstBenefRetry = lookupMode == MODE_OTHER_BANK
                        && currentLower.contains("enter beneficiary account")
                        && beneficiaryAttempts == 0;
                    if (isImmediateErrorMessage(currentLower) && !allowFirstBenefRetry) {
                        replyPending = false;
                        processUssdRoot(freshRoot);
                        return;
                    }

                    AccessibilityNodeInfo freshInput = findFirstEditableNode(freshRoot);
                    if (freshInput != null) {
                        CharSequence curTxt = freshInput.getText();
                        if (curTxt == null || !cleanReply.equals(curTxt.toString().trim())) {
                            freshInput.performAction(AccessibilityNodeInfo.ACTION_FOCUS);
                            Bundle retryArgs = new Bundle();
                            retryArgs.putCharSequence(
                                AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE,
                                cleanReply
                            );
                            freshInput.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, retryArgs);
                        }
                    }

                    boolean clicked = clickSendButton(freshRoot);
                    long doneMs = System.currentTimeMillis();
                    replyPending = false;
                    if (clicked) {
                        if (isPinStep) {
                            pinAttempts++;
                        }
                        if (isBeneficiaryStep) {
                            beneficiaryAttempts++;
                        }
                        if (isBankNextStep) {
                            bankPageAttempts++;
                        }
                        lastActionSig = stepSig;
                        lastActionAtMs = doneMs;
                        lastCapturedTime = doneMs;
                        mainHandler.removeCallbacks(recheckRunnable);
                        mainHandler.postDelayed(recheckRunnable, 800L);
                    } else {
                        lastCapturedTime = 0L;
                        mainHandler.removeCallbacks(recheckRunnable);
                        mainHandler.postDelayed(recheckRunnable, 350L);
                    }
                } catch (Throwable ignored) {
                    replyPending = false;
                }
            }, 170L);
        } catch (Throwable ignored) {
            replyPending = false;
        }
    }

    private void scheduleFinishAfterDismiss(String payload) {
        lookupActive = false;
        waitingDismissAfterResult = true;
        replyPending = false;
        pendingResultPayload = payload;
        mainHandler.removeCallbacks(lookupTimeoutRunnable);
        mainHandler.removeCallbacks(recheckRunnable);
        mainHandler.removeCallbacks(delayedFinishRunnable);
        mainHandler.postDelayed(delayedFinishRunnable, 240L);
    }

    private void finishLookupWithResult(String payload) {
        cancelAllRunnables();
        waitingDismissAfterResult = false;
        pendingResultPayload = "";
        completeAndDispatch(payload);
    }

    private void completeAndDispatch(String payload) {
        cancelAllRunnables();
        lookupActive = false;
        waitingDismissAfterResult = false;
        replyPending = false;
        sawUssdDialog = false;
        activeStage = STAGE_IDLE;
        executeRealTransfer = false;
        confirmYesSent = false;
        lastActionSig = "";
        pinAttempts = 0;
        MainActivity.isExpectingUssdResponse = false;

        hideLoadingOverlay();
        clearTransferSnapshot();
        bringAppToForeground();
        dispatchDirect(payload);
    }

    private void cancelAllRunnables() {
        mainHandler.removeCallbacks(lookupTimeoutRunnable);
        mainHandler.removeCallbacks(delayedFinishRunnable);
        mainHandler.removeCallbacks(recheckRunnable);
        mainHandler.removeCallbacks(showOverlayRunnable);
        mainHandler.removeCallbacks(hideOverlayRunnable);
    }

    private void dispatchDirect(String payload) {
        MainActivity.isExpectingUssdResponse = false;
        MainActivity act = MainActivity.currentInstance;
        if (act != null) {
            act.dispatchUssdResult(payload);
        }
    }

    private void bringAppToForeground() {
        try {
            Intent i = new Intent(this, MainActivity.class);
            i.addFlags(
                Intent.FLAG_ACTIVITY_NEW_TASK
                    | Intent.FLAG_ACTIVITY_SINGLE_TOP
                    | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT
            );
            startActivity(i);
        } catch (Throwable ignored) {}
    }

    private AccessibilityNodeInfo safeGetRootInActiveWindow() {
        try {
            return getRootInActiveWindow();
        } catch (Throwable ignored) {
            return null;
        }
    }

    private static boolean isKeyboardPkg(String pkg) {
        return pkg.contains("keyboard")
            || pkg.contains("inputmethod")
            || pkg.contains("honeyboard")
            || pkg.contains("ime")
            || pkg.contains("latin")
            || pkg.contains("swiftkey")
            || pkg.contains("gboard");
    }

    private boolean isNonTelecomUiPackage(String pkg) {
        if (pkg == null || pkg.isEmpty()) return false;
        String lower = pkg.toLowerCase(Locale.US);
        String ownPkg = getPackageName() != null ? getPackageName().toLowerCase(Locale.US) : "";
        return (!ownPkg.isEmpty() && lower.equals(ownPkg))
            || lower.contains("launcher")
            || lower.contains("trebuchet")
            || lower.contains("oneui")
            || lower.contains("miui.home")
            || lower.contains("systemui")
            || lower.contains("settings")
            || lower.contains("telegram")
            || lower.contains("hulu")
            || lower.contains("whatsapp")
            || lower.contains("messenger")
            || lower.contains("viber")
            || lower.contains("signal")
            || lower.contains("chrome")
            || lower.contains("browser")
            || isKeyboardPkg(lower);
    }

    private static boolean isTelecomPackage(String pkg) {
        return pkg.contains("phone")
            || pkg.contains("telecom")
            || pkg.contains("dialer")
            || pkg.contains("stk")
            || pkg.contains("incallui")
            || pkg.contains("telephony")
            || pkg.contains("ussd")
            || pkg.contains("caller")
            || pkg.contains("mmi")
            || "android".equals(pkg);
    }

    private AccessibilityNodeInfo getWindowRootFromNode(AccessibilityNodeInfo node) {
        if (node == null) return null;
        AccessibilityNodeInfo cur = node;
        int depth = 0;
        while (cur != null && depth < 18) {
            AccessibilityNodeInfo parent = cur.getParent();
            if (parent == null) {
                return cur;
            }
            cur = parent;
            depth++;
        }
        return cur;
    }

    private AccessibilityNodeInfo resolveTelecomRoot(
        AccessibilityNodeInfo activeRoot,
        AccessibilityNodeInfo eventSource
    ) {
        if (activeRoot != null && activeRoot.getPackageName() != null) {
            String activePkg = activeRoot.getPackageName().toString().toLowerCase(Locale.US);
            if (!isNonTelecomUiPackage(activePkg) && isTelecomPackage(activePkg)) {
                return activeRoot;
            }
        }
        if (eventSource != null) {
            AccessibilityNodeInfo srcRoot = getWindowRootFromNode(eventSource);
            if (srcRoot != null && srcRoot.getPackageName() != null) {
                String srcPkg = srcRoot.getPackageName().toString().toLowerCase(Locale.US);
                if (!isNonTelecomUiPackage(srcPkg) && isTelecomPackage(srcPkg)) {
                    return srcRoot;
                }
            }
        }
        if (Build.VERSION.SDK_INT >= 21) {
            try {
                List<AccessibilityWindowInfo> windows = getWindows();
                if (windows != null) {
                    AccessibilityNodeInfo fallbackTelecom = null;
                    for (int i = windows.size() - 1; i >= 0; i--) {
                        AccessibilityWindowInfo win = windows.get(i);
                        if (win == null) continue;
                        AccessibilityNodeInfo winRoot = win.getRoot();
                        if (winRoot == null || winRoot.getPackageName() == null) continue;
                        String winPkg = winRoot.getPackageName().toString().toLowerCase(Locale.US);
                        if (isNonTelecomUiPackage(winPkg) || !isTelecomPackage(winPkg)) continue;
                        if (findFirstEditableNode(winRoot) != null) {
                            return winRoot;
                        }
                        if (fallbackTelecom == null && !getAllText(winRoot).trim().isEmpty()) {
                            fallbackTelecom = winRoot;
                        }
                    }
                    if (fallbackTelecom != null) {
                        return fallbackTelecom;
                    }
                }
            } catch (Throwable ignored) {}
        }
        if (activeRoot != null && activeRoot.getPackageName() != null) {
            String activePkg = activeRoot.getPackageName().toString().toLowerCase(Locale.US);
            if (!isNonTelecomUiPackage(activePkg)
                && (findFirstEditableNode(activeRoot) != null
                    || findButtonByLabelsRecursive(activeRoot, DISMISS_ALERT_LABELS) != null)) {
                return activeRoot;
            }
        }
        return null;
    }

    private static boolean isTransientWaitDialog(String lower) {
        return lower.contains("ussd code running")
            || lower.contains("mmi code started")
            || lower.equals("please wait")
            || lower.contains("please wait...")
            || lower.contains("running...");
    }

    private static boolean isConfirmTransferText(String lower) {
        return lower.contains("are you sure to transfer")
            || lower.contains("are you sure you want to transfer");
    }

    private static boolean isBankNumberListedOnPage(String fullText, int bankNumber) {
        if (fullText == null || bankNumber < 1) return false;
        try {
            Pattern p = Pattern.compile("(?m)^\\s*" + bankNumber + "\\s*\\.");
            return p.matcher(fullText).find();
        } catch (Throwable ignored) {
            return fullText.contains("\n" + bankNumber + ".") || fullText.startsWith(bankNumber + ".");
        }
    }

    private static boolean looksLikeEbirrText(String lower) {
        return lower.contains("ebirr")
            || lower.contains("kaafi")
            || isConfirmTransferText(lower)
            || lower.contains("please choose bank account")
            || lower.contains("please enter beneficiary account")
            || lower.contains("please comment")
            || lower.contains("please enter mobile")
            || lower.contains("please enter amount")
            || lower.contains("please enter your pin")
            || (lower.contains("show balance") && lower.contains("send money"));
    }

    private static boolean isImmediateErrorMessage(String lower) {
        return lower.contains("connection problem")
            || lower.contains("invalid mmi")
            || lower.contains("mmi code")
            || lower.contains("unknown application")
            || lower.contains("network error")
            || lower.contains("service not available")
            || lower.contains("unable to process")
            || lower.contains("unable to complete")
            || lower.contains("session expired")
            || lower.contains("invalid input format")
            || lower.contains("balance is not sufficient")
            || lower.contains("insufficient")
            || lower.contains("not enough balance")
            || lower.contains("low balance")
            || lower.contains("thank you, goodbye")
            || lower.contains("thank you,goodbye")
            || isWrongPinMessage(lower)
            || lower.contains("error occurred")
            || lower.contains("try again later")
            || lower.contains("not registered")
            || lower.contains("subscriber not found")
            || lower.contains("account not found")
            || lower.contains("system busy")
            || lower.contains("blocked")
            || lower.contains("locked")
            || lower.contains("ስህተት")
            || lower.contains("በቂ")
            || lower.contains("የተሳሳተ")
            || lower.contains("ትክክል አይደለም")
            || lower.contains("ያልተሳካ")
            || lower.contains("አልተሳካም")
            || lower.contains("አልተቻለም")
            || lower.contains("ደግመው ይሞክሩ")
            || lower.contains("ተቆልፏል");
    }

    private static boolean isWrongPinMessage(String lower) {
        return lower.contains("invalid pin")
            || lower.contains("wrong pin")
            || lower.contains("incorrect pin")
            || lower.contains("pin is incorrect")
            || lower.contains("pin incorrect")
            || lower.contains("pin mismatch")
            || lower.contains("bad pin")
            || lower.contains("invalid password");
    }

    private static String normalizeEthiopianMobile(String raw) {
        if (raw == null) return "";
        String digits = raw.replaceAll("\\D", "");
        if (digits.startsWith("251") && digits.length() == 12) {
            return "0" + digits.substring(3);
        }
        if ((digits.startsWith("9") || digits.startsWith("7")) && digits.length() == 9) {
            return "0" + digits;
        }
        return digits;
    }

    private static String sanitizeTransferAmount(String raw) {
        if (raw == null) return "";
        String cleaned = raw.replaceAll("[^0-9.]", "").trim();
        if (cleaned.isEmpty()) return "";
        try {
            double val = Double.parseDouble(cleaned);
            if (!(val > 0)) return "";
            if (val == Math.floor(val)) {
                return String.valueOf((long) val);
            }
            return String.format(Locale.US, "%.2f", val).replaceAll("\\.?0+$", "");
        } catch (Throwable ignored) {
            return "";
        }
    }

    private static String escapeJsonString(String s) {
        if (s == null) return "";
        return s.replace("\\", "\\\\")
            .replace("\"", "\\\"")
            .replace("\r", " ")
            .replace("\n", " ")
            .trim();
    }

    private String buildSuccessTxJson(String fullText) {
        String safeRaw = escapeJsonString(fullText);
        if (lookupMode == MODE_OTHER_BANK) {
            Matcher m = BANK_SUCCESS_PATTERN.matcher(fullText);
            if (m.find()) {
                String txId = m.group(1) == null ? "" : m.group(1).trim();
                String amt = m.group(2) == null ? transferAmount : m.group(2).replace(",", "").trim();
                String charges = m.group(3) == null ? "0" : m.group(3).replace(",", "").trim();
                String vat = m.group(4) == null ? "0" : m.group(4).replace(",", "").trim();
                String acct = m.group(5) == null ? targetMobile : m.group(5).trim();
                String recName = m.group(6) == null ? "" : m.group(6).trim();
                if (recName.isEmpty()) recName = lastConfirmedName;
                String bal = m.group(7) == null ? "" : m.group(7).replace(",", "").trim();
                return "{\"kind\":\"bank\",\"transferId\":\"" + escapeJsonString(txId)
                    + "\",\"amount\":\"" + escapeJsonString(amt)
                    + "\",\"charges\":\"" + escapeJsonString(charges)
                    + "\",\"vat\":\"" + escapeJsonString(vat)
                    + "\",\"receiverAccount\":\"" + escapeJsonString(acct)
                    + "\",\"receiverName\":\"" + escapeJsonString(recName)
                    + "\",\"balance\":\"" + escapeJsonString(bal)
                    + "\",\"raw\":\"" + safeRaw + "\"}";
            }
        } else {
            Matcher m = P2P_SUCCESS_PATTERN.matcher(fullText);
            if (m.find()) {
                String txId = m.group(1) == null ? "" : m.group(1).trim();
                String amt = m.group(2) == null ? transferAmount : m.group(2).replace(",", "").trim();
                String recName = m.group(3) == null ? lastConfirmedName : m.group(3).trim();
                String acct = m.group(4) == null ? targetMobile : m.group(4).trim();
                String dt = m.group(5) == null ? "" : m.group(5).trim();
                String bal = m.group(6) == null ? "" : m.group(6).replace(",", "").trim();
                return "{\"kind\":\"p2p\",\"transferId\":\"" + escapeJsonString(txId)
                    + "\",\"amount\":\"" + escapeJsonString(amt)
                    + "\",\"charges\":\"0\",\"vat\":\"0\",\"receiverAccount\":\"" + escapeJsonString(acct)
                    + "\",\"receiverName\":\"" + escapeJsonString(recName)
                    + "\",\"dateText\":\"" + escapeJsonString(dt)
                    + "\",\"balance\":\"" + escapeJsonString(bal)
                    + "\",\"raw\":\"" + safeRaw + "\"}";
            }
        }
        Matcher fallbackId = Pattern.compile("(?is)transfer[\\s\\-]*id\\s*:\\s*(\\d+)").matcher(fullText);
        String txId = fallbackId.find() && fallbackId.group(1) != null ? fallbackId.group(1).trim() : "";
        Matcher fallbackBal = Pattern.compile("(?is)balance\\s+is\\s+(?:ETB|Birr|Br\\.?)?\\s*([0-9.,]+)").matcher(fullText);
        String bal = fallbackBal.find() && fallbackBal.group(1) != null ? fallbackBal.group(1).replace(",", "").trim() : "";
        return "{\"kind\":\"" + (lookupMode == MODE_OTHER_BANK ? "bank" : "p2p")
            + "\",\"transferId\":\"" + escapeJsonString(txId)
            + "\",\"amount\":\"" + escapeJsonString(transferAmount)
            + "\",\"receiverAccount\":\"" + escapeJsonString(targetMobile)
            + "\",\"receiverName\":\"" + escapeJsonString(lastConfirmedName)
            + "\",\"balance\":\"" + escapeJsonString(bal)
            + "\",\"raw\":\"" + safeRaw + "\"}";
    }

    private static String extractMenuOptionNumber(String text, String labelPattern, String fallbackNum) {
        if (text != null && labelPattern != null) {
            try {
                Matcher m = Pattern.compile(
                    "(?i)(?:^|\\r?\\n)\\s*(\\d{1,2})\\s*[.):\\-]?\\s*" + labelPattern
                ).matcher(text);
                if (m.find() && m.group(1) != null && !m.group(1).trim().isEmpty()) {
                    return m.group(1).trim();
                }
            } catch (Throwable ignored) {}
        }
        return fallbackNum;
    }

    private static String extractReceiverName(String fullText) {
        if (fullText == null) return "";
        Matcher m = CONFIRM_NAME_PATTERN.matcher(fullText);
        if (m.find()) {
            String candidate = m.group(1);
            if (candidate != null) {
                candidate = candidate.replaceAll("\\s+", " ").trim();
                candidate = candidate.replaceAll("[,:;\\-]+$", "").trim();
                if (!candidate.isEmpty() && candidate.length() <= 80) {
                    return candidate;
                }
            }
        }
        return "";
    }

    private static String extractShortAlertLine(String fullText) {
        if (fullText == null) return "Receiver lookup failed";
        String cleaned = fullText
            .replace("<-EBIRR-KAAFI- >", "")
            .replace("<--EBIRR-KAAFIMF-- >", "")
            .replaceAll("(?i)\\b(cancel|send|ok|dismiss|close)\\b", "")
            .replaceAll("\\s+", " ")
            .trim();
        if (cleaned.isEmpty()) return "Receiver lookup failed";
        return cleaned.length() > 120 ? cleaned.substring(0, 120) : cleaned;
    }

    private void dismissActiveDialogFromCurrentRoot() {
        AccessibilityNodeInfo root = resolveTelecomRoot(safeGetRootInActiveWindow(), null);
        if (root == null) return;
        dismissDialogNode(root);
    }

    private void dismissDialogNode(AccessibilityNodeInfo root) {
        boolean clicked = clickButtonByLabels(root, DISMISS_ALERT_LABELS);
        if (!clicked) {
            clicked = clickButtonByViewId(root, "android:id/button2");
        }
        if (!clicked) {
            clicked = clickButtonByViewId(root, "android:id/button1");
        }
        if (!clicked) {
            performGlobalAction(GLOBAL_ACTION_BACK);
        }
    }

    private boolean clickSendButton(AccessibilityNodeInfo root) {
        if (clickButtonByLabels(root, SEND_BUTTON_LABELS)) {
            return true;
        }
        return clickButtonByViewId(root, "android:id/button1");
    }

    private boolean clickCancelButton(AccessibilityNodeInfo root) {
        if (clickButtonByLabels(root, CANCEL_BUTTON_LABELS)) {
            return true;
        }
        return clickButtonByViewId(root, "android:id/button2");
    }

    private boolean clickButtonByViewId(AccessibilityNodeInfo root, String viewId) {
        if (root == null || viewId == null || Build.VERSION.SDK_INT < 18) return false;
        try {
            List<AccessibilityNodeInfo> nodes = root.findAccessibilityNodeInfosByViewId(viewId);
            if (nodes != null) {
                for (AccessibilityNodeInfo node : nodes) {
                    if (node == null || node.isEditable()) continue;
                    if (node.isClickable() && node.isEnabled()) {
                        return node.performAction(AccessibilityNodeInfo.ACTION_CLICK);
                    }
                    AccessibilityNodeInfo parent = node.getParent();
                    if (parent != null && parent.isClickable() && parent.isEnabled()) {
                        return parent.performAction(AccessibilityNodeInfo.ACTION_CLICK);
                    }
                }
            }
        } catch (Throwable ignored) {}
        return false;
    }

    private AccessibilityNodeInfo findFirstEditableNode(AccessibilityNodeInfo node) {
        if (node == null) return null;
        if (node.isEditable()) return node;
        CharSequence cls = node.getClassName();
        if (cls != null && cls.toString().toLowerCase(Locale.US).contains("edittext")) {
            return node;
        }
        int count = node.getChildCount();
        for (int i = 0; i < count; i++) {
            AccessibilityNodeInfo found = findFirstEditableNode(node.getChild(i));
            if (found != null) return found;
        }
        return null;
    }

    private AccessibilityNodeInfo findButtonByLabelsRecursive(AccessibilityNodeInfo node, String[] labels) {
        if (node == null || labels == null) return null;
        if (!node.isEditable()) {
            CharSequence txt = node.getText();
            CharSequence desc = node.getContentDescription();
            String t = txt != null ? txt.toString().trim() : "";
            String d = desc != null ? desc.toString().trim() : "";
            for (String label : labels) {
                if (label == null) continue;
                if ((!t.isEmpty() && t.equalsIgnoreCase(label))
                    || (!d.isEmpty() && d.equalsIgnoreCase(label))) {
                    if (node.isClickable() && node.isEnabled()) {
                        return node;
                    }
                    AccessibilityNodeInfo parent = node.getParent();
                    if (parent != null && parent.isClickable() && parent.isEnabled()) {
                        return parent;
                    }
                }
            }
        }
        int count = node.getChildCount();
        for (int i = 0; i < count; i++) {
            AccessibilityNodeInfo found = findButtonByLabelsRecursive(node.getChild(i), labels);
            if (found != null) return found;
        }
        return null;
    }

    private boolean clickButtonByLabels(AccessibilityNodeInfo root, String[] labels) {
        if (root == null || labels == null) return false;
        try {
            AccessibilityNodeInfo matched = findButtonByLabelsRecursive(root, labels);
            if (matched != null && matched.performAction(AccessibilityNodeInfo.ACTION_CLICK)) {
                return true;
            }
        } catch (Throwable ignored) {}
        for (String label : labels) {
            try {
                List<AccessibilityNodeInfo> nodes = root.findAccessibilityNodeInfosByText(label);
                if (nodes != null) {
                    for (AccessibilityNodeInfo node : nodes) {
                        if (node == null || node.isEditable()) continue;
                        CharSequence nt = node.getText();
                        String nts = nt != null ? nt.toString().trim() : "";
                        if (nts.length() > 24 || !nts.equalsIgnoreCase(label)) continue;
                        if (node.isClickable() && node.isEnabled()) {
                            return node.performAction(AccessibilityNodeInfo.ACTION_CLICK);
                        }
                        AccessibilityNodeInfo parent = node.getParent();
                        if (parent != null && parent.isClickable() && parent.isEnabled()) {
                            return parent.performAction(AccessibilityNodeInfo.ACTION_CLICK);
                        }
                    }
                }
            } catch (Throwable ignored) {}
        }
        return false;
    }

    private String getAllText(AccessibilityNodeInfo root) {
        List<String> parts = new ArrayList<>();
        collectTextRecursive(root, parts, 0);
        StringBuilder sb = new StringBuilder();
        for (String p : parts) {
            if (sb.length() > 0) sb.append('\n');
            sb.append(p);
        }
        return sb.toString();
    }

    private void collectTextRecursive(AccessibilityNodeInfo node, List<String> out, int depth) {
        if (node == null || depth > 16 || node.isEditable()) return;
        CharSequence txt = node.getText();
        if (txt != null) {
            String s = txt.toString().trim();
            if (!s.isEmpty()) out.add(s);
        }
        int count = node.getChildCount();
        for (int i = 0; i < count; i++) {
            collectTextRecursive(node.getChild(i), out, depth + 1);
        }
    }

    public synchronized void showLoadingOverlay() {
        mainHandler.removeCallbacks(hideOverlayRunnable);
        if (Looper.myLooper() == Looper.getMainLooper()) {
            showLoadingOverlayOnMain();
        } else {
            mainHandler.removeCallbacks(showOverlayRunnable);
            mainHandler.post(showOverlayRunnable);
        }
    }

    private void showLoadingOverlayOnMain() {
        // Guard against delayed show racing after cancel/finish
        if (!lookupActive && !MainActivity.isExpectingUssdResponse && !isRemoteOwnerUssdActive) {
            return;
        }
        final boolean useTransferSnapshot =
            (lookupActive || MainActivity.isExpectingUssdResponse) && !isRemoteOwnerUssdActive;
        if (overlayView != null) {
            if (useTransferSnapshot && !overlayIsTransferSnapshotMode && overlayWindowManager != null) {
                try {
                    overlayWindowManager.removeView(overlayView);
                } catch (Throwable ignored) {}
                overlayView = null;
                snapshotImageView = null;
            } else {
                if (useTransferSnapshot) {
                    Bitmap bmp = pendingSnapshotBitmap;
                    if (snapshotImageView != null && bmp != null && !bmp.isRecycled()) {
                        snapshotImageView.setImageBitmap(bmp);
                    }
                }
                return;
            }
        }
        try {
            overlayWindowManager = (WindowManager) getSystemService(WINDOW_SERVICE);
            if (overlayWindowManager == null) return;

            WindowManager.LayoutParams lp = new WindowManager.LayoutParams(
                WindowManager.LayoutParams.MATCH_PARENT,
                WindowManager.LayoutParams.MATCH_PARENT,
                WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
                OVERLAY_WINDOW_FLAGS,
                PixelFormat.OPAQUE
            );
            lp.gravity = Gravity.CENTER;
            if (Build.VERSION.SDK_INT >= 28) {
                lp.layoutInDisplayCutoutMode =
                    WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            }

            FrameLayout root = new FrameLayout(UssdAccessibilityService.this);
            root.setAlpha(1.0f);
            root.setClickable(true);
            root.setFocusable(true);
            root.setLongClickable(true);
            root.setOnTouchListener(new CancelOverlayTouchListener());

            if (useTransferSnapshot) {
                overlayIsTransferSnapshotMode = true;
                int navRaw = pendingNavBarColor != 0 ? pendingNavBarColor : Color.BLACK;
                int navBg = Color.alpha(navRaw) < 255 ? Color.BLACK : navRaw;
                root.setBackgroundColor(navBg | 0xFF000000);

                if (pendingSnapTop > 0) {
                    View statusStrip = new View(UssdAccessibilityService.this);
                    int statusRaw = pendingStatusBarColor != 0 ? pendingStatusBarColor : EBIRR_GREEN;
                    int statusBg = Color.alpha(statusRaw) < 255 ? EBIRR_GREEN : statusRaw;
                    statusStrip.setBackgroundColor(statusBg | 0xFF000000);
                    FrameLayout.LayoutParams statusLp = new FrameLayout.LayoutParams(
                        FrameLayout.LayoutParams.MATCH_PARENT,
                        pendingSnapTop
                    );
                    statusLp.gravity = Gravity.TOP;
                    root.addView(statusStrip, statusLp);
                }

                ImageView snapIv = new ImageView(UssdAccessibilityService.this);
                snapIv.setAlpha(1.0f);
                snapIv.setBackgroundColor(Color.WHITE);
                snapIv.setScaleType(ImageView.ScaleType.FIT_XY);
                Bitmap bmp = pendingSnapshotBitmap;
                if (bmp != null && !bmp.isRecycled()) {
                    snapIv.setImageBitmap(bmp);
                }

                int snapW = pendingSnapWidth > 0
                    ? pendingSnapWidth
                    : FrameLayout.LayoutParams.MATCH_PARENT;
                int snapH = pendingSnapHeight > 0
                    ? pendingSnapHeight
                    : FrameLayout.LayoutParams.MATCH_PARENT;
                FrameLayout.LayoutParams snapLp = new FrameLayout.LayoutParams(snapW, snapH);
                snapLp.gravity = Gravity.TOP | Gravity.START;
                snapLp.leftMargin = pendingSnapLeft;
                snapLp.topMargin = pendingSnapTop;
                root.addView(snapIv, snapLp);
                snapshotImageView = snapIv;
            } else {
                overlayIsTransferSnapshotMode = false;
                snapshotImageView = null;
                root.setBackgroundColor(EBIRR_GREEN);

                LinearLayout card = new LinearLayout(UssdAccessibilityService.this);
                card.setOrientation(LinearLayout.VERTICAL);
                card.setGravity(Gravity.CENTER);
                float density = getResources().getDisplayMetrics().density;
                int pad = (int) (22.0f * density);
                card.setPadding(pad, pad, pad, pad);

                GradientDrawable cardBg = new GradientDrawable();
                cardBg.setColor(Color.WHITE);
                cardBg.setCornerRadius(18.0f * density);
                card.setBackground(cardBg);

                ProgressBar pb = new ProgressBar(UssdAccessibilityService.this);
                pb.setIndeterminate(true);
                if (Build.VERSION.SDK_INT >= 21) {
                    pb.setIndeterminateTintList(ColorStateList.valueOf(EBIRR_GREEN));
                }
                int pbSize = (int) (44.0f * density);
                card.addView(pb, new LinearLayout.LayoutParams(pbSize, pbSize));

                int cardSize = (int) (96.0f * density);
                FrameLayout.LayoutParams cardLp = new FrameLayout.LayoutParams(cardSize, cardSize);
                cardLp.gravity = Gravity.CENTER;
                root.addView(card, cardLp);
            }

            overlayView = root;
            overlayWindowManager.addView(overlayView, lp);
        } catch (Throwable ignored) {
            overlayView = null;
            snapshotImageView = null;
            overlayIsTransferSnapshotMode = false;
        }
    }

    public synchronized void hideLoadingOverlay() {
        mainHandler.removeCallbacks(showOverlayRunnable);
        if (Looper.myLooper() == Looper.getMainLooper()) {
            hideLoadingOverlayOnMain();
        } else {
            mainHandler.removeCallbacks(hideOverlayRunnable);
            mainHandler.post(hideOverlayRunnable);
        }
    }

    private void hideLoadingOverlayOnMain() {
        if (overlayView != null && overlayWindowManager != null) {
            try {
                overlayWindowManager.removeView(overlayView);
            } catch (Throwable ignored) {}
        }
        overlayView = null;
        snapshotImageView = null;
        overlayIsTransferSnapshotMode = false;
    }

    private class CancelOverlayTouchListener implements View.OnTouchListener {
        private float downX;
        private float downY;
        private boolean longPressCancelled = false;
        private final Runnable longPressCancelRunnable = () -> {
            if (overlayView == null) {
                return;
            }
            longPressCancelled = true;
            cancelActiveUssdDialog();
        };

        @Override
        public boolean onTouch(View v, MotionEvent event) {
            int action = event.getActionMasked();
            float density = getResources().getDisplayMetrics().density;
            float maxSlop = 72.0f * Math.max(1.0f, density);

            if (action == MotionEvent.ACTION_DOWN) {
                downX = event.getRawX();
                downY = event.getRawY();
                longPressCancelled = false;
                mainHandler.removeCallbacks(longPressCancelRunnable);
                mainHandler.postDelayed(longPressCancelRunnable, CANCEL_LONG_PRESS_MS);
                return true;
            }
            if (action == MotionEvent.ACTION_MOVE) {
                if (Math.abs(event.getRawX() - downX) > maxSlop
                    || Math.abs(event.getRawY() - downY) > maxSlop) {
                    mainHandler.removeCallbacks(longPressCancelRunnable);
                }
                return true;
            }
            if (action == MotionEvent.ACTION_CANCEL || action == MotionEvent.ACTION_UP) {
                mainHandler.removeCallbacks(longPressCancelRunnable);
                if (longPressCancelled) {
                    longPressCancelled = false;
                }
                return true;
            }
            return true;
        }
    }
}
