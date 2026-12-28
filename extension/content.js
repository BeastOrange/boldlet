(() => {
  if (document.contentType !== "text/html" || !document.body) return;

  const site = location.hostname;
  const pauseKey = "paused:" + site;
  const keys = [...Object.keys(Boldlet.defaults), pauseKey];
  let stop;
  let revision = 0;

  async function refresh() {
    const request = ++revision;
    const values = await chrome.storage.local.get(keys);
    if (request !== revision) return;
    stop?.();
    stop = undefined;
    const options = Boldlet.settings(values);
    if (options.enabled && !values[pauseKey]) {
      stop = createBoldletReader(options, text => chrome.i18n.detectLanguage(text));
    }
  }

  chrome.storage.local.onChanged.addListener(changes => {
    if (keys.some(key => key in changes)) refresh();
  });
  chrome.runtime.onMessage.addListener((message, sender, respond) => {
    if (message.type === "boldlet:site") respond({ site });
    if (message.type === "boldlet:extract" && sender.id === chrome.runtime.id) {
      extractBoldletArticle().then(respond, () => respond({ error: "empty" }));
      return true;
    }
  });
  refresh();
})();
