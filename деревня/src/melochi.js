// Живые мелочи по годам: чем заняты звери и птицы, где висит бельё, какие мельницы крутятся. Что брать, решает Андрей (ДЕТАЛИ.md), здесь только места.
// Есть год в списке: скотина, гуси и куры с карты этого года оживают сами, остальное добавляется отсюда. Нет года: они стоят простыми фигурами.
// Метры карты: x на восток, y на север. az: куда смотрит, градусы от севера по часовой. Как всё двигается: zhivnost.js (звери) и veter.js (ветер).
// Проверить, что никто не идёт сквозь стену, плетень и людей: node tools/lyudi.mjs 1898

import { PORTRAIT } from './people.js'
import { HERD } from './tserkov.js'
import { recall } from './pamyat.js'

const WHITE = '#ddd6c8'; const RED = '#b7372c'; const BLUE = '#35507f'; const LINEN = '#d8cbb0'
const COACH = ['#5a3626', '#1c1512']; const team = [[3.75, 0.56], [3.75, -0.56], [6.45, 0.56], [6.45, -0.56]]; const FROM = [92.42, -57.5]; const WAY = [-0.3486, -0.9373]      // четвёрка в карете: где стоит карета и куда смотрит
export const LIFE = {
  1800: {
    grazing: ['horse4', 'horse5'],
    marches: [{ from: [41, -13.2], near: 4, way: [[38.4, -16.6], [34.4, -20.6], [32.9, -25.2], [31.3, -28.6], [30.3, -29.5], [28.6, -31.2], [27.2, -36], [26.4, -42], [25.6, -48], [25, -54], [24, -58]], home: 34, swim: 50 }],
    // act: zhdet в упряжке; остальные живут как такие же с карты. Куры сбились в угол от павлина, коровы стоят в пруду, где берут воду
    stand: [
      ...team.map(([u, v], i) => ({ kind: 'horse', act: 'zhdet', at: [FROM[0] + WAY[0] * u - WAY[1] * v, FROM[1] + WAY[1] * u + WAY[0] * v], az: 200.4, tall: 1.04 - 0.02 * (i % 2), dye: COACH })),
      ...[[-9.6, -3.2], [-9.1, -3.9], [-8.5, -4.5], [-9.9, -2.4], [-8.9, -3.2], [-9.4, -1.7]].map(([x, y], i) => ({ kind: 'hen', at: [x, y], az: 100, room: 0.14, tall: 1.08, dye: [['#b4552a', '#5a2f1c'], ['#ece4d2', '#d8cdb6'], ['#3c302a', '#241e1c']][i % 3] })),
      { kind: 'cow', at: [-2.6, -57.4], az: 150, dye: ['#a8683c', '#e8e0d0'] }, { kind: 'cow', at: [-5.6, -58.4], az: 205, dye: ['#3a2a24', '#e8e0d0'] }, { kind: 'cow', at: [8.6, -58.6], az: 170, dye: ['#d8c9ac', '#efe8da'] },
      // ночное: лошади пасутся на берегу, с них начинается фильм (nochnoe.js). Одна пьёт, жеребёнок держится матери
      ...[[-54.2, -51.8, 95, 1.1, ['#cfc6b4', '#8d8577']], [-52.4, -47.4, 40, 1.06, ['#6b3f26', '#1f140e']], [-42.6, -51.4, 262, 1.12, ['#4a2c1c', '#17100c']], [-40.8, -53.2, 250, 0.7, ['#d3b48a', '#6b5238']], [-37.6, -49.6, 100, 1.08, ['#3b2a20', '#17100c']], [-33.2, -51.8, 300, 1.08, ['#d8cfbd', '#a59a86']], [-28.2, -49.4, 75, 1.04, ['#8a5434', '#231812']]].map(([x, y, az, tall, dye]) => ({ kind: 'horseg', at: [x, y], az, tall, dye })),
      { kind: 'horse', at: [-36.6, -55.6], az: 222, tall: 1.08, dye: ['#7a4a2c', '#1c1512'] }
    ],
    dogs: [{ act: 'spit', at: [25, -18], az: 60, dye: ['#4a3a2e', '#e2d6c0'], tall: 1.12 }, { act: 'cep', at: [69.8, -26.6], az: 230, dye: ['#a5673a', '#e2d2b6'], tall: 1.08 }, { act: 'cep', at: [127.6, -26.4], az: 250, dye: ['#5a4a3c', '#cdbfa6'], tall: 1.15 }],
    // грачи ходят по пашне между бороздами; вторая стая у церкви
    rooks: [{ n: 9, at: [88, -14], r: 17, h: 13, land: [89.2, -10.6], spread: 2, fly: 38, sit: 80 }, { n: 14, at: [-26, 104], r: 19, h: 19, land: [-44, 78], spread: 7, fly: 75, sit: 40 }],
    swallows: [{ n: 5, at: [6, 2], r: 14, h: 8.5 }, { n: 4, at: [-2, -64], r: 17, h: 3.4 }, { n: 4, at: [50, 40], r: 14, h: 9 }],
    carry: { way: PORTRAIT },
    wash: {
      lines: [
        { from: [-6.6, -40.6], to: [-0.6, -41.2], items: [['rubaha', LINEN], ['rushnik', WHITE], ['porty', LINEN], ['rubaha', WHITE, 0.62]] },
        { from: [60.4, -21.2], to: [65.6, -23.6], items: [['prostynya', LINEN], ['rubaha', WHITE], ['yubka', '#4f5f8c']] },
        { from: [15.4, 33.4], to: [20.6, 34.6], items: [['rushnik', WHITE], ['prostynya', LINEN], ['rubaha', '#c98a78'], ['porty', LINEN]] }
      ],
      rugs: [{ at: [-10.9, 2.4], tones: ['#8a4a44', '#d9c7a6', '#8a4a44', '#4f5f8c'] }]
    }
  },
  1812: {
    // лошадь у коновязи ждёт хозяина, вторая у пустых саней
    stand: [{ kind: 'horse', act: 'zhdet', at: [114.4, -17.4], az: 58, dye: ['#8a5434', '#231812'] }, { kind: 'horse', act: 'zhdet', at: [114.9, -13.6], az: 112, dye: ['#4a3428', '#1c1512'], tall: 0.97 }],
    dogs: [{ act: 'cep', at: [69.8, -26.6], az: 230, dye: ['#a5673a', '#e2d2b6'], tall: 1.08 }, { act: 'cep', at: [127.6, -26.4], az: 250, dye: ['#5a4a3c', '#cdbfa6'], tall: 1.15 }, { act: 'cep', at: [8, -1], az: 113, dye: ['#4a3a2e', '#e2d6c0'], tall: 1.1 }],
    // вороны: у церкви, над большой дорогой, над прорубью
    rooks: [{ n: 14, at: [-26, 104], r: 19, h: 19, land: [-44, 78], spread: 7, fly: 75, sit: 40 }, { n: 11, at: [108, 6], r: 16, h: 13, land: [104, 24], spread: 4, fly: 34, sit: 70 }, { n: 7, at: [20, -70], r: 15, h: 9, land: [14, -66], spread: 3, fly: 30, sit: 60 }]
  },
  1837: {
    grazing: ['horse4', 'horse5'],
    marches: [{ from: [3.4, -8.4], near: 6, way: [[5.5, -12.5], [12, -17.5], [14, -25], [13.6, -32], [11, -38], [7.5, -44], [2.5, -51], [-1, -57], [-2.5, -60.5]], home: 34, swim: 45 }],
    dogs: [{ act: 'spit', at: [22.6, -14.7], az: 60, dye: ['#4a3a2e', '#e2d6c0'], tall: 1.12 }, { act: 'cep', at: [8, -1], az: 113, dye: ['#5a4a3c', '#cdbfa6'], tall: 1.1 }, { act: 'cep', at: [127.6, -26.4], az: 250, dye: ['#a5673a', '#e2d2b6'], tall: 1.15 }],
    rooks: [{ n: 16, at: [-37, 100], r: 21, h: 25, land: [-54, 72], spread: 7, fly: 75, sit: 40 }],
    swallows: [{ n: 5, at: [6, 2], r: 14, h: 8.5 }, { n: 4, at: [-2, -64], r: 17, h: 3.4 }, { n: 4, at: [50, 40], r: 14, h: 9 }],
    // бельё висит только с изнанки: с улицы верёвки велели снять
    wash: {
      lines: [
        { from: [-25.8, 50], to: [-25.8, 55.6], items: [['rubaha', LINEN], ['porty', LINEN], ['rushnik', WHITE], ['rubaha', '#c98a78']] },
        { from: [72.7, 8.1], to: [77.6, 5.3], items: [['prostynya', LINEN], ['yubka', '#4f5f8c'], ['rubaha', WHITE]] },
        { from: [-6.6, -40.6], to: [-0.6, -41.2], items: [['rubaha', LINEN], ['rushnik', WHITE], ['porty', LINEN], ['rubaha', WHITE, 0.62]] }
      ],
      rugs: [{ at: [-10.9, 2.4], tones: ['#8a4a44', '#d9c7a6', '#8a4a44', '#4f5f8c'] }]
    },
    mills: [{ id: 'мельница1-1', at: [-66, 84], face: 138, turns: 7 }]
  },
  1861: {
    grazing: ['horse4', 'horse5'],
    marches: [{ from: [3.4, -8.4], near: 6, way: [[5.5, -12.5], [12, -17.5], [14, -25], [13.6, -32], [11, -38], [7.5, -44], [2.5, -51], [-1, -57], [-2.5, -60.5]], home: 34, swim: 45 }],
    stand: [{ kind: 'horse', act: 'zhdet', at: [114.4, -17.4], az: 58, dye: ['#8a5434', '#231812'] }, ...HERD],
    dogs: [{ act: 'spit', at: [22.6, -14.7], az: 60, dye: ['#4a3a2e', '#e2d6c0'], tall: 1.12 }, { act: 'cep', at: [8, -1], az: 113, dye: ['#a5673a', '#e2d2b6'], tall: 1.1 }, { act: 'cep', at: [127.6, -26.4], az: 250, dye: ['#5a4a3c', '#cdbfa6'], tall: 1.15 }],
    // грачи за сохой и у церкви: колокольню давно не чинили, им там хорошо
    rooks: [{ n: 9, at: [88, -14], r: 17, h: 13, land: [89.2, -10.6], spread: 2, fly: 38, sit: 80 }, { n: 20, at: [-37, 100], r: 17, h: 27, land: [-54, 72], spread: 7, fly: 85, sit: 30 }],
    swallows: [{ n: 5, at: [6, 2], r: 14, h: 8.5 }, { n: 4, at: [-2, -64], r: 17, h: 3.4 }, { n: 4, at: [50, 40], r: 14, h: 9 }],
    wash: {
      lines: [
        { from: [-25.8, 50], to: [-25.8, 55.6], items: [['prostynya', LINEN], ['rubaha', '#c98a78'], ['porty', LINEN], ['rushnik', WHITE]] },
        { from: [72.7, 8.1], to: [77.6, 5.3], items: [['rubaha', WHITE], ['yubka', '#4f5f8c'], ['prostynya', LINEN]] },
        { from: [-6.6, -40.6], to: [-0.6, -41.2], items: [['rubaha', LINEN], ['rushnik', WHITE], ['porty', LINEN], ['rubaha', WHITE, 0.62]] }
      ],
      rugs: [{ at: [-10.9, 2.4], tones: ['#a8332a', '#e0cda2', '#a8332a', '#4f5f8c'] }]
    },
    mills: [{ id: 'мельница1-1', at: [-66, 84], face: 138, turns: 7 }]
  },
  // апрель: грачи везде, они и есть главные птицы этого года. Лошади по дворам, если общие деньги в 1861-м раздали
  get 1873 () {
    return {
      grazing: ['horse4', 'horse5'],
      marches: [{ from: [3.4, -8.4], near: 6, way: [[5.5, -12.5], [12, -17.5], [14, -25], [13.6, -32], [11, -38], [7.5, -44], [2.5, -51], [-1, -57], [-2.5, -60.5]], home: 34, swim: 45 }],
      stand: recall(1861, 'побелка') === 'раздать' ? HERD.slice(0, 7).map(h => ({ ...h, later: false })) : [],
      dogs: [{ act: 'spit', at: [22.6, -14.7], az: 60, dye: ['#4a3a2e', '#e2d6c0'], tall: 1.12 }, { act: 'cep', at: [8, -1], az: 113, dye: ['#a5673a', '#e2d2b6'], tall: 1.1 }, { act: 'cep', at: [127.6, -26.4], az: 250, dye: ['#5a4a3c', '#cdbfa6'], tall: 1.15 }],
      // за сохой, над гнёздами у церкви и над барским садом, где рубят
      rooks: [{ n: 12, at: [84, 6], r: 13, h: 13, land: [89.2, -10.6], spread: 2.4, fly: 34, sit: 90 }, { n: 22, at: [-37, 100], r: 17, h: 27, land: [-54, 72], spread: 7, fly: 95, sit: 26 }],
      wash: {
        lines: [
          { from: [-25.8, 50], to: [-25.8, 55.6], items: [['prostynya', LINEN], ['rubaha', '#9a8f7c'], ['porty', LINEN], ['rushnik', WHITE]] },
          { from: [72.7, 8.1], to: [77.6, 5.3], items: [['rubaha', WHITE], ['yubka', '#7a4f44'], ['prostynya', LINEN]] },
          { from: [-6.6, -40.6], to: [-0.6, -41.2], items: [['rubaha', LINEN], ['rushnik', WHITE], ['porty', LINEN], ['rubaha', WHITE, 0.62]] }
        ],
        rugs: [{ at: [-10.9, 2.4], tones: ['#8c3b30', '#d3c29a', '#8c3b30', '#5a6480'] }]
      },
      mills: [{ id: 'мельница1-1', at: [-66, 84], face: 138, turns: 7 }]
    }
  },
  // октябрь: грачи улетели, остались вороны и галки, у них сборы над церковью и над рощей. Бельё сушат, пока ясно
  1886: {
    grazing: ['horse4', 'horse5'],
    stand: [{ kind: 'horse', act: 'zhdet', at: [114.4, -17.4], az: 58, dye: ['#4a3428', '#1c1512'] }],
    dogs: [{ act: 'spit', at: [22.6, -14.7], az: 60, dye: ['#4a3a2e', '#e2d6c0'], tall: 1.12 }, { act: 'cep', at: [8, -1], az: 113, dye: ['#5a4a3c', '#cdbfa6'], tall: 1.1 }, { act: 'cep', at: [127.6, -26.4], az: 250, dye: ['#a5673a', '#e2d2b6'], tall: 1.15 }],
    rooks: [{ n: 20, at: [-37, 100], r: 21, h: 25, land: [-54, 72], spread: 7, fly: 75, sit: 40 }, { n: 12, at: [-88, 54], r: 18, h: 17, land: [-70, 34], spread: 5, fly: 60, sit: 50 }],
    wash: {
      lines: [
        { from: [-25.8, 50], to: [-25.8, 55.6], items: [['rubaha', '#9a8f7c'], ['porty', LINEN], ['rushnik', WHITE], ['rubaha', LINEN]] },
        { from: [72.7, 8.1], to: [77.6, 5.3], items: [['prostynya', LINEN], ['yubka', '#7a4f44'], ['rubaha', WHITE]] }
      ],
      rugs: [{ at: [-10.9, 2.4], tones: ['#6d4a52', '#cdbd98', '#6d4a52', '#5a6480'] }]
    },
    mills: [{ id: 'мельница1-1', at: [-66, 84], face: 138, turns: 8 }, { id: 'мельница2-1', at: [-88, 108], face: 150, size: 0.94, turns: 7, start: 0.6 }]
  },
  1898: {
    // какие лошади с карты пасутся, опустив голову
    grazing: ['horse4', 'horse5'],
    // гуси гуськом на пруд и обратно: кто пасётся рядом с from, те и идут по way. home и swim: секунд дома и на воде
    marches: [{ from: [3.4, -8.4], near: 6, way: [[5.5, -12.5], [12, -17.5], [14, -25], [13.6, -32], [11, -38], [7.5, -44], [2.5, -51], [-1, -57], [-2.5, -60.5]], home: 30, swim: 45 }],
    dogs: [
      { act: 'spit', at: [18.6, -13.2], az: 200, dye: ['#4a3a2e', '#e2d6c0'], tall: 1.12 },
      // за бричкой: from и run в метрах дороги, home на обочине
      { act: 'begaet', home: [97.5, -60], from: 545, run: 105, dye: ['#e4dac6', '#6b4a33'] },
      { act: 'cep', at: [8, -1], az: 113, dye: ['#a5673a', '#e2d2b6'], tall: 1.08 }
    ],
    // грачи кружат у колокольни и садятся на землю под холмом: at над чем кружат, land куда садятся
    rooks: [{ n: 18, at: [-37, 100], r: 21, h: 25, land: [-54, 72], spread: 7, fly: 75, sit: 40 }],
    swallows: [{ n: 5, at: [6, 2], r: 14, h: 8.5 }, { n: 4, at: [-2, -64], r: 17, h: 3.4 }, { n: 4, at: [50, 55], r: 14, h: 9 }],
    // гусь гонит парня по улице, потом идёт домой
    chase: { way: [[40.5, -17.2], [36, -16.6], [30, -15], [24.5, -13], [20, -12.2], [16.2, -9.4], [16.1, -3], [16.8, 3], [16.3, 9], [14.8, 14]], who: { who: 'paren', act: 'idti', tall: 1.1, dye: { top: '#e9dfc8' } } },
    wash: {
      // bare: столбы уже стоят в самой деревне, меняем только неподвижное бельё на живое
      lines: [
        { bare: true, from: [-8.02, -36.96], to: [-3.75, -32.33], items: [['prostynya', WHITE], ['rubaha', RED], ['rushnik', WHITE], ['porty', BLUE]] },
        { bare: true, from: [45.70, 55.75], to: [51.58, 54.83], items: [['rubaha', WHITE], ['yubka', RED], ['prostynya', WHITE], ['rubaha', LINEN, 0.7]] },
        { bare: true, from: [-139.48, 50.26], to: [-135.17, 54.57], items: [['prostynya', WHITE], ['prostynya', LINEN], ['porty', BLUE]] },
        { from: [4.2, 7.9], to: [9.6, 8.9], items: [['yubka', RED], ['rubaha', WHITE], ['rubaha', WHITE, 0.62], ['prostynya', WHITE], ['rushnik', WHITE]] },
        { from: [-25.8, 50], to: [-25.8, 55.6], items: [['prostynya', WHITE], ['rubaha', RED, 0.95], ['porty', LINEN], ['rushnik', WHITE], ['rushnik', WHITE]] },
        { from: [72.7, 8.1], to: [77.6, 5.3], items: [['prostynya', WHITE], ['yubka', RED], ['prostynya', WHITE]] },
        { from: [104.9, -46.8], to: [107.7, -42], items: [['rubaha', RED], ['prostynya', WHITE], ['porty', BLUE], ['rubaha', WHITE, 0.6]] }
      ],
      // половики на плетнях: tones краски полос
      rugs: [
        { at: [-9.4, -3.8], tones: ['#a8332a', '#e0cda2', '#a8332a', '#2f3a4a'] }, { at: [-10.7, -4.0], w: 0.55, tones: ['#c98a34', '#6e2c26', '#e0cda2'] },
        { at: [30.4, -12.5], tones: ['#e0cda2', '#7d2a24', '#d29a3c', '#7d2a24'] }, { at: [95.6, -15.6], tones: ['#a8332a', '#e8d9b4', '#4c5a3a', '#e8d9b4'] }, { at: [40.3, 47.2], w: 0.58, tones: ['#c98a34', '#a8332a', '#e0cda2', '#a8332a'] }
      ]
    },
    // turns: оборотов в минуту; at, face, size: как мельница стоит на карте
    mills: [{ id: 'мельница1-1', at: [-66, 84], face: 138, turns: 7 }, { id: 'мельница2-1', at: [-88, 108], face: 150, size: 0.94, turns: 6, start: 0.6 }]
  }
}

/** сколько метров до ближайшей стены, плетня или ствола: звери держатся от них в стороне */
export const freedom = ({ boxes, fence, trees }) => {
  const walls = boxes.map(([, x, y, , , u, v, a]) => ({ x, y, u, v, c: Math.cos(a), s: Math.sin(a) })); const rods = fence.map(([x, y, , a, , long]) => ({ x, y, c: Math.cos(a), s: Math.sin(a), long })); const trunks = Object.values(trees).flat()
  return (x, z) => { const y = -z; let d = 9; for (const o of walls) { const dx = x - o.x; const dy = y - o.y; const u = Math.abs(dx * o.c + dy * o.s) - o.u; const v = Math.abs(-dx * o.s + dy * o.c) - o.v; d = Math.min(d, u > 0 || v > 0 ? Math.hypot(Math.max(u, 0), Math.max(v, 0)) : Math.max(u, v)) } for (const o of rods) { const k = Math.min(o.long, Math.max(0, (x - o.x) * o.c + (y - o.y) * o.s)); d = Math.min(d, Math.hypot(x - o.x - o.c * k, y - o.y - o.s * k)) } for (const [tx, ty, , s] of trunks) d = Math.min(d, Math.hypot(x - tx, y - ty) - 0.5 * s); return d }
}
