function collectText() {
  const parse = (s) => {
    const m = s.match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const p = m[1]
      .split(/[ ,\/]+/)
      .filter(Boolean)
      .map(Number);
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  };
  const over = (top, bot) => {
    const a = top.a + bot.a * (1 - top.a);
    if (a === 0) return { r: 0, g: 0, b: 0, a: 0 };
    return {
      r: (top.r * top.a + bot.r * bot.a * (1 - top.a)) / a,
      g: (top.g * top.a + bot.g * bot.a * (1 - top.a)) / a,
      b: (top.b * top.a + bot.b * bot.a * (1 - top.a)) / a,
      a,
    };
  };
  const lin = (x) => {
    x /= 255;
    return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
  };
  const L = (c) => 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b);
  const ratio = (a, b) => {
    const x = L(a),
      y = L(b);
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  };
  const hex = (c) => "#" + [c.r, c.g, c.b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
  const bgOf = (el) => {
    let layers = [],
      image = false;
    for (let e = el; e; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (cs.backgroundImage && cs.backgroundImage !== "none") image = true;
      const c = parse(cs.backgroundColor);
      if (c && c.a > 0) {
        layers.push(c);
        if (c.a >= 1) break;
      }
    }
    let acc = { r: 255, g: 255, b: 255, a: 1 }; // browser default canvas
    const htmlBg = parse(getComputedStyle(document.documentElement).backgroundColor);
    if (htmlBg && htmlBg.a > 0) acc = over(htmlBg, acc);
    for (let i = layers.length - 1; i >= 0; i--) acc = over(layers[i], acc);
    return { c: acc, image };
  };
  const label = (el) =>
    el.tagName.toLowerCase() +
    (el.className && typeof el.className === "string" ? "." + el.className.trim().split(/\s+/).join(".") : "");
  const out = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const seen = new Set();
  while (walker.nextNode()) {
    const n = walker.currentNode;
    if (!n.textContent.trim()) continue;
    const el = n.parentElement;
    if (!el || seen.has(el)) continue;
    seen.add(el);
    const cs = getComputedStyle(el);
    if (cs.visibility === "hidden" || cs.display === "none") continue;
    if (el.closest(":disabled, .disabled, [disabled]")) continue; // disabled controls are exempt
    const fg = parse(cs.color);
    if (!fg) continue;
    const { c: bg, image } = bgOf(el);
    const fgc = over({ ...fg, a: fg.a * parseFloat(cs.opacity || 1) }, bg);
    const size = parseFloat(cs.fontSize),
      bold = parseInt(cs.fontWeight) >= 700;
    const large = size >= 24 || (size >= 18.66 && bold);
    out.push({
      kind: "text",
      el: label(el),
      text: n.textContent.trim().slice(0, 30),
      fg: hex(fgc),
      bg: hex(bg),
      ratio: ratio(fgc, bg),
      need: large ? 3 : 4.5,
      image,
    });
  }
  document.querySelectorAll("input[placeholder]").forEach((el) => {
    const ph = parse(getComputedStyle(el, "::placeholder").color);
    const { c: bg, image } = bgOf(el);
    if (!ph) return;
    const fgc = over({ ...ph, a: ph.a }, bg);
    out.push({
      kind: "placeholder",
      el: label(el),
      text: el.placeholder,
      fg: hex(fgc),
      bg: hex(bg),
      ratio: ratio(fgc, bg),
      need: 4.5,
      image,
    });
  });
  return out;
}
