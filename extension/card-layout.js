// Use the same breaks and the same glyph positions in both halves of a comparison.
// All coordinates are in CSS pixels. Only the export surface uses device pixels.
globalThis.BoldletCardLayout = (() => {
  const width = 640, margin = 50, scale = 2.5;
  const graphemes = new Intl.Segmenter("en", { granularity:"grapheme" });

  function wrap(text, measure, max) {
    const lines = [];
    let start = 0, end = 0;
    const finish = (paragraph = false) => {
      if (start < end) lines.push({start, end, paragraph});
      else if (paragraph && lines.length) lines.at(-1).paragraph = true;
      start = end;
    };
    for (const match of text.matchAll(/\n|[^\s]+/gu)) {
      const word = match[0], at = match.index;
      if (word === "\n") { finish(true); continue; }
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

  function draw(canvas, {text, source, layout, logo, font, strength, ranges, links, colors, labels}) {
    const compare = layout === "compare";
    const ctx = canvas.getContext("2d", {alpha:false});
    ctx.letterSpacing = "0px";
    const face = (size, weight = 400) => weight + " " + size + "px " + font;
    const measure = value => ctx.measureText(value).width;
    const column = width - margin * 2;
    const ui = "system-ui, sans-serif";
    const small = "500 14px " + ui;
    let size = (text.length < 76 ? 37 : text.length < 170 ? 31 : 27) - (compare ? 3 : 0);
    let lines, block, leading;
    do {
      ctx.font = face(size);
      lines = wrap(text, measure, column);
      leading = Math.round(size * 1.38);
      block = lines.reduce((h, line, i) => h + leading + (i && lines[i-1].paragraph ? Math.round(size*.55) : 0), 0);
      if (block <= (compare ? 568 : 985)) break;
    } while (--size >= 20);
    if (size < 20 || !lines.length) throw new RangeError("passage");
    ctx.font = small;
    const attribution = wrap(source, measure, column - (logo ? 114 : 0));
    if (attribution.length > 3) throw new RangeError("source");
    const footer = logo || attribution.length;
    const bodyHeight = compare ? 2*block + 126 : block;
    const top = compare ? 42 : Math.max(52, (248 - block) / 2);
    const rule = top + bodyHeight + (compare ? 28 : top * .78);
    const height = Math.ceil((footer ? rule + 76 + Math.max(0, attribution.length-1) * 20
      : top + bodyHeight + top) / 2) * 2;

    canvas.width = width * scale;
    canvas.height = height * scale;
    ctx.scale(scale, scale);
    ctx.fillStyle = colors.paper;
    ctx.fillRect(0, 0, width, height);
    ctx.lineJoin = "round";
    const divider = y => {
      ctx.fillStyle = colors.line;
      ctx.fillRect(margin, y, column, .5);
    };
    const section = (y, bold) => {
      if (compare) {
        ctx.font = small;
        ctx.fillStyle = colors.muted;
        ctx.fillText(bold ? labels.bold : labels.original, margin, y + 12);
        y += 36;
      }
      ctx.font = face(size);
      ctx.lineWidth = size * Boldlet.strokes[strength];
      ctx.strokeStyle = colors.mark;
      for (const line of lines) {
        const x = i => margin + measure(text.slice(line.start, i));
        const baseline = y + Math.round((leading + size * .60) / 2);
        for (const [a,b,accent] of pieces(line, bold ? ranges : [])) {
          const part = text.slice(a,b);
          ctx.fillStyle = accent ? colors.mark : bold ? colors.body : colors.ink;
          ctx.fillText(part, x(a), baseline);
          if (accent) ctx.strokeText(part, x(a), baseline);
        }
        if (bold) {
          ctx.fillStyle = Boldlet.blue;
          for (const [from,to] of links) {
            const a = Math.max(line.start,from), b = Math.min(line.end,to);
            if (a < b) ctx.fillRect(x(a), baseline + size * .15, x(b) - x(a), size * .068);
          }
        }
        y += leading + (line.paragraph ? Math.round(size*.55) : 0);
      }
    };
    section(top, layout === "bold");
    if (compare) {
      divider(top + block + 63);
      section(top + block + 90, true);
    }
    if (footer) {
      divider(rule);
      ctx.font = small;
      ctx.fillStyle = colors.muted;
      attribution.forEach(({start,end},i) => ctx.fillText(source.slice(start,end),margin,rule+40+i*20));
      if (logo) {
        ctx.letterSpacing = "-1.1px";
        ctx.fillStyle = colors.ink;
        ctx.font = "400 26px Newsreader";
        const joint = width - margin - measure("let");
        ctx.fillText("let",joint,rule+44);
        ctx.font = "700 26px Newsreader";
        ctx.fillText("bold",joint-measure("bold"),rule+44);
      }
    }
  }
  return Object.freeze({wrap, pieces, draw});
})();
