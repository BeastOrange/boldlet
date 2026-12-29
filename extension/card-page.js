(async () => {
  const tab = Number(new URLSearchParams(location.search).get("tab"));
  const [excerpt, values] = await Promise.all([
    Number.isInteger(tab) && tab > 0
      ? chrome.tabs.sendMessage(tab, {type:"boldlet:excerpt"}).catch(() => null) : null,
    chrome.storage.local.get(Object.keys(Boldlet.defaults)).catch(() => ({})),
    BoldletUI.ready,
  ]);
  document.title = BoldletUI.zh ? "阅读卡片 | boldlet" : "Reading card | boldlet";
  const close = () => window.close();
  BoldletCards.editor(document.querySelector("main"), {
    text:excerpt?.text, tooLong:excerpt?.tooLong, settings:Boldlet.settings(values), close,
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && !event.isComposing) close();
  });
})();
