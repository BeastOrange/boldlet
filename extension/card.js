// The article is never encoded into a URL, analytics event or saved setting.
globalThis.BoldletCards = (() => {
  const limit = 560;
  const loading = new Map();
  function script(src) {
    if (!loading.has(src)) loading.set(src, new Promise((resolve,reject) => {
      const tag = document.createElement("script");
      tag.src = src;
      tag.onload = resolve;
      tag.onerror = () => { loading.delete(src); reject(new Error(src)); };
      document.head.append(tag);
    }));
    return loading.get(src);
  }
  // The public demo uses precomputed marks. Only fetch the offline analysis
  // modules for a custom card, and the bundled sound data only for speech.
  async function prepare(linking) {
    if (!globalThis.BoldletLanguage) {
      await Promise.all(["vendor/english.js","vendor/tagger.js","speech.js"].map(script));
      await script("emphasis.js");
      await script("language.js");
    }
    if (linking && !BoldletSpeech.ready) {
      if (globalThis.BoldletSite) await script("sounds.js");
      else if (!await BoldletSpeech.load()) throw new Error("dictionary");
    }
  }
  const fonts = () => Promise.all([400,700].map(weight => document.fonts.load(weight + " 26px Newsreader")));
  const palette = el => {
    const css = getComputedStyle(el);
    const color = key => css.getPropertyValue("--"+key).trim();
    return { paper:color("paper"), ink:color("ink"), muted:color("muted"), line:color("line"),
      body:color("reading-ink"), mark:color("emphasis-ink") };
  };

  function diskPNG(canvas) {
    // file:// pages cannot start a separate script worker in Chromium.
    // This fallback runs only on explicit export. It never makes a request.
    const bytes = atob(canvas.toDataURL("image/png").split(",")[1]);
    const buffer = new Uint8Array(bytes.length);
    for (let i=0; i<bytes.length; i++) buffer[i] = bytes.charCodeAt(i);
    return new Blob([buffer], {type:"image/png"});
  }

  async function exportPNG(canvas, ratio) {
    let blob;
    if (location.protocol === "file:") {
      blob = diskPNG(canvas);
    } else {
      const bitmap = await createImageBitmap(canvas);
      let worker;
      try {
        worker = new Worker("card-png.js");
        const encoded = new Promise((resolve,reject) => {
          worker.onerror = () => reject(new Error("worker"));
          worker.onmessage = ({data}) => data ? resolve(data) : reject(new Error("encoding"));
        });
        worker.postMessage(bitmap,[bitmap]);
        blob = await encoded;
      } finally { bitmap.close(); worker?.terminate(); }
    }
    return new File([blob],"boldlet-" + ratio.replace(":", "x") + ".png",{type:"image/png"});
  }

  function editor(root, {text = "", source = "", settings, font, close, tooLong = false}) {
    const zh = BoldletUI.zh;
    const t = (en,cn) => zh ? cn : en;
    const title = t("Reading card","阅读卡片");
    const paper = t("Paper","背景");
    const save = t("Save PNG","保存图片");
    const copy = t("Copy image","复制图片");
    const share = t("Share","分享");
    const modes = {groups:t("Phrases","词组"),words:t("Words","整词"),starts:t("Word starts","词首")};
    const strengths = {light:t("Light","轻度"),balanced:t("Balanced","适中"),strong:t("Strong","较强")};
    const group = (name, title, labels) => `
      <div class="segment" role="radiogroup" aria-label="${title}">
        ${Object.entries(labels).map(([value,label]) => `<label><input type="radio" name="card-${name}" value="${value}"><span>${label}</span></label>`).join("")}
      </div>`;
    const toggle = (name, label) => `<label class="between switch">${label}<input role="switch" name="card-${name}" type="checkbox"></label>`;
    const papers = {white:t("White","白色"),cream:t("Cream","米黄"),night:t("Night","深色")};
    const tooMuch = t("Choose a shorter passage. The card fits up to 560 characters.","请缩短选文，最多 560 个字符。");
    const empty = t("Select a passage or paste it here.","请选择或粘贴一段英文。");
    root.className = "card-editor";
    root.setAttribute("aria-labelledby","card-heading");
    // Only fixed local labels enter the template. User content goes through
    // .value and fillText, including names containing markup or quotation marks.
    root.innerHTML = `
      <div class="between card-head">
        <h2 id="card-heading" tabindex="-1" autofocus>${title}</h2>
        <button type="button" data-close aria-label="${t("Close","关闭")}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 5 14 14M5 19 19 5"/></svg></button>
      </div>
      <div class="card-grid">
        <div class="card-composition">
          <div class="card-sheet">
            <canvas class="card-palette" role="img" aria-label="${t("Preview","图片预览")}" hidden></canvas>
            <div role="status"></div>
          </div>
          <div class="card-ratios" role="radiogroup" aria-label="${t("Aspect ratio","图片比例")}">
            ${Object.keys(BoldletCardLayout.sizes).map(ratio => `<label>
              <input type="radio" name="card-ratio" value="${ratio}">
              <span><i aria-hidden="true"></i>${ratio}</span></label>`).join("")}
          </div>
        </div>
        <div class="card-options">
          <label class="card-field">
            <span class="between">${t("Passage","摘录")}<small aria-hidden="true"></small></span>
            <textarea spellcheck="false" lang="en" dir="auto" rows="3" autocomplete="off" placeholder="${t("Paste an English passage","粘贴一段英文")}"></textarea>
          </label>
          <label class="card-field">${t("Source","出处")}
            <input type="text" autocomplete="off" spellcheck="false" placeholder="${t("Author or title (optional)","作者或篇名（选填）")}">
          </label>
          <div class="card-emphasis">
            ${toggle("emphasis",t("Bold text","加粗"))}
            ${group("mode",t("Emphasis","加粗方式"),modes)}
            ${group("strength",t("Weight","加粗程度"),strengths)}
          </div>
          ${toggle("linking",t("Underline connected speech","连读下划线"))}
          <div class="between"><span>${paper}</span>
            <div class="card-paper" role="radiogroup" aria-label="${paper}">
              ${Object.entries(papers).map(([value,label]) => `<input type="radio" name="card-paper" value="${value}" aria-label="${label}" title="${label}">`).join("")}
            </div>
          </div>
          ${toggle("logo",t("Show boldlet logo","显示 boldlet 字标"))}
          <div class="row card-actions">
            <button type="button" class="btn" data-share hidden aria-label="${share}" title="${share}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3m-4 4 4-4 4 4M6 10H4v11h16V10h-2"/></svg></button>
            <button type="button" class="btn" data-copy disabled>${copy}</button>
            <button type="button" class="btn primary" data-save disabled>${save}</button>
          </div>
          <div role="status"></div>
        </div>
      </div>`;
    const find = key => root.querySelector(key);
    const passage = find("textarea"), attribution = find("[type=text]");
    const canvas = find("canvas"), placeholder = find(".card-sheet [role=status]");
    const result = find(".card-options [role=status]");
    const download = find("[data-save]"), clipboard = find("[data-copy]"), send = find("[data-share]");
    clipboard.hidden = !(navigator.clipboard?.write && globalThis.ClipboardItem);
    try {
      const sample = new File([], "boldlet.png", {type:"image/png"});
      send.hidden = !(navigator.share && navigator.canShare?.({files:[sample]}));
    } catch { send.hidden = true; }
    find("[data-close]").onclick = close;
    find("[name=card-paper][value=" + BoldletUI.paper + "]").checked = true;
    const choice = key => find("[name=card-" + key + "]:checked").value;
    const emphasis = find("[name=card-emphasis]");
    const linking = find("[name=card-linking]");
    emphasis.checked = (settings.emphasis ?? settings.enabled) !== false;
    linking.checked = settings.linking === true;
    find("[name=card-logo]").checked = true;
    find('[name=card-ratio][value="3:4"]').checked = true;
    find("[name=card-mode][value=" + settings.mode + "]").checked = true;
    find("[name=card-strength][value=" + settings.strength + "]").checked = true;
    passage.value = text;
    attribution.value = source;
    const cache = new Map();
    let revision = 0, pending, encode, customSource = false;
    function message(value) {
      canvas.hidden = true;
      placeholder.hidden = false;
      placeholder.textContent = value;
    }
    async function update(seq) {
      const text = passage.value.trim();
      const source = attribution.value.trim();
      const ratio = choice("ratio");
      const logo = find("[name=card-logo]").checked;
      const style = {mode:choice("mode"),strength:choice("strength"),emphasis:emphasis.checked,linking:linking.checked};
      const current = () => seq === revision && root.isConnected;
      if (tooLong || text.length > limit) return message(tooMuch);
      if (!text) return message(empty);
      if (source.length > 120) return message(t("Shorten the source to 120 characters.","请将出处缩短至 120 个字符以内。"));
      try {
        let analyzed = {ranges:[],links:[]};
        if (style.emphasis || style.linking) {
          await prepare(style.linking);
          if (!current()) return;
          analyzed = await BoldletLanguage.analyze(text, "en", style,
            line => globalThis.chrome?.i18n?.detectLanguage?.(line), cache, current);
        }
        await fonts();
        if (!current()) return;
        canvas.dataset.paper = choice("paper");
        const colors = palette(canvas);
        if (!analyzed.ranges.length) colors.body = colors.ink;
        BoldletCardLayout.draw(canvas, { text, source, ratio, logo, font:font || "Newsreader, Georgia, serif",
          strength:style.strength, ...analyzed, colors });
        canvas.hidden = false;
        placeholder.hidden = true;
        // Previewing a frame does not need PNG compression. Encode once on
        // demand and discard that promise immediately when the draft changes.
        let image;
        encode = () => image ??= exportPNG(canvas,ratio).catch(err => { image = null; throw err; });
        download.disabled = clipboard.disabled = send.disabled = false;
        if (style.emphasis && !analyzed.ranges.length) {
          result.textContent = t("No words to emphasize in this passage.","这段文字没有匹配的英文加粗位置。");
        } else if (style.linking && !analyzed.links.length) {
          result.textContent = t("No connected speech found in this passage.","这段文字没有匹配的连读位置。");
        }
      } catch (err) {
        if (current()) message(err instanceof RangeError
          ? t("Too many lines. Shorten the passage or source.","行数过多，请缩短摘录或出处。")
          : t("Could not render the card. Try reopening it.","卡片生成失败，请重新打开。"));
      }
    }
    function refresh(event) {
      if (event?.target === attribution) customSource = true;
      if (event?.target === passage) {
        tooLong = false;
        // Replacing a sample must not attribute a new quote to the sample's author.
        if (!customSource && source) attribution.value = text.includes(passage.value.trim()) && passage.value.trim() ? source : "";
      }
      for (const input of root.querySelectorAll(".card-emphasis .segment input")) input.disabled = !emphasis.checked;
      const seq = ++revision;
      clearTimeout(pending);
      encode = null;
      download.disabled = clipboard.disabled = send.disabled = true;
      result.textContent = "";
      const count = passage.value.trim().length;
      find("small").textContent = count + " / " + limit;
      passage.setAttribute("aria-invalid", String(tooLong || count > limit));
      pending = setTimeout(() => update(seq),event?.target.matches("textarea,[type=text]") ? 110 : 0);
    }
    root.addEventListener("input", refresh);
    download.onclick = async () => {
      const seq = revision;
      if (!encode) return;
      try {
        const file = await encode();
        if (seq !== revision) return;
        const link = document.createElement("a");
        link.href = URL.createObjectURL(file);
        link.download = file.name;
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 15000);
      } catch {
        if (seq === revision) result.textContent = t("Could not save the image. Try again.","保存失败，请重试。");
      }
    };
    clipboard.onclick = async () => {
      const seq = revision;
      if (!encode) return;
      try {
        // Hand the clipboard a promise during the click, while activation is valid.
        await navigator.clipboard.write([new ClipboardItem({"image/png":encode()})]);
        if (seq === revision) result.textContent = t("Image copied.","图片已复制。");
      } catch {
        if (seq === revision) result.textContent = t("Copy unavailable. Save the PNG instead.","无法复制，请保存图片。");
      }
    };
    send.onclick = async () => {
      const seq = revision;
      if (!encode) return;
      try {
        const file = await encode();
        if (seq === revision) await navigator.share({files:[file]});
      } catch (err) {
        if (seq === revision && err.name !== "AbortError") {
          result.textContent = t("Sharing unavailable. Save the PNG instead.","无法分享，请保存图片。");
        }
      }
    };
    refresh();
    if (!text) passage.focus();
    return () => { revision++; clearTimeout(pending); cache.clear(); encode = null; };
  }

  function bind(button, prose, settings, title) {
    function open() {
      if (document.querySelector(".card-editor")) return;
      const selection = getSelection();
      const highlighted = !selection.isCollapsed && prose.contains(selection.anchorNode) &&
        prose.contains(selection.focusNode) && selection.toString().trim();
      const text = highlighted || prose.querySelector("p,blockquote")?.textContent || "";
      const dialog = document.createElement("dialog");
      document.body.append(dialog);
      const dispose = editor(dialog,{text, source:title(), settings:settings(),
        font:getComputedStyle(prose).fontFamily, close:() => dialog.close()});
      dialog.onclose = () => { dispose(); dialog.remove(); button.focus({preventScroll:true}); };
      dialog.showModal();
    }
    button.addEventListener("mousedown", event => event.preventDefault());
    button.onclick = open;
    return open;
  }
  return Object.freeze({editor,bind});
})();
