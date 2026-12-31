/* 寸记 PWA 桥：只在普通网页(http/https)环境生效。
   Windows Electron 是 file://，直接跳过；安卓 Capacitor 原生环境也跳过（它有自己的桥）。
   作用：注册 service worker（离线打开）、提供番茄结束通知（尽力而为）。
   数据仍由 index.html 存浏览器 localStorage，与其他版本靠导出/导入 JSON 互通。 */
(function () {
  if (!/^https?:$/.test(location.protocol)) return;
  var cap = window.Capacitor;
  if (cap && cap.isNativePlatform && cap.isNativePlatform()) return;

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("sw.js").catch(function () {});
    });
  }

  /* 开始番茄时顺便请求通知权限（用户手势触发，浏览器才允许弹授权框） */
  window.cunjiPwaAskNotify = function () {
    try {
      if ("Notification" in window && Notification.permission === "default") {
        Notification.requestPermission().catch(function () {});
      }
    } catch (e) {}
  };

  /* 番茄结束提醒：优先 service worker 通知，其次页面通知；都没权限就靠页面内弹窗+响铃 */
  window.cunjiPwaNotify = function (title, body) {
    try {
      if (!("Notification" in window) || Notification.permission !== "granted") return;
      if (navigator.serviceWorker && navigator.serviceWorker.controller) {
        navigator.serviceWorker.controller.postMessage({ type: "cunji-notify", title: title, body: body });
      } else {
        new Notification(title, { body: body, icon: "icons/icon-192.png" });
      }
    } catch (e) {}
  };
})();
