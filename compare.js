(async () => {
  const $ = selector => document.querySelector(selector);
  const installed = location.protocol === "chrome-extension:";
  const params = new URLSearchParams(location.search);
  const zh = params.has("lang") ? params.get("lang") === "zh" :
    (installed ? chrome.i18n.getUILanguage() : navigator.language).startsWith("zh");
  const t = (en, cn) => zh ? cn : en;
  const language = t("en","zh");
  const home = (installed ? "guide" : "index") + ".html?lang=" + language;
  document.documentElement.lang = t("en", "zh-CN");
  document.title = t("Compare reading styles", "试读对比") + " | boldlet";
  $(".brand").href = $("#back").href = home;
  $("#back").textContent = installed ? t("Back to guide","返回指南") : t("Back to demo","返回展示页");
  const content = $("#content");
  const labels = {
    plain: t("Original","原文"), groups: t("Phrases","词组"),
    words: t("Words","整词"), starts: t("Word starts","词首"),
  };
  const feelings = [t("Comfortable","舒适"), t("Neutral","一般"), t("Tiring","费力")];

  function el(tag, text, className) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (className) node.className = className;
    return node;
  }
  function button(label, action) {
    const btn = el("button", label, "btn primary");
    btn.type = "button";
    btn.onclick = action;
    return btn;
  }
  function shuffled(array) {
    const copy = [...array];
    for (let i = copy.length - 1; i > 0; --i) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }
  const modes = shuffled(Object.keys(labels));
  const stories = shuffled(BoldletTrials);
  const results = [];
  const step = () => t("Passage ","短文 ") + (results.length + 1) + " / " + stories.length;
  function screen(kicker, title, english = false) {
    $("#step").textContent = kicker;
    $("h1").lang = english ? "en" : document.documentElement.lang;
    $("h1").textContent = title;
    content.replaceChildren();
    $("h1").focus({ preventScroll:true });
    window.scrollTo(0,0);
  }

  // Keep the timer out of sight. Only visible time in a passage counts.
  let clock;
  function updateClock() {
    if (!clock) return;
    const now = performance.now();
    if (clock.since != null) clock.elapsed += now - clock.since;
    clock.since = document.hidden ? null : now;
  }
  document.addEventListener("visibilitychange", updateClock);

  function read() {
    const story = stories[results.length];
    const mode = modes[results.length];
    screen(step(), story.title, true);
    const prose = el("article", "", "prose");
    prose.lang = "en";
    story.paragraphs.forEach((text, index) => {
      const p = el("p");
      const ranges = mode === "plain" ? [] :
        story.variants?.[mode][index] ?? BoldletEmphasis.ranges(text, { mode });
      p.append(Boldlet.fragment(text, ranges, "balanced"));
      prose.append(p);
    });
    content.append(prose, button(t("Finished reading","读完了"), () => {
      updateClock();
      const seconds = Math.round(clock.elapsed / 1000);
      clock = null;
      quiz(story, mode, seconds);
    }));
    clock = { elapsed:0 };
    updateClock();
  }

  function choices(name, prompt, options, rating = false) {
    const field = el("fieldset");
    field.append(el("legend", prompt));
    const group = el("div", "", rating ? "segment" : "choices");
    for (const value of options) {
      const label = el("label","","choice");
      const radio = el("input");
      radio.type = "radio";
      radio.name = name;
      radio.value = value;
      radio.required = true;
      label.append(radio, el("span",value));
      group.append(label);
    }
    if (!rating) field.lang = "en";
    field.append(group);
    return field;
  }
  function quiz(story, mode, seconds) {
    screen(step(), t("Reading check", "阅读回顾"));
    const form = el("form");
    form.append(choices("comfort",t("Reading comfort","阅读感受"),feelings,true));
    story.questions.forEach(([question,...answers], i) =>
      form.append(choices("q" + i,question,shuffled(answers))));
    const last = results.length === stories.length - 1;
    const next = el("button",last ? t("Compare results","查看对比") : t("Read next passage","读下一篇"), "btn primary");
    next.type = "submit";
    form.append(next);
    form.onsubmit = event => {
      event.preventDefault();
      const data = new FormData(form);
      const missed = story.questions.filter((q,i) => q[1] !== data.get("q" + i));
      results.push({mode, story, seconds, missed, comfort:data.get("comfort")});
      if (last) finish();
      else read();
    };
    content.append(form);
  }

  async function apply(mode) {
    if (!installed) {
      location.assign(home + "&style=" + mode);
      return;
    }
    const { readerPrefs } = await chrome.storage.local.get("readerPrefs");
    const enabled = mode !== "plain";
    const options = enabled ? { mode, strength: "balanced" } : {};
    // Leave per-host pauses and all existing typography preferences intact.
    await chrome.storage.local.set({
      enabled, ...options, readerPrefs: { ...readerPrefs, emphasis:enabled, ...options },
    });
    screen(t("Preferences saved","偏好已保存"), labels[mode]);
    content.append(el("p", t("Applied to web pages and new reader tabs. Your paused sites are unchanged.",
      "已用于网页和新打开的阅读器，暂停过的网站保持原设置。"),"intro"));
    const link = el("a", t("Try a sample","试读示例文章"),"btn primary");
    link.href = "reader.html?sample";
    content.append(link);
  }

  function finish() {
    screen(t("Four passages","四篇短文"), t("Your comparison", "试读结果"));
    content.append(el("p",t("Each style used a different passage. Compare comfort and understanding before time. One round can’t establish a speed gain.",
      "每种排版对应不同短文。先看舒适度和理解题，再看用时。单轮结果不能证明提速。"), "intro"));
    const list = el("div","","results");
    for (const {mode,story,seconds,missed,comfort} of results) {
      const correct = story.questions.length - missed.length;
      const row = el("section");
      const label = el("h2", labels[mode]);
      const summary = t(comfort + "   /   " + correct + " of 2 correct   /   " + seconds + " s",
        comfort + "   /   答对 " + correct + " 题，共 2 题   /   " + seconds + " 秒");
      const sample = el("p","","prose");
      sample.lang = "en";
      const snippet = story.paragraphs[0].split(". ")[0] + ".";
      const accents = mode === "plain" ? [] : story.variants?.[mode][0] ?? BoldletEmphasis.ranges(snippet, {mode});
      sample.append(Boldlet.fragment(snippet, accents.filter(([, end]) => end <= snippet.length), "balanced"));
      const action = button(installed ? t("Apply style","应用此排版") : t("Try in demo","试用此排版"), async () => {
        action.disabled = true;
        try { await apply(mode); }
        catch {
          action.disabled = false;
          action.textContent = t("Retry","重试");
        }
      });
      action.setAttribute("aria-label", action.textContent + " " + labels[mode]);
      row.append(label, el("p",summary,"summary"), sample, action);
      if (missed.length) {
        const review = el("details");
        review.append(el("summary", t("Review missed questions","查看错题")));
        for (const [question,answer] of missed) {
          const p = el("p",question);
          p.lang = "en";
          p.append(el("strong",answer));
          review.append(p);
        }
        row.append(review);
      }
      list.append(row);
    }
    content.append(list);
  }

  if (installed) {
    await Promise.all([import("./vendor/english.js"),import("./vendor/tagger.js"),import("./emphasis.js")]);
  }
  await document.fonts.load("400 22px Newsreader");
  screen(t("Four styles, 94 words each", "四种排版，每篇 94 词"), t("Compare reading styles", "试读对比"));
  content.append(el("p",t("Read four short passages at your own pace. After each, rate your comfort and answer two questions. You’ll see the styles and times at the end.",
    "按自己的节奏读四篇英文短文。每读完一篇，评价舒适度并回答两道题。最后一起看排版和用时。"), "intro"),
    el("p",t("Results stay in this tab. Nothing changes until you choose a style.",
      "结果只留在当前标签页。选择排版后才会生效。"), "summary"), button(t("Start reading","开始试读"),read));
})().catch(() => {
  document.querySelector("h1").textContent = document.documentElement.lang === "zh-CN"
    ? "试读加载失败，请刷新页面。" : "Reload to try again.";
});
