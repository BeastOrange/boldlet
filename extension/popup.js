const byId = id => document.getElementById(id);
let messages;
const message = key => messages?.[key]?.message ?? chrome.i18n.getMessage(key);
const enabled = byId("enabled");
const linking = byId("linking");
const floating = byId("floating");
const modes = document.querySelectorAll("[name=mode]");
const strength = document.querySelectorAll("[name=strength]");
const sample = byId("example");
const text = sample.textContent;
const compare = byId("compare");
const pause = byId("pause");
const reader = byId("reader");
let plain = false, drawSpeech = false;
let pauseKey, tabId;
let options = { ...Boldlet.defaults };
let paused = false, manual = false;
let hiddenHere = false, hiddenSession = false, hiddenEverywhere = false;
let marks, loading, preview;

function render(retracted = false, key) {
  enabled.checked = options.enabled;
  linking.checked = options.linking;
  floating.checked = options.showLauncher;
  for (const radio of modes) radio.checked = radio.value === options.mode;
  for (const radio of strength) radio.checked = radio.value === options.strength;
  byId("shortcut").title = message("apply");
  pause.hidden = !pauseKey;
  pause.disabled = !manual && !options.enabled;
  pause.textContent = message(manual ? "restore" : paused ? "resume" : "pause");
  reader.disabled = !tabId;
  byId("make-card").disabled = false;
  compare.querySelector("span").textContent = message(plain ? "bold" : "original");
  if (options.linking && !marks && !loading) {
    loading = BoldletSpeech.load().then(ready => {
      loading = undefined;
      if (!ready) return;
      marks = BoldletSpeech.ranges(text);
      if (options.linking) render();
    });
  }
  const links = !plain && options.linking ? marks : undefined;
  const next = plain ? "plain" : [options.mode,options.strength,links?.length,document.documentElement.lang].join("/");
  if (links || plain) Boldlet.keepLines(sample);
  if (next === preview) return;
  if (!retracted && !plain && !options.linking && sample.querySelector("[data-boldlet-sound]")) {
    return Boldlet.hideLines(sample, () => render(true));
  }
  if (key === "strength" && preview !== "plain") Boldlet.reweight(sample, options.strength);
  else Boldlet.replaceInk(sample, Boldlet.fragment(text, plain ? [] : BoldletEmphasis.ranges(text, options),
    options.strength, links, BoldletUI.zh, drawSpeech), key === "mode" ? Boldlet.inkView([sample]) : undefined);
  if (links) drawSpeech = false;
  preview = next;
}

async function save(key, value) {
  const old = key === pauseKey ? paused : options[key];
  if (key === pauseKey) paused = value;
  else options[key] = value;
  render(false, key);
  try {
    if (key === pauseKey && !value) await chrome.storage.local.remove(key);
    else await chrome.storage.local.set({ [key]: value });
    byId("error").hidden = true;
  } catch {
    if (key === pauseKey) paused = old;
    else options[key] = old;
    render();
    error("saveError");
  }
}

function error(key) {
  byId("error").textContent = message(key);
  byId("error").hidden = false;
}

async function init() {
  await BoldletUI.ready;
  document.querySelector(".brand").title = "boldlet v" + chrome.runtime.getManifest().version;
  // Chrome's i18n API follows the browser locale. Use the same packaged strings for manual changes.
  const [en, zh] = await Promise.all(["en", "zh_CN"].map(async locale => {
    const response = await fetch(chrome.runtime.getURL(`_locales/${locale}/messages.json`));
    return response.json();
  }));
  const source = Number(new URLSearchParams(location.search).get("tab"));
  const [tabs, commands] = await Promise.all([
    source > 0 && Number.isInteger(source) ? [{ id:source }] : chrome.tabs.query({ active:true, currentWindow:true }),
    chrome.commands.getAll(),
  ]);
  const [tab] = tabs;
  const keys = [...Object.keys(Boldlet.defaults), "showLauncher"];
  const binding = commands.find(item => item.name === "apply-preferences")?.shortcut;
  if (binding) {
    byId("shortcut").textContent = binding;
    byId("shortcut").hidden = false;
  }
  const { site, manual: applied, hiddenHere: dismissed } = tab?.id
    ? await chrome.tabs.sendMessage(tab.id, { type: "boldlet:site" }).catch(() => ({}))
    : {};
  if (site) {
    manual = applied === true;
    tabId = tab.id;
    pauseKey = "paused:" + site;
    keys.push(pauseKey);
  }
  const [values, session] = await Promise.all([chrome.storage.local.get(keys), chrome.storage.session.get("hideLauncher")]);
  hiddenHere = dismissed === true;
  hiddenSession = session.hideLauncher === true;
  hiddenEverywhere = values.showLauncher === false;
  options = { ...Boldlet.settings(values), showLauncher: !hiddenHere && !hiddenSession && !hiddenEverywhere };
  BoldletUI.bindContrast(byId("range-contrast"), () => {
    if (plain) { plain = false; render(); }
  });
  paused = Boolean(values[pauseKey]);
  BoldletUI.mount(chinese => {
    messages = chinese ? zh : en;
    for (const element of document.querySelectorAll("[data-i18n]")) {
      element.textContent = message(element.dataset.i18n);
    }
    enabled.setAttribute("aria-label", message("enable"));
    byId("site").textContent = site || message("unavailable");
    byId("site").title = byId("site").textContent;
    render();
  });
  document.addEventListener("boldlet:save-error", () => error("saveError"));
  enabled.disabled = false;
  document.body.classList.add("ready");
}

compare.onclick = () => { plain = !plain; render(); };
enabled.onchange = () => {
  manual = false;
  save("enabled", enabled.checked);
};
floating.onchange = async () => {
  const show = floating.checked;
  floating.disabled = true;
  try {
    if (show && hiddenHere) {
      const result = await chrome.tabs.sendMessage(tabId,{type:"boldlet:launcher-restore"});
      if (!result?.restored) throw new Error();
      hiddenHere = false;
    }
    if (show && hiddenSession) {
      await chrome.storage.session.remove("hideLauncher");
      hiddenSession = false;
    }
    if (!show || hiddenEverywhere) {
      await chrome.storage.local.set({showLauncher:show});
      hiddenEverywhere = !show;
    }
    options.showLauncher = show;
    byId("error").hidden = true;
  } catch {
    floating.checked = options.showLauncher;
    error("saveError");
  } finally {
    floating.disabled = false;
  }
};
linking.onchange = () => {
  plain = false;
  drawSpeech = linking.checked && !Boldlet.keepLines(sample);
  save("linking", linking.checked);
};
for (const radio of [...modes, ...strength]) {
  radio.onchange = () => { plain = false; save(radio.name, radio.value); };
}
pause.onclick = async () => {
  if (!manual) return save(pauseKey, !paused);
  const response = await chrome.tabs.sendMessage(tabId, { type:"boldlet:restore" }).catch(() => null);
  if (!response || response.error) return error("loadError");
  manual = false;
  render();
};
reader.onclick = () => chrome.tabs.create({ url: chrome.runtime.getURL("reader.html?tab=" + tabId) });
byId("make-card").onclick = () => chrome.tabs.create({url:chrome.runtime.getURL("card.html" + (tabId ? "?tab=" + tabId : ""))});
byId("guide").onclick = () => chrome.tabs.create({ url: chrome.runtime.getURL("guide.html") });
init().catch(() => error("loadError"));
