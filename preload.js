const { contextBridge, ipcRenderer } = require("electron");
const api = {
  loadData: () => ipcRenderer.invoke("data:load"),
  saveData: (json) => ipcRenderer.invoke("data:save", json),
  chooseFolder: () => ipcRenderer.invoke("data:chooseFolder"),
  chooseFile: () => ipcRenderer.invoke("data:chooseFile"),
  setDataPath: (p, json) => ipcRenderer.invoke("data:setPath", p, json),
  resetDataPath: () => ipcRenderer.invoke("data:resetPath"),
  addUser: (name) => ipcRenderer.invoke("users:add", name),
  switchUser: (id) => ipcRenderer.invoke("users:switch", id),
  renameUser: (id, name) => ipcRenderer.invoke("users:rename", id, name),
  deleteUser: (id) => ipcRenderer.invoke("users:delete", id),
  openFloat: (which) => ipcRenderer.invoke("float:open", which),
  closeFloat: () => ipcRenderer.invoke("float:close"),
  floatState: (state) => ipcRenderer.send("float:state", state),
  floatCmd: (cmd) => ipcRenderer.send("float:cmd", cmd),
  floatSections: (sections) => ipcRenderer.send("float:sections", sections),
  floatOpacity: (v) => ipcRenderer.send("float:opacity", v),
  onFloatOpacity: (cb) => ipcRenderer.on("float:opacity", (_e, v) => cb(v)),
  onFloatState: (cb) => ipcRenderer.on("float:state", (_e, s) => cb(s)),
  onFloatCmd: (cb) => ipcRenderer.on("float:cmd", (_e, c) => cb(c)),
  onFloatSections: (cb) => ipcRenderer.on("float:sections", (_e, s) => cb(s)),
};
contextBridge.exposeInMainWorld("cunjiAPI", api);
contextBridge.exposeInMainWorld("zhijiAPI", api);
