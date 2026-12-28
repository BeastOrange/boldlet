// This is the only boldlet control on a host page. The shadow tree never
// contains article text. Its two actions require a real click or key press.
globalThis.createBoldletLauncher = () => {
  let host, open, hide;
  let shown = true, prose = false, zh = false;
  let theme, light;
  let side = "right", height = 68;
  const system = matchMedia("(prefers-color-scheme: dark)");
  // Same opaque Radix steps as the toolbar. Keep page CSS outside the shadow.
  const colors = {
    white: ["#ffffff", "#202020", "#bbbbbb"],
    cream: ["#fefbe9", "#21201c", "#bcbbb5"],
    night: ["#191919", "#eeeeee", "#606060"],
  };

  function paint() {
    const dark = theme === "dark" || (theme !== "light" && system.matches);
    const palette = colors[dark ? "night" : light === "cream" ? "cream" : "white"];
    ["paper", "ink", "edge"].forEach((token, i) => host.style.setProperty("--bl-" + token, palette[i], "important"));
    open.title = zh ? "打开 boldlet 设置" : "Open boldlet settings";
    hide.title = zh ? "隐藏悬浮球" : "Hide floating button";
    for (const button of [open, hide]) button.setAttribute("aria-label", button.title);
  }

  function place() {
    const dock = side === "left" ? "auto auto 16px" : "16px auto auto";
    host.style.setProperty("--bl-inset", "clamp(32px, " + height + "vh, calc(100vh - 64px)) " + dock, "important");
  }

  function mount() {
    host = document.createElement("div");
    host.setAttribute("data-boldlet-launcher", "");
    host.setAttribute("translate","no");
    const shadow = host.attachShadow({mode:"open"});
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(`
      :host {
        all: initial !important; position: fixed !important; display: block !important;
        inset: var(--bl-inset) !important;
        width: 42px !important; height: 42px !important; z-index: 2147483646 !important;
      }
      :host::before, :host::after { display: none !important; }
      button {
        display: grid; place-items: center; cursor: pointer; user-select: none;
        box-sizing: border-box; padding: 0; margin: 0; border-radius: 50%;
        background: var(--bl-paper); color: var(--bl-ink); border: .5px solid var(--bl-edge);
      }
      button:focus-visible { outline: 2px solid currentColor; outline-offset: 2px; }
      button:hover, button:active { border-color: currentColor; }
      .open { width: 100%; height: 100%; font: bold 28px/1 Georgia, serif; touch-action: none; }
      .open:active { cursor: grabbing; }
      .hide {
        position: absolute; top: -11px; right: -10px; width: 22px; height: 22px;
        font: 400 16px/1 system-ui, sans-serif;
      }
      @media (hover:hover) {
        :host(:not(:hover):not(:focus-within)) .hide { opacity: 0; pointer-events: none; }
      }
      @media print { :host { display: none !important; } }
    `);
    shadow.adoptedStyleSheets = [sheet];
    open = document.createElement("button");
    hide = document.createElement("button");
    open.type = hide.type = "button";
    open.className = "open";
    hide.className = "hide";
    open.textContent = "b";
    hide.textContent = "×";
    open.setAttribute("aria-haspopup","dialog");
    shadow.append(open,hide);
    let start, moved = false;
    open.onpointerdown = event => {
      if (!event.isTrusted || !event.isPrimary || event.button !== 0) return;
      start = {x:event.clientX, y:event.clientY};
      moved = false;
      open.setPointerCapture(event.pointerId);
    };
    open.onpointermove = event => {
      if (!start || !event.isTrusted || !open.hasPointerCapture(event.pointerId)) return;
      if (!moved && Math.hypot(event.clientX-start.x, event.clientY-start.y) < 5) return;
      moved = true;
      host.style.setProperty("--bl-inset", (event.clientY-21) + "px auto auto " + (event.clientX-21) + "px", "important");
    };
    open.onlostpointercapture = () => {
      if (start && moved) {
        const rect = host.getBoundingClientRect();
        side = rect.left + 21 < innerWidth / 2 ? "left" : "right";
        height = Math.max(0, Math.min(100, rect.top / innerHeight * 100));
        place();
      }
      start = undefined;
    };
    open.onclick = event => {
      if (!event.isTrusted || (event.detail && moved)) return;
      chrome.runtime.sendMessage({type:"boldlet:settings"}).catch(() => {});
    };
    hide.onclick = event => {
      if (event.isTrusted) chrome.storage.local.set({showLauncher:false}).catch(() => {});
    };
    place();
    system.addEventListener("change",paint);
    document.documentElement.append(host);
  }

  function sync() {
    if (!prose || !shown) {
      if (host) {
        system.removeEventListener("change",paint);
        host.remove();
        host = open = hide = undefined;
      }
      return;
    }
    if (!host) mount();
    paint();
  }

  return {
    article(present) {
      if (prose === present) return;
      prose = present;
      sync();
    },
    update(visible, display, chinese) {
      shown = visible !== false;
      zh = chinese;
      theme = display?.theme;
      light = display?.light;
      sync();
    },
  };
};
