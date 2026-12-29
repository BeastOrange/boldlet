// Shared by boldlet's own pages. This file never runs on a host article.
globalThis.BoldletUI = (() => {
  const root = document.documentElement;
  const installed = location.protocol === "chrome-extension:";
  const site = installed ? null : globalThis.BoldletSite;
  const system = matchMedia("(prefers-color-scheme: dark)");
  const quiet = matchMedia("(prefers-reduced-motion: reduce), (forced-colors: active)");
  const browserLanguage = installed ? chrome.i18n.getUILanguage() : navigator.language;
  const defaults = { language: browserLanguage.startsWith("zh") ? "zh" : "en", theme: "system", light: "white" };
  const key = "boldlet.display";
  const themes = ["light", "dark", "system"];
  let state = defaults;
  let tools, onLanguage, onPaper, transition;
  let contrast = BoldletContrast.initial, slider, revision = 0, writing = false;

  function paintContrast(value) {
    contrast = BoldletContrast.normalize(value);
    root.style.setProperty("--bl-low", Math.min(100, contrast * 2) + "%");
    root.style.setProperty("--bl-high", Math.max(0, contrast * 2 - 100) + "%");
    if (!slider) return;
    const label = contrast + "%";
    slider.value = contrast;
    slider.setAttribute("aria-valuetext", label);
    slider.style.setProperty("--fill", label);
    slider.parentElement.querySelector("output").value = label;
  }

  function rememberURL() {
    if (!installed) {
      try { history.replaceState(history.state, "", localLink(location.href)); } catch { /* Some file URLs disallow it. */ }
    }
  }

  // Share contrast without overwriting language, site pauses or typography.
  async function setContrast(value) {
    const previous = contrast;
    const request = ++revision;
    paintContrast(value);
    if (!installed) {
      linkPages();
      try { localStorage.setItem(key, JSON.stringify({...state, contrast})); } catch { /* File URL */ }
      return;
    }
    writing = true;
    try {
      await chrome.storage.local.set({contrast});
    } catch {
      if (request === revision) {
        paintContrast(previous);
        document.dispatchEvent(new Event("boldlet:save-error"));
      }
    } finally {
      if (request === revision) writing = false;
    }
  }

  function bindContrast(input, preview) {
    slider = input;
    paintContrast(contrast);
    slider.oninput = () => {
      preview?.();
      setContrast(slider.valueAsNumber);
    };
    slider.onchange = rememberURL;
  }

  function validate(input) {
    return {
      theme: themes.includes(input?.theme) ? input.theme : defaults.theme,
      light: input?.light === "cream" ? "cream" : defaults.light,
      language: ["zh", "en"].includes(input?.language) ? input.language : defaults.language,
    };
  }

  function paper() {
    return state.theme === "dark" || (state.theme === "system" && system.matches) ? "night" : state.light;
  }

  function localLink(href) {
    if (installed) return href;
    const url = new URL(href, location.href);
    if (site) return site.link(url, state, contrast);
    url.searchParams.set("lang", state.language);
    url.searchParams.set("theme", state.theme);
    url.searchParams.set("light", state.light);
    url.searchParams.set("contrast", contrast);
    return url.href;
  }

  function linkPages() {
    if (installed) return;
    // File URLs can have separate storage for each document. Carry only display choices.
    for (const link of document.querySelectorAll("a[data-local]")) link.href = localLink(link.href);
  }

  function paint() {
    const changed = root.dataset.paper !== paper();
    root.dataset.paper = paper();
    if (!tools) return;
    for (const button of tools.querySelectorAll("[data-theme]")) {
      button.setAttribute("aria-pressed", String(button.dataset.theme === state.theme));
    }
    for (const input of document.querySelectorAll("input[name=paper]")) input.checked = input.value === paper();
    if (changed) return onPaper?.();
  }

  function repaint(animate) {
    transition?.skipTransition();
    if (!animate || paper() === root.dataset.paper || !document.startViewTransition ||
        quiet.matches || document.hidden) {
      paint();
      return;
    }
    const current = transition = document.startViewTransition(paint);
    // A newer choice can supersede the snapshot before it has finished.
    current.ready.catch(() => {});
    current.finished.then(() => { if (transition === current) transition = null; });
  }

  function localize() {
    const zh = state.language === "zh";
    root.lang = zh ? "zh-CN" : "en";
    if (!tools) return;
    const labels = zh ? ["明亮模式", "深色模式", "跟随系统"] : ["Light mode", "Dark mode", "System theme"];
    tools.firstElementChild.setAttribute("aria-label", zh ? "语言" : "Language");
    tools.lastElementChild.setAttribute("aria-label", zh ? "外观" : "Appearance");
    for (const button of tools.querySelectorAll("[data-lang]")) {
      button.setAttribute("aria-pressed", String(button.dataset.lang === state.language));
    }
    for (const button of tools.querySelectorAll("[data-theme]")) {
      const label = labels[themes.indexOf(button.dataset.theme)];
      button.title = label;
      button.setAttribute("aria-label", label);
    }
    onLanguage(zh);
    site?.translate(zh);
  }

  function update(next, save = false) {
    const previous = state;
    state = validate(next);
    if (previous.language !== state.language) localize();
    linkPages();
    if (previous.theme !== state.theme || previous.light !== state.light) repaint(true);
    if (!installed) {
      rememberURL();
      if (save) {
        try { localStorage.setItem(key, JSON.stringify({...state, contrast})); } catch { /* Navigation links still carry the choices. */ }
      }
    } else if (save) {
      chrome.storage.local.set({ displayPrefs: state }).catch(() => {
        update(previous);
        document.dispatchEvent(new Event("boldlet:save-error"));
      });
    }
  }

  async function init() {
    if (installed) {
      const { displayPrefs, readerPrefs, contrast } = await chrome.storage.local.get(["displayPrefs", "readerPrefs", "contrast"]);
      paintContrast(contrast);
      // Existing readers used a single background choice before System was available.
      const saved = readerPrefs?.paper;
      const legacy = saved === "night" ? {theme:"dark"} :
        ["white", "cream"].includes(saved) ? {theme:"light", light:saved} : defaults;
      state = validate(displayPrefs ?? legacy);
      // Migrate before any typography-only edit can replace the old reader record.
      if (!displayPrefs && legacy !== defaults) await chrome.storage.local.set({ displayPrefs: state });
      chrome.storage.local.onChanged.addListener(changes => {
        if (changes.contrast && !writing) paintContrast(changes.contrast.newValue);
        if (changes.displayPrefs) update(changes.displayPrefs.newValue);
      });
    } else {
      const params = new URLSearchParams(location.search);
      let saved;
      try { saved = JSON.parse(localStorage.getItem(key)); } catch { /* Local files can deny storage. */ }
      paintContrast(params.get("contrast") ? Number(params.get("contrast")) : saved?.contrast);
      state = validate({
        language: params.get("lang") ?? site?.language ?? saved?.language,
        theme: params.get("theme") ?? saved?.theme,
        light: params.get("light") ?? saved?.light,
      });
      window.addEventListener("storage", event => {
        if (event.key !== key) return;
        let prefs;
        try { prefs = JSON.parse(event.newValue); } catch { return; }
        paintContrast(prefs?.contrast);
        // A tab opened at a particular locale URL keeps its language.
        update(site ? {...prefs, language:state.language} : prefs);
      });
    }
    localize();
    repaint(false);
    system.addEventListener("change", () => { if (state.theme === "system") repaint(true); });
  }

  function mount(render, paperChanged) {
    tools = document.querySelector(".display-tools");
    onLanguage = render;
    onPaper = paperChanged;
    tools.innerHTML = `
      <div role="group" class="picker">
        <button type="button" data-lang="zh" lang="zh-CN" aria-label="简体中文" title="简体中文">中文</button>
        <button type="button" data-lang="en" lang="en" aria-label="English" title="English">EN</button>
      </div>
      <div role="group" class="picker">
        <button type="button" data-theme="light">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/></svg>
        </button>
        <button type="button" data-theme="dark">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.7 14.5A9 9 0 0 1 9.5 3.3a9 9 0 1 0 11.2 11.2Z"/></svg>
        </button>
        <button type="button" data-theme="system">
          <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="4" width="19" height="13" rx="2"/><path d="M12 17v3.5m-4 0h8"/></svg>
        </button>
      </div>`;
    tools.onclick = event => {
      const button = event.target.closest("button");
      if (!button) return;
      // Pressed styling can still be in the previous snapshot on a rapid second click.
      const { theme, lang } = button.dataset;
      if (theme === state.theme || lang === state.language) return;
      update({ ...state, ...(theme ? { theme } : { language: lang }) }, true);
    };
    localize();
    linkPages();
    paint();
  }

  function setPaper(value) {
    if (value === "night") update({ ...state, theme:"dark" }, true);
    else if (value === "white" || value === "cream") update({ ...state, theme:"light", light:value }, true);
    else update({ ...state, theme:"system", light:"white" }, true);
  }

  return { ready: init(), mount, localLink, setPaper, bindContrast,
    resetContrast() { setContrast(BoldletContrast.initial); rememberURL(); },
    get paper() { return paper(); }, get zh() { return state.language === "zh"; } };
})();
