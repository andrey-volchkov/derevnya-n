// Кто где живёт и что делает. Сами фигуры и движения делает сфера «Персонажи» (папка ../персонажи), здесь только места, по годам.
// Метры карты: x на восток, y на север. who кто, act чем занят, late на сколько секунд впереди, чтобы не шли в ногу.
// way: замкнутый путь; at и az: стоит или сидит на месте, az куда лицом, градусы от севера по часовой.
// Проверить, что никто не идёт сквозь стену, плетень и пруд: node tools/lyudi.mjs 1898

// улица туда и обратно: туда по правой стороне, обратно по левой, w ширина между ними
const lane = (line, w = 2.4) => { const side = (p, i) => { const a = line[Math.max(0, i - 1)]; const b = line[Math.min(line.length - 1, i + 1)]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[1] - a[1]) / l * w / 2, -(b[0] - a[0]) / l * w / 2] }; const go = line.map((p, i) => { const s = side(p, i); return [p[0] + s[0], p[1] + s[1]] }); const back = line.map((p, i) => { const s = side(p, i); return [p[0] - s[0], p[1] - s[1]] }).reverse(); return [...go, ...back] }

const STREET = [[18, -2], [17, 6], [14.8, 14], [12.4, 22], [9, 31], [6.2, 38.5], [3.4, 45], [0.4, 51], [-1.4, 58], [-4, 64]]      // от избы вверх к холму, мимо воза
const HILL = [[-3.4, 60], [-7.2, 72], [-9.4, 84], [-9.0, 95]]                                         // мимо холма к церкви
const DOWN = [[4.6, -12.5], [8.6, -20], [10, -26], [10.4, -31.4], [7, -36.6], [2.4, -41.5], [3.0, -48]]             // от избы к пруду
const WEST = [[4, -9.6], [-4, -11], [-14, -12.4], [-25, -13.2], [-36, -14.4]]                         // к оврагу
const EAST = [[60, -9.4], [59.8, 4], [58.6, 16], [55, 30], [53.2, 41]]                       // дальняя улица
const ROAD = [[71, -99], [77, -84], [86.5, -64], [93.5, -45], [103.5, -10], [112.5, 22]]              // большая дорога, ближняя обочина

const row = i => { const x = -57 + i * 2.7; const y = 24.5 + i * 1.6; return [[x, y], [x + 0.6, y + 8], [x + 1, y + 16], [x, y + 16.4], [x - 0.6, y + 8], [x - 1, y + 0.4]] }

export const PEOPLE = {
  1898: [
    // двор у избы и улица рядом
    { who: 'baba', act: 'voda', way: [[-9.4, -8.6], [-3, -8.9], [3, -7.9], [8.6, -6], [11.4, -2.6], [13.2, -3.4], [10.6, -8], [4, -10.8], [-3, -11.6], [-9.4, -11.2]], late: 10 },
    { who: 'grisha', act: 'idti', way: lane(WEST, 2.2), late: 8 },
    { who: 'devochka', act: 'bezhit', way: [[11, -14], [15, -13.4], [20, -18.5], [21, -24], [16, -27], [12, -23], [11, -18]], late: 3 },
    { who: 'malchik', act: 'bezhit', way: [[11, -14], [15, -13.4], [20, -18.5], [21, -24], [16, -27], [12, -23], [11, -18]], late: 1.2 },
    { who: 'muzhik', act: 'idti', way: lane(STREET, 1.8), late: 6 },
    { who: 'paren', act: 'idti', way: lane(STREET, 1.6), late: 64 },
    { who: 'baba', act: 'idti', way: lane(STREET, 1.4), late: 110 },
    { who: 'baba', act: 'voda', way: lane(DOWN, 2), late: 20 },
    { who: 'devochka', act: 'idti', way: lane(DOWN, 1.2), late: 64 },
    // под старым дубом
    { who: 'malchik', act: 'bezhit', way: [[-24, 9], [-22.8, 14], [-22.6, 20], [-22.8, 26], [-23.8, 27], [-24.4, 22], [-24.4, 15]], late: 0 },
    { who: 'malchik', act: 'bezhit', way: [[-24, 9], [-22.8, 14], [-22.6, 20], [-22.8, 26], [-23.8, 27], [-24.4, 22], [-24.4, 15]], late: 2.1 },
    // холм
    { who: 'starik', act: 'idti', way: lane(HILL, 2), late: 0 },
    { who: 'baba', act: 'idti', way: lane(HILL, 3), late: 31 },
    // косцы на поле за оврагом: друг за другом, уступом
    ...[0, 1, 2, 3].map(i => ({ who: i === 3 ? 'paren' : 'muzhik', act: 'kosit', way: row(i), late: 40 - i * 1.3 })),
    // дальняя улица
    { who: 'baba', act: 'voda', way: lane(EAST, 2.2), late: 12 },
    { who: 'muzhik', act: 'idti', way: lane(EAST, 3), late: 74 },
    { who: 'devochka', act: 'bezhit', way: lane([[62, -14.6], [52, -13.6], [44, -16.6]], 2), late: 5 },
    // большая дорога: с поля домой
    { who: 'muzhik', act: 'idti', way: lane(ROAD, 2.2), late: 24 },
    { who: 'baba', act: 'idti', way: lane(ROAD, 3.6), late: 24.6 },
    { who: 'paren', act: 'idti', way: lane(ROAD, 2.6), late: 130 },
    { who: 'starik', act: 'idti', way: lane(ROAD, 2), late: 190 },
    // на лавках: у избы, под дубом, у соседей на улице, у холма, у постоялого двора
    { who: 'starik', act: 'sidit', at: [-0.6, -3.26], az: 180, late: 0 },
    { who: 'starik', act: 'sidit', at: [-17.6, 18.4], az: 228, late: 3 },
    { who: 'baba', act: 'sidit', at: [21.08, 11.04], az: 280, late: 5 },
    { who: 'baba', act: 'sidit', at: [1.02, 26.78], az: 111, late: 8 },
    { who: 'starik', act: 'sidit', at: [2.15, 84.95], az: 278, late: 11 },
    { who: 'muzhik', act: 'sidit', at: [117.3, -19.45], az: 286, late: 2 }
  ]
}
