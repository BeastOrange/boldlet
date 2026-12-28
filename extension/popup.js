const byId = id => document.getElementById(id);
const message = key => chrome.i18n.getMessage(key);
const enabled = byId("enabled");
const shortWords = byId("shortWords");
const strength = document.querySelectorAll("[name=strength]");
const sample = byId("example");
const text = sample.textContent;
const compare = byId("compare");
const pause = byId("pause");
const reader = byId("reader");
let plain = false;
let pauseKey, tabId;
let options = { ...Boldlet.defaults };
let paused = false;

function render() {
  enabled.checked = options.enabled;
  shortWords.checked = options.shortWords;
  for (const radio of strength) radio.checked = radio.value === options.strength;
  byId("power").textContent = message(options.enabled ? "on" : "off");
  pause.hidden = !pauseKey;
  pause.disabled = !options.enabled;
  pause.textContent = message(paused ? "resume" : "pause");
  reader.disabled = !tabId;
  compare.querySelector("span").textContent = message(plain ? "bold" : "original");
  sample.replaceChildren(Boldlet.fragment(text, plain ? [] : Boldlet.prefixes(text, options), Boldlet.weight(options.strength)));
}

async function save(key, value) {
  const old = key === pauseKey ? paused : options[key];
  if (key === pauseKey) paused = value;
  else options[key] = value;
  render();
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
  document.documentElement.lang = message("@@ui_locale").replace("_", "-");
  byId("version").textContent = "v" + chrome.runtime.getManifest().version;
  for (const element of document.querySelectorAll("[data-i18n]")) {
    element.textContent = message(element.dataset.i18n);
  }
  enabled.setAttribute("aria-label", message("enable"));
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const keys = Object.keys(Boldlet.defaults);
  const { site } = tab?.id
    ? await chrome.tabs.sendMessage(tab.id, { type: "boldlet:site" }).catch(() => ({}))
    : {};
  if (site) {
    tabId = tab.id;
    pauseKey = "paused:" + site;
    keys.push(pauseKey);
  }
  const values = await chrome.storage.local.get(keys);
  options = Boldlet.settings(values);
  paused = Boolean(values[pauseKey]);
  byId("site").textContent = site || message("unavailable");
  byId("site").title = byId("site").textContent;
  enabled.disabled = shortWords.disabled = false;
  render();
  document.body.classList.add("ready");
}

compare.onclick = () => { plain = !plain; render(); };
enabled.onchange = () => save("enabled", enabled.checked);
for (const radio of strength) {
  radio.onchange = () => { plain = false; save("strength", radio.value); };
}
shortWords.onchange = () => { plain = false; save("shortWords", shortWords.checked); };
pause.onclick = () => save(pauseKey, !paused);
reader.onclick = () => chrome.tabs.create({ url: chrome.runtime.getURL("reader.html?tab=" + tabId) });
byId("guide").onclick = () => chrome.tabs.create({ url: chrome.runtime.getURL("guide.html") });
init().catch(() => error("loadError"));
