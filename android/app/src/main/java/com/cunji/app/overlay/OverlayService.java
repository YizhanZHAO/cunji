package com.cunji.app.overlay;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

import com.cunji.app.MainActivity;

import org.json.JSONArray;
import org.json.JSONObject;

/** 系统级悬浮小窗（前台服务保活）：番茄倒计时本地走秒，任务可点勾选，
 *  可拖动。状态由 JS 经插件 update() 推送，按钮事件经插件 "cmd" 回传。
 *  注意：App 被系统杀掉后 WebView 暂停，勾选等命令可能延迟到下次打开 App。 */
public class OverlayService extends Service {
    private static OverlayService instance;
    private WindowManager wm;
    private LinearLayout root;
    private TextView timeView, taskView;
    private LinearLayout taskBox;
    private WindowManager.LayoutParams params;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private int remain = 0;
    private boolean running = false;
    private String mode = "both";

    static void updateState(String json) {
        if (instance != null) instance.handler.post(() -> instance.applyState(json));
    }

    @Override public IBinder onBind(Intent i) { return null; }

    @Override public void onCreate() {
        super.onCreate();
        instance = this;
        startForeground(1, buildNotification());
        wm = (WindowManager) getSystemService(WINDOW_SERVICE);
        buildView();
        handler.post(ticker);
    }

    @Override public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null) {
            mode = intent.getStringExtra("mode") != null ? intent.getStringExtra("mode") : "both";
            String s = intent.getStringExtra("state");
            if (s != null) applyState(s);
            applyMode();
        }
        return START_STICKY;
    }

    @Override public void onDestroy() {
        handler.removeCallbacks(ticker);
        if (root != null && wm != null) { try { wm.removeView(root); } catch (Exception ignored) {} }
        instance = null;
        super.onDestroy();
    }

    private Notification buildNotification() {
        String ch = "cunji-overlay";
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
            nm.createNotificationChannel(new NotificationChannel(ch, "寸记悬浮窗", NotificationManager.IMPORTANCE_LOW));
        }
        Intent open = new Intent(this, MainActivity.class);
        PendingIntent pi = PendingIntent.getActivity(this, 0, open,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder b = Build.VERSION.SDK_INT >= 26
                ? new Notification.Builder(this, ch) : new Notification.Builder(this);
        return b.setContentTitle("寸记悬浮窗运行中")
                .setContentText("点这里打开寸记")
                .setSmallIcon(android.R.drawable.ic_dialog_info)
                .setContentIntent(pi).setOngoing(true).build();
    }

    private TextView text(String s, float sp, int color, boolean bold) {
        TextView t = new TextView(this);
        t.setText(s); t.setTextSize(sp); t.setTextColor(color);
        if (bold) t.setTypeface(t.getTypeface(), android.graphics.Typeface.BOLD);
        return t;
    }

    private void buildView() {
        root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setPadding(36, 28, 36, 28);
        GradientDrawable bg = new GradientDrawable();
        bg.setColor(Color.argb(242, 255, 253, 248));
        bg.setCornerRadius(36);
        bg.setStroke(2, Color.rgb(229, 221, 203));
        root.setBackground(bg);

        LinearLayout head = new LinearLayout(this);
        head.setOrientation(LinearLayout.HORIZONTAL);
        TextView title = text("⠿ 寸记", 15, Color.rgb(43, 43, 38), true);
        title.setLayoutParams(new LinearLayout.LayoutParams(0, -2, 1));
        Button close = new Button(this); close.setText("✕");
        close.setOnClickListener(v -> stopSelf());
        head.addView(title); head.addView(close);
        root.addView(head);

        timeView = text("40:00", 40, Color.rgb(192, 57, 43), true);
        timeView.setGravity(Gravity.CENTER);
        root.addView(timeView);

        LinearLayout btns = new LinearLayout(this);
        btns.setOrientation(LinearLayout.HORIZONTAL);
        Button toggle = new Button(this); toggle.setText("暂停/继续");
        toggle.setOnClickListener(v -> CunjiOverlayPlugin.emitCmd("pomo-toggle", null));
        Button skip = new Button(this); skip.setText("跳过");
        skip.setOnClickListener(v -> CunjiOverlayPlugin.emitCmd("pomo-skip", null));
        btns.addView(toggle); btns.addView(skip);
        root.addView(btns);

        taskView = text("✅ 每日打卡", 15, Color.rgb(43, 43, 38), true);
        root.addView(taskView);
        taskBox = new LinearLayout(this);
        taskBox.setOrientation(LinearLayout.VERTICAL);
        root.addView(taskBox);

        int type = Build.VERSION.SDK_INT >= 26
                ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
                : WindowManager.LayoutParams.TYPE_PHONE;
        params = new WindowManager.LayoutParams(
                (int) (300 * getResources().getDisplayMetrics().density),
                WindowManager.LayoutParams.WRAP_CONTENT, type,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE,
                PixelFormat.TRANSLUCENT);
        params.gravity = Gravity.TOP | Gravity.END;
        params.x = 24; params.y = 160;
        wm.addView(root, params);

        final int[] start = new int[4];
        head.setOnTouchListener((v, e) -> {
            switch (e.getAction()) {
                case MotionEvent.ACTION_DOWN:
                    start[0] = params.x; start[1] = params.y;
                    start[2] = (int) e.getRawX(); start[3] = (int) e.getRawY();
                    return true;
                case MotionEvent.ACTION_MOVE:
                    params.x = start[0] - ((int) e.getRawX() - start[2]);
                    params.y = start[1] + ((int) e.getRawY() - start[3]);
                    wm.updateViewLayout(root, params);
                    return true;
            }
            return false;
        });
        applyMode();
    }

    private void applyMode() {
        if (root == null) return;
        boolean pomo = !"checkin".equals(mode);
        boolean check = !"pomo".equals(mode);
        timeView.setVisibility(pomo ? View.VISIBLE : View.GONE);
        taskView.setVisibility(check ? View.VISIBLE : View.GONE);
        taskBox.setVisibility(check ? View.VISIBLE : View.GONE);
    }

    private void applyState(String json) {
        try {
            JSONObject s = new JSONObject(json);
            JSONObject pomo = s.optJSONObject("pomo");
            if (pomo != null) {
                remain = pomo.optInt("remain", remain);
                running = pomo.optBoolean("running", false);
                renderTime();
            }
            taskBox.removeAllViews();
            JSONArray tasks = s.optJSONArray("tasks");
            if (tasks == null || tasks.length() == 0) {
                taskBox.addView(text("今天没有打卡任务", 14, Color.GRAY, false));
            } else {
                for (int i = 0; i < tasks.length(); i++) {
                    JSONObject t = tasks.getJSONObject(i);
                    boolean done = t.optBoolean("done", false);
                    TextView row = text((done ? "☑ " : "☐ ") + t.optString("title"), 16,
                            done ? Color.GRAY : Color.rgb(43, 43, 38), false);
                    row.setPadding(0, 14, 0, 14);
                    String id = t.optString("id");
                    row.setOnClickListener(v -> CunjiOverlayPlugin.emitCmd("checkin-toggle", id));
                    taskBox.addView(row);
                }
            }
        } catch (Exception ignored) {}
    }

    private void renderTime() {
        if (timeView != null)
            timeView.setText(String.format("%02d:%02d", remain / 60, remain % 60));
    }

    private final Runnable ticker = new Runnable() {
        @Override public void run() {
            if (running && remain > 0) { remain--; renderTime(); }
            handler.postDelayed(this, 1000);
        }
    };
}
