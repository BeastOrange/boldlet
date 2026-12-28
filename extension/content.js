(() => {
  if (document.contentType !== "text/html" || !document.body) return;

  const site = location.hostname;
  const pauseKey = "paused:" + site;
  const keys = [...Object.keys(Boldlet.defaults), pauseKey];
  let stop, active;
  const cache = new Map();
  const language = prefs => prefs?.language ? prefs.language === "zh" : chrome.i18n.getUILanguage().startsWith("zh");
  let revision = 0;

  async function refresh() {
    const request = ++revision;
    const values = await chrome.storage.local.get([...keys, "displayPrefs"]);
    if (request !== revision) return;
    const options = Boldlet.settings(values);
    if (!options.enabled || values[pauseKey]) {
      stop?.();
      stop = active = undefined;
      cache.clear();
      return;
    }
    if (active?.mode === options.mode && active.linking === options.linking) {
      if (active.strength !== options.strength) {
        active.strength = options.strength;
        Boldlet.reweight(document, active.strength);
      }
      return;
    }
    if (options.linking) await BoldletSpeech.load();
    if (request !== revision) return;
    stop?.();
    active = {...options, zh:language(values.displayPrefs)};
    stop = createBoldletReader(active, text => chrome.i18n.detectLanguage(text), cache);
  }

  chrome.storage.local.onChanged.addListener(changes => {
    if (changes.displayPrefs && active?.linking) {
      const zh = language(changes.displayPrefs.newValue);
      if (zh !== active.zh) Boldlet.relabel(document, active.zh = zh);
    }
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
