// Застывшая толпа с факелами для «ожившей картины»: никто не повторяется. Место и поворот задаются снаружи, люди те же, что и в деревне.
// Кто: тип, занятие, вправо и назад от середины первого ряда (если смотреть на толпу спереди), доворот в градусах, что ещё
const CROWD = [
  ['paren', 'fakel_vpered', 0.95, -0.75, -12, { look: 0 }], ['muzhik', 'fakel_vverh', -0.75, -0.25, 10, { look: 1 }], ['muzhik', 'kulak', -2.05, 0.25, 22, { look: 3 }], ['paren', 'zovet', 2.45, 0.15, 4, { look: 1, mirror: true }],
  ['baba', 'ahnula', -3.35, 1.0, 30, { look: 0 }], ['starik', 'krestitsya', -1.35, 1.2, 12, { look: 0 }], ['muzhik', 'fakel', 0.25, 0.95, 0, { look: 2, hold: 0.32 }], ['paren', 'krichit', 1.65, 1.25, -10, { look: 2 }], ['baba', 'zaslon', 3.45, 1.25, -24, { look: 3 }],
  ['devochka', 'zhmetsya', -4.0, 0.75, 34, { look: 3 }], ['malchik', 'tyanetsya', -2.75, 1.95, 16, { look: 2 }], ['muzhik', 'tolpa', -0.45, 2.25, 6, { look: 4, hold: 0.60 }], ['starik', 'zaslon', 0.95, 2.35, -4, { look: 1, mirror: true }], ['paren', 'fakel_vverh', 2.55, 2.25, -14, { look: 4, mirror: true }], ['baba', 'tolpa', -1.75, 2.85, 14, { look: 1, hold: 0.12 }], ['muzhik', 'zovet', 4.25, 2.3, -30, { look: 5 }]
]
/** at: где середина первого ряда, метры карты, az: куда толпа смотрит, градусы от севера по часовой */
export const tableau = ([x, y], az) => { const a = az * Math.PI / 180; const s = Math.sin(a); const c = Math.cos(a); return CROWD.map(([who, act, right, back, turn, more]) => ({ who, act, at: [x - 0.86 * c * right - s * back, y + 0.86 * s * right - c * back], az: az + turn, ...more })) }
