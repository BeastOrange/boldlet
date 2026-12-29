// Only color the spans we own. A page may mix light and dark sections and
// change themes without changing its text. Sample each local surface before
// the reader writes the batch, never on every movement of the slider.
globalThis.createBoldletPageInk = initial => {
  const original = "all: unset !important; --boldlet-mark: initial !important; --boldlet-base: initial !important";
  const forced = matchMedia("(forced-colors: active), (prefers-contrast: more)");
  const system = matchMedia("(prefers-color-scheme: dark)");
  const ramps = new Map();
  const groups = new Set();
  let value = BoldletContrast.normalize(initial);
  let frame;

  function sample() {
    const papers = new WeakMap();
    function surface(parent, style) {
      if (papers.has(parent)) return papers.get(parent);
      let paper = style.backgroundColor;
      if (style.backgroundImage !== "none" || style.opacity !== "1") paper = null;
      else if (paper === "rgba(0, 0, 0, 0)") {
        const next = parent.parentElement;
        if (!next) {
          // A transparent root uses the browser canvas. A list of schemes
          // follows the system, while "only dark" overrides that preference.
          const schemes = style.colorScheme.split(" ");
          const night = schemes.includes("dark") && (!schemes.includes("light") || system.matches);
          paper = night ? "rgb(22, 22, 29)" : "rgb(255, 255, 255)";
        } else paper = papers.has(next) ? papers.get(next) : surface(next, getComputedStyle(next));
      }
      papers.set(parent, paper);
      return paper;
    }
    return (parent, style = getComputedStyle(parent)) => {
      if (forced.matches || parent.closest("a,[role=link],mark") || style.webkitTextFillColor !== style.color) return;
      const paper = surface(parent,style);
      if (!paper) return;
      const key = style.color + "/" + paper;
      if (!ramps.has(key)) {
        if (ramps.size >= 128) ramps.clear();
        ramps.set(key,BoldletContrast.palette(style.color,paper));
      }
      return ramps.get(key);
    };
  }

  let styles = new WeakMap();
  function paint(group) {
    const {ramp, left, right} = group;
    let css = original;
    if (value && ramp) {
      if (!styles.has(ramp)) {
        const [body, mark] = ramp(value);
        styles.set(ramp,"all: unset !important; color: rgb("+body+") !important; --boldlet-mark: rgb("+mark+") !important; --boldlet-base: rgb("+body+") !important");
      }
      css = styles.get(ramp);
    }
    if (group.css === css) return;
    group.css = css;
    left?.setAttribute("style",css);
    right?.setAttribute("style",css);
  }
  function refresh() {
    frame = 0;
    const read = sample();
    for (const group of groups) {
      const parent = group.anchor.parentElement;
      group.ramp = !group.mixed && parent && read(parent);
    }
    for (const group of groups) paint(group);
  }
  function schedule() {
    if (!frame && groups.size) frame = requestAnimationFrame(refresh);
  }
  function onLoad(event) {
    if (event.target instanceof HTMLLinkElement && event.target.rel === "stylesheet") schedule();
  }
  function afterTransition(event) {
    if (["color","background-color"].includes(event.propertyName) && event.target.querySelector?.("[data-boldlet]")) schedule();
  }
  const themes = new MutationObserver(records => {
    if (!groups.size || frame) return;
    for (const {target} of records) {
      if (target === document.head || document.head?.contains(target) ||
          (!target.hasAttribute("data-boldlet") && target.childElementCount && target.querySelector("[data-boldlet]"))) {
        schedule();
        break;
      }
    }
  });
  // Sites use custom root attributes for their palettes. Accept any root
  // switch without observing every data attribute inside a busy application.
  const common = ["class","style","data-theme","data-mode","data-color-mode","data-paper","theme","dark","color-scheme"];
  themes.observe(document.documentElement,{attributes:true});
  themes.observe(document.body,{subtree:true,attributeFilter:common});
  if (document.head) themes.observe(document.head,{subtree:true,childList:true});
  document.addEventListener("load",onLoad,true);
  document.addEventListener("transitionend",afterTransition,true);
  for (const media of [forced,system]) media.addEventListener("change",schedule);

  return {
    sample,
    add(group) { groups.add(group); paint(group); },
    remove(group) { groups.delete(group); },
    set(next) {
      const level = BoldletContrast.normalize(next);
      if (value === level) return;
      value = level;
      styles = new WeakMap();
      for (const group of groups) paint(group);
    },
    destroy() {
      themes.disconnect();
      document.removeEventListener("load",onLoad,true);
      document.removeEventListener("transitionend",afterTransition,true);
      for (const media of [forced,system]) media.removeEventListener("change",schedule);
      cancelAnimationFrame(frame);
      groups.clear();
    },
  };
};
