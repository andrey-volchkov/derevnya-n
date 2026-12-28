// Кто где живёт и что делает. Сами фигуры и движения делает сфера «Персонажи» (папка ../персонажи), здесь только места, по годам.
// Метры карты: x на восток, y на север. who кто, act чем занят, late на сколько секунд впереди, чтобы не шли в ногу.
// way: замкнутый путь; at и az: сидит на месте, az куда лицом, градусы от севера по часовой.
// Кто что умеет, рост, краски и лавка на двоих описаны в ../персонажи/README.md. Рыжая шапка только у Гриши.
// Проверить, что никто не идёт сквозь стену, плетень и пруд: node tools/lyudi.mjs 1898

// улица туда и обратно: туда по правой стороне, обратно по левой, w ширина между ними
const lane = (line, w = 2.4) => { const side = (p, i) => { const a = line[Math.max(0, i - 1)]; const b = line[Math.min(line.length - 1, i + 1)]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[1] - a[1]) / l * w / 2, -(b[0] - a[0]) / l * w / 2] }; const go = line.map((p, i) => { const s = side(p, i); return [p[0] + s[0], p[1] + s[1]] }); const back = line.map((p, i) => { const s = side(p, i); return [p[0] - s[0], p[1] - s[1]] }).reverse(); return [...go, ...back] }

// от избы вверх к холму, мимо воза; мимо холма к церкви; от избы к пруду; к оврагу
const STREET = [[18, -2], [17, 6], [14.8, 14], [12.4, 22], [9, 31], [6.2, 38.5], [3.4, 45], [0.4, 51], [-1.4, 58], [-4, 64]]
const HILL = [[-1.6, 57], [-4, 64], [-6.6, 71], [-8.6, 79]]
const DOWN = [[7.6, -16], [9, -20.6], [10, -26], [10.4, -31.4], [7, -36.6], [2.4, -41.5], [3.0, -48]]
const WEST = [[4, -9.6], [-4, -11], [-14, -12.4], [-25, -13.2], [-36, -14.4]]
// дальняя улица; большая дорога, ближняя обочина; берег напротив деревни
const EAST = [[60, -9.4], [59.8, 4], [58.6, 16], [55, 30], [53.2, 41]]
const ROAD = [[69, -98], [77.3, -84], [85.5, -66], [92.1, -48]]
const SOUTH = [[8.4, -126], [-2, -127.4], [-14, -126], [-27, -125.6]]
const SOUTH_98 = [[7.4, -130.4], [-2, -131.6], [-14, -129.6], [-27, -126.6]]      // подальше от лавочки у воды, чтобы не ходили перед тем, кто слушает
// дети носятся: перед избой и под старым дубом
const CHASE = [[-17, -11.7], [-9, -11], [-1, -11.2], [7, -11.6], [10.6, -10.6], [11.4, -11.8], [8, -13.2], [-1, -12.9], [-9, -12.7], [-16.6, -13.4], [-18, -12.6]]
const OAK = [[-24, 9], [-22.8, 14], [-22.6, 20], [-22.8, 26], [-23.8, 27], [-24.4, 22], [-24.4, 15]]

// косцы идут на север уступом, каждый по краю своего прокоса: слева уже скошено, справа и впереди стоит рожь
const SWATH = 2.7; const top = i => 37 - i * 2.6; const swath = i => -58.4 + i * SWATH
const mower = (i, who) => { const x = swath(i) + 0.5; const y = top(i); return { who, act: 'kosit', way: [[x, y - 7.2], [x + 0.1, y - 4], [x, y - 1.4], [x - 0.6, y - 0.5], [x - 1.2, y - 1.4], [x - 1.1, y - 4], [x - 1.2, y - 7.2], [x - 0.6, y - 8]], start: 3 + i * 0.7, late: i * 1.3 } }
export const MOWN = { 1898: [0, 1, 2, 3].map(i => [swath(i), 18, top(i), SWATH + 0.1]) }

// к пруду между стогом и новым забором, 1837 год
const TRACK = [[7.6, -16], [9.1, -20.6], [9.7, -26], [9.5, -30], [8.8, -33.4], [6.4, -36.8], [2.4, -41.5], [3, -48]]

// ---------------------------------------------------------------- 1800 год, май
const POND = [[7, -15.6], [8, -20.6], [8, -26], [7.2, -31.4], [5.4, -36.6], [2.4, -41.5], [2.6, -48], [1.8, -54.2]]; const LONGWAY = [[11, -7.4], [15.4, -1.6], [16.2, 6], [14.6, 14], [12, 21], [8.4, 28], [7, 35.4], [5, 41], [2.4, 46.6]]
// портрет носят по улице туда и обратно, к западу не дальше колодца, там стоит камера кадра «Двор у избы»: четверо, жердь у каждого на плече, рама посередине
export const PORTRAIT = [[-4, -10], [-2, -12.4], [2, -12.9], [8, -12.2], [18, -13.8], [27, -16.4], [36, -18.6], [45, -18.4], [51.6, -16.6], [55, -13], [53, -9.6], [49.4, -11.2], [45.4, -15], [38, -16.4], [29, -14], [20, -11.9], [10, -9.4], [3, -7.8], [-2, -7.6]]
const SIDE = [[60.6, -9.4], [61, 4], [61.6, 14], [59, 24], [57.4, 34]]; const SIDE86 = [...SIDE.slice(0, 3), [59.8, 25]]      // в 1886-м дальше новый плетень
const bearer = (u, v, who = 'muzhik') => ({ who, act: 'nesut', way: PORTRAIT, tale: true, tall: 1, mirror: v < 0, post: [u, v] })

// ---------------------------------------------------------------- 1861 год, май: проход между рядами яблонь у оврага
const ROWS = [[-57.7, -0.6], [-57.9, 4], [-57.5, 9.4], [-56.8, 13], [-56.9, 16.2]]

// ---------------------------------------------------------------- 1873 год, апрель: межа над большой дорогой, по ней дети бегают смотреть дым; глина на краю оврага
const FIELDSIDE = [[101, 26], [104.6, 36], [108.6, 47], [113, 58]]
export const CLAYS = [[-46.4, -27.6], [-45.2, -26.4]]

// ---------------------------------------------------------------- 1812 год, декабрь
// к проруби и обратно; по улице к колодцу; вдоль дворов
const ICE = [...POND.slice(0, -1), [1.8, -54], [1.2, -58.2]]; const YARDS = [[15.4, -13.4], [23, -12.8], [31, -15.8], [40, -17.8], [50, -17], [58, -13.6], [68, -15.6], [76, -20]]
// партия пленных: идут врозь, по двое, по трое, кто отстал. party: сколько метров позади головы и сколько правее середины дороги. Спереди и сзади конвой
const PARTY = (() => {
  let s = 1812; const r = () => (s = s * 48271 % 2147483647) / 2147483647; const out = []; const go = (who, back, side, more) => out.push({ who, act: 'idti', at: [0, 0], party: [back, side], v: 0.42, glance: false, late: r() * 5, ...more })
  go('konvoinyi', -2.6, 0.7, { mirror: false }); let back = 0; for (let i = 0; i < 27;) { const row = 1 + Math.floor(r() * 2.6); for (let j = 0; j < row && i < 27; j++, i++) go(i % 5 < 3 ? 'plennyi_b' : 'plennyi', back + r() * 0.5, 0.75 + (row > 1 ? j * 2.3 / (row - 1) : r() * 2.2) + r() * 0.25, { look: Math.floor(r() * 5), sneg: 0.25 + r() * 0.3, kiver: i === 4 || i === 17 }); back += 1.35 + r() * 0.9 }
  go('konvoinyi', 12, 3.9, { mirror: false }); go('konvoinyi', back + 1.4, 1.1, { mirror: false }); return out
})()

export const PEOPLE = {
  1812: [
    // воду носят из проруби
    { who: 'baba', act: 'voda', way: lane(ICE, 1.7), late: 6 }, { who: 'baba', act: 'voda', way: lane(ICE, 1.7), late: 64, dye: { hat: '#c98a34' } }, { who: 'devochka', act: 'idti', way: lane(ICE.slice(0, 6), 1), late: 90 },
    // улицы: хозяева по делам, морозно, ходят быстро
    { who: 'muzhik', act: 'meshok', way: lane(LONGWAY, 1.5), late: 10 }, { who: 'baba', act: 'idti', way: lane(LONGWAY, 1.5), late: 52 }, { who: 'paren', act: 'idti', way: lane(LONGWAY, 1.3), late: 86 },
    { who: 'starik', act: 'idti', way: lane(HILL, 2), late: 0 }, { who: 'baba', act: 'idti', way: lane(HILL, 2.4), late: 19 }, { who: 'muzhik', act: 'idti', way: lane(SIDE, 2.2), late: 12 }, { who: 'baba', act: 'idti', way: lane(SIDE, 2.2), late: 60 },
    { who: 'muzhik', act: 'idti', way: lane(YARDS, 1.8), late: 34 }, { who: 'starik', act: 'idti', way: lane(YARDS, 1.8), late: 118 },
    // детям зима в радость: снежная баба, горка, салазки
    { who: 'devochka', act: 'bezhit', way: CHASE, late: 3 }, { who: 'malchik', act: 'bezhit', tall: 1.076, way: CHASE, late: 1.2 }, { who: 'devochka', act: 'greetsya', at: [65.9, -6.1], az: 318, late: 1 }, { who: 'malchik', act: 'stoit', at: [64.2, -6.6], az: 8, late: 4 },
    { who: 'malchik', act: 'stoit', at: [14.55, -41.4], az: 188, down: -1.62, late: 3 }, { who: 'devochka', act: 'greetsya', at: [16.4, -41.2], az: 250, late: 5 }, { who: 'malchik', act: 'stoit', at: [11.4, -47.4], az: 35, late: 7 },
    // у колодца и у ворот разговаривают, топая ногами
    { who: 'baba', act: 'govorit', at: [29.4, 51.6], az: 72, late: 0 }, { who: 'muzhik', act: 'govorit', at: [30.6, 52], az: 252, late: 5.83 }, { who: 'muzhik', act: 'greetsya', at: [7.2, 2.5], az: 170, late: 2 }, { who: 'starik', act: 'sidit', at: [-3.4, -3.43], az: 180, bench: false, late: 0, sneg: 0.2 },
    { who: 'muzhik', act: 'greetsya', at: [20.6, -3.4], az: 220, late: 5 }, { who: 'baba', act: 'stoit', at: [24.6, 90.4], az: 200, late: 4 },
    // постоялый двор: конвойный греется, хозяин вышел
    { who: 'konvoinyi', act: 'stoit', at: [111.6, -19.4], az: 285, mirror: false, late: 2, sneg: 0.2 }, { who: 'starik', act: 'stoit', at: [113.2, -20.4], az: 300, late: 3 },
    // молодая женщина в синем платке смотрит вслед тем, кого уводят по большой дороге. ДЕТАЛИ.md, 4
    { who: 'baba', act: 'sidit', at: [91.2, -37.4], az: 118, late: 2, gaze: [90, -66], sneg: 0.35, dye: { top: '#efe0c2', hat: '#7f9ad0' } },
    ...PARTY
  ],
  1800: [
    // воду носят из пруда, рядом стоят коровы. Своего колодца в деревне ещё нет
    { who: 'baba', act: 'voda', way: lane(POND, 1.7), late: 6 }, { who: 'baba', act: 'voda', way: lane(POND, 1.7), late: 58 }, { who: 'devochka', act: 'idti', way: lane(POND, 1), late: 90 },
    // улицы
    { who: 'devochka', act: 'bezhit', way: CHASE, late: 3 }, { who: 'malchik', act: 'bezhit', tall: 1.076, way: CHASE, late: 1.2 },
    { who: 'muzhik', act: 'lopata', way: lane(LONGWAY, 1.5), late: 10 }, { who: 'baba', act: 'idti', way: lane(LONGWAY, 1.5), late: 52 }, { who: 'paren', act: 'meshok', way: lane(LONGWAY, 1.3), late: 80 },
    { who: 'starik', act: 'idti', way: lane(HILL, 2), late: 0 }, { who: 'baba', act: 'idti', way: lane(HILL, 2.4), late: 19 },
    { who: 'muzhik', act: 'idti', way: lane(SIDE, 2.2), late: 12 }, { who: 'baba', act: 'idti', way: lane(SIDE, 2.2), late: 60 },
    // портрет барина; встречный мужик на всякий случай снимает шапку
    bearer(1.45, 0.435), bearer(1.45, -0.435, 'paren'), bearer(-1.45, 0.435, 'paren'), bearer(-1.45, -0.435),
    { who: 'muzhik', act: 'stoit', at: [12.6, -16.4], az: 330, bows: true, doff: Infinity, late: 2 },
    // троицкая берёзка у длинной избы: водить хоровод ещё не начали
    { who: 'devochka', act: 'stoit', at: [-12.2, -15.9], az: 292, late: 1 }, { who: 'baba', act: 'stoit', at: [-15.1, -13.8], az: 138, late: 5 },
    // холсты у пруда, люлька у пашни
    { who: 'baba', act: 'govorit', at: [22.9, -46.4], az: 72, late: 0 }, { who: 'baba', act: 'govorit', at: [24.15, -46], az: 252, late: 5.83 }, { who: 'baba', act: 'stoit', at: [83.3, -7.5], az: 322, late: 4 },
    // рыбак стоит рядом с цаплей
    { who: 'starik', act: 'udit', at: [8.6, -120.5], az: 8, late: 0 },
    // карета ждёт: кучер на козлах, двое пришли посмотреть на свинью
    { who: 'kucher', act: 'pravit', at: [91.89, -58.89], az: 200.4, bench: false, down: -1.06, late: 0 },
    { who: 'malchik', act: 'stoit', at: [84.7, -67.6], az: 92, late: 2 }, { who: 'muzhik', act: 'pokazyvaet', at: [84.2, -69.6], az: 38, late: 3 },
    { who: 'baba', act: 'idti', way: lane([[62, -110], [69, -98.6], [76, -87.4]], 1.6), late: 14 },
    // пастух у оврага; на лавках
    { who: 'starik', act: 'stoit', at: [-37.2, 27.6], az: 230, late: 6 }, { who: 'starik', act: 'sidit', at: [-3.4, -3.43], az: 180, bench: false, late: 0 },
    { who: 'muzhik', act: 'sidit', at: [117.81, -17.59], az: 286, bench: false, late: 2 }, { who: 'devochka', act: 'lepit', at: [6.4, -5.6], az: 235, late: 2 }
  ],
  1837: [
    // у поворота с большой дороги ждут наследника: все смотрят на север, откуда едут. Старику показывают на пустую дорогу уже который раз
    { who: 'muzhik', act: 'stoit', at: [92.4, -14.6], az: 28, late: 1 }, { who: 'baba', act: 'stoit', at: [93.4, -16.2], az: 24, late: 4 }, { who: 'starik', act: 'pokazyvaet', at: [94.4, -12.4], az: 340, late: 0 }, { who: 'devochka', act: 'stoit', at: [92.1, -17.4], az: 30, late: 6 },
    { who: 'malchik', act: 'stoit', at: [97.2, -9.8], az: 18, late: 2 }, { who: 'muzhik', act: 'stoit_lopata', at: [90.6, -26.6], az: 20, late: 3 },
    // женщина в синем платке на той же лавке, что и в 1812-м, на двадцать пять лет старше. Одна из всех смотрит не туда, а на юг, вслед ушедшим
    { who: 'baba', act: 'sidit', at: [91.2, -37.4], az: 118, late: 2, gaze: [90, -66], dye: { top: '#e6dcc6', hat: '#7f9ad0', hair: '#a8a29a' } },
    // улицу ровняют и метут до последнего часа, староста показывает, где недобелили
    { who: 'muzhik', act: 'lopata', way: lane(YARDS, 1.8), late: 20 }, { who: 'paren', act: 'lopata', way: lane(YARDS, 1.8), late: 88 }, { who: 'starik', act: 'pokazyvaet', at: [19.2, 2.2], az: 40, late: 5 }, { who: 'baba', act: 'stoit', at: [21.5, 5.4], az: 100, late: 3 },
    { who: 'muzhik', act: 'meshok', way: lane(LONGWAY, 1.5), late: 10 }, { who: 'baba', act: 'idti', way: lane(LONGWAY, 1.5), late: 52 }, { who: 'baba', act: 'voda', way: lane(LONGWAY, 1.3), late: 86 },
    { who: 'devochka', act: 'bezhit', way: CHASE, late: 3 }, { who: 'malchik', act: 'bezhit', tall: 1.076, way: CHASE, late: 1.2 }, { who: 'malchik', act: 'bezhit', way: OAK.map(([x, y]) => [x + 1.2, y]), late: 0 },
    { who: 'starik', act: 'idti', way: lane(HILL, 2), late: 0 }, { who: 'baba', act: 'idti', way: lane(HILL, 2.4), late: 19 }, { who: 'muzhik', act: 'idti', way: lane(SIDE, 2.2), late: 12 }, { who: 'baba', act: 'idti', way: lane(SIDE, 2.2), late: 60 },
    // пруд, лавки, рыбак на том берегу
    { who: 'baba', act: 'voda', way: lane(TRACK, 0.7), late: 6 }, { who: 'devochka', act: 'idti', way: lane(TRACK, 0.5), late: 64 }, { who: 'starik', act: 'udit', at: [8.6, -120.5], az: 8, late: 0 },
    { who: 'starik', act: 'sidit', at: [-14.86, 17.26], az: 180, bench: false, late: 3 }, { who: 'starik', act: 'sidit', at: [-3.4, -3.43], az: 180, bench: false, late: 0 }, { who: 'muzhik', act: 'sidit', at: [117.81, -17.59], az: 286, bench: false, late: 2 },
    // за нарисованной избой: спрятался от старосты и от солнца
    { who: 'muzhik', act: 'sidit', at: [51.7, -22.6], az: 187, late: 4 }
  ],
  1861: [
    // воля объявлена в марте, в мае о ней всё ещё спорят: у постоялого двора, у колодца, посреди улицы
    { who: 'muzhik', act: 'govorit', at: [110.6, -20.2], az: 62, late: 0 }, { who: 'starik', act: 'govorit', at: [111.9, -19.5], az: 242, late: 5.83 }, { who: 'muzhik', act: 'stoit', at: [111.7, -21.2], az: 330, late: 3 }, { who: 'muzhik', act: 'pokazyvaet', at: [109.9, -18.6], az: 118, late: 1 },
    { who: 'baba', act: 'govorit', at: [29.4, 51.6], az: 72, late: 0 }, { who: 'baba', act: 'govorit', at: [30.6, 52], az: 252, late: 5.83 },
    { who: 'starik', act: 'stoit', at: [12.6, -16.4], az: 330, late: 2 }, { who: 'muzhik', act: 'stoit_lopata', at: [13.4, -14.9], az: 200, late: 5 },
    // та же лавка у дороги и тот же синий платок: сорок девять лет спустя
    { who: 'baba', act: 'sidit', at: [91.2, -37.4], az: 118, late: 2, gaze: [90, -66], dye: { top: '#cfc6b4', hat: '#7f9ad0', hair: '#ece8e0' } },
    // улицы
    { who: 'muzhik', act: 'lopata', way: lane(LONGWAY, 1.5), late: 10 }, { who: 'baba', act: 'voda', way: lane(LONGWAY, 1.5), late: 52 }, { who: 'paren', act: 'meshok', way: lane(LONGWAY, 1.3), late: 80 },
    { who: 'starik', act: 'idti', way: lane(HILL, 2), late: 0 }, { who: 'baba', act: 'idti', way: lane(HILL, 2.4), late: 19 }, { who: 'muzhik', act: 'idti', way: lane(SIDE, 2.2), late: 12 }, { who: 'baba', act: 'idti', way: lane(SIDE, 2.2), late: 60 },
    { who: 'muzhik', act: 'idti', way: lane(YARDS, 1.8), late: 34 }, { who: 'devochka', act: 'idti', way: lane(YARDS, 1.4), late: 118 }, { who: 'devochka', act: 'bezhit', way: CHASE, late: 3 }, { who: 'malchik', act: 'bezhit', tall: 1.076, way: CHASE, late: 1.2 },
    // сад у оврага: дети бегают между рядами, сторож сидит у шалаша
    { who: 'devochka', act: 'bezhit', way: lane(ROWS, 0.9), late: 0 }, { who: 'malchik', act: 'bezhit', way: lane(ROWS, 0.9), late: 2 }, { who: 'baba', act: 'stoit', at: [-49.6, 9.6], az: 262, late: 3 }, { who: 'starik', act: 'sidit', at: [-63.2, -9.4], az: 40, late: 1 },
    // пруд, лавки, рыбак на том берегу
    { who: 'baba', act: 'voda', way: lane(TRACK, 0.7), late: 6 }, { who: 'devochka', act: 'idti', way: lane(TRACK, 0.5), late: 64 }, { who: 'starik', act: 'udit', at: [8.6, -120.5], az: 8, late: 0 },
    { who: 'starik', act: 'sidit', at: [-14.86, 17.26], az: 180, bench: false, late: 3 }, { who: 'starik', act: 'sidit', at: [-3.4, -3.43], az: 180, bench: false, late: 0 }, { who: 'muzhik', act: 'sidit', at: [117.81, -17.59], az: 286, bench: false, late: 2 }
  ],
  1873: [
    // мужики с мешками уходят по большой дороге на заработки: косить в степь, строить чугунку
    { who: 'muzhik', act: 'meshok', way: lane(ROAD, 1.4), late: 0 }, { who: 'paren', act: 'meshok', way: lane(ROAD, 1.4), late: 5 }, { who: 'muzhik', act: 'meshok', way: lane(ROAD, 2), late: 9.5 },
    // постоялый двор пустой, хозяин вышел посмотреть на дорогу
    { who: 'muzhik', act: 'stoit', at: [111.4, -20.8], az: 262, late: 3 }, { who: 'starik', act: 'sidit', at: [117.81, -17.59], az: 286, bench: false, late: 2 },
    { who: 'baba', act: 'govorit', at: [29.4, 51.6], az: 72, late: 0 }, { who: 'baba', act: 'govorit', at: [30.6, 52], az: 252, late: 5.83 },
    // та же лавка у дороги и тот же синий платок
    { who: 'baba', act: 'sidit', at: [91.2, -37.4], az: 118, late: 2, gaze: [90, -66], dye: { top: '#cfc6b4', hat: '#7f9ad0', hair: '#ece8e0' } },
    // улицы
    { who: 'muzhik', act: 'lopata', way: lane(LONGWAY, 1.5), late: 10 }, { who: 'baba', act: 'voda', way: lane(LONGWAY, 1.5), late: 52 }, { who: 'paren', act: 'idti', way: lane(LONGWAY, 1.3), late: 80 },
    { who: 'starik', act: 'idti', way: lane(HILL, 2), late: 0 }, { who: 'baba', act: 'idti', way: lane(HILL, 2.4), late: 19 }, { who: 'baba', act: 'idti', way: lane(SIDE, 2.2), late: 60 }, { who: 'muzhik', act: 'lopata', way: lane(SIDE, 2.2), late: 12 },
    { who: 'muzhik', act: 'idti', way: lane(YARDS, 1.8), late: 34 }, { who: 'devochka', act: 'idti', way: lane(YARDS, 1.4), late: 118 }, { who: 'devochka', act: 'bezhit', way: CHASE, late: 3 }, { who: 'malchik', act: 'bezhit', tall: 1.076, way: CHASE, late: 1.2 },
    // барский сад у оврага: сторож у шалаша; на обрыве, где из-под травы лезет глина, двое лепят
    { who: 'starik', act: 'sidit', at: [-63.2, -9.4], az: 40, late: 1 }, { who: 'devochka', act: 'lepit', at: CLAYS[0], az: 200, late: 1 }, { who: 'malchik', act: 'lepit', at: CLAYS[1], az: 120, late: 6 },
    // трое бегут вдоль поля смотреть, где дымит чугунка
    { who: 'malchik', act: 'bezhit', way: lane(FIELDSIDE, 1.2), late: 0 }, { who: 'devochka', act: 'bezhit', way: lane(FIELDSIDE, 1.2), late: 1.4 }, { who: 'malchik', act: 'bezhit', tall: 1.09, way: lane(FIELDSIDE, 1.3), late: 2.6 },
    // пруд, лавки
    { who: 'baba', act: 'voda', way: lane(TRACK, 0.7), late: 6 }, { who: 'devochka', act: 'idti', way: lane(TRACK, 0.5), late: 64 }, { who: 'starik', act: 'udit', at: [8.6, -120.5], az: 8, late: 0 }, { who: 'starik', act: 'sidit', at: [-14.86, 17.26], az: 180, bench: false, late: 3 }, { who: 'starik', act: 'sidit', at: [-3.4, -3.43], az: 180, bench: false, late: 0 }
  ],
  // октябрь: одеты тепло, у колодцев греют руки. Народу больше, чем в любом году до того: дворов стало втрое
  1886: [
    { who: 'muzhik', act: 'meshok', way: lane(ROAD, 1.4), late: 0 }, { who: 'baba', act: 'meshok', way: lane(ROAD, 1.4), late: 4 },
    { who: 'baba', act: 'govorit', at: [29.4, 51.6], az: 72, late: 0 }, { who: 'baba', act: 'govorit', at: [30.6, 52], az: 252, late: 5.83 }, { who: 'baba', act: 'zhdet_voda', at: [28.6, 53.6], az: 120, late: 3 },
    // та же лавка у дороги и тот же синий платок
    { who: 'baba', act: 'sidit', at: [91.2, -37.4], az: 118, late: 2, gaze: [90, -66], dye: { top: '#cfc6b4', hat: '#7f9ad0', hair: '#ece8e0' } },
    // улицы
    { who: 'muzhik', act: 'idti', way: lane(LONGWAY, 1.5), late: 10 }, { who: 'baba', act: 'voda', way: lane(LONGWAY, 1.5), late: 52 }, { who: 'paren', act: 'meshok', way: lane(LONGWAY, 1.3), late: 80 }, { who: 'baba', act: 'idti', way: lane(LONGWAY, 1.7), late: 104 },
    { who: 'starik', act: 'idti', way: lane(HILL, 2), late: 0 }, { who: 'baba', act: 'idti', way: lane(HILL, 2.4), late: 19 }, { who: 'baba', act: 'idti', way: lane(SIDE86, 1.5), late: 60 }, { who: 'muzhik', act: 'meshok', way: lane(SIDE86, 1.4), late: 12 }, { who: 'paren', act: 'idti', way: lane(SIDE86, 1.1), late: 86 },
    { who: 'muzhik', act: 'idti', way: lane(YARDS, 1.8), late: 34 }, { who: 'devochka', act: 'idti', way: lane(YARDS, 1.4), late: 118 }, { who: 'baba', act: 'voda', way: lane(YARDS, 2.2), late: 70 }, { who: 'devochka', act: 'bezhit', way: CHASE, late: 3 }, { who: 'malchik', act: 'bezhit', tall: 1.076, way: CHASE, late: 1.2 },
    { who: 'paren', act: 'govorit', at: [47.6, 27.4], az: 60, late: 2 }, { who: 'muzhik', act: 'greetsya', at: [49, 28.2], az: 244, late: 5 },
    // барский сад у оврага: сторож у шалаша уже зябнет
    { who: 'starik', act: 'greetsya', at: [-62.6, -8.2], az: 40, late: 1 },
    // пруд, лавки
    { who: 'baba', act: 'voda', way: lane(TRACK, 0.7), late: 6 }, { who: 'devochka', act: 'idti', way: lane(TRACK, 0.5), late: 64 }, { who: 'starik', act: 'sidit', at: [-14.86, 17.26], az: 180, bench: false, late: 3 }, { who: 'starik', act: 'sidit', at: [-3.4, -3.43], az: 180, bench: false, late: 0 }
  ],
  1898: [
    // двор у избы и улица рядом
    { who: 'baba', act: 'voda', way: [[-9.4, -8.6], [-3, -8.9], [3, -7.9], [8.6, -6], [11.4, -2.6], [13.2, -3.4], [10.6, -8], [4, -10], [-3, -10], [-9.4, -10]], late: 10 },
    { who: 'grisha', act: 'idti', way: lane(WEST, 2.2), late: 8 },
    { who: 'devochka', act: 'bezhit', way: CHASE, late: 3 },
    { who: 'malchik', act: 'bezhit', tall: 1.076, way: CHASE, late: 1.2 },
    { who: 'muzhik', act: 'idti', way: lane(STREET.slice(0, 5), 1.8), late: 6 },
    { who: 'baba', act: 'idti', way: lane(STREET.slice(0, 5), 1.4), late: 34 },
    { who: 'paren', act: 'idti', way: lane(STREET, 1.6), late: 64 },
    { who: 'baba', act: 'voda', way: lane(DOWN, 2), late: 20 },
    { who: 'devochka', act: 'idti', way: lane(DOWN, 1.2), late: 64 },
    // под старым дубом
    { who: 'malchik', act: 'bezhit', way: OAK, late: 0 },
    { who: 'malchik', act: 'bezhit', way: OAK, late: 2.1 },
    // холм
    { who: 'starik', act: 'idti', way: lane(HILL, 2), late: 0 },
    { who: 'baba', act: 'idti', way: lane(HILL, 2.4), late: 19 },
    { who: 'paren', act: 'idti', way: lane(HILL, 1.6), late: 34 },
    // косцы на поле за оврагом
    mower(0, 'muzhik'), mower(1, 'paren'), mower(2, 'muzhik'), mower(3, 'muzhik'),
    // дальняя улица
    { who: 'baba', act: 'voda', way: lane(EAST, 2.2), late: 12 },
    { who: 'devochka', act: 'bezhit', way: lane([[62, -14.6], [52, -13.6], [44, -16.6]], 2), late: 5 },
    // большая дорога: с поля домой
    { who: 'muzhik', act: 'idti', way: lane(ROAD, 2.2), late: 14 },
    { who: 'baba', act: 'idti', way: lane(ROAD, 2.8), late: 14 },
    { who: 'malchik', act: 'idti', way: lane(ROAD, 1.2), late: 21 },
    { who: 'paren', act: 'idti', way: lane(ROAD, 2.6), late: 46 },
    { who: 'starik', act: 'idti', way: lane(ROAD, 2), late: 92 },
    // берег напротив деревни
    { who: 'baba', act: 'voda', way: lane(SOUTH_98, 1.8), late: 22 },
    { who: 'muzhik', act: 'idti', way: lane(SOUTH_98, 1.4), late: 62 },
    // на лавках: у избы, под дубом (дед с внучкой), у соседей на улице, у постоялого двора. Лавки там уже стоят, свою принёс только старик у холма
    { who: 'starik', act: 'sidit', at: [-3.4, -3.43], az: 180, bench: false, late: 0 },
    { who: 'starik', act: 'sidit', at: [-14.86, 17.26], az: 180, bench: false, late: 3 },
    { who: 'devochka', act: 'sidit', at: [-14.14, 17.26], az: 180, bench: false, late: 4 },
    { who: 'baba', act: 'sidit', at: [21.44, 13.41], az: 280, bench: false, late: 5 },
    { who: 'baba', act: 'sidit', at: [0.27, 24.55], az: 111, bench: false, late: 8 },
    { who: 'starik', act: 'sidit', at: [2.15, 84.95], az: 278, late: 11 },
    { who: 'muzhik', act: 'sidit', at: [117.81, -17.59], az: 286, bench: false, late: 2 },
    // бабушка на лавочке у воды читает вслух монолог Чатского. Голос (chitaet в ../звук/1898.json) берёт место отсюда, src/sound.js. down: лавка чуть вкопана, берег покатый
    { who: 'babushka', act: 'chitaet', at: [-0.4, -121.6], az: 12, down: 0.07 },
    // художник на том берегу пишет деревню; барышня из усадьбы с красным зонтиком у кузницы, кузнец забыл про работу. Мольберт и зонтик в veshchi.js
    { who: 'paren', act: 'stoit', at: [8.9, -122.3], az: 322, late: 1, dye: { top: '#efe8d6', low: '#6b6a78', hat: '#e6cf96' } },
    { who: 'baba', act: 'stoit', at: [110.7, -45.3], az: 108, late: 3, dye: { top: '#ffffff', low: '#f6ecdc', hat: '#e9d7b0' } },
    { who: 'muzhik', act: 'stoit', at: [112.3, -45.9], az: 288, late: 0, dye: { top: '#8c5a48', low: '#4a4440' } }
  ]
}
