// Look up actual US English consonants. Spelling selects the visible
// graphemes only after the sounds match.
globalThis.BoldletSpeech = (() => {
  const ipa = {
    b:"b", c:"tʃ", d:"d", q:"ð", f:"f", g:"ɡ", j:"dʒ", k:"k", l:"l",
    m:"m", n:"n", p:"p", s:"s", x:"ʃ", t:"t", h:"θ", v:"v", w:"w", z:"z",
  };
  const end = {
    b:/b+$/, c:/t?ch$/, d:/(?:dd|de|ed|d)$/, q:/the?$/, f:/(?:ff|gh|ph|f|fe)$/,
    g:/g+$/, j:/d?ge$/, k:/(?:ck|ke|que|k|c)$/, l:/(?:ll|le|l)$/, m:/(?:mb|me|mm|m)$/,
    n:/(?:nn|ne|n)$/, p:/(?:pp|pe|p)$/, s:/(?:ss|ce|se|s)$/, x:/sh$/,
    t:/(?:tt|te|ed|t)$/, h:/th$/, v:/(?:ve|v|f)$/, z:/(?:zz|se|ze|[sz])$/,
  };
  const start = {
    b:/^b/, c:/^ch/, d:/^d/, q:/^th/, f:/^(?:ph|f)/, g:/^(?:gh|g)/, j:/^[gj]/,
    k:/^(?:ch|[ckq])/, l:/^l/, m:/^m/, n:/^(?:kn|gn|n)/, p:/^p/, s:/^(?:sc(?=[eiy])|s|c)/,
    x:/^sh/, t:/^t/, h:/^th/, v:/^v/, w:/^wh?/, z:/^[zs]/,
  };
  const tokens = /(?:https?:\/\/|ftp:\/\/|www\.)[^\s<>"“”]+|[\p{L}\p{M}\p{N}_@#$]+(?:[.’'+-][\p{L}\p{M}\p{N}_@#$]+)*/giu;
  let buckets, pending;
  const edges = new Map();
  function init(data) { edges.clear(); buckets = data; }
  function release() { edges.clear(); buckets = pending = undefined; }

  // Read only bundled word edges. A background worker may still be starting
  // after an update. The URL contains no words, settings or article address.
  async function read() {
    const asset = "vendor/sounds.json";
    const url = location.protocol === "chrome-extension:" ? asset : chrome.runtime.getURL(asset);
    const response = await fetch(url, { credentials:"omit", referrerPolicy:"no-referrer" });
    if (!response.ok) return null;
    return response.json();
  }

  function load() {
    if (buckets) return Promise.resolve(true);
    if (!pending) {
      // Pausing a site or turning hints off can race a pending read.
      // A late response must not repopulate a disabled tab.
      const request = read().then(data => {
        if (!data || pending !== request) return false;
        init(data);
        return true;
      }, () => false).finally(() => {
        if (pending === request) pending = undefined;
      });
      pending = request;
    }
    return pending;
  }

  function lookup(raw, offset) {
    if (raw.length < 2 || raw.length > 36 || !/^[A-Z]?[a-z]+(?:['’][a-z]+)?$/.test(raw)) return;
    const word = raw.toLowerCase().replace("’", "'");
    let pair = edges.get(word);
    if (!pair) {
      const list = buckets[word.slice(0, 2)];
      if (!list) return;
      const key = "|" + word.slice(2) + ":";
      const at = list.indexOf(key);
      if (at < 0) return;
      const pos = at + key.length;
      pair = list.slice(pos, pos + 2);
      // Repeated words in different sentences share the same two sounds.
      // Keep only dictionary hits, never offsets or unknown tokens.
      if (edges.size >= 1024) edges.clear();
      edges.set(word,pair);
    }
    return {word, offset, first:pair[0], last:pair[1], limit:offset + word.length};
  }

  function ranges(text) {
    const marks = [];
    if (!buckets) return marks;
    let a;
    for (const match of text.matchAll(tokens)) {
      const b = lookup(match[0], match.index);
      if (a && b && /^[ \t\u00a0]+$/.test(text.slice(a.limit, b.offset))) {
        // "e" encodes a final /d/ immediately after a vowel in an -ed
        // spelling. Underline only d, keeping e in the preceding vowel.
        const sound = a.last === "e" ? "d" : a.last.toLowerCase();
        const shared = sound !== "-" && sound === b.first;
        // Mark only common consonant clusters before a following consonant.
        const reduced = (a.last === "T" || a.last === "D") && !["-", "q", "h"].includes(b.first);
        if (shared || reduced) {
          const left = a.last === "e" ? "d" : end[sound]?.exec(a.word)?.[0];
          const right = start[b.first]?.exec(b.word)?.[0];
          if (left && right && (!marks.length || a.limit - left.length >= marks.at(-1)[1])) {
            marks.push([a.limit - left.length, b.offset + right.length, (shared ? "" : "-") + ipa[sound]]);
          }
        }
      }
      a = b;
    }
    return marks;
  }
  return Object.freeze({init, load, release, get ready() { return !!buckets; }, ranges});
})();
