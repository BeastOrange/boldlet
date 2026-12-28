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

async function openSettings(tab) {
  try {
    await chrome.action.openPopup({ windowId: tab.windowId });
  } catch {
    // Chrome 112–126 cannot open a user-installed action programmatically.
    // Keep the same popup and bind its controls to the original article.
    await chrome.windows.create({
      type: "popup", width: 368, height: 565,
      url: chrome.runtime.getURL("popup.html?tab=" + tab.id),
    });
  }
}

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (message.type !== "boldlet:settings" || sender.id !== chrome.runtime.id ||
      sender.frameId !== 0 || !sender.tab?.active) return;
  openSettings(sender.tab).then(() => respond(true), () => respond(false));
  return true;
});
