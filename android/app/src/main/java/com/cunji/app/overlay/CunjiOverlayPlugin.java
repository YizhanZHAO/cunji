package com.cunji.app.overlay;

import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** 寸记悬浮窗插件：JS 侧 window.Capacitor.Plugins.CunjiOverlay
 *  show({mode:"pomo"|"checkin"|"both", state}) / update({state}) / hide()
 *  浮窗按钮事件以 "cmd" 回传，格式与 Windows 浮窗一致（pomo-toggle 等）。
 *  需要「显示在其他应用上层」权限，未授权时跳系统设置并 reject。 */
@CapacitorPlugin(name = "CunjiOverlay")
public class CunjiOverlayPlugin extends Plugin {
    static CunjiOverlayPlugin instance;

    @Override public void load() { instance = this; }

    static void emitCmd(String type, String id) {
        if (instance == null) return;
        JSObject o = new JSObject();
        o.put("type", type);
        if (id != null) o.put("id", id);
        instance.notifyListeners("cmd", o);
    }

    @PluginMethod
    public void show(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 23 && !Settings.canDrawOverlays(getContext())) {
            Intent i = new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                    Uri.parse("package:" + getContext().getPackageName()));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
            call.reject("尚未允许悬浮窗权限，已打开系统设置，允许后请再点一次打开浮窗。");
            return;
        }
        Intent i = new Intent(getContext(), OverlayService.class);
        i.putExtra("mode", call.getString("mode", "both"));
        JSObject state = call.getObject("state");
        i.putExtra("state", state != null ? state.toString() : "{}");
        if (Build.VERSION.SDK_INT >= 26) getContext().startForegroundService(i);
        else getContext().startService(i);
        call.resolve();
    }

    @PluginMethod
    public void update(PluginCall call) {
        JSObject state = call.getObject("state");
        OverlayService.updateState(state != null ? state.toString() : "{}");
        call.resolve();
    }

    @PluginMethod
    public void hide(PluginCall call) {
        getContext().stopService(new Intent(getContext(), OverlayService.class));
        call.resolve();
    }
}
