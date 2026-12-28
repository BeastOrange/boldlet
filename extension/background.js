chrome.runtime.onInstalled.addListener(({ reason }) => {
  if (reason === "install") chrome.tabs.create({ url: chrome.runtime.getURL("guide.html") });
});

let sounds;
chrome.runtime.onMessage.addListener((request, sender, respond) => {
  if (request?.type !== "boldlet:sounds" || sender.id !== chrome.runtime.id) return;
  sounds ??= fetch(chrome.runtime.getURL("vendor/sounds.json")).then(response => response.json());
  sounds.then(respond, () => { sounds = undefined; respond(null); });
  return true;
});
