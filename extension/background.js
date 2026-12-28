chrome.runtime.onInstalled.addListener(({ reason }) => {
  if (reason === "install") chrome.tabs.create({ url: chrome.runtime.getURL("guide.html") });
});

// Let Chrome own the accelerator and any user remapping. A command never
// changes saved settings, opens a window or reaches another tab.
async function applyPreferences(command, tab) {
  if (command !== "apply-preferences") return;
  const current = tab ?? (await chrome.tabs.query({ active: true, lastFocusedWindow: true }))[0];
  if (current?.id >= 0) {
    // Browser pages and tabs opened before installation may have no receiver.
    await chrome.tabs.sendMessage(current.id, { type: "boldlet:apply" }, { frameId: 0 }).catch(() => {});
  }
}
chrome.commands.onCommand.addListener(applyPreferences);
