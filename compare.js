(async () => {
  const $ = selector => document.querySelector(selector);
  const installed = location.protocol === "chrome-extension:";
  const content = $("#content");
  const names = {
    plain: ["Original", "原文"], groups: ["Phrases", "词组"],
    words: ["Words", "整词"], starts: ["Word starts", "词首"],
  };
  const feelings = [["Comfortable", "舒适"], ["Neutral", "一般"], ["Tiring", "费力"]];
  const t = (en, cn) => BoldletUI.zh ? cn : en;

  function el(tag, text, className) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function shuffled(items) {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; --i) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  // Keep the order and each impression in this tab, independent of the interface language.
  const modes = shuffled(Object.keys(names));
  const stories = shuffled(BoldletTrials);
  const ratings = [];
  let index = 0;
  let applied;
  const home = installed ? "guide.html" : "index.html";
  $(".brand").href = $("#back").href = home;

  function paragraph(story, position, mode, excerpt = false) {
    const text = story.paragraphs[position];
    const ranges = mode === "plain" ? [] :
      story.variants?.[mode][position] ?? BoldletEmphasis.ranges(text, { mode });
    const visible = excerpt ? text.split(". ")[0] + "." : text;
    const p = el("p");
    p.append(Boldlet.fragment(visible, ranges.filter(([, end]) => end <= visible.length), "balanced"));
    return p;
  }

  function read() {
    const story = stories[index];
    const mode = modes[index];
    $("#step").textContent = t("Compare styles", "试读对比") + "  " + String(index + 1).padStart(2, "0") + " / 04";
    $("#trial-title").lang = "en";
    $("#trial-title").textContent = story.title;
    const prose = el("article", "", "prose");
    prose.lang = "en";
    story.paragraphs.forEach((_, i) => prose.append(paragraph(story, i, mode)));
    const comfort = el("div", "", "comfort");
    const label = el("span", t("Reading comfort", "阅读感受"));
    label.id = "comfort-label";
    const group = el("div", "", "ratings");
    group.setAttribute("role", "group");
    group.setAttribute("aria-labelledby", label.id);
    feelings.forEach((pair, i) => {
      const button = el("button", t(...pair), "btn");
      button.type = "button";
      button.setAttribute("aria-pressed", String(ratings[index] === i));
      button.onclick = () => {
        ratings[index] = i;
        index++;
        render(true);
      };
      group.append(button);
    });
    comfort.append(label, group);
    content.append(prose, comfort);
  }

  async function apply(mode) {
    if (!installed) {
      location.assign(BoldletUI.localLink("index.html?style=" + mode));
      return;
    }
    const { readerPrefs } = await chrome.storage.local.get("readerPrefs");
    const enabled = mode !== "plain";
    const options = enabled ? { mode, strength: "balanced" } : {};
    // Leave per-host pauses and existing typography preferences intact.
    await chrome.storage.local.set({
      enabled, ...options, readerPrefs: { ...readerPrefs, emphasis: enabled, ...options },
    });
    applied = mode;
    render(true);
  }

  function finish() {
    $("#step").textContent = t("Compare styles", "试读对比");
    $("#trial-title").textContent = t("Reading comfort", "阅读感受");
    const list = el("div", "", "results");
    modes.forEach((mode, i) => {
      const row = el("section");
      const heading = el("div", "", "row");
      const label = t(...names[mode]);
      heading.append(el("h2", label), el("span", t(...feelings[ratings[i]]), "summary"));
      // Repeat the same sentence so only the emphasis pattern varies across rows.
      const sample = paragraph(stories[0], 0, mode, true);
      sample.className = "prose";
      sample.lang = "en";
      const action = el("button", installed ? t("Apply style", "应用此排版") : t("Try in demo", "试用此排版"), "btn");
      action.type = "button";
      action.setAttribute("aria-label", action.textContent + " " + label);
      action.onclick = async () => {
        action.disabled = true;
        try { await apply(mode); }
        catch {
          action.disabled = false;
          action.textContent = t("Retry", "重试");
          action.setAttribute("aria-label", action.textContent + " " + label);
        }
      };
      row.append(heading, sample, action);
      list.append(row);
    });
    content.append(list);
  }

  function render(advance = false) {
    if (installed) document.title = t("Compare reading styles", "试读对比") + " | boldlet";
    $("#back").textContent = installed ? t("Back to guide", "返回指南") : t("Back to demo", "返回展示页");
    $("#previous").hidden = index === 0 || Boolean(applied);
    $("#previous").title = t("Previous passage", "上一篇");
    $("#previous").setAttribute("aria-label", $("#previous").title);
    $("#trial-title").lang = document.documentElement.lang;
    content.replaceChildren();
    if (applied) {
      $("#step").textContent = t("Preferences saved", "偏好已保存");
      $("#trial-title").textContent = t(...names[applied]);
      content.append(el("p", t("Applied to web pages and new reader tabs. Paused sites are unchanged.",
        "已用于网页和新打开的阅读器，暂停过的网站保持原设置。")));
      const link = el("a", t("Try a sample", "试读示例文章"), "btn primary");
      link.href = "reader.html?sample";
      content.append(link);
    } else if (index === stories.length) finish();
    else read();
    if (advance) {
      $("#trial-title").focus({ preventScroll: true });
      window.scrollTo(0, 0);
    }
  }

  $("#previous").onclick = () => { index--; render(true); };
  await BoldletUI.ready;
  if (installed) {
    await Promise.all([import("./vendor/english.js"), import("./vendor/tagger.js"), import("./emphasis.js")]);
  }
  BoldletUI.mount(() => render());
})().catch(() => {
  document.querySelector("#trial-title").textContent = document.documentElement.lang === "zh-CN"
    ? "试读加载失败，请刷新页面。" : "Reload to try again.";
});
