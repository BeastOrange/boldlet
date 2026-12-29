// Use the same glyph positions for all three weights. The preview and the
// downloaded PNG are the same canvas, independent of display pixel density.
globalThis.BoldletCardLayout = (() => {
  const width = 640, margin = 58, scale = 2.25;
  const sizes = Object.freeze({"1:1":1440, "3:4":1920, "9:16":2560});
  const graphemes = new Intl.Segmenter("en", { granularity:"grapheme" });

  function wrap(text, measure, max, links = []) {
    const lines = [];
    let start = 0, end = 0;
    const finish = (paragraph = false) => {
      if (start < end) lines.push({start, end, paragraph});
      else if (paragraph && lines.length) lines.at(-1).paragraph = true;
      start = end;
    };
    const words = [...text.matchAll(/\n|[^\s]+/gu)];
    for (let i=0; i<words.length; i++) {
      const at = words[i].index;
      let word = words[i][0];
      if (word === "\n") { finish(true); continue; }
      // Keep the full spoken pair together whenever it fits. A newline set
      // by the reader takes precedence over the automatic line break.
      while (words[i+1] && words[i+1][0] !== "\n" && links.some(([a,b]) =>
          a < at + word.length && b > words[i+1].index)) {
        const next = words[i+1];
        const pair = text.slice(at, next.index + next[0].length);
        if (measure(pair) > max) break;
        word = pair;
        i++;
      }
      if (start < end && measure(text.slice(start, at + word.length)) > max) finish();
      if (start === end) start = at;
      if (measure(word) > max) {
        // Long identifiers must never bleed out of the image. Keep accents intact.
        for (const unit of graphemes.segment(word)) {
          const next = at + unit.index + unit.segment.length;
          if (measure(text.slice(start, next)) > max) {
            if (end <= start) throw new RangeError("glyph");
            finish();
          }
          end = next;
        }
      } else end = at + word.length;
    }
    finish();
    return lines;
  }

  function pieces({start, end}, ranges) {
    const parts = [];
    let offset = start;
    for (const [from, to] of ranges) {
      if (from >= end) break;
      if (to <= offset) continue;
      if (offset < from) parts.push([offset, from, false]);
      parts.push([Math.max(from, offset), Math.min(to, end), true]);
      offset = Math.min(end, to);
    }
    if (offset < end) parts.push([offset, end, false]);
    return parts;
  }

  function draw(canvas, {text, source, ratio, logo, font, strength, ranges, links, colors}) {
    const height = sizes[ratio] / scale;
    const ctx = canvas.getContext("2d", {alpha:false});
    ctx.letterSpacing = "0px";
    const face = size => "400 " + size + "px " + font;
    const measure = value => ctx.measureText(value).width;
    const column = width - margin * 2;
    const small = "500 17px system-ui, sans-serif";
    ctx.font = small;
    const attribution = wrap(source, measure, column - (logo ? 120 : 0));
    if (attribution.length > 3) throw new RangeError("source");
    const footer = logo || attribution.length;
    const rule = height - (footer ? 94 + Math.max(0, attribution.length-1) * 23 : 0);
    const hasQuote = !/^["“‘«]/.test(text);
    const ornament = hasQuote ? 64 : 0;
    const space = rule - (footer ? 98 : 116) - ornament;
    let size = ratio === "1:1" ? 50 : ratio === "3:4" ? 54 : 60;
    let lines, block, leading;
    // Find the largest comfortable type within the chosen frame. Long quotes
    // use the margins before shrinking further. Never crop a word or a source.
    const target = Math.max(.55, Math.min(1, .47 + text.length / 430));
    for (; size >= 20; size--) {
      ctx.font = face(size);
      lines = wrap(text, measure, column, links);
      leading = Math.round(size * 1.36);
      block = lines.reduce((h, line, i) => h + leading + (i && lines[i-1].paragraph ? Math.round(size*.5) : 0), 0);
      if (block <= space * target || (size <= 26 && block <= space)) break;
    }
    if (size < 20 || !lines.length) throw new RangeError("passage");
    canvas.width = width * scale;
    canvas.height = sizes[ratio];
    ctx.scale(scale, scale);
    ctx.fillStyle = colors.paper;
    ctx.fillRect(0, 0, width, height);
    let y = (rule - block - ornament) / 2 + (footer ? 10 : 0);
    if (hasQuote) {
      ctx.font = "500 92px Newsreader";
      ctx.fillStyle = colors.ink;
      ctx.fillText("“", margin - 3, y + 71);
      y += ornament;
    }
    ctx.font = face(size);
    ctx.lineJoin = "round";
    ctx.lineWidth = size * Boldlet.strokes[strength];
    ctx.strokeStyle = colors.mark;
    for (const line of lines) {
      const x = i => margin + measure(text.slice(line.start, i));
      const baseline = y + Math.round((leading + size * .60) / 2);
      for (const [a,b,accent] of pieces(line, ranges)) {
        const part = text.slice(a,b);
        ctx.fillStyle = accent ? colors.mark : colors.body;
        ctx.fillText(part, x(a), baseline);
        if (accent) ctx.strokeText(part, x(a), baseline);
      }
      ctx.fillStyle = Boldlet.blue;
      for (const [from,to] of links) {
        const a = Math.max(line.start,from), b = Math.min(line.end,to);
        if (a < b) ctx.fillRect(x(a), baseline + size * .15, x(b) - x(a), size * .068);
      }
      y += leading + (line.paragraph ? Math.round(size*.5) : 0);
    }
    if (footer) {
      ctx.fillStyle = colors.line;
      ctx.fillRect(margin, rule, column, .5);
      ctx.font = small;
      ctx.fillStyle = colors.muted;
      attribution.forEach(({start,end},i) => ctx.fillText(source.slice(start,end),margin,rule+50+i*23));
      if (logo) {
        ctx.letterSpacing = "-1.2px";
        ctx.fillStyle = colors.ink;
        ctx.font = "400 31px Newsreader";
        const joint = width - margin - measure("let");
        ctx.fillText("let",joint,rule+55);
        ctx.font = "700 31px Newsreader";
        ctx.fillText("bold",joint-measure("bold"),rule+55);
      }
    }
  }
  return Object.freeze({sizes,wrap,pieces,draw});
})();
