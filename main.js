const { app, BrowserWindow, Menu, ipcMain, dialog, screen } = require("electron");
const path = require("path");
const fs = require("fs");

/* 寸记 V1.0 Windows 版。
   数据文件：默认在安装目录（exe 所在文件夹）旁 data/cunji-data.json，
   若不可写（如 Program Files）回退 userData 并告知渲染层。
   旧版 data/zhiji-data.json 存在时自动沿用/迁移。 */
function configPath() { return path.join(app.getPath("userData"), "cunji-config.json"); }
function readConfig() {
  try { return JSON.parse(fs.readFileSync(configPath(), "utf8")); } catch (e) { return {}; }
}
function writeConfig(cfg) {
  try {
    fs.mkdirSync(path.dirname(configPath()), { recursive: true });
    fs.writeFileSync(configPath(), JSON.stringify(cfg, null, 2));
  } catch (e) { /* 配置写失败不阻塞使用 */ }
}
function isWritableFile(file) {
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const probe = file + ".probe";
    fs.writeFileSync(probe, "ok");
    fs.unlinkSync(probe);
    return true;
  } catch (e) { return false; }
}
function defaultDataPath() {
  const exeDir = path.dirname(app.getPath("exe"));
  const fresh = path.join(exeDir, "data", "cunji-data.json");
  const legacy = path.join(exeDir, "data", "zhiji-data.json");
  if (!fs.existsSync(fresh) && fs.existsSync(legacy)) {
    try { fs.copyFileSync(legacy, fresh); } catch (e) { return legacy; }
  }
  return fresh;
}
function resolveDataPath() {
  const cfg = readConfig();
  if (cfg.dataPath) {
    if (isWritableFile(cfg.dataPath)) return { path: cfg.dataPath, fallback: false, custom: true };
    return { path: path.join(app.getPath("userData"), "data", "cunji-data.json"), fallback: true, custom: true, wanted: cfg.dataPath };
  }
  const def = defaultDataPath();
  if (isWritableFile(def)) return { path: def, fallback: false, custom: false };
  return { path: path.join(app.getPath("userData"), "data", "cunji-data.json"), fallback: true, custom: false, wanted: def };
}
/* 本地多用户：config.users=[{id,name}], currentUserId。
   第一个用户沿用原数据文件（cunji-data.json / 自定义路径），现有数据不丢失；
   其他用户各一个文件 cunji-data-<id>.json，放在同一文件夹。 */
function ensureUsers(cfg) {
  if (!Array.isArray(cfg.users) || !cfg.users.length) cfg.users = [{ id: "u1", name: "用户1" }];
  if (!cfg.users.find(u => u.id === cfg.currentUserId)) cfg.currentUserId = cfg.users[0].id;
  return cfg;
}
function currentUser(cfg) { cfg = ensureUsers(cfg || readConfig()); return cfg.users.find(u => u.id === cfg.currentUserId); }
function userDataPath(cfg) {
  const base = resolveDataPath();
  const u = currentUser(cfg);
  if (!u || u.id === (ensureUsers(cfg).users[0] || {}).id) return base;
  const p = path.join(path.dirname(base.path), "cunji-data-" + u.id + ".json");
  if (isWritableFile(p)) return { path: p, fallback: base.fallback, custom: base.custom, wanted: base.wanted };
  return { path: path.join(app.getPath("userData"), "data", "cunji-data-" + u.id + ".json"), fallback: true, custom: base.custom, wanted: p };
}
function loadCurrent() {
  const cfg = ensureUsers(readConfig()); writeConfig(cfg);
  dataInfo = userDataPath(cfg);
  let data = null;
  try { const raw = fs.readFileSync(dataInfo.path, "utf8"); if (raw.trim()) data = JSON.parse(raw); } catch (e) { data = null; }
  // 第一个用户首次升级：若其文件为空且 profile 有名字，用作用户名（仅展示）
  return { data, path: dataInfo.path, fallback: dataInfo.fallback, custom: dataInfo.custom, wanted: dataInfo.wanted || null, users: cfg.users, currentUserId: cfg.currentUserId };
}
let dataInfo = null;
let mainWin = null;
let floatWin = null;
let floatSections = { pomo: true, checkin: false };
let lastFloatState = null;

ipcMain.handle("data:load", () => loadCurrent());
ipcMain.handle("users:add", (_e, name) => {
  const cfg = ensureUsers(readConfig());
  const id = "u" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  cfg.users.push({ id, name: String(name || "新用户").trim() || "新用户" });
  cfg.currentUserId = id; writeConfig(cfg);
  return loadCurrent();
});
ipcMain.handle("users:switch", (_e, id) => {
  const cfg = ensureUsers(readConfig());
  if (!cfg.users.find(u => u.id === id)) return { ok: false, error: "用户不存在" };
  cfg.currentUserId = id; writeConfig(cfg);
  return Object.assign({ ok: true }, loadCurrent());
});
ipcMain.handle("users:rename", (_e, id, name) => {
  const cfg = ensureUsers(readConfig());
  const u = cfg.users.find(x => x.id === id);
  if (u && String(name || "").trim()) { u.name = String(name).trim(); writeConfig(cfg); }
  return { ok: true, users: cfg.users, currentUserId: cfg.currentUserId };
});
ipcMain.handle("users:delete", (_e, id) => {
  const cfg = ensureUsers(readConfig());
  if (cfg.users.length <= 1) return { ok: false, error: "至少保留一个用户" };
  if (id === cfg.currentUserId) return { ok: false, error: "不能删除当前用户，请先切换到其他用户" };
  if (id === cfg.users[0].id) return { ok: false, error: "不能删除第一个用户" };
  const base = resolveDataPath();
  const file = path.join(path.dirname(base.path), "cunji-data-" + id + ".json");
  cfg.users = cfg.users.filter(u => u.id !== id); writeConfig(cfg);
  try { if (fs.existsSync(file)) fs.unlinkSync(file); } catch (e) {}
  try { const alt = path.join(app.getPath("userData"), "data", "cunji-data-" + id + ".json"); if (fs.existsSync(alt)) fs.unlinkSync(alt); } catch (e) {}
  return { ok: true, users: cfg.users, currentUserId: cfg.currentUserId };
});
ipcMain.handle("data:save", (_e, json) => {
  if (!dataInfo) dataInfo = userDataPath(ensureUsers(readConfig()));
  try {
    fs.mkdirSync(path.dirname(dataInfo.path), { recursive: true });
    const tmp = dataInfo.path + ".tmp";
    fs.writeFileSync(tmp, json);
    fs.renameSync(tmp, dataInfo.path);
    return { ok: true, path: dataInfo.path };
  } catch (err) {
    return { ok: false, error: String((err && err.message) || err), path: dataInfo.path };
  }
});
ipcMain.handle("data:chooseFolder", async () => {
  const r = await dialog.showOpenDialog({ title: "选择数据存放文件夹", properties: ["openDirectory", "createDirectory"] });
  if (r.canceled || !r.filePaths.length) return null;
  return path.join(r.filePaths[0], "cunji-data.json");
});
ipcMain.handle("data:chooseFile", async () => {
  const r = await dialog.showSaveDialog({
    title: "指定数据文件",
    defaultPath: dataInfo ? dataInfo.path : "cunji-data.json",
    filters: [{ name: "寸记数据", extensions: ["json"] }],
  });
  if (r.canceled || !r.filePath) return null;
  return r.filePath;
});
ipcMain.handle("data:setPath", (_e, newPath, json) => {
  if (!newPath) return { ok: false, error: "路径为空" };
  if (!isWritableFile(newPath)) return { ok: false, error: "该位置不可写（可能需要管理员权限），请换一个文件夹。" };
  try {
    fs.mkdirSync(path.dirname(newPath), { recursive: true });
    const cfg = ensureUsers(readConfig()); cfg.dataPath = newPath; writeConfig(cfg);
    dataInfo = userDataPath(cfg);
    if (json) { fs.mkdirSync(path.dirname(dataInfo.path), { recursive: true }); fs.writeFileSync(dataInfo.path, json); }
    return { ok: true, path: dataInfo.path };
  } catch (err) {
    return { ok: false, error: String((err && err.message) || err) };
  }
});
ipcMain.handle("data:resetPath", () => {
  const cfg = ensureUsers(readConfig()); delete cfg.dataPath; writeConfig(cfg);
  dataInfo = userDataPath(cfg);
  return { ok: true, path: dataInfo.path, fallback: dataInfo.fallback, wanted: dataInfo.wanted || null };
});

/* ---------- 浮窗：系统级置顶、半透明、可拖动位置、可改大小 ----------
   一个浮窗两部分（番茄钟 / 每日打卡），可只显示其一或合并显示上下两部分。 */
function floatBounds() {
  const cfg = readConfig();
  if (cfg.floatBounds) return cfg.floatBounds;
  const wa = screen.getPrimaryDisplay().workArea;
  return { x: wa.x + wa.width - 400, y: wa.y + 40, width: 380, height: 640 };
}
function saveFloatBounds() {
  if (!floatWin || floatWin.isDestroyed()) return;
  const cfg = readConfig();
  cfg.floatBounds = floatWin.getBounds();
  cfg.floatSections = floatSections;
  writeConfig(cfg);
}
function createFloat() {
  const cfg = readConfig();
  if (cfg.floatSections) floatSections = cfg.floatSections;
  floatWin = new BrowserWindow({
    ...floatBounds(),
    minWidth: 240, minHeight: 180,
    frame: false, transparent: true, alwaysOnTop: true,
    resizable: true, movable: true, skipTaskbar: true,
    title: "寸记浮窗",
    webPreferences: {
      contextIsolation: true, nodeIntegration: false,
      preload: path.join(__dirname, "preload.js"),
    },
  });
  floatWin.setAlwaysOnTop(true, "screen-saver");
  floatWin.setOpacity(cfg.floatOpacity!=null?cfg.floatOpacity:0.94);
  floatWin.loadFile(path.join(__dirname, "app", "float.html"));
  floatWin.webContents.on("did-finish-load", () => {
    floatWin.webContents.send("float:sections", floatSections);
    floatWin.webContents.send("float:opacity", cfg.floatOpacity!=null?cfg.floatOpacity:0.94);
    if (lastFloatState) floatWin.webContents.send("float:state", lastFloatState);
    if (mainWin && !mainWin.isDestroyed()) mainWin.webContents.send("float:cmd", { type: "request-state" });
  });
  floatWin.on("moved", saveFloatBounds);
  floatWin.on("resized", saveFloatBounds);
  floatWin.on("closed", () => { floatWin = null; });
}
ipcMain.handle("float:open", (_e, which) => {
  // 打开哪部分就显示哪部分；两部分都开过则合并显示
  if (which === "pomo") floatSections.pomo = true;
  if (which === "checkin") floatSections.checkin = true;
  if (!floatWin || floatWin.isDestroyed()) createFloat();
  else {
    floatWin.show();
    floatWin.webContents.send("float:sections", floatSections);
    if (lastFloatState) floatWin.webContents.send("float:state", lastFloatState);
  }
  saveFloatBounds();
  return { ok: true, sections: floatSections };
});
ipcMain.handle("float:close", () => {
  saveFloatBounds();
  if (floatWin && !floatWin.isDestroyed()) floatWin.close();
  return { ok: true };
});
ipcMain.on("float:state", (_e, state) => {
  lastFloatState = state;
  if (floatWin && !floatWin.isDestroyed()) floatWin.webContents.send("float:state", state);
});
ipcMain.on("float:cmd", (_e, cmd) => {
  if (mainWin && !mainWin.isDestroyed()) mainWin.webContents.send("float:cmd", cmd);
});
ipcMain.on("float:sections", (_e, sections) => {
  floatSections = sections;
  saveFloatBounds();
});

function createWindow() {
  mainWin = new BrowserWindow({
    width: 1380, height: 900, minWidth: 1024, minHeight: 620,
    title: "寸记",
    icon: path.join(__dirname, "app", "logo.png"),
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true, nodeIntegration: false,
      preload: path.join(__dirname, "preload.js"),
    },
  });
  Menu.setApplicationMenu(null);
  mainWin.loadFile(path.join(__dirname, "app", "index.html"));
  mainWin.on("closed", () => {
    mainWin = null;
    if (floatWin && !floatWin.isDestroyed()) floatWin.close();
  });
}

app.whenReady().then(() => {
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});
app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

ipcMain.on("float:opacity", (_e, v) => {
  const val = Math.max(0.3, Math.min(1, Number(v) || 0.94));
  const cfg = readConfig(); cfg.floatOpacity = val; writeConfig(cfg);
  if (floatWin && !floatWin.isDestroyed()) floatWin.setOpacity(val);
});
