// A single scale for extension pages, the offline demo and the host reader.
// Zero keeps the original ink. The midpoint matches the previous reader palette.
globalThis.BoldletContrast = (() => {
  const initial = 50;
  const normalize = value => Number.isFinite(value) && value >= 0 && value <= 100
    ? Math.round(value) : initial;
  const rgb = color => /^rgb\(\d+, \d+, \d+\)$/.test(color) ? color.match(/\d+/g).map(Number) : null;
  const mix = (a,b,t) => a.map((v,i) => Math.round(v + (b[i]-v) * t));
  function luminance(channels) {
    return channels.reduce((total, value, i) => {
      const c = value / 255;
      return total + [.2126,.7152,.0722][i] * (c <= .04045 ? c/12.92 : ((c+.055)/1.055)**2.4);
    },0);
  }

  // Compute a bounded ramp once per text/background pair. Keep a margin over
  // 4.5:1 when rounding, and never fade words that already fall below it.
  function palette(color, surface) {
    const source = rgb(color), paper = rgb(surface);
    if (!source || !paper || Math.max(...source) - Math.min(...source) > 32) return null;
    const bg = luminance(paper);
    const night = luminance(source) > bg;
    const readable = shade => night ? (luminance(shade)+.05)/(bg+.05) >= 4.6 :
      (bg+.05)/(luminance(shade)+.05) >= 4.6;
    const mark = source.map(c => night ? 255 : Math.min(17,c));
    const towardPaper = level => source.map(c => night ? Math.min(c,level) : Math.max(c,level));
    let limit = towardPaper(night ? 180 : 100);
    if (!readable(source)) limit = source;
    else if (!readable(limit)) {
      let lo = 0, hi = 1;
      for (let i=0; i<8; i++) {
        const step = (lo + hi)/2;
        if (readable(mix(source,limit,step))) lo = step;
        else hi = step;
      }
      limit = mix(source,limit,lo);
    }
    const midpoint = towardPaper(night ? 206 : 72).map((c,i) =>
      night ? Math.max(c,limit[i]) : Math.min(c,limit[i]));
    const fullRange = midpoint.some((c,i) => c !== limit[i]);
    return value => {
      const t = normalize(value) / 100;
      const body = !fullRange ? mix(source,limit,t) :
        t <= .5 ? mix(source,midpoint,t*2) : mix(midpoint,limit,t*2-1);
      return [body,mix(source,mark,fullRange ? Math.min(1,2*t) : t)];
    };
  }
  return Object.freeze({ initial, normalize, palette, luminance });
})();
