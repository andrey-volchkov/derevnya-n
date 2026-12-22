"use strict";
/* Три варианта плана деревни N.
   Координаты в метрах: x на восток, y на север, (0,0) центр карты, окно 800 на 800 м. */
const HALF = 400;
const YEARS = [1800,1812,1825,1837,1849,1861,1873,1886,1898,1905,1914,1919,1926,1930,1933,1938,1942,1943,1950,2026];

/* ---------- мелкая математика ---------- */
const TAU = Math.PI * 2;
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const gauss = (x, y, cx, cy, r) => Math.exp(-((x - cx) ** 2 + (y - cy) ** 2) / (2 * r * r));
function hash(i, j = 0, k = 0) {
  let h = Math.imul(i | 0, 374761393) ^ Math.imul(j | 0, 668265263) ^ Math.imul(k | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function noise(x, y, k = 0) {
  const i = Math.floor(x), j = Math.floor(y), u = sm(0, 1, x - i), v = sm(0, 1, y - j);
  const a = hash(i, j, k), b = hash(i + 1, j, k), c = hash(i, j + 1, k), d = hash(i + 1, j + 1, k);
  return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
}
function curve(P, n = 8) {
  const q = [[2 * P[0][0] - P[1][0], 2 * P[0][1] - P[1][1]], ...P, [2 * P.at(-1)[0] - P.at(-2)[0], 2 * P.at(-1)[1] - P.at(-2)[1]]], out = [];
  for (let i = 1; i < q.length - 2; i++) for (let k = 0; k < n; k++) {
    const t = k / n, f = c => .5 * (2 * q[i][c] + (q[i + 1][c] - q[i - 1][c]) * t + (2 * q[i - 1][c] - 5 * q[i][c] + 4 * q[i + 1][c] - q[i + 2][c]) * t * t + (3 * q[i][c] - q[i - 1][c] - 3 * q[i + 1][c] + q[i + 2][c]) * t ** 3);
    out.push([f(0), f(1)]);
  }
  out.push(P.at(-1)); return new Line(out);
}
class Line {
  constructor(p) { this.p = p; this.s = [0]; for (let i = 1; i < p.length; i++) this.s.push(this.s[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); this.len = this.s.at(-1); }
  at(s) { // точка и направление на расстоянии s от начала
    let i = 1; while (i < this.p.length - 1 && this.s[i] < s) i++;
    const a = this.p[i - 1], b = this.p[i], l = this.s[i] - this.s[i - 1], t = (s - this.s[i - 1]) / l;
    return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, tx: (b[0] - a[0]) / l, ty: (b[1] - a[1]) / l };
  }
  near(x, y, max = Infinity) { // ближайшая точка: расстояние, путь, сторона (+ слева)
    let d = 1e9, s = 0, side = 1;
    for (let i = 1; i < this.p.length && this.s[i - 1] < max; i++) {
      const a = this.p[i - 1], vx = this.p[i][0] - a[0], vy = this.p[i][1] - a[1], l2 = vx * vx + vy * vy, l = Math.sqrt(l2);
      let t = Math.max(0, Math.min(1, ((x - a[0]) * vx + (y - a[1]) * vy) / l2)); t = Math.min(t, (max - this.s[i - 1]) / l);
      const dx = x - a[0] - t * vx, dy = y - a[1] - t * vy, e = Math.hypot(dx, dy);
      if (e < d) { d = e; s = this.s[i - 1] + t * l; side = vx * dy - vy * dx >= 0 ? 1 : -1; }
    }
    return { d, s, side };
  }
}

/* На сколько метров вершина оврага ушла с 1800 года.
   Замеры по Курской области: растущие овраги 3-35 м за 23 года. */
const GROW = { 1800: 0, 1812: 4, 1825: 9, 1837: 14, 1849: 19, 1861: 25, 1873: 33, 1886: 42, 1898: 52, 1905: 60, 1914: 71, 1919: 78, 1926: 89, 1930: 95, 1933: 99, 1938: 106, 1942: 112, 1943: 113, 1950: 124, 2026: 132 };
/* Сколько дворов стоит к каждому году до пика */
const COUNT = [[1800, 12], [1825, 14], [1837, 16], [1849, 18], [1861, 20], [1873, 26], [1886, 33], [1898, 40]];

const PLANS = [
{
  id: "A", name: "Улица", near: "вокруг дороги",
  road: [[-30,470],[-34,400],[-42,330],[-22,250],[6,180],[18,100],[8,20],[-8,-60],[-4,-140],[14,-220],[28,-290],[22,-350],[40,-420],[46,-480]],
  lanes: [[[14,-216],[70,-208],[150,-212]]],
  valley: { path: [[480,-344],[380,-330],[270,-318],[150,-300],[28,-290],[-60,-292],[-180,-302],[-300,-286],[-420,-262],[-480,-255]], in: 6, out: 60, d: 7 },
  damAt: [28,-290], level: 3.0, fall: .011,
  ravine: { old: [[-190,-300],[-172,-250],[-146,-195]], grow: [[-103,-132],[-90,-115],[-62,-88],[-35,-66],[-5,-50],[8,-45]] },
  base: (x, y) => 19 * sm(-285, 270, y) + 9 * sm(-315, -480, y) + 3 * gauss(x, y, -58, 268, 55) + 9 * gauss(x, y, -262, 110, 90),
  rows: [{ on: "road", side: 1, off: 17, from: [8,214], to: [-5,-186], n: 20 }, { on: "road", side: -1, off: 17, from: [8,214], to: [-5,-186], n: 20 }],
  edge: [-128,-92], core: [0,-190], families: [[30,150],[-26,-30],[14,-150]],
  church: [-66,268,0], cemetery: [-104,292,46,34], manor: [172,-222,0], park: [172,-212,72,44],
  mills: [[-268,138,1837,1943],[-240,62,1886,1930]], school: [40,246,0], oak: [16,318],
  woods: [[-262,-232,66,38]], trenches: [[[-170,352],[-90,372],[-10,362],[70,374],[160,350]]],
  belts: [[[-390,-60],[-150,-20]],[[110,60],[395,20]]], fieldAngle: .06,
  labels: [["на Орёл",-20,384,"road"],["на Курск",54,-386,"road"],["Церковь",-66,238,"b"],["Кладбище",-152,270,"n",2],["Дуб",40,320,"b"],["Улица",118,20,"big"],["Место под школу",104,246,"n",2],["Мельницы",-300,100,"b"],["Овраг",-196,-180,"nat"],["Лес",-262,-232,"nat"],["Усадьба",172,-178,"b"],["Пруд",120,-326,"wat"],["Плотина",-8,-316,"n",2],["Поля",280,150,"nat"],["Поля",-250,-60,"nat"]],
},
{
  id: "Б", name: "Два берега", near: "вокруг оврага и пруда",
  road: [[52,480],[44,400],[24,300],[14,200],[24,110],[30,40],[30,0],[28,-50],[34,-120],[52,-210],[40,-310],[48,-400],[56,-480]],
  lanes: [[[-345,96],[-240,80],[-150,66],[-60,58],[26,58],[86,46]],[[118,42],[210,26],[310,14],[350,8]],[[28,-56],[120,-68],[210,-86],[310,-98],[340,-102]],[[28,-56],[-60,-54],[-130,-52]]],
  valley: { path: [[-480,72],[-420,60],[-330,40],[-240,22],[-150,8],[-60,2],[30,0],[120,-12],[210,-30],[310,-42],[420,-60],[480,-70]], in: 6, out: 56, d: 9 },
  damAt: [30,0], level: 3.4, fall: .012, up: -1,
  ravine: { old: [[118,-14],[110,-5]], grow: [[108,0],[106,20],[99,46],[88,70],[74,91],[59,107],[50,114]] },
  base: (x, y, d) => 9 * sm(50, 230, d) + 5 * sm(60, 330, y) + 5 * gauss(x, y, -210, 270, 90),
  rows: [{ on: "valley", side: 1, off: 71, from: [-340,40], to: [-92,3], n: 12 }, { on: "valley", side: 1, off: 71, from: [50,-2], to: [330,-44], n: 13 }, { on: "valley", side: -1, off: 71, from: [52,-3], to: [318,-43], n: 12 }, { on: "valley", side: -1, off: 71, from: [-52,2], to: [12,0], n: 3 }],
  edge: [150,96], core: [30,0], families: [[-104,72],[130,58],[64,-76]],
  church: [-28,106,0], cemetery: [-44,146,52,32], manor: [-152,-108,0], park: [-152,-104,82,42],
  mills: [[-214,262,1837,1943],[-262,232,1886,1930]], school: [64,-172,0], oak: [46,122],
  woods: [[-352,8,42,34]], trenches: [[[-200,196],[-110,214],[-20,206],[80,222],[180,206],[270,216]]],
  belts: [[[-390,310],[-60,330]],[[110,-250],[395,-220]]], fieldAngle: -.12,
  labels: [["на Орёл",82,384,"road"],["на Курск",92,-386,"road"],["Церковь",-34,78,"b",2],["Кладбище",-32,177,"n",2],["Дуб",74,144,"b"],["Северный берег",-262,152,"big"],["Южный берег",250,-172,"big"],["Место под школу",124,-190,"n",2],["Мельницы",-238,296,"b"],["Овраг",150,2,"nat"],["Лес",-352,8,"nat"],["Усадьба",-152,-142,"b"],["Пруд",-70,2,"wat"],["Плотина",68,-24,"n",2],["Поля",240,250,"nat"],["Поля",-180,-280,"nat"]],
},
{
  id: "В", name: "Площадь", near: "вокруг площади с дубом",
  road: [[74,480],[70,400],[62,300],[58,190],[62,90],[56,10],[52,-70],[62,-160],[62,-230],[60,-292],[70,-350],[78,-420],[82,-480]],
  lanes: [[[-28,40],[-52,62],[-96,108],[-146,160],[-186,218]],[[-22,-34],[-52,-76],[-90,-132],[-118,-196],[-132,-262]],[[56,10],[110,14],[170,8],[235,-6],[320,-28]],[[62,150],[110,160],[160,166]]],
  valley: { path: [[480,-250],[400,-262],[300,-272],[160,-286],[60,-292],[-60,-300],[-200,-318],[-330,-330],[-480,-345]], in: 6, out: 60, d: 7 },
  damAt: [60,-292], level: 3.0, fall: .011,
  ravine: { old: [[-420,-70],[-340,-56],[-250,-38]], grow: [[-172,-28],[-148,-30],[-120,-26],[-93,-18],[-66,-10],[-48,-6],[-40,-4]] },
  base: (x, y) => 11 * sm(-290, 60, y) + 9 * sm(-315, -480, y) + 10 * gauss(x, y, -215, 300, 120) + 3 * gauss(x, y, 190, 190, 90),
  rows: [{ on: 0, side: 1, off: 15, from: [-66,76], to: [-186,218], n: 7 }, { on: 0, side: -1, off: 15, from: [-66,76], to: [-186,218], n: 7 }, { on: 1, side: 1, off: 15, from: [-50,-74], to: [-126,-236], n: 7 }, { on: 1, side: -1, off: 15, from: [-50,-74], to: [-126,-236], n: 7 }, { on: 2, side: 1, off: 15, from: [82,12], to: [226,-4], n: 6 }, { on: 2, side: -1, off: 15, from: [82,12], to: [226,-4], n: 6 }],
  edge: [-112,18], core: [10,10], families: [[-60,92],[-40,-90],[92,30]],
  church: [6,62,0], cemetery: [12,104,48,32], manor: [196,182,0], park: [198,186,68,44],
  mills: [[-232,306,1837,1943],[-276,272,1886,1930]], school: [24,-70,0], oak: [-24,4],
  woods: [[-330,-92,58,34]], trenches: [[[-130,322],[-40,338],[40,328],[130,340],[230,322]]],
  belts: [[[-390,90],[-240,70]],[[130,-150],[395,-120]]], fieldAngle: .2,
  labels: [["на Орёл",106,384,"road"],["на Курск",114,-388,"road"],["Церковь",22,40,"b",2],["Кладбище",-8,136,"n",2],["Дуб",-30,26,"b",2],["Площадь",28,-38,"big"],["Верхний конец",-226,108,"b"],["Нижний конец",-206,-196,"b"],["Дальний конец",214,82,"b"],["Место под школу",106,-92,"n",2],["Мельницы",-296,320,"b"],["Овраг",-250,-14,"nat"],["Лес",-330,-92,"nat"],["Усадьба",196,142,"b"],["Пруд",160,-314,"wat"],["Плотина",22,-318,"n",2],["Поля",270,-170,"nat"],["Поля",250,300,"nat"]],
}];


/* Точки обзора: одни и те же во всех эпохах.
   [где стоит x, y, высота над землёй, куда смотрит x, y, высота, угол] */
const SPOTS = ["Общий вид", "Дорога", "Двор у избы", "Дуб", "Кладбище"];
const VIEWS = {
  "A": [[34,-268,27,2,70,2,46], [6,-200,6,16,40,6,55], [24,-66,8,-40,-38,1,55], [-14,352,9,22,210,3,55], [-134,310,9,-62,262,7,52]],
  "Б": [[268,-40,40,-10,8,0,47], [31,-80,9,16,70,7,55], [76,-106,11,36,60,3,55], [27,128,7,104,-4,0,60], [-88,176,10,-26,100,6,52]],
  "В": [[122,-206,82,-14,26,0,48], [57,-70,8,6,40,6,58], [-84,112,9,-6,16,3,58], [2,-10,7,-110,-22,0,60], [54,136,10,2,60,7,52]],
};

/* ---------- подготовка: кривые, рельеф, дворы ---------- */
const GN = 269, GS = 3, G0 = -402; // сетка высот
for (const p of PLANS) {
  p.R = curve(p.road); p.V = curve(p.valley.path, 6); p.L = p.lanes.map(l => curve(l));
  p.O = curve([...p.ravine.old, ...p.ravine.grow]); p.head0 = p.O.near(...p.ravine.grow[0]).s;
  p.damS = p.V.near(...p.damAt).s; p.up = p.up || -1; // вода стоит до плотины по ходу линии
  const roll = (x, y) => (noise(x / 150, y / 150, 7) - .5) * 5 + (noise(x / 55, y / 55, 8) - .5) * 1.2;
  p.height = (x, y) => { // рельеф без растущего оврага
    const v = p.V.near(x, y); v.d *= 1 + .7 * (noise(v.s / 34, v.side * 3 + 5, 12) - .5) * sm(66, 26, v.d); const run = Math.max(-420, Math.min(420, p.damS - v.s)), c = sm(p.valley.in, p.valley.out, v.d);
    return p.base(x, y, v.d) + p.valley.d * c + (run > 0 ? run * p.fall : run * .008) * (1 - .6 * c) + roll(x, y) * sm(15, 80, v.d) * (1 - .6 * sm(60, 10, p.R.near(x, y).d));
  };
  p.head = y => p.head0 + GROW[y];
  p.halfW = (s, head) => s > head ? 0 : Math.min(11, 3 + (head - s) * .17) * (.85 + .3 * noise(s * .11, 3, 5));
  p.depth = (s, head) => Math.min(7.5, 2.6 + (head - s) * .09);
  p.ravineAt = (x, y, yr) => { // глубина оврага в точке
    const h = p.head(yr), n = p.O.near(x, y, h), w = Math.max(3, p.halfW(Math.min(n.s, h - .01), h)); if (n.d > w) return 0;
    return p.depth(n.s, h) * (1 - sm(.3, 1, n.d / w));
  };
  // дворы
  p.lots = [];
  for (const [ri, r] of p.rows.entries()) {
    const P = r.on === "road" ? p.R : r.on === "valley" ? p.V : p.L[r.on], a = P.near(...r.from).s, b = P.near(...r.to).s, step = (b - a) / r.n;
    for (let i = 0; i < r.n; i++) {
      const q = P.at(a + (i + .5) * step), nx = -q.ty * r.side, ny = q.tx * r.side, j = (hash(i, ri, 3) - .5) * 3, o = r.off + j;
      p.lots.push({ x: q.x + nx * o, y: q.y + ny * o, a: Math.atan2(q.ty, q.tx), nx, ny, w: Math.abs(step), row: ri, i, id: ri * 100 + i, deep: 44 + 16 * hash(i, ri, 4) });
    }
  }
  p.families.forEach((f, k) => { let m = null, d = 1e9; for (const l of p.lots) { const e = Math.hypot(l.x - f[0], l.y - f[1]); if (e < d && !l.fam) { d = e; m = l; } } m.fam = k + 1; });
  const order = [...p.lots].sort((u, v) => key(u) - key(v));
  function key(l) { return l.fam ? -1 : Math.hypot(l.x - p.core[0], l.y - p.core[1]) + 50 * hash(l.id, 9); }
  order.forEach((l, k) => { l.in = COUNT.find(c => k < c[1])[0]; l.fate = "до 1942"; });
  // судьба дворов: три раскулачены, восемь опустели в 1933-м, девять отстроились
  const plain = order.filter(l => !l.fam);
  [5, 14, 23].forEach(k => plain[k].kulak = 1); [2, 9, 13, 18, 22, 27, 31, 35].forEach(k => plain[k].dead33 = 1);
  [0, 1, 3, 4, 7, 10, 12, 16, 20].forEach(k => plain[k].back = 1);
  p.lotAt = (l, y) => {
    if (y < l.in || y > 1950) return null;
    const h = p.head(y), n = p.O.near(l.x, l.y, h); if (n.d < p.halfW(Math.min(n.s, h - 6), h) + 5) return "gone";
    if (y === 1943) return l.kulak || l.dead33 ? null : "stove"; if (y === 1950) return l.back ? "new" : null;
    if (y >= 1930 && l.kulak || y >= 1933 && l.dead33) return y >= 1938 ? null : "empty";
    return "izba";
  };
  p.count = y => p.lots.filter(l => ["izba", "new"].includes(p.lotAt(l, y))).length;
}
/* граница камеры: выпуклый контур вокруг проработанного места с запасом 45 м */
for (const p of PLANS) {
  p.views = VIEWS[p.id];
  const pts = [...p.lots.map(l => [l.x + l.nx * 40, l.y + l.ny * 40]), p.church, p.cemetery, p.school, p.oak, p.damAt, [p.manor[0] - 60, p.manor[1]], [p.manor[0] + 60, p.manor[1]]].map(q => [q[0], q[1]]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const turn = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), half = L => { const h = []; for (const q of L) { while (h.length > 1 && turn(h.at(-2), h.at(-1), q) <= 0) h.pop(); h.push(q); } h.pop(); return h; };
  const h = [...half(pts), ...half([...pts].reverse())]; p.edgeLine = [];
  h.forEach((q, i) => { const a = h.at(i - 1), b = h[(i + 1) % h.length]; let t0 = Math.atan2(q[1] - a[1], q[0] - a[0]) - Math.PI / 2, t1 = Math.atan2(b[1] - q[1], b[0] - q[0]) - Math.PI / 2; while (t1 < t0) t1 += TAU; for (let k = 0; k <= 5; k++) { const t = t0 + (t1 - t0) * k / 5; p.edgeLine.push([q[0] + 45 * Math.cos(t), q[1] + 45 * Math.sin(t)]); } });
  p.inside = (x, y) => { let c = false; const e = p.edgeLine; for (let i = 0, j = e.length - 1; i < e.length; j = i++) if (e[i][1] > y !== e[j][1] > y && x < (e[j][0] - e[i][0]) * (y - e[i][1]) / (e[j][1] - e[i][1]) + e[i][0]) c = !c; return c; };
}
/* сетка высот считается один раз на вариант */
function grid(p) {
  if (p.grid) return p.grid; const g = new Float32Array(GN * GN);
  for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) g[j * GN + i] = p.height(G0 + i * GS, G0 + j * GS);
  // насыпь плотины
  const a = p.V.at(p.damS), z = p.level + 1.3;
  for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) { const x = G0 + i * GS, y = G0 + j * GS, u = (x - a.x) * a.tx + (y - a.y) * a.ty, v = (x - a.x) * -a.ty + (y - a.y) * a.tx; if (Math.abs(v) < 60) { const k = 1 - sm(4, 11, Math.abs(u)); if (g[j * GN + i] < z) g[j * GN + i] += (z - g[j * GN + i]) * k; } }
  return p.grid = g;
}
const inPond = (p, x, y) => { const n = p.V.near(x, y); return n.s < p.damS - 3 && n.s > p.damS - 330 && n.d < 60; };
if (typeof module !== "undefined") module.exports = { PLANS, YEARS, GROW, VIEWS, SPOTS };
