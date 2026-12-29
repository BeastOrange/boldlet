(() => {
  if (document.contentType !== "text/html" || !document.body) return;

  const site = location.hostname;
  const pauseKey = "paused:" + site;
  const keys = [...Object.keys(Boldlet.defaults), pauseKey];
  let stop, active;
  const launcher = createBoldletLauncher();
  const cache = new Map();
  const language = prefs => prefs?.language ? prefs.language === "zh" : chrome.i18n.getUILanguage().startsWith("zh");
  let revision = 0;
  // A shortcut can explicitly format just this document, even when automatic
  // formatting is off. Navigation or a change of the auto/pause setting ends it.
  let manual = false;

  async function refresh() {
    const request = ++revision;
    const values = await chrome.storage.local.get([...keys, "displayPrefs", "showLauncher", "contrast"]);
    if (request !== revision) return;
    const options = Boldlet.settings(values);
    options.contrast = BoldletContrast.normalize(values.contrast);
    const zh = language(values.displayPrefs);
    launcher.update(values.showLauncher, values.displayPrefs, zh);
    if (options.enabled && !values[pauseKey]) manual = false;
    if (!manual && (!options.enabled || values[pauseKey])) {
      Boldlet.keepLines(document);
      stop?.();
      stop = active = undefined;
      cache.clear();
      BoldletSpeech.release();
      return;
    }
    if (active) {
      if (active.contrast !== options.contrast) stop.contrast(active.contrast = options.contrast);
      if (active.linking && options.linking && active.zh !== zh) Boldlet.relabel(document, zh);
      active.zh = zh;
      if (active.strength !== options.strength) {
        active.strength = options.strength;
        Boldlet.reweight(document, active.strength);
      }
      if (options.linking || active.mode !== options.mode) Boldlet.keepLines(document);
      const update = () => {
        if (!options.linking) BoldletSpeech.release();
        stop.restyle(options.mode, options.linking);
      };
      if (active.mode !== options.mode) update();
      else if (active.linking && !options.linking) Boldlet.hideLines(document, update);
      else if (active.linking !== options.linking) update();
      return;
    }
    active = {...options, zh};
    stop = createBoldletReader(active, text => chrome.i18n.detectLanguage(text), cache);
  }

  chrome.storage.local.onChanged.addListener(changes => {
    if (changes.contrast && active) {
      active.contrast = BoldletContrast.normalize(changes.contrast.newValue);
      stop.contrast(active.contrast);
    }
    if ("enabled" in changes || pauseKey in changes) manual = false;
    if (changes.displayPrefs || changes.showLauncher || keys.some(key => key in changes) ||
        (changes.contrast && !active)) refresh();
  });
  chrome.runtime.onMessage.addListener((message, sender, respond) => {
    if (sender.id !== chrome.runtime.id) return;
    if (message.type === "boldlet:site") respond({site,manual,hiddenHere:launcher.hiddenHere});
    if (message.type === "boldlet:launcher-restore") {
      launcher.restore();
      respond({restored:true});
    }
    if (message.type === "boldlet:launcher-session") launcher.session(message.hidden);
    if (message.type === "boldlet:apply" || message.type === "boldlet:restore") {
      manual = message.type === "boldlet:apply";
      refresh().then(() => respond({manual}), () => respond({error:"settings"}));
      return true;
    }
    if (message.type === "boldlet:excerpt") {
      // The card tab asks once after a click, never on selectionchange.
      const selection = getSelection();
      const editable = node => (node?.nodeType === Node.ELEMENT_NODE ? node : node?.parentElement)
        ?.closest("input,textarea,[contenteditable],[role=textbox]");
      if (!selection || selection.isCollapsed || editable(document.activeElement) ||
          editable(selection.anchorNode) || editable(selection.focusNode)) {
        respond({text:""});
        return;
      }
      const text = selection.toString().trim();
      respond(text.length > 4096 ? {tooLong:true} : {text});
      return;
    }
    if (message.type === "boldlet:extract") {
      extractBoldletArticle().then(respond, () => respond({ error: "empty" }));
      return true;
    }
  });
  refresh();
})();
