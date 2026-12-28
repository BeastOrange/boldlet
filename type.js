globalThis.BoldletType = (() => {
  const fonts = {
    Newsreader: "Newsreader, Georgia, serif",
    Georgia: "Georgia, 'Times New Roman', serif",
    Arial: "Arial, Helvetica, sans-serif",
    Verdana: "Verdana, Geneva, sans-serif",
    System: "system-ui, sans-serif",
  };
  const defaults = {
    font: "Newsreader", size: 22, line: 1.6, letters: 0, words: 0,
    emphasis: true, linking: false, mode: Boldlet.defaults.mode, strength: Boldlet.defaults.strength,
  };
  const numbers = {
    size: [16, 32, 1, "px"], line: [1.3, 2.1, .05, ""],
    letters: [0, .08, .01, "em"], words: [0, .32, .02, "em"],
  };
  const papers = ["white", "cream", "night"];
  const { modes, strengths } = Boldlet;
  function validate(values = {}) {
    const data = { ...defaults };
    if (!values || typeof values !== "object") return data;
    for (const [key, [min, max]] of Object.entries(numbers)) {
      if (Number.isFinite(values[key]) && values[key] >= min && values[key] <= max) data[key] = values[key];
    }
    if (Object.hasOwn(fonts, values.font)) data.font = values.font;
    if (strengths.includes(values.strength)) data.strength = values.strength;
    if (modes.includes(values.mode)) data.mode = values.mode;
    if (typeof values.emphasis === "boolean") data.emphasis = values.emphasis;
    data.linking = values.linking === true;
    return data;
  }

  function apply(element, data) {
    element.style.setProperty("--face", fonts[data.font]);
    element.style.setProperty("--size", data.size / 14 + "rem");
    element.style.setProperty("--leading", data.line);
    element.style.setProperty("--tracking", data.letters + "em");
    element.style.setProperty("--spacing", data.words + "em");
  }

  const labels = {
    contrast: ["Contrast","对比度"],
    linking: ["Connected speech","连读与省音"],
    emphasis: ["Emphasis","加粗"], light: ["Light","轻度"], balanced: ["Balanced","适中"],
    strong: ["Strong","较强"], font: ["Typeface","字体"], size: ["Text size","字号"],
    line: ["Line height","行距"], letters: ["Letter spacing","字距"], words: ["Word spacing","词距"],
    paper: ["Background","背景"], white: ["White","白色"], cream: ["Ivory","米色"], night: ["Night","深色"],
    reset: ["Reset","恢复默认"], system: ["System","系统字体"], weight: ["Weight","加粗程度"],
    groups: ["Phrases","词组"], wordsMode: ["Words","整词"], starts: ["Word starts","词首"],
  };

  const menus = new WeakMap();
  function controls(root, { zh, initial, change, reset = defaults }) {
    const t = key => labels[key][zh ? 1 : 0];
    let data = validate(initial);
    menus.get(root)?.dispose();
    // All markup here is built from the static labels above, never from the article.
    root.innerHTML = `
      <label class="switch between">${t("emphasis")}<input id="emphasis-toggle" type="checkbox" name="emphasis" role="switch"></label>
      <fieldset aria-label="${t("emphasis")}" class="segment">
        ${modes.map(key => `<label><input type="radio" name="mode" value="${key}"><span>${t(key === "words" ? "wordsMode" : key)}</span></label>`).join("")}
      </fieldset>
      <fieldset aria-label="${t("weight")}" class="segment">
        ${strengths.map(key => `<label><input type="radio" name="strength" value="${key}"><span>${t(key)}</span></label>`).join("")}
      </fieldset>
      <div class="scale contrast">
        <div class="between"><label for="range-contrast">${t("contrast")}</label><output for="range-contrast"></output></div>
        <input type="range" min="0" max="100" step="1" id="range-contrast" name="contrast">
      </div>
      <label class="switch between speech-line">${t("linking")}<input type="checkbox" name="linking" role="switch"></label>
      <div class="font-line between"></div>
      <div class="ranges">
        ${Object.entries(numbers).map(([key, [min,max,step]]) => `
          <div class="scale">
            <div class="between"><label for="range-${key}">${t(key)}</label><output for="range-${key}"></output></div>
            <input type="range" name="${key}" id="range-${key}" min="${min}" max="${max}" step="${step}">
          </div>`).join("")}
      </div>
      <div class="between paper-line">
        <span id="paper-label">${t("paper")}</span>
        <fieldset class="row" aria-labelledby="paper-label">
          ${papers.map(key => `<label title="${t(key)}"><input name="paper" type="radio" aria-label="${t(key)}" value="${key}"></label>`).join("")}
        </fieldset>
      </div>
      <button type="button" class="reset">${t("reset")}</button>`;

    const menu = BoldletFontSelect(root.querySelector(".font-line"), fonts, t("font"), t("system"),
      font => set({ font }, "font"));
    menus.set(root, menu);
    const contrast = root.querySelector("[name=contrast]");
    BoldletUI.bindContrast(contrast);
    function sync() {
      menu.sync(data.font);
      contrast.disabled = !data.emphasis;
      for (const input of root.querySelectorAll("[name]")) {
        if (input === contrast) continue;
        const key = input.name;
        const value = key === "paper" ? BoldletUI.paper : data[key];
        if (input.type === "checkbox") input.checked = value;
        else if (input.type === "radio") input.checked = input.value === value;
        else input.value = value;
        if (key === "mode" || key === "strength") input.disabled = !data.emphasis;
        if (input.type === "range") {
          const unit = numbers[key][3];
          input.parentElement.querySelector("output").value = Number(value.toFixed(2)) + (unit ? "\u2009" + unit : "");
          input.style.setProperty("--fill", (value - input.min) / (input.max - input.min) * 100 + "%");
        }
      }
    }
    function set(patch, key) {
      data = validate({ ...data, ...patch });
      sync();
      change({ ...data }, key);
    }
    // A click on an already selected swatch also pins that colour in System mode.
    root.onclick = ({ target }) => {
      if (target.name === "paper") BoldletUI.setPaper(target.value);
    };
    root.oninput = ({ target }) => {
      if (!target.name || target.name === "paper" || target === contrast) return;
      const value = target.type === "checkbox" ? target.checked :
        target.type === "range" ? target.valueAsNumber : target.value;
      set({ [target.name]: value }, target.name);
    };
    root.querySelector(".reset").onclick = () => {
      BoldletUI.setPaper();
      BoldletUI.resetContrast();
      set(reset, "reset");
    };
    sync();
    change({ ...data }, "init");
    return { set, get: () => ({ ...data }) };
  }

  return { apply, controls, validate, defaults };
})();
