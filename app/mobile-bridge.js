/* 寸记安卓桥：仅在 Capacitor 原生环境生效，Windows(Electron)/浏览器不受影响。
   提供与 preload.js 相同的 window.cunjiAPI 接口，数据存手机本地 localStorage
   （键名与网页版一致，导出/导入 JSON 与 Windows/网页互通）。
   浮窗走原生插件 CunjiOverlay（SYSTEM_ALERT_WINDOW 前台服务，见 android-overlay/）；
   通知走 @capacitor/local-notifications。插件不存在时安全降级。 */
(function () {
  var cap = window.Capacitor;
  if (!cap || !cap.isNativePlatform || !cap.isNativePlatform()) return;
  var plugins = cap.Plugins || {};
  function users() {
    try { var u = JSON.parse(localStorage.getItem("cunji-users") || "null");
      if (u && u.users && u.users.length) return u; } catch (e) {}
    return { users: [{ id: "u1", name: "用户1" }], currentUserId: "u1" };
  }
  function saveUsers(u) { localStorage.setItem("cunji-users", JSON.stringify(u)); }
  function key(id) { return id === "u1" ? "cunji-data" : "cunji-data-" + id; }
  function load(id) {
    var u = users(); var raw = null;
    try { raw = JSON.parse(localStorage.getItem(key(id || u.currentUserId)) || "null"); } catch (e) {}
    return { users: u.users, currentUserId: u.currentUserId, data: raw, path: "手机本地存储", fallback: false };
  }
  var lastFloatState = null, floatCbs = { cmd: [], opacity: [], sections: [] };
  if (plugins.CunjiOverlay && plugins.CunjiOverlay.addListener) {
    plugins.CunjiOverlay.addListener("cmd", function (c) { floatCbs.cmd.forEach(function (f) { f(c); }); });
  }
  window.cunjiAPI = window.zhijiAPI = {
    loadData: function () { return Promise.resolve(load()); },
    saveData: function (json) { localStorage.setItem(key(users().currentUserId), json); return Promise.resolve({ ok: true }); },
    chooseFolder: function () { return Promise.resolve(null); },
    chooseFile: function () { return Promise.resolve(null); },
    setDataPath: function () { return Promise.resolve({ ok: false, error: "安卓版数据存在手机本地，请用导出/导入 JSON 备份。" }); },
    resetDataPath: function () { return Promise.resolve(load()); },
    addUser: function (name) { var u = users(); var id = "u" + Date.now();
      u.users.push({ id: id, name: name || "新用户" }); u.currentUserId = id; saveUsers(u);
      return Promise.resolve(load(id)); },
    switchUser: function (id) { var u = users(); u.currentUserId = id; saveUsers(u);
      return Promise.resolve(load(id)); },
    renameUser: function (id, name) { var u = users();
      u.users.forEach(function (x) { if (x.id === id) x.name = name; }); saveUsers(u);
      return Promise.resolve({ users: u.users, currentUserId: u.currentUserId }); },
    deleteUser: function (id) { var u = users();
      if (u.users[0] && u.users[0].id === id) return Promise.resolve({ ok: false, error: "第一个用户不能删除" });
      u.users = u.users.filter(function (x) { return x.id !== id; });
      if (u.currentUserId === id) u.currentUserId = u.users[0].id;
      localStorage.removeItem(key(id)); saveUsers(u);
      return Promise.resolve({ users: u.users, currentUserId: u.currentUserId }); },
    openFloat: function (which) {
      if (plugins.CunjiOverlay) return plugins.CunjiOverlay.show({ mode: which || "both", state: lastFloatState || {} })
        .catch(function (e) { alert("打开悬浮窗失败：" + (e && e.message || e) + "\n请到系统设置里允许寸记「显示在其他应用上层」。"); });
      alert("悬浮窗插件未就绪。"); return Promise.resolve();
    },
    closeFloat: function () { if (plugins.CunjiOverlay) return plugins.CunjiOverlay.hide(); return Promise.resolve(); },
    floatState: function (s) { lastFloatState = s;
      if (plugins.CunjiOverlay) plugins.CunjiOverlay.update({ state: s }).catch(function () {}); },
    floatCmd: function () {}, floatSections: function () {}, floatOpacity: function () {},
    onFloatOpacity: function (cb) { floatCbs.opacity.push(cb); },
    onFloatState: function () {},
    onFloatCmd: function (cb) { floatCbs.cmd.push(cb); },
    onFloatSections: function (cb) { floatCbs.sections.push(cb); }
  };
  /* 番茄结束/打卡提醒：window.cunjiNotify(标题, 内容, Date) */
  window.cunjiNotify = function (title, body, at) {
    var ln = plugins.LocalNotifications; if (!ln) return Promise.resolve(false);
    return ln.requestPermissions().then(function () {
      return ln.schedule({ notifications: [{ id: Math.floor(Math.random() * 1e9), title: title, body: body,
        schedule: at ? { at: at } : undefined }] });
    }).then(function () { return true; }).catch(function () { return false; });
  };
})();
