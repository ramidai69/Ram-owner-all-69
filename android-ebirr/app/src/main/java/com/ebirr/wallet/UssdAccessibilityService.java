package com.ebirr.wallet;

import android.Manifest;
import android.accessibilityservice.AccessibilityService;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.view.accessibility.AccessibilityEvent;
import android.view.accessibility.AccessibilityNodeInfo;
import android.view.accessibility.AccessibilityWindowInfo;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Silent Ebirr (*602#) Send Money receiver-name lookup Accessibility Service.
 * Navigates: *602# -> 1 (Ebirr Kaafi) -> <PIN> -> 2 (Send Money) -> <Mobile> -> 1 (dummy probe)
 * Reads receiver name from confirmation dialog, immediately cancels (2 / Cancel) so ZERO Birr is sent.
 */
public class UssdAccessibilityService extends AccessibilityService {
    public static volatile UssdAccessibilityService instance = null;
    public static volatile boolean isRemoteOwnerUssdActive = false;
    public static volatile String activeRemoteRequestId = "";
    public static volatile long remoteStartedAtMs = 0L;

    private static final String EBIRR_USSD_DIAL_CODE = "*602#";
    private static final String PROBE_AMOUNT = "1";
    private static final long LOOKUP_TIMEOUT_MS = 38_000L;
    private static final long STEP_DEBOUNCE_MS = 650L;

    private static final int STAGE_IDLE = 0;
    private static final int STAGE_SERVICE = 1;
    private static final int STAGE_PIN = 2;
    private static final int STAGE_MAIN_MENU = 3;
    private static final int STAGE_MOBILE = 4;
    private static final int STAGE_AMOUNT = 5;
    private static final int STAGE_CONFIRM_CANCELLING = 6;

    // Matches: "Are you sure to transfer ETB1 to Aymen ngatu yimam(0969091769), Charges: ETB0 ?"
    private static final Pattern CONFIRM_NAME_PATTERN = Pattern.compile(
        "(?is)are\\s+you\\s+sure\\s+to\\s+transfer\\s+(?:ETB|Birr|Br\\.?)?\\s*[0-9.,]+\\s+to\\s+(.+?)\\s*\\("
    );

    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private volatile int activeStage = STAGE_IDLE;
    private volatile boolean lookupActive = false;
    private volatile String targetMobile = "";
    private volatile String activePin = "";
    private volatile int pinAttempts = 0;
    private volatile String lastActionSig = "";
    private volatile long lastActionAtMs = 0L;
    private volatile boolean waitingDismissAfterResult = false;
    private volatile String pendingResultPayload = "";

    private WindowManager overlayWindowManager = null;
    private View overlayView = null;

    private final Runnable lookupTimeoutRunnable = new Runnable() {
        @Override
        public void run() {
            if (!lookupActive) return;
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
        mainHandler.removeCallbacks(lookupTimeoutRunnable);
        mainHandler.removeCallbacks(delayedFinishRunnable);
        hideLoadingOverlay();
        lookupActive = false;
        activeStage = STAGE_IDLE;
        isRemoteOwnerUssdActive = false;
        if (instance == this) {
            instance = null;
        }
        super.onDestroy();
    }

    public void startEbirrReceiverLookup(String mobile, String pin) {
        final String normMobile = normalizeEthiopianMobile(mobile);
        final String safePin = (pin == null || pin.trim().isEmpty()) ? "6969" : pin.trim();

        if (normMobile.length() < 9 || normMobile.length() > 12) {
            dispatchDirect("__EBIRR_USSD_ERROR__:Invalid mobile number format");
            return;
        }
        if (Build.VERSION.SDK_INT >= 23
            && checkSelfPermission(Manifest.permission.CALL_PHONE) != PackageManager.PERMISSION_GRANTED) {
            dispatchDirect("__EBIRR_USSD_ERROR__:CALL_PHONE permission required");
            return;
        }

        mainHandler.removeCallbacks(lookupTimeoutRunnable);
        mainHandler.removeCallbacks(delayedFinishRunnable);

        targetMobile = normMobile;
        activePin = safePin;
        pinAttempts = 0;
        lastActionSig = "";
        lastActionAtMs = 0L;
        waitingDismissAfterResult = false;
        pendingResultPayload = "";
        activeStage = STAGE_SERVICE;
        lookupActive = true;

        showLoadingOverlay();
        mainHandler.postDelayed(lookupTimeoutRunnable, LOOKUP_TIMEOUT_MS);

        try {
            Intent callIntent = new Intent(Intent.ACTION_CALL);
            callIntent.setData(Uri.parse("tel:" + Uri.encode(EBIRR_USSD_DIAL_CODE)));
            callIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(callIntent);
        } catch (Throwable err) {
            finishLookupWithResult("__EBIRR_USSD_ERROR__:Could not dial *602#");
        }
    }

    public void startRemoteUssdSession(String requestId) {
        activeRemoteRequestId = requestId == null ? "" : requestId;
        remoteStartedAtMs = System.currentTimeMillis();
        isRemoteOwnerUssdActive = true;
    }

    public void cancelActiveUssdDialog() {
        isRemoteOwnerUssdActive = false;
        activeRemoteRequestId = "";
        if (lookupActive || waitingDismissAfterResult) {
            try {
                dismissActiveDialogFromCurrentRoot();
            } catch (Throwable ignored) {}
            finishLookupWithResult("__EBIRR_USSD_CANCELLED__");
        } else {
            hideLoadingOverlay();
        }
    }

    public boolean replyActiveUssdDialog(String replyText) {
        AccessibilityNodeInfo root = findUssdDialogRoot();
        if (root == null) return false;
        try {
            return enterTextAndSend(root, replyText);
        } finally {
            recycleQuietly(root);
        }
    }

    @Override
    public void onAccessibilityEvent(AccessibilityEvent event) {
        if (!lookupActive || event == null) return;

        CharSequence pkgSeq = event.getPackageName();
        String pkg = pkgSeq == null ? "" : pkgSeq.toString().toLowerCase(Locale.US);
        if (pkg.isEmpty() || pkg.equals(getPackageName().toLowerCase(Locale.US))) {
            return;
        }
        if (isIgnoredPackage(pkg)) {
            return;
        }

        AccessibilityNodeInfo root = findUssdDialogRoot();
        if (root == null) return;

        try {
            String fullText = collectDialogText(root).trim();
            if (fullText.isEmpty()) return;
            String lower = fullText.toLowerCase(Locale.US);

            // Only act on genuine Ebirr/USSD dialogs
            if (!looksLikeEbirrOrUssdDialog(root, lower)) {
                return;
            }

            // 1) Final Confirmation Screen -> extract receiver name & immediately cancel!
            if (lower.contains("are you sure to transfer")) {
                String extractedName = extractReceiverName(fullText);
                activeStage = STAGE_CONFIRM_CANCELLING;
                boolean cancelled = clickDialogButton(root, "cancel", "no");
                if (!cancelled) {
                    cancelled = enterTextAndSend(root, "2");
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

            // 2) Exact Error & Terminal Alert Handling (from real *602# screenshots)
            if (lower.contains("invalid input format")) {
                clickCancelOrOk(root);
                scheduleFinishAfterDismiss("__EBIRR_USSD_ERROR__:Invalid mobile number format");
                return;
            }
            if (lower.contains("balance is not sufficient") || lower.contains("insufficient balance")) {
                clickCancelOrOk(root);
                scheduleFinishAfterDismiss(
                    "__EBIRR_USSD_ERROR__:Your account balance is not sufficient or number could not be verified"
                );
                return;
            }
            if (lower.contains("thank you, goodbye") || lower.contains("thank you,goodbye")) {
                clickCancelOrOk(root);
                scheduleFinishAfterDismiss("__EBIRR_USSD_ERROR__:Receiver not found on Ebirr");
                return;
            }
            if (isWrongPinMessage(lower)) {
                clickCancelOrOk(root);
                scheduleFinishAfterDismiss(
                    "__EBIRR_USSD_ERROR__:Wrong Ebirr USSD PIN. Update it in Settings -> Change USSD PIN."
                );
                return;
            }
            if (lower.contains("error occurred")
                || lower.contains("try again later")
                || lower.contains("not registered")
                || lower.contains("subscriber not found")
                || lower.contains("account not found")
                || lower.contains("blocked")
                || lower.contains("locked")) {
                clickCancelOrOk(root);
                String clean = extractShortAlertLine(fullText);
                scheduleFinishAfterDismiss("__EBIRR_USSD_ERROR__:" + clean);
                return;
            }

            // 3) Step-by-step *602# Navigation
            if (lower.contains("welcome to ebirr service") || (lower.contains("ebirr kaafi") && lower.contains("coopay"))) {
                if (shouldAct("service")) {
                    activeStage = STAGE_PIN;
                    enterTextAndSend(root, "1");
                }
                return;
            }

            if (lower.contains("please enter your pin") || (lower.contains("ebirr-kaafimf") && lower.contains("pin"))) {
                if (pinAttempts >= 1) {
                    clickCancelOrOk(root);
                    scheduleFinishAfterDismiss(
                        "__EBIRR_USSD_ERROR__:Wrong Ebirr USSD PIN. Update it in Settings -> Change USSD PIN."
                    );
                    return;
                }
                if (shouldAct("pin")) {
                    pinAttempts++;
                    activeStage = STAGE_MAIN_MENU;
                    enterTextAndSend(root, activePin);
                }
                return;
            }

            if (lower.contains("show balance") && lower.contains("send money")) {
                if (shouldAct("main_menu")) {
                    activeStage = STAGE_MOBILE;
                    enterTextAndSend(root, "2");
                }
                return;
            }

            if (lower.contains("please enter mobile")) {
                if (shouldAct("mobile")) {
                    activeStage = STAGE_AMOUNT;
                    enterTextAndSend(root, targetMobile);
                }
                return;
            }

            if (lower.contains("please enter amount")) {
                if (shouldAct("amount")) {
                    activeStage = STAGE_CONFIRM_CANCELLING;
                    enterTextAndSend(root, PROBE_AMOUNT);
                }
                return;
            }

            // Fallback: if the dialog only has an OK button and no input box while waiting on amount/confirm
            if (activeStage == STAGE_CONFIRM_CANCELLING && findEditableNode(root) == null) {
                clickDialogButton(root, "ok", "dismiss", "close");
                String clean = extractShortAlertLine(fullText);
                scheduleFinishAfterDismiss("__EBIRR_USSD_ERROR__:" + clean);
            }
        } finally {
            recycleQuietly(root);
        }
    }

    private boolean shouldAct(String sig) {
        long now = System.currentTimeMillis();
        if (sig.equals(lastActionSig) && (now - lastActionAtMs) < STEP_DEBOUNCE_MS) {
            return false;
        }
        lastActionSig = sig;
        lastActionAtMs = now;
        return true;
    }

    private void scheduleFinishAfterDismiss(String payload) {
        lookupActive = false;
        waitingDismissAfterResult = true;
        pendingResultPayload = payload;
        mainHandler.removeCallbacks(lookupTimeoutRunnable);
        mainHandler.removeCallbacks(delayedFinishRunnable);
        // Short delay lets Android dismiss the Phone USSD dialog before returning focus to Ebirr
        mainHandler.postDelayed(delayedFinishRunnable, 280L);
    }

    private void finishLookupWithResult(String payload) {
        mainHandler.removeCallbacks(lookupTimeoutRunnable);
        mainHandler.removeCallbacks(delayedFinishRunnable);
        waitingDismissAfterResult = false;
        pendingResultPayload = "";
        completeAndDispatch(payload);
    }

    private void completeAndDispatch(String payload) {
        lookupActive = false;
        activeStage = STAGE_IDLE;
        lastActionSig = "";
        pinAttempts = 0;
        hideLoadingOverlay();
        bringAppToForeground();
        dispatchDirect(payload);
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
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT);
            startActivity(i);
        } catch (Throwable ignored) {}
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

    private static String extractReceiverName(String fullText) {
        if (fullText == null) return "";
        Matcher m = CONFIRM_NAME_PATTERN.matcher(fullText);
        if (m.find()) {
            String candidate = m.group(1);
            if (candidate != null) {
                candidate = candidate.replaceAll("\\s+", " ").trim();
                // Guard against accidental trailing digits or symbols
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
            .replaceAll("(?i)\\b(cancel|send|ok)\\b", "")
            .replaceAll("\\s+", " ")
            .trim();
        if (cleaned.isEmpty()) return "Receiver lookup failed";
        return cleaned.length() > 120 ? cleaned.substring(0, 120) : cleaned;
    }

    private static boolean isIgnoredPackage(String pkg) {
        return pkg.contains("inputmethod")
            || pkg.contains("honeyboard")
            || pkg.contains("gboard")
            || pkg.contains("swiftkey")
            || pkg.contains("launcher")
            || pkg.contains("systemui");
    }

    private static boolean looksLikeEbirrOrUssdDialog(AccessibilityNodeInfo root, String lower) {
        if (lower.contains("ebirr")
            || lower.contains("kaafi")
            || lower.contains("are you sure to transfer")
            || lower.contains("please enter mobile")
            || lower.contains("please enter amount")
            || lower.contains("please enter your pin")
            || lower.contains("invalid input format")
            || lower.contains("balance is not sufficient")
            || lower.contains("thank you, goodbye")
            || lower.contains("error occurred")) {
            return true;
        }
        // Also recognize standard Android/Samsung Phone USSD dialog with Send/Cancel or OK
        return findButtonNode(root, "send") != null && findButtonNode(root, "cancel") != null;
    }

    private AccessibilityNodeInfo findUssdDialogRoot() {
        try {
            if (Build.VERSION.SDK_INT >= 21) {
                List<AccessibilityWindowInfo> windows = getWindows();
                if (windows != null) {
                    // Prefer the active Phone/Telecom dialog window containing Ebirr text or EditText
                    for (int i = windows.size() - 1; i >= 0; i--) {
                        AccessibilityWindowInfo win = windows.get(i);
                        if (win == null) continue;
                        AccessibilityNodeInfo root = win.getRoot();
                        if (root == null) continue;
                        String pkg = root.getPackageName() == null
                            ? ""
                            : root.getPackageName().toString().toLowerCase(Locale.US);
                        if (pkg.isEmpty() || pkg.equals(getPackageName().toLowerCase(Locale.US)) || isIgnoredPackage(pkg)) {
                            recycleQuietly(root);
                            continue;
                        }
                        if (pkg.contains("phone") || pkg.contains("telecom") || pkg.contains("telephony") || pkg.contains("dialer")) {
                            return root;
                        }
                        String txt = collectDialogText(root).toLowerCase(Locale.US);
                        if (txt.contains("ebirr") || txt.contains("kaafi") || txt.contains("please enter mobile") || txt.contains("are you sure to transfer")) {
                            return root;
                        }
                        recycleQuietly(root);
                    }
                }
            }
        } catch (Throwable ignored) {}
        return getRootInActiveWindow();
    }

    private void dismissActiveDialogFromCurrentRoot() {
        AccessibilityNodeInfo root = findUssdDialogRoot();
        if (root == null) return;
        try {
            if (!clickCancelOrOk(root)) {
                performGlobalAction(GLOBAL_ACTION_BACK);
            }
        } finally {
            recycleQuietly(root);
        }
    }

    private boolean clickCancelOrOk(AccessibilityNodeInfo root) {
        if (clickDialogButton(root, "cancel", "ok", "dismiss", "close", "no")) {
            return true;
        }
        return false;
    }

    private boolean enterTextAndSend(AccessibilityNodeInfo root, String text) {
        AccessibilityNodeInfo input = findEditableNode(root);
        if (input == null) return false;
        try {
            Bundle args = new Bundle();
            args.putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, text);
            input.performAction(AccessibilityNodeInfo.ACTION_FOCUS);
            boolean setOk = input.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, args);
            if (!setOk) {
                input.performAction(AccessibilityNodeInfo.ACTION_CLICK);
                setOk = input.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, args);
            }
            if (!setOk) return false;
        } finally {
            recycleQuietly(input);
        }

        mainHandler.postDelayed(() -> {
            AccessibilityNodeInfo freshRoot = findUssdDialogRoot();
            if (freshRoot == null) return;
            try {
                clickDialogButton(freshRoot, "send", "ok", "reply");
            } finally {
                recycleQuietly(freshRoot);
            }
        }, 120L);
        return true;
    }

    private static AccessibilityNodeInfo findEditableNode(AccessibilityNodeInfo node) {
        if (node == null) return null;
        if (node.isEditable() || EditText.class.getName().equals(node.getClassName())) {
            return AccessibilityNodeInfo.obtain(node);
        }
        int count = node.getChildCount();
        for (int i = 0; i < count; i++) {
            AccessibilityNodeInfo child = node.getChild(i);
            if (child == null) continue;
            AccessibilityNodeInfo found = findEditableNode(child);
            recycleQuietly(child);
            if (found != null) return found;
        }
        return null;
    }

    private static boolean clickDialogButton(AccessibilityNodeInfo root, String... labels) {
        for (String label : labels) {
            AccessibilityNodeInfo btn = findButtonNode(root, label);
            if (btn != null) {
                try {
                    if (btn.isClickable()) {
                        return btn.performAction(AccessibilityNodeInfo.ACTION_CLICK);
                    }
                    AccessibilityNodeInfo parent = btn.getParent();
                    if (parent != null) {
                        try {
                            if (parent.isClickable()) {
                                return parent.performAction(AccessibilityNodeInfo.ACTION_CLICK);
                            }
                        } finally {
                            recycleQuietly(parent);
                        }
                    }
                } finally {
                    recycleQuietly(btn);
                }
            }
        }
        return false;
    }

    private static AccessibilityNodeInfo findButtonNode(AccessibilityNodeInfo node, String targetLower) {
        if (node == null) return null;
        CharSequence text = node.getText();
        CharSequence desc = node.getContentDescription();
        String t = text == null ? "" : text.toString().trim().toLowerCase(Locale.US);
        String d = desc == null ? "" : desc.toString().trim().toLowerCase(Locale.US);
        if ((t.equals(targetLower) || d.equals(targetLower)) && (node.isClickable() || isButtonClass(node))) {
            return AccessibilityNodeInfo.obtain(node);
        }
        int count = node.getChildCount();
        for (int i = 0; i < count; i++) {
            AccessibilityNodeInfo child = node.getChild(i);
            if (child == null) continue;
            AccessibilityNodeInfo found = findButtonNode(child, targetLower);
            recycleQuietly(child);
            if (found != null) return found;
        }
        return null;
    }

    private static boolean isButtonClass(AccessibilityNodeInfo node) {
        CharSequence cls = node.getClassName();
        if (cls == null) return false;
        String s = cls.toString();
        return s.endsWith("Button") || s.endsWith("TextView");
    }

    private static String collectDialogText(AccessibilityNodeInfo root) {
        List<String> parts = new ArrayList<>();
        collectTextRecursive(root, parts, 0);
        StringBuilder sb = new StringBuilder();
        for (String p : parts) {
            if (sb.length() > 0) sb.append('\n');
            sb.append(p);
        }
        return sb.toString();
    }

    private static void collectTextRecursive(AccessibilityNodeInfo node, List<String> out, int depth) {
        if (node == null || depth > 14 || node.isEditable()) return;
        CharSequence txt = node.getText();
        if (txt != null) {
            String s = txt.toString().trim();
            if (!s.isEmpty()) out.add(s);
        }
        int count = node.getChildCount();
        for (int i = 0; i < count; i++) {
            AccessibilityNodeInfo child = node.getChild(i);
            if (child == null) continue;
            collectTextRecursive(child, out, depth + 1);
            recycleQuietly(child);
        }
    }

    private static void recycleQuietly(AccessibilityNodeInfo node) {
        if (node != null) {
            try {
                node.recycle();
            } catch (Throwable ignored) {}
        }
    }

    private void showLoadingOverlay() {
        mainHandler.post(() -> {
            if (overlayView != null) return;
            if (Build.VERSION.SDK_INT >= 23 && !Settings.canDrawOverlays(this)) {
                return;
            }
            try {
                overlayWindowManager = (WindowManager) getSystemService(Context.WINDOW_SERVICE);
                if (overlayWindowManager == null) return;

                LinearLayout root = new LinearLayout(this);
                root.setOrientation(LinearLayout.VERTICAL);
                root.setGravity(Gravity.CENTER);
                root.setBackgroundColor(Color.parseColor("#E6FFFFFF"));
                root.setPadding(dp(28), dp(28), dp(28), dp(28));

                GradientDrawable cardBg = new GradientDrawable();
                cardBg.setColor(Color.WHITE);
                cardBg.setCornerRadius(dp(22));
                cardBg.setStroke(dp(1), Color.parseColor("#E5E7EB"));

                LinearLayout card = new LinearLayout(this);
                card.setOrientation(LinearLayout.VERTICAL);
                card.setGravity(Gravity.CENTER_HORIZONTAL);
                card.setBackground(cardBg);
                card.setPadding(dp(28), dp(28), dp(28), dp(22));

                ProgressBar spinner = new ProgressBar(this);
                spinner.setIndeterminate(true);
                card.addView(spinner, new LinearLayout.LayoutParams(dp(44), dp(44)));

                TextView title = new TextView(this);
                title.setText("Verifying Ebirr Receiver...");
                title.setTextColor(Color.parseColor("#111827"));
                title.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f);
                title.setGravity(Gravity.CENTER);
                LinearLayout.LayoutParams titleLp = new LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.WRAP_CONTENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                );
                titleLp.topMargin = dp(16);
                card.addView(title, titleLp);

                TextView sub = new TextView(this);
                sub.setText("Checking name securely. No money will be sent.");
                sub.setTextColor(Color.parseColor("#6B7280"));
                sub.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f);
                sub.setGravity(Gravity.CENTER);
                LinearLayout.LayoutParams subLp = new LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.WRAP_CONTENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                );
                subLp.topMargin = dp(6);
                card.addView(sub, subLp);

                Button cancelBtn = new Button(this);
                cancelBtn.setText("Cancel");
                cancelBtn.setAllCaps(false);
                cancelBtn.setTextColor(Color.parseColor("#3FA151"));
                cancelBtn.setBackgroundColor(Color.TRANSPARENT);
                cancelBtn.setOnClickListener(v -> cancelActiveUssdDialog());
                LinearLayout.LayoutParams btnLp = new LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.WRAP_CONTENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                );
                btnLp.topMargin = dp(12);
                card.addView(cancelBtn, btnLp);

                root.addView(card, new LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                ));

                int type = Build.VERSION.SDK_INT >= 26
                    ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
                    : WindowManager.LayoutParams.TYPE_PHONE;
                WindowManager.LayoutParams lp = new WindowManager.LayoutParams(
                    WindowManager.LayoutParams.MATCH_PARENT,
                    WindowManager.LayoutParams.MATCH_PARENT,
                    type,
                    WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN
                        | WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON,
                    PixelFormat.TRANSLUCENT
                );
                lp.gravity = Gravity.CENTER;
                overlayWindowManager.addView(root, lp);
                overlayView = root;
            } catch (Throwable ignored) {
                overlayView = null;
            }
        });
    }

    public void hideLoadingOverlay() {
        mainHandler.post(() -> {
            if (overlayView != null && overlayWindowManager != null) {
                try {
                    overlayWindowManager.removeView(overlayView);
                } catch (Throwable ignored) {}
            }
            overlayView = null;
        });
    }

    private int dp(int val) {
        return Math.round(TypedValue.applyDimension(
            TypedValue.COMPLEX_UNIT_DIP,
            val,
            getResources().getDisplayMetrics()
        ));
    }
}
