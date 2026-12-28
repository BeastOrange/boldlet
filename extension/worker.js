importScripts("commands.js");

// Keep session storage private to extension pages. Only a boolean crosses the
// boundary, and only when an article first needs a button or visibility changes.
chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (sender.id !== chrome.runtime.id || sender.frameId !== 0 || !sender.tab) return;
  if (message.type === "boldlet:launcher-query") {
    chrome.storage.session.get("hideLauncher").then(
      state => respond({hidden:state.hideLauncher === true}), () => respond({error:true}));
    return true;
  }
  if (message.type === "boldlet:launcher-hide-session" && sender.tab.active) {
    chrome.storage.session.set({hideLauncher:true}).then(
      () => respond({hidden:true}), () => respond({error:true}));
    return true;
  }
});

chrome.storage.session.onChanged.addListener(async changes => {
  if (!changes.hideLauncher) return;
  const message = {type:"boldlet:launcher-session", hidden:changes.hideLauncher.newValue === true};
  const tabs = await chrome.tabs.query({});
  // Browser-internal pages and tabs opened before installation have no receiver.
  for (const {id} of tabs) {
    if (id >= 0) chrome.tabs.sendMessage(id, message, {frameId:0}).catch(() => {});
  }
});
