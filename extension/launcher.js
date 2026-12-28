// Keep the control outside the article and isolate it from the website's CSS.
globalThis.createBoldletLauncher = () => {
  let host, dock, open, hide, menu, listening;
  let shown = true, prose = false, zh = false;
  let hiddenHere = false, hiddenSession, pending = false;
  let theme, light, side = "right", height = 68;
  const system = matchMedia("(prefers-color-scheme: dark)");
  const colors = {
    white: ["#ffffff","#202020","#bbbbbb","#f9f9f9"],
    cream: ["#fefbe9","#21201c","#bcbbb5","#fff7c2"],
    night: ["#16161d","#eeeeee","#606060","#2a2a2a"],
  };
  const choices = [
    ["page","Hide on this page","当前页面关闭","Show again on reload","刷新页面后恢复"],
    ["session","Hide for this session","仅本次关闭","Show again after restarting Chrome","重启浏览器后恢复"],
    ["everywhere","Hide on all pages","所有页面关闭","Restore from the toolbar","可从工具栏重新开启"],
  ];

  function paint() {
    const dark = theme === "dark" || (theme !== "light" && system.matches);
    const palette = colors[dark ? "night" : light === "cream" ? "cream" : "white"];
    ["paper","ink","edge","hover"].forEach((token,i) => host.style.setProperty("--bl-" + token, palette[i], "important"));
    dock.lang = zh ? "zh-CN" : "en";
    open.title = zh ? "打开 boldlet 设置" : "Open boldlet settings";
    hide.title = zh ? "隐藏悬浮球" : "Hide floating button";
    for (const button of [open,hide]) button.setAttribute("aria-label",button.title);
    menu.setAttribute("aria-label",hide.title);
    choices.forEach((entry,i) => {
      const item = menu.children[i];
      item.textContent = entry[zh ? 2 : 1];
      item.title = entry[zh ? 4 : 3];
    });
  }

  function place() {
    dock.dataset.side = side;
    const edges = side === "left" ? "auto auto 14px" : "14px auto auto";
    host.style.setProperty("--bl-inset", "clamp(22px, " + height + "vh, calc(100vh - 56px)) " + edges, "important");
  }

  function alignMenu() {
    const {top} = host.getBoundingClientRect();
    const h = menu.offsetHeight;
    menu.style.top = Math.max(8-top, Math.min(21-h/2,innerHeight-top-h-8))+"px";
  }

  function closeMenu(focus = false) {
    listening?.abort();
    listening = undefined;
    menu.hidden = true;
    hide.setAttribute("aria-expanded","false");
    if (focus) hide.focus({preventScroll:true});
  }

  function showMenu() {
    menu.hidden = false;
    hide.setAttribute("aria-expanded","true");
    alignMenu();
    menu.firstElementChild.focus({preventScroll:true});
    listening = new AbortController();
    const {signal} = listening;
    const outside = event => {
      if (!event.composedPath().includes(host)) closeMenu();
    };
    document.addEventListener("pointerdown",outside,{capture:true,signal});
    document.addEventListener("focusin",outside,{capture:true,signal});
    window.addEventListener("resize",alignMenu,{signal});
    window.addEventListener("blur",()=>closeMenu(),{signal});
  }

  async function dismiss(scope) {
    closeMenu();
    if (scope === "page") {
      hiddenHere = true;
      sync();
    } else if (scope === "session") {
      const result = await chrome.runtime.sendMessage({type:"boldlet:launcher-hide-session"});
      if (!result?.hidden) throw new Error();
      session(true);
    } else {
      await chrome.storage.local.set({showLauncher:false});
    }
  }

  function mount() {
    host = document.createElement("div");
    host.setAttribute("data-boldlet-launcher","");
    host.setAttribute("translate","no");
    const shadow = host.attachShadow({mode:"open"});
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(`
      :host {
        all: initial !important; position: fixed !important; display: block !important;
        inset: var(--bl-inset) !important; pointer-events: none !important;
        width: 42px !important; height: 42px !important; z-index: 2147483646 !important;
      }
      :host::before, :host::after, [hidden] { display: none !important; }
      .dock {
        direction: ltr; position: absolute; inset: 0; color: var(--bl-ink);
        transform: translateX(32px); font: 400 14px/1.4 system-ui, sans-serif;
      }
      .dock[data-side=left] { transform: translateX(-32px); }
      @media (prefers-reduced-motion: no-preference) {
        .dock:not(.moving) { transition: transform 200ms ease-out; }
      }
      :host(:hover) .dock, .dock:focus-within, .dock:has([aria-expanded=true]), .dock.moving {
        transform: none; pointer-events: auto;
      }
      button {
        display: grid; place-items: center; cursor: pointer; user-select: none;
        box-sizing: border-box; padding: 0; margin: 0; border-radius: 50%;
        background: var(--bl-paper); color: inherit; border: .5px solid var(--bl-edge);
      }
      button:focus-visible { outline: 2px solid currentColor; outline-offset: 2px; }
      button:hover, button:active { border-color: currentColor; }
      .open {
        position: relative; pointer-events: auto; width: 100%; height: 100%;
        font: bold 28px/1 Georgia, serif; touch-action: none;
      }
      .open span { transform: translateX(-9px) scale(.76); }
      [data-side=left] .open span { transform: translateX(9px) scale(.76); }
      :host(:hover) .open span, .dock:focus-within .open span, .dock.moving .open span { transform: none; }
      @media (prefers-reduced-motion: no-preference) {
        .dock:not(.moving) .open span { transition: transform 200ms ease-out; }
      }
      /* Keep the original edge clickable while the face slides inward. */
      .open::after { content: ""; position: absolute; inset: 0 -15px 0 0; }
      [data-side=left] .open::after { inset: 0 0 0 -15px; }
      .moving .open { cursor: grabbing; }
      .hide {
        position: absolute; top: -10px; right: -10px; width: 22px; height: 22px;
        font: 400 16px/1 system-ui, sans-serif; visibility: hidden;
      }
      :host(:hover) .hide, .dock:focus-within .hide, .hide[aria-expanded=true] { visibility: visible; }
      .dock.moving .hide { visibility: hidden; }
      .menu {
        position: absolute; right: 56px; width: min(174px, calc(100vw - 84px));
        box-sizing: border-box; max-height: calc(100vh - 16px); overflow: auto;
        padding: 4px; background: var(--bl-paper); border: .5px solid var(--bl-edge); border-radius: 9px;
      }
      .menu:lang(zh-CN) { width: min(142px, calc(100vw - 84px)); }
      [data-side=left] .menu { right: auto; left: 58px; }
      .menu button {
        width: 100%; justify-items: start; text-align: left; padding: 8px 10px;
        font: inherit; border-radius: 5px; border: none; outline-offset: -2px;
      }
      .menu button:is(:hover,:focus-visible) { background: var(--bl-hover); }
      .menu button:focus-visible { outline: .5px solid var(--bl-edge); outline-offset: -1px; }
      @media print { :host { display: none !important; } }
    `);
    shadow.adoptedStyleSheets = [sheet];
    dock = document.createElement("div");
    dock.className = "dock";
    const button = (name,text) => {
      const item = document.createElement("button");
      item.type = "button";
      item.className = name;
      item.textContent = text;
      return item;
    };
    open = button("open","");
    const glyph = document.createElement("span");
    glyph.textContent = "b";
    open.append(glyph);
    hide = button("hide","×");
    open.setAttribute("aria-haspopup","dialog");
    hide.setAttribute("aria-haspopup","menu");
    hide.setAttribute("aria-controls","scope");
    hide.setAttribute("aria-expanded","false");
    menu = document.createElement("div");
    menu.id = "scope";
    menu.className = "menu";
    menu.hidden = true;
    menu.setAttribute("role","menu");
    for (const [scope] of choices) {
      const item = button(scope,"");
      item.tabIndex = -1;
      item.setAttribute("role","menuitem");
      item.onclick = event => {
        if (!event.isTrusted || menu.hidden) return;
        dismiss(scope).catch(()=> { if (host) showMenu(); });
      };
      menu.append(item);
    }
    dock.append(open,hide,menu);
    shadow.append(dock);
    let start, moved = false;
    open.onpointerdown = event => {
      if (!event.isTrusted || !event.isPrimary || event.button !== 0) return;
      if (!menu.hidden) closeMenu();
      start = {x:event.clientX,y:event.clientY};
      moved = false;
      open.setPointerCapture(event.pointerId);
    };
    open.onpointermove = event => {
      if (!start || !event.isTrusted || !open.hasPointerCapture(event.pointerId)) return;
      if (!moved && Math.hypot(event.clientX-start.x,event.clientY-start.y) < 5) return;
      moved = true;
      dock.classList.add("moving");
      host.style.setProperty("--bl-inset", (event.clientY-21) + "px auto auto " + (event.clientX-21) + "px", "important");
    };
    open.onlostpointercapture = () => {
      if (start && moved && host) {
        const rect = host.getBoundingClientRect();
        side = rect.left + 21 < innerWidth / 2 ? "left" : "right";
        height = Math.max(0,Math.min(100,rect.top / innerHeight * 100));
        place();
        dock.classList.remove("moving");
        open.blur();
      }
      start = undefined;
    };
    open.onclick = event => {
      if (!event.isTrusted || (event.detail && moved)) return;
      if (event.detail) open.blur();
      chrome.runtime.sendMessage({type:"boldlet:settings"}).catch(()=>{});
    };
    hide.onclick = event => {
      if (!event.isTrusted) return;
      if (menu.hidden) showMenu();
      else { closeMenu(); hide.blur(); }
    };
    dock.onkeydown = event => {
      if (!event.isTrusted || menu.hidden) return;
      const items = [...menu.children];
      const i = items.indexOf(shadow.activeElement);
      if (event.key === "Escape") closeMenu(true);
      else if (event.key === "Tab") { closeMenu(true); return; }
      else if (event.key === "ArrowDown") items[(i+1)%items.length].focus();
      else if (event.key === "ArrowUp") items[(i+items.length-1)%items.length].focus();
      else if (event.key === "Home") items[0].focus();
      else if (event.key === "End") items.at(-1).focus();
      else return;
      event.preventDefault();
      event.stopPropagation();
    };
    place();
    system.addEventListener("change",paint);
    document.documentElement.append(host);
  }

  function session(hidden) {
    hiddenSession = hidden === true;
    sync();
  }
  function sync() {
    if (!prose || !shown || hiddenHere || hiddenSession) {
      if (host) {
        system.removeEventListener("change",paint);
        closeMenu();
        host.remove();
        host = open = hide = menu = dock = undefined;
      }
      return;
    }
    if (hiddenSession === undefined) {
      if (!pending) {
        pending = true;
        chrome.runtime.sendMessage({type:"boldlet:launcher-query"}).catch(()=>null).then(state => {
          pending = false;
          if (hiddenSession === undefined) session(state?.hidden);
        });
      }
      return;
    }
    if (!host) mount();
    paint();
  }

  return {
    get hiddenHere() { return hiddenHere; },
    restore() { hiddenHere = false; sync(); },
    session,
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
