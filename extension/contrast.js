// A single scale for extension pages, the offline demo and the host reader.
// Zero keeps the original ink. The midpoint matches the previous reader palette.
globalThis.BoldletContrast = (() => {
  const initial = 50;
  const normalize = value => Number.isFinite(value) && value >= 0 && value <= 100
    ? Math.round(value) : initial;
  return Object.freeze({ initial, normalize });
})();
