// The dictionary is a local script so the same checker works offline from file://.
// Its URL is constant. Never include the sentence in a URL, storage or a form.
(() => {
  const $ = selector => document.querySelector(selector);
  const practice = $("#practice");
  if (!practice) {
    BoldletUI.ready.then(() => BoldletUI.mount(() => {}));
    return;
  }
  const input = $("#sentence");
  const submit = $("#check");
  const example = $("#example");
  const output = $("#reading");
  const status = $("#feedback");
  const messages = {
    pending: ["Loading the pronunciation dictionary…","正在加载发音词典…"],
    offline: ["The dictionary couldn’t load. Try again.","发音词典加载失败，请重试。"],
    english: ["Enter at least two English words.","请输入至少两个英文单词。"],
    none: ["No matching sounds found in this sentence.","这句话中没有找到可标注的相邻音。"],
  };
  let message;
  function notify(key) {
    message = key;
    status.textContent = key ? messages[key][BoldletUI.zh ? 1 : 0] : "";
  }

  function dictionary() {
    if (BoldletSpeech.ready) return Promise.resolve(true);
    return new Promise(resolve => {
      const script = document.createElement("script");
      script.src = "sounds.js";
      script.onload = script.onerror = () => {
        script.remove();
        resolve(BoldletSpeech.ready);
      };
      document.head.append(script);
    });
  }

  function edited() {
    example.hidden = input.value === input.defaultValue;
    notify();
  }
  input.oninput = edited;
  example.onclick = () => {
    input.value = input.defaultValue;
    edited();
    input.focus();
  };

  function showResult(visible) {
    $("#editor").hidden = submit.hidden = visible;
    $("#result").hidden = $("#edit").hidden = !visible;
    example.hidden = visible || input.value === input.defaultValue;
  }
  $("#edit").onclick = () => {
    showResult(false);
    output.replaceChildren();
    $("#tips").replaceChildren();
    edited();
    input.focus();
    input.select();
  };

  submit.onclick = async () => {
    const text = input.value.trim();
    if ((text.match(/[A-Za-z]+(?:['’][A-Za-z]+)*/g) || []).length < 2 ||
        /(?!\p{Script=Latin})\p{L}/u.test(text)) {
      notify("english");
      input.focus();
      return;
    }

    submit.disabled = true;
    notify("pending");
    const loaded = await dictionary();
    submit.disabled = false;
    // The user may have started another sentence while the dictionary loaded.
    if (input.value.trim() !== text) return;
    if (!loaded) return notify("offline");
    const marks = BoldletSpeech.ranges(text);
    if (!marks.length) return notify("none");
    notify();
    output.replaceChildren(Boldlet.fragment(text, [], "balanced", marks, BoldletUI.zh, true));
    const tips = $("#tips");
    tips.replaceChildren();
    const cues = output.querySelectorAll("[data-boldlet-sound]");
    marks.forEach(([a,b],i) => {
      const term = document.createElement("dt");
      const cue = document.createElement("dd");
      term.lang = "en";
      term.textContent = (text.slice(0,a).match(/[A-Za-z'’]*$/)[0] + text.slice(a,b) +
        text.slice(b).match(/^[A-Za-z'’]*/)[0]);
      cue.textContent = cues[i].title;
      tips.append(term,cue);
    });
    showResult(true);
    output.focus({preventScroll:true});
  };

  BoldletUI.ready.then(() => {
    BoldletUI.mount(zh => {
      notify(message);
      Boldlet.relabel(output,zh);
      const cues = output.querySelectorAll("[data-boldlet-sound]");
      $("#tips").querySelectorAll("dd").forEach((el,i) => el.textContent=cues[i].title);
    });
    practice.hidden = false;
  });
})();
