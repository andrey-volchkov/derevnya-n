"use strict";
/* Рисует план сверху. paint(ctx, план, год, {size, labels, ground})
   ground: только земля без домов и подписей, ею же накрыт объёмный вид. */
const COL = {
  grass: "#a9b676", meadow: "#8fae6a", wet: "#7ea566", garden: "#6f8f4c", yard: "#cdb98c", road: "#efe2bf", edge: "#8b6f47",
  water: "#4f8fb0", shore: "#2f6785", loam: "#b5793f", loamDark: "#6d4221", wood: "#55773f", ink: "#241a12", red: "#b3221b", scorch: "#3b322b",
  strips: ["#dcbd6c", "#e0c67e", "#d6c78f", "#dccfae", "#cbc385", "#b89c74", "#b3bb7c", "#d8b765", "#9fae6d"], big: ["#dcbd6c", "#d6c78f", "#b3bb7c", "#b89c74", "#d8b765"], burnt: ["#91825a", "#7f7050", "#9a8b62", "#726144"],
};
function trace(ctx, P, s0 = 0, s1 = 1e9) { ctx.beginPath(); let on = 0; P.p.forEach((q, i) => { if (P.s[i] < s0 || P.s[i] > s1) return; on++ ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }); }
function stroke(ctx, w, c, dash) { ctx.lineWidth = w; ctx.strokeStyle = c; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.setLineDash(dash || []); ctx.stroke(); ctx.setLineDash([]); }
/* поля: клинья, внутри узкие полосы; после коллективизации один цвет на клин */
function fields(ctx, p, yr, x0, y0, x1, y1) {
  const A = p.fieldAngle, c = Math.cos(A), s = Math.sin(A), W = 172, H = 128, big = yr >= 1933, one = yr > 1950, pal = yr === 1943 ? COL.burnt : big ? COL.big : COL.strips;
  if (one) { ctx.fillStyle = "#e2b84f"; ctx.fillRect(x0, y0, x1 - x0, y1 - y0); }
  ctx.save(); ctx.transform(c, s, -s, c, 0, 0); const m = Math.max(Math.abs(x0), Math.abs(x1), Math.abs(y0), Math.abs(y1)) * 1.5;
  for (let j = Math.floor(-m / H); j < m / H; j++) for (let i = Math.floor(-m / W); i < m / W; i++) {
    const a = i * W, b = j * H, I = big ? i >> 1 : i, J = big ? j >> 1 : j, h = hash(I, J, 21), n = big ? 1 : 8 + Math.floor(hash(i, j, 5) * 4), vert = hash(I, J, 6) > .5;
    for (let k = 0; k < n; k++) {
      if (one) continue; const col = big ? pal[Math.floor(h * pal.length)] : pal[Math.floor(hash(i * 31 + k, j, 11) * pal.length)];
      ctx.fillStyle = col; if (big) ctx.fillRect(a - .5, b - .5, W + 1, H + 1); else vert ? ctx.fillRect(a + 2 + k * (W - 4) / n, b + 2, (W - 4) / n - .9, H - 4) : ctx.fillRect(a + 2, b + 2 + k * (H - 4) / n, W - 4, (H - 4) / n - .9);
    }
  }
  if (big) { ctx.strokeStyle = "rgba(80,60,30,.13)"; ctx.lineWidth = 1; ctx.beginPath(); for (let t = -m; t < m; t += 7) { ctx.moveTo(-m, t); ctx.lineTo(m, t); } ctx.stroke(); }
  ctx.restore();
}
function ravinePath(ctx, p, yr, grow = 0) {
  const h = p.head(yr), L = [], R = []; for (let s = 0; s <= h; s += 3) { const q = p.O.at(s), w = p.halfW(s, h) + grow, a = 1 + .25 * (noise(s * .2, 1, 6) - .5), b = 1 + .25 * (noise(s * .2, 9, 6) - .5); L.push([q.x - q.ty * w * a, q.y + q.tx * w * a]); R.push([q.x + q.ty * w * b, q.y - q.tx * w * b]); }
  const e = p.O.at(h); ctx.beginPath(); [...L, [e.x + e.tx * 2, e.y + e.ty * 2], ...R.reverse()].forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.closePath(); return { L, R: R.reverse() };
}
function water(ctx, p, yr, ground) { // заливка ниже уровня воды по клеткам сетки
  const g = grid(p), z = (i, j) => g[j * GN + i]; ctx.beginPath();
  for (let j = 0; j < GN - 1; j++) for (let i = 0; i < GN - 1; i++) {
    const c = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], v = c.map(q => z(...q) - p.level); if (v.every(t => t >= 0) || !inPond(p, G0 + (i + .5) * GS, G0 + (j + .5) * GS)) continue;
    let first = 1; for (let k = 0; k < 4; k++) { const n = (k + 1) % 4, put = (a, b) => { const X = G0 + a * GS, Y = G0 + b * GS; first ? ctx.moveTo(X, Y) : ctx.lineTo(X, Y); first = 0; }; if (v[k] < 0) put(...c[k]); if (v[k] < 0 !== v[n] < 0) { const t = v[k] / (v[k] - v[n]); put(c[k][0] + (c[n][0] - c[k][0]) * t, c[k][1] + (c[n][1] - c[k][1]) * t); } } ctx.closePath();
  }
  const dry = yr >= 1943; ctx.lineJoin = "round"; if (!dry) { ctx.strokeStyle = ground ? "#8d8757" : COL.shore; ctx.lineWidth = 3.4; ctx.stroke(); } ctx.fillStyle = dry ? (yr > 1950 ? "#8fae6a" : "#6f5a40") : ground ? "#4d5136" : COL.water; ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = .8; ctx.fill(); ctx.stroke();
}
function contours(ctx, p, step, col) {
  const g = grid(p); ctx.beginPath();
  for (let j = 0; j < GN - 1; j++) for (let i = 0; i < GN - 1; i++) {
    const c = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], v = c.map(q => g[q[1] * GN + q[0]]), lo = Math.ceil(Math.min(...v) / step), hi = Math.floor(Math.max(...v) / step);
    for (let l = lo; l <= hi; l++) { const e = []; for (let k = 0; k < 4; k++) { const n = (k + 1) % 4, a = v[k] - l * step, b = v[n] - l * step; if (a < 0 !== b < 0) { const t = a / (a - b); e.push([G0 + (c[k][0] + (c[n][0] - c[k][0]) * t) * GS, G0 + (c[k][1] + (c[n][1] - c[k][1]) * t) * GS]); } } if (e.length > 1) { ctx.moveTo(...e[0]); ctx.lineTo(...e[1]); } }
  } stroke(ctx, .8, col);
}
function shade(p) { // тень рельефа для плана
  if (p.shade) return p.shade; const g = grid(p), c = document.createElement("canvas"); c.width = c.height = GN; const x = c.getContext("2d"), im = x.createImageData(GN, GN);
  for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) { const a = g[j * GN + Math.min(GN - 1, i + 1)] - g[j * GN + Math.max(0, i - 1)], b = g[Math.min(GN - 1, j + 1) * GN + i] - g[Math.max(0, j - 1) * GN + i], l = (a - b) / 6, k = ((GN - 1 - j) * GN + i) * 4; im.data[k] = im.data[k + 1] = im.data[k + 2] = l > 0 ? 255 : 30; im.data[k + 3] = Math.min(120, Math.abs(l) * 620); }
  x.putImageData(im, 0, 0); return p.shade = c;
}
const rect = (ctx, l, u, v, w, h, f) => { ctx.save(); ctx.translate(l.x, l.y); ctx.transform(Math.cos(l.a), Math.sin(l.a), l.nx, l.ny, 0, 0); f(u - w / 2, v - h / 2, w, h); ctx.restore(); };
function blobs(p, yr) { // деревья: лес, парк, берег, сады, лесополосы, дуб
  const T = []; const put = (x, y, r, k) => T.push({ x, y, r, k });
  if (yr < 2026) p.woods.forEach(([x, y, a, b], w) => { for (let i = 0; i < a * b / 17; i++) { const t = hash(i, w, 1) * TAU, q = Math.sqrt(hash(i, w, 2)); put(x + Math.cos(t) * q * a, y + Math.sin(t) * q * b, 4 + 2.6 * hash(i, w, 3), "wood"); } });
  if (yr < 1950) { const [x, y, a, b] = p.park; for (let i = 0; i < 46; i++) { const t = i / 46 * TAU, q = .82 + .2 * hash(i, 4); put(x + Math.cos(t) * q * a, y + Math.sin(t) * q * b, 4.6 + 1.8 * hash(i, 5), "park"); } }
  for (let i = 0; i < 24 && yr < 2026; i++) { // ракиты по берегу
    const q = p.V.at(Math.max(4, p.damS - 18 - i * 10 - 9 * hash(i, 8))), e = hash(i, 10) > .5 ? 1 : -1; let d = 12; while (d < 60 && p.height(q.x - q.ty * d * e, q.y + q.tx * d * e) < p.level + .4) d += 2;
    d += 4 + 9 * hash(i, 11); put(q.x - q.ty * d * e, q.y + q.tx * d * e, 2.8 + 2 * hash(i, 9), "willow");
  }
  for (const l of p.lots) { if (!["izba", "stove", "empty"].includes(p.lotAt(l, yr))) continue; for (let i = 0; i < 3; i++) { const v = 24 + 22 * hash(l.id, i, 2), u = (hash(l.id, i, 3) - .5) * (l.w - 6); put(l.x + Math.cos(l.a) * u + l.nx * v, l.y + Math.sin(l.a) * u + l.ny * v, 2.3 + hash(l.id, i, 4), "apple"); } }
  if (yr >= 1950) p.belts.forEach(([a, b], w) => { const n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 6); for (let i = 0; i <= n; i++) for (const o of [-3.4, 3.4]) put(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n + o, yr > 1950 ? 4.6 + hash(i, w, o) : 1.5, "belt"); });
  const h = p.head(yr), out = T.filter(t => p.O.near(t.x, t.y, h).d > 6 && p.R.near(t.x, t.y).d > 6); out.push({ x: p.oak[0], y: p.oak[1], r: 7 + 4 * sm(1780, 1900, yr), k: "oak" }); return out;
}
function paint(ctx, p, yr, o) {
  const { size, labels, ground, x0 = -HALF, y0 = -HALF, span = 2 * HALF } = o, k = size / span, end = yr > 1950, war = yr === 1943;
  ctx.setTransform(k, 0, 0, -k, -x0 * k, size + y0 * k); ctx.save();
  ctx.fillStyle = war ? "#8b8157" : COL.grass; ctx.fillRect(x0, y0, span, span); fields(ctx, p, yr, x0, y0, x0 + span, y0 + span);
  // земля деревни и лога
  if (ground) ctx.filter = `blur(${5 * k}px)`;
  const green = war ? "#87804f" : COL.grass;
  trace(ctx, p.V); stroke(ctx, end ? 70 : 126, green); trace(ctx, p.V); stroke(ctx, 62, war ? "#7f7f4c" : COL.meadow); trace(ctx, p.V); stroke(ctx, 24, war ? "#74784a" : COL.wet);
  if (!end) for (const l of p.lots) { ctx.beginPath(); ctx.arc(l.x + l.nx * 14, l.y + l.ny * 14, 46, 0, TAU); ctx.fillStyle = green; ctx.fill(); }
  if (!end) for (const [x, y, r] of [[...p.church, 0].slice(0, 2).concat(70), [...p.manor].slice(0, 2).concat(86), [p.oak[0], p.oak[1], 36]]) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
  if (p.id === "В" && !end) { ctx.beginPath(); ctx.ellipse(12, 0, 66, 52, 0, 0, TAU); ctx.fillStyle = war ? "#8a7c55" : "#c3bd86"; ctx.fill(); }
  if (!end) { const [x, y, a, b] = p.park; ctx.beginPath(); ctx.ellipse(x, y, a, b, 0, 0, TAU); ctx.fillStyle = war ? "#77723f" : COL.meadow; ctx.fill(); }
  p.woods.forEach(([x, y, a, b]) => { if (end) return; ctx.beginPath(); ctx.ellipse(x, y, a + 4, b + 4, 0, 0, TAU); ctx.fillStyle = war ? "#5d5f38" : COL.wood; ctx.fill(); });
  ctx.filter = "none";
  // огороды и дворы
  for (const l of p.lots) {
    const st = p.lotAt(l, yr); if (!st || st === "gone") continue; const w = l.w - 2.4;
    rect(ctx, l, 0, 9 + l.deep / 2, w, l.deep, (a, b, c, d) => { ctx.fillStyle = war ? "#6e6740" : st === "empty" ? "#9aa268" : hash(l.id, 7) > .5 ? COL.garden : "#7d9a55"; ctx.fillRect(a, b + 9, c, d - 9); if (st !== "empty") { ctx.strokeStyle = "rgba(40,50,20,.22)"; ctx.lineWidth = 1; ctx.beginPath(); for (let t = b + 13; t < b + d; t += 4) { ctx.moveTo(a, t); ctx.lineTo(a + c, t); } ctx.stroke(); } ctx.fillStyle = war ? COL.scorch : st === "empty" ? "#aeab78" : COL.yard; ctx.fillRect(a, b - 12, c, 22); });
  }
  water(ctx, p, yr, ground);
  // дороги
  const EDGE = ground ? (war ? "#7f7253" : "#bda878") : COL.edge, ROAD = ground ? (war ? "#a3957a" : "#d9c69a") : COL.road;
  if (!end) p.L.forEach((l, i) => { trace(ctx, l); stroke(ctx, 6.4, EDGE); }); trace(ctx, p.R); stroke(ctx, end ? 5 : 10.5, end ? "#c9a24a" : EDGE); if (!end) { p.L.forEach(l => { trace(ctx, l); stroke(ctx, 4.8, ROAD); }); trace(ctx, p.R); stroke(ctx, 8, ROAD); trace(ctx, p.R); stroke(ctx, .8, "rgba(120,90,50,.5)"); }
  // овраг
  const sides = ravinePath(ctx, p, yr); ctx.fillStyle = end ? "#8fae6a" : COL.loam; ctx.fill(); stroke(ctx, 1.6, end ? "#6f8f4c" : COL.loamDark);
  ravinePath(ctx, p, yr, -3.4); ctx.fillStyle = end ? "#7d9f58" : COL.loamDark; ctx.globalAlpha = .75; ctx.fill(); ctx.globalAlpha = 1;
  if (labels) { ctx.beginPath(); const n = sides.L.length; for (let i = 0; i < n; i++) { const c = p.O.at(i * 3); for (const e of [sides.L[i], sides.R[i]]) { const d = Math.hypot(e[0] - c.x, e[1] - c.y) || 1, t = Math.min(.55, 3.6 / d); ctx.moveTo(...e); ctx.lineTo(e[0] + (c.x - e[0]) * t, e[1] + (c.y - e[1]) * t); } } stroke(ctx, .9, end ? "#5f7f3c" : "#3e2411"); }
  if (war) p.trenches.forEach(t => { const P = new Line(t.flatMap((q, i) => i ? [[(q[0] + t[i - 1][0]) / 2 + 5, (q[1] + t[i - 1][1]) / 2 + 13], q] : [q])); trace(ctx, P); stroke(ctx, 7, "#a08a5e"); trace(ctx, P); stroke(ctx, 3, "#2c2118"); });
  if (ground) { ctx.restore(); return; }
  ctx.save(); ctx.scale(1, -1); ctx.imageSmoothingEnabled = true; ctx.globalAlpha = .55; ctx.drawImage(shade(p), G0, G0, -2 * G0, -2 * G0); ctx.restore();
  if (labels) contours(ctx, p, 2.5, "rgba(120,72,30,.38)");
  // деревья
  const tc = { wood: ["#3f6231", "#4f763c"], park: ["#3f6231", "#527a3e"], willow: ["#5d8347", "#74985a"], apple: ["#4c7034", "#638a45"], belt: ["#3f6231", "#4f763c"], oak: ["#243f1b", "#3a5c2a"] };
  for (const t of blobs(p, yr)) { const c = war && t.k !== "oak" ? ["#3f3726", "#564a33"] : tc[t.k]; ctx.beginPath(); ctx.arc(t.x + 1, t.y - 1.2, t.r, 0, TAU); ctx.fillStyle = c[0]; ctx.fill(); ctx.beginPath(); ctx.arc(t.x - t.r * .12, t.y + t.r * .14, t.r * .72, 0, TAU); ctx.fillStyle = c[1]; ctx.fill(); }
  // избы
  for (const l of p.lots) {
    const st = p.lotAt(l, yr); if (!st || st === "gone") continue;
    if (st === "stove") { rect(ctx, l, 0, 0, 12, 8, (a, b, c, d) => { ctx.fillStyle = "#1c1511"; ctx.fillRect(a, b, c, d); }); rect(ctx, l, 0, 0, 3.6, 3.6, (a, b, c, d) => { ctx.fillStyle = "#f3ece0"; ctx.fillRect(a, b, c, d); }); }
    else if (st === "empty") rect(ctx, l, 0, 0, 12, 7, (a, b, c, d) => { ctx.strokeStyle = COL.ink; ctx.lineWidth = 1.3; ctx.strokeRect(a, b, c, d); });
    else { if (st === "izba") rect(ctx, l, (l.id % 2 ? 1 : -1) * (l.w / 2 - 5.4), 13, 5.6, 8, (a, b, c, d) => { ctx.fillStyle = "#75614a"; ctx.fillRect(a, b, c, d); }); rect(ctx, l, 0, 0, 12, 7, (a, b, c, d) => { ctx.fillStyle = st === "new" ? "#f0b63c" : COL.ink; ctx.fillRect(a, b, c, d); if (st === "new") { ctx.strokeStyle = COL.ink; ctx.lineWidth = 1; ctx.strokeRect(a, b, c, d); } }); }
    if (l.fam) rect(ctx, l, 0, 2.5, l.w - 1.5, 18, (a, b, c, d) => { ctx.strokeStyle = COL.red; ctx.lineWidth = 2.6; ctx.strokeRect(a, b, c, d); });
  }
  // церковь, кладбище, усадьба, мельницы, школа
  if (!end) {
    const [cx, cy, cw, ch] = p.cemetery, n = Math.round(8 + 76 * sm(1790, 1950, yr)); ctx.beginPath(); for (let i = 0; i < n; i++) { const x = cx + (hash(i, 1, 30) - .5) * cw, y = cy + (hash(i, 2, 30) - .5) * ch; ctx.moveTo(x, y - 1.8); ctx.lineTo(x, y + 1.8); ctx.moveTo(x - 1.2, y + .7); ctx.lineTo(x + 1.2, y + .7); } stroke(ctx, .7, COL.ink); ctx.strokeStyle = "rgba(36,26,18,.55)"; ctx.lineWidth = .8; ctx.strokeRect(cx - cw / 2 - 3, cy - ch / 2 - 3, cw + 6, ch + 6);
    const [x, y] = p.church, ruin = yr >= 1943; ctx.fillStyle = ruin ? "#cfc6b6" : "#fff"; ctx.strokeStyle = COL.ink; ctx.lineWidth = 1.7; ctx.beginPath(); ctx.rect(x - 22, y - 4.5, 9, 9); ctx.rect(x - 13, y - 4, 11, 8); ctx.rect(x - 3, y - 8, 17, 16); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.arc(x + 14, y, 5, -Math.PI / 2, Math.PI / 2); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.arc(x + 5.5, y, 5, 0, TAU); ctx.fillStyle = ruin ? "#6f675b" : "#3f8f74"; ctx.fill(); ctx.stroke(); if (yr < 1930) { ctx.beginPath(); ctx.moveTo(x + 5.5, y - 3); ctx.lineTo(x + 5.5, y + 3.6); ctx.moveTo(x + 3.4, y + 1.2); ctx.lineTo(x + 7.6, y + 1.2); stroke(ctx, 1.1, "#fff"); }
    const [mx, my] = p.manor; ctx.beginPath(); ctx.rect(mx - 15, my - 6, 30, 12); ctx.rect(mx - 33, my - 5, 9, 16); ctx.rect(mx + 24, my - 5, 9, 16); if (yr < 1905) { ctx.fillStyle = COL.red; ctx.fill(); } else if (yr < 1926) { ctx.fillStyle = "#2b211b"; ctx.fill(); } if (yr < 1926) stroke(ctx, 1.4, COL.ink); else stroke(ctx, 1, COL.ink, [3, 2.5]);
    for (const [a, b, from, to] of p.mills) if (yr >= from && yr < to) { ctx.beginPath(); for (const t of [.6, 2.17]) { ctx.moveTo(a - Math.cos(t) * 11, b - Math.sin(t) * 11); ctx.lineTo(a + Math.cos(t) * 11, b + Math.sin(t) * 11); } stroke(ctx, 2, COL.ink); ctx.fillStyle = COL.ink; ctx.fillRect(a - 3.6, b - 3.6, 7.2, 7.2); }
    if (labels && yr >= 1861 && yr < 1943) { ctx.strokeStyle = COL.ink; ctx.lineWidth = 1.4; ctx.setLineDash([3.4, 2.6]); ctx.strokeRect(p.school[0] - 9, p.school[1] - 6, 18, 12); ctx.setLineDash([]); }
  }
  ctx.restore();
  if (!labels) return;
  // куда овраг дойдёт к 1950 году
  ctx.save(); const fut = ["1861", "1898", "1950"]; if (yr < 1950) { ravinePath(ctx, p, 1950, 2); stroke(ctx, 1.7, "rgba(90,38,10,.9)", [4.5, 3.5]); } ctx.restore();
  ctx.setTransform(1, 0, 0, 1, 0, 0); const dpr = o.dpr || 1, S = (o.text || 1) * dpr, X = x => (x - x0) * k, Y = y => size - (y - y0) * k, small = size / dpr < 500;
  const text = (t, x, y, font, col, halo = "rgba(255,252,240,.92)") => { ctx.font = font; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round"; ctx.lineWidth = 4.2 * S; ctx.strokeStyle = halo; const w = ctx.measureText(t).width / 2 + 6 * S; x = Math.max(w, Math.min(size - w, x)); ctx.strokeText(t, x, y); ctx.fillStyle = col; ctx.fillText(t, x, y); };
  const F = { b: [`700 ${15 * S}px "PT Sans",sans-serif`, COL.ink], n: [`400 ${13.5 * S}px "PT Sans",sans-serif`, COL.ink], big: [`700 ${18 * S}px "PT Sans",sans-serif`, COL.red], road: [`700 ${14 * S}px "PT Sans",sans-serif`, "#6b4a1f"], nat: [`italic 400 ${16 * S}px "PT Serif",serif`, "#4a3a16"], wat: [`italic 400 ${16 * S}px "PT Serif",serif`, "#0f4460"] };
  for (const [t, x, y, c, pr] of p.labels) {
    if (small && pr > 1) continue; if (end && !["Дуб", "Поля", "на Орёл", "на Курск", "Овраг"].includes(t)) continue; if (t === "Дуб" && end) { text(t, X(x), Y(y), ...F.b); continue; }
    if (t === "Мельницы" && (yr < 1837 || yr >= 1943) || t === "Место под школу" && (yr < 1861 || yr >= 1943) || t === "Пруд" && yr >= 1943 || t === "Усадьба" && yr >= 1926) continue; text(t, X(x), Y(y), ...F[c]);
  }
  if (!small && yr < 1950) { text("край в 1950", X(p.edge[0]), Y(p.edge[1]), `italic 400 ${13.5 * S}px "PT Serif",serif`, "#7a2f0a"); }
  // граница камеры и точки обзора
  ctx.beginPath(); p.edgeLine.forEach((q, i) => i ? ctx.lineTo(X(q[0]), Y(q[1])) : ctx.moveTo(X(q[0]), Y(q[1]))); ctx.closePath(); ctx.lineJoin = "round"; ctx.lineWidth = 3.4 * S; ctx.strokeStyle = "rgba(255,255,255,.7)"; ctx.stroke(); ctx.lineWidth = 1.6 * S; ctx.strokeStyle = "#1d3f8f"; ctx.stroke();
  const r = (small ? 8 : 10.5) * S; p.views.forEach(([x, y, , tx, ty], i) => {
    const a = Math.atan2(-(ty - y), tx - x), cx = X(x), cy = Y(y); ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, r * 2.7, a - .42, a + .42); ctx.closePath(); ctx.fillStyle = "rgba(29,63,143,.42)"; ctx.fill();
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fillStyle = "#1d3f8f"; ctx.fill(); ctx.lineWidth = 1.6 * S; ctx.strokeStyle = "#fff"; ctx.stroke(); ctx.font = `700 ${(small ? 13 : 14.5) * S}px "PT Sans",sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillStyle = "#fff"; ctx.fillText(i + 1, cx, cy + .5 * S);
  });
  // масштаб
  ctx.fillStyle = COL.ink; ctx.strokeStyle = "rgba(255,252,240,.92)"; ctx.lineWidth = 3 * S; const bx = 14 * S, by = size - 16 * S; ctx.strokeRect(bx, by, 100 * k, 3 * S); ctx.fillRect(bx, by, 100 * k, 3 * S); ctx.font = `400 ${13 * S}px "PT Sans",sans-serif`; ctx.textAlign = "left"; ctx.textBaseline = "alphabetic"; ctx.strokeStyle = "rgba(255,252,240,.92)"; ctx.lineWidth = 4 * S; ctx.strokeText("100 м", bx, by - 9 * S); ctx.fillText("100 м", bx, by - 9 * S);
}
