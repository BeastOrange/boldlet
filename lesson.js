// Advance on the progress line's end. No frame loop or changes to the reader.
(() => {
  const lesson = document.querySelector("#lesson");
  const controls = lesson.querySelector("#lesson-steps");
  const playback = controls.querySelector(".playback");
  const steps = [...controls.querySelectorAll("[aria-pressed]")];
  const research = lesson.querySelector("#research");
  const quiet = matchMedia("(prefers-reduced-motion: reduce), (forced-colors: active)");
  let step = 0;

  function show(index, play = false) {
    step = index;
    lesson.dataset.step = String(step);
    steps.forEach((button,i) => button.setAttribute("aria-pressed",String(i === step)));
    const last = step === steps.length - 1;
    const running = play && !last && !quiet.matches && !document.hidden;
    controls.toggleAttribute("data-timed",running);
    playback.dataset.action = last ? "replay" : running ? "pause" : "play";
  }
  function pause() {
    if (playback.dataset.action === "pause") playback.dataset.action = "play";
  }
  playback.onclick = () => {
    const action = playback.dataset.action;
    if (action === "pause") return pause();
    show(action === "replay" ? 0 : step,true);
  };
  controls.addEventListener("animationend",event => {
    if (event.animationName === "read-pass" && event.target === steps[step] &&
        playback.dataset.action === "pause") show(step+1,true);
  });
  steps.forEach((button,i) => { button.onclick = () => show(i); });
  function motion() {
    playback.hidden = quiet.matches;
    if (quiet.matches) show(step);
  }
  function deepLink() {
    if (location.hash !== "#research") return;
    research.open = true;
    pause();
  }
  quiet.addEventListener("change",motion);
  window.addEventListener("hashchange",deepLink);
  research.addEventListener("toggle",pause);
  document.addEventListener("visibilitychange",() => { if (document.hidden) pause(); });
  document.addEventListener("pointerdown",event => {
    if (!controls.contains(event.target)) pause();
  });
  document.addEventListener("keydown",event => { if (event.key === "Tab") pause(); });
  new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) pause();
  }).observe(controls);

  controls.hidden = false;
  motion();
  deepLink();
  show(0,!location.hash && !research.open);
})();
