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
// дети носятся: перед избой и под старым дубом
const CHASE = [[-17, -11.7], [-9, -11], [-1, -11.2], [7, -11.6], [10.6, -10.6], [11.4, -11.8], [8, -13.2], [-1, -12.9], [-9, -12.7], [-16.6, -13.4], [-18, -12.6]]
const OAK = [[-24, 9], [-22.8, 14], [-22.6, 20], [-22.8, 26], [-23.8, 27], [-24.4, 22], [-24.4, 15]]

// косцы идут на север уступом, каждый по краю своего прокоса: слева уже скошено, справа и впереди стоит рожь
const SWATH = 2.7; const top = i => 37 - i * 2.6; const swath = i => -58.4 + i * SWATH
const mower = (i, who) => { const x = swath(i) + 0.5; const y = top(i); return { who, act: 'kosit', way: [[x, y - 7.2], [x + 0.1, y - 4], [x, y - 1.4], [x - 0.6, y - 0.5], [x - 1.2, y - 1.4], [x - 1.1, y - 4], [x - 1.2, y - 7.2], [x - 0.6, y - 8]], start: 3 + i * 0.7, late: i * 1.3 } }
export const MOWN = { 1898: [0, 1, 2, 3].map(i => [swath(i), 18, top(i), SWATH + 0.1]) }

export const PEOPLE = {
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
    { who: 'baba', act: 'voda', way: lane(SOUTH, 1.8), late: 22 },
    { who: 'muzhik', act: 'idti', way: lane(SOUTH, 1.4), late: 62 },
    // на лавках: у избы, под дубом (дед с внучкой), у соседей на улице, у постоялого двора. Лавки там уже стоят, свою принёс только старик у холма
    { who: 'starik', act: 'sidit', at: [-3.4, -3.43], az: 180, bench: false, late: 0 },
    { who: 'starik', act: 'sidit', at: [-14.86, 17.26], az: 180, bench: false, late: 3 },
    { who: 'devochka', act: 'sidit', at: [-14.14, 17.26], az: 180, bench: false, late: 4 },
    { who: 'baba', act: 'sidit', at: [21.44, 13.41], az: 280, bench: false, late: 5 },
    { who: 'baba', act: 'sidit', at: [0.27, 24.55], az: 111, bench: false, late: 8 },
    { who: 'starik', act: 'sidit', at: [2.15, 84.95], az: 278, late: 11 },
    { who: 'muzhik', act: 'sidit', at: [117.81, -17.59], az: 286, bench: false, late: 2 },
    // художник на том берегу пишет деревню; барышня из усадьбы с красным зонтиком у кузницы, кузнец забыл про работу. Мольберт и зонтик в veshchi.js
    { who: 'paren', act: 'stoit', at: [5.3, -122.1], az: 322, late: 1, dye: { top: '#efe8d6', low: '#6b6a78', hat: '#e6cf96' } },
    { who: 'baba', act: 'stoit', at: [110.7, -45.3], az: 108, late: 3, dye: { top: '#ffffff', low: '#f6ecdc', hat: '#e9d7b0' } },
    { who: 'muzhik', act: 'stoit', at: [112.3, -45.9], az: 288, late: 0, dye: { top: '#8c5a48', low: '#4a4440' } }
  ]
}
