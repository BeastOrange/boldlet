const byId = id => document.getElementById(id);
const message = key => chrome.i18n.getMessage(key);
const enabled = byId("enabled");
const portion = byId("portion");
const shortWords = byId("shortWords");
const example = byId("example");
const original = example.textContent;
const compare = byId("compare");
const pause = byId("pause");
const site = byId("site");
let plain = false;
let paused = false;
let pauseKey;
let saved;

function preview() {
  const value = Number(portion.value);
  const options = { portion: value, shortWords: shortWords.checked };
  byId("amount").value = value + "%";
  portion.style.setProperty("--fill", ((value - 30) / 40) * 100 + "%");
  portion.setAttribute("aria-valuetext", value + "%");
  compare.querySelector("span").textContent = message(plain ? "bold" : "original");
  example.replaceChildren(Boldlet.fragment(original, plain ? [] : Boldlet.prefixes(original, options)));
}

function status() {
  byId("power").textContent = message(enabled.checked ? "on" : "off");
  pause.hidden = !pauseKey;
  pause.disabled = !enabled.checked;
  pause.querySelector("span").textContent = message(paused ? "resume" : "pause");
  byId("pause-icon").setAttribute("d", paused ? "M6 5L18 12L6 19Z" : "M8 5V19M16 5V19");
}

function render() {
  enabled.checked = saved.enabled;
  portion.value = saved.portion;
  shortWords.checked = saved.shortWords;
  status();
  preview();
}

async function currentSite() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) return;
  try {
    const response = await chrome.tabs.sendMessage(tab.id, { type: "boldlet:site" });
    return response?.site;
  } catch {
    // Restricted pages and tabs opened before installation have no receiver.
  }
}

async function save(key, value) {
  try {
    if (key === pauseKey && !value) await chrome.storage.local.remove(key);
    else await chrome.storage.local.set({ [key]: value });
    if (key !== pauseKey) saved[key] = value;
    byId("error").hidden = true;
  } catch {
    if (key === pauseKey) paused = !value;
    render();
    byId("error").textContent = message("saveError");
    byId("error").hidden = false;
  }
}

async function init() {
  document.documentElement.lang = message("@@ui_locale").replace("_", "-");
  for (const element of document.querySelectorAll("[data-i18n]")) {
    element.textContent = message(element.dataset.i18n);
  }
  enabled.setAttribute("aria-label", message("enable"));
  const host = await currentSite();
  const keys = Object.keys(Boldlet.defaults);
  if (host) {
    pauseKey = "paused:" + host;
    keys.push(pauseKey);
  }
  const values = await chrome.storage.local.get(keys);
  saved = Boldlet.settings(values);
  paused = Boolean(values[pauseKey]);
  site.textContent = host || message("unavailable");
  site.title = site.textContent;
  for (const input of [enabled, portion, shortWords]) input.disabled = false;
  render();
  requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.add("ready")));
}

compare.addEventListener("click", () => {
  plain = !plain;
  preview();
});
enabled.addEventListener("change", () => {
  status();
  save("enabled", enabled.checked);
});
portion.addEventListener("input", () => {
  plain = false;
  preview();
});
// Keep the sample live while dragging, but redraw open tabs only on release.
portion.addEventListener("change", () => save("portion", Number(portion.value)));
shortWords.addEventListener("change", () => {
  plain = false;
  preview();
  save("shortWords", shortWords.checked);
});
pause.addEventListener("click", () => {
  paused = !paused;
  status();
  save(pauseKey, paused);
});

init().catch(() => {
  byId("error").textContent = message("loadError");
  byId("error").hidden = false;
});
