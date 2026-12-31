/* 寸记 PWA service worker：离线缓存 app 文件。
   只在 http/https 网页环境注册（见 pwa.js），Windows Electron(file://) 与安卓原生版不受影响。
   策略：先用缓存秒开，同时后台拉新版更新缓存（stale-while-revalidate），
   这样断网能打开，联网时下次打开就是新版。数据不在这里，数据在 localStorage。 */
var CACHE = "cunji-pwa-v1";
var ASSETS = [
  "./",
  "index.html",
  "mobile.css",
  "mobile-bridge.js",
  "pwa.js",
  "manifest.webmanifest",
  "logo.png",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon-maskable-512.png"
];

self.addEventListener("install", function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) { return c.addAll(ASSETS); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) {
        return k === CACHE ? null : caches.delete(k);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (e) {
  if (e.request.method !== "GET") return;
  var url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return;
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then(function (hit) {
      var network = fetch(e.request).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(e.request, copy); });
        }
        return res;
      }).catch(function () { return hit; });
      return hit || network;
    })
  );
});

/* 页面请求弹通知时（番茄结束），优先用 service worker 通知，
   这样切到后台/锁屏时也尽量能提醒；是否弹出取决于浏览器与系统权限。 */
self.addEventListener("message", function (e) {
  var d = e.data || {};
  if (d.type === "cunji-notify" && self.registration.showNotification) {
    self.registration.showNotification(d.title || "寸记", {
      body: d.body || "",
      icon: "icons/icon-192.png",
      badge: "icons/icon-192.png",
      tag: "cunji-pomo"
    }).catch(function () {});
  }
});

self.addEventListener("notificationclick", function (e) {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (list) {
    for (var i = 0; i < list.length; i++) {
      if ("focus" in list[i]) return list[i].focus();
    }
    if (clients.openWindow) return clients.openWindow("./");
  }));
});
