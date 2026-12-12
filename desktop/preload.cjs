const { contextBridge, ipcRenderer } = require("electron");

// The main process passes --pomo-mini=true via additionalArguments for the
// pop-out window; the main window gets =false.
const isMini = process.argv.includes("--pomo-mini=true");

contextBridge.exposeInMainWorld("pomoDesktop", {
  isMini,
  showMini: () => ipcRenderer.send("pomo:show-mini"),
  hideMini: () => ipcRenderer.send("pomo:hide-mini"),
  focusMain: () => ipcRenderer.send("pomo:focus-main"),
  setMiniSize: (size) => ipcRenderer.send("pomo:set-mini-size", size),
  setClickThrough: (enabled) => ipcRenderer.send("pomo:set-click-through", Boolean(enabled)),
  onClickThroughChanged: (callback) => {
    const listener = (_event, enabled) => callback(Boolean(enabled));
    ipcRenderer.on("pomo:click-through-changed", listener);
    return () => ipcRenderer.removeListener("pomo:click-through-changed", listener);
  },
});
