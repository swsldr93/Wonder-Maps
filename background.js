importScripts("shared.js");

chrome.commands.onCommand.addListener(function (command) {
  if (command !== "toggle-grade") return;
  rsLoad(function (s) {
    s.enabled = !s.enabled;
    chrome.storage.local.set({ rs_settings: s });
  });
});
