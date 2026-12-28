// Порядок вызовов для начала и страниц: по нему идёт проверка и страница для прослушивания. Секунды примерные, в сцене темп держат фразы.
const solo = { solo: true }
export const PLANS = {
  nachalo: { god: 1800, sec: 75, eye: [12, 20, 2, 0], plan: [{ t: 0, scene: 'nachalo', opt: solo }, { t: 2, once: 'n-petuh' }, { t: 5.5, once: 'n-dver' }, { t: 10.5, once: 'n-zov' }, { t: 12.5, once: 'n-vedra' }, { t: 31, scene: null, opt: { sec: 12 } }] },
  'str-derevnya': { god: 1800, sec: 60, eye: [30, 50, 2, 20], tiho: [40, 44], plan: [{ t: 0, scene: 'str-derevnya', opt: solo }, { t: 1.5, once: 'd-zastup' }, { t: 12, once: 'd-vorot' }, { t: 22, once: 'd-kamen' }, { t: 28.5, once: 'd-voda' }, { t: 36, bed: 0.15, sec: 3.5 }, { t: 45, scene: null, opt: { sec: 8 } }] },
  'str-ovrag': { god: 1800, sec: 58, eye: [-40, -8, 2, 0], tiho: [37, 41], plan: [{ t: 0, scene: 'str-ovrag', opt: solo }, { t: 1.5, once: 'o-kopayut' }, { t: 16, once: 'o-gora' }, { t: 27, once: 'o-stavit' }, { t: 33, bed: 0.15, sec: 3.5 }, { t: 42, scene: null, opt: { sec: 8 } }] },
  'str-vorota': { god: 1812, sec: 66, eye: [95, -20, 2, 20], tiho: [45, 49], plan: [{ t: 0, scene: 'str-vorota', opt: solo }, { t: 1.5, once: 'v-stuk', n: 1 }, { t: 5, bed: 0, sec: 32, id: 'v-kostry' }, { t: 10, once: 'v-golosa' }, { t: 24, once: 'v-stuk', n: 2 }, { t: 33, once: 'v-stuk', n: 3 }, { t: 41, bed: 0.15, sec: 3.5 }, { t: 50, scene: null, opt: { sec: 8 } }] },
  'str-pustit': { god: 1812, sec: 64, eye: [12, 2, 2, 0], tiho: [44, 47], plan: [{ t: 0, scene: 'str-pustit', opt: solo }, { t: 1, once: 'p-dver' }, { t: 10, once: 'p-pesnya' }, { t: 27, once: 'p-kashel', n: 1 }, { t: 32, once: 'p-kashel', n: 2 }, { t: 37.5, once: 'p-kashel', n: 3 }, { t: 40, bed: 0.15, sec: 3.5 }, { t: 48, scene: null, opt: { sec: 8 } }] },
  'str-hleb': { god: 1812, sec: 64, eye: [100, -30, 2, 20], tiho: [44, 47], plan: [{ t: 0, scene: 'str-hleb', opt: solo }, { t: 0.5, once: 'h-golosa' }, { t: 12, once: 'h-idut' }, { t: 26, once: 'h-fonar' }, { t: 32.5, once: 'h-nazad' }, { t: 40, bed: 0.15, sec: 3.5 }, { t: 48, scene: null, opt: { sec: 8 } }] },
  perehod: { god: 1861, sec: 48, eye: [-62, 6, 30, 0], plan: [{ t: 0, scene: 'perehod' }, { t: 3, once: 'zhuravli' }, { t: 8, once: 'metel' }, { t: 21.4, once: 'sad' }, { t: 43, scene: null }] },
  'str-rospis': { god: 1861, sec: 62, eye: [0, 0, 2, 0], tiho: [30, 32], plan: [{ t: 0, scene: 'str-rospis', opt: solo }, { t: 0.4, once: 'r-molotok' }, { t: 8.4, once: 'r-kist' }, { t: 18.2, once: 'r-golosa' }, { t: 25.9, bed: 0.15, sec: 3.5 }, { t: 32.4, once: 'r-kolokol' }, { t: 37, scene: null, opt: { sec: 8 } }] },
  'str-shkola': { god: 1861, sec: 62, eye: [0, 0, 2, 0], tiho: [33, 36], plan: [{ t: 0, scene: 'str-shkola', opt: solo }, { t: 0.4, once: 'k-pobelka' }, { t: 11.2, once: 'k-topor' }, { t: 18.1, once: 'k-deti' }, { t: 26.3, bed: 0.15, sec: 3.5 }, { t: 26.5, once: 'k-dver' }, { t: 37, scene: null, opt: { sec: 8 } }] },
  'str-loshadi': { god: 1861, sec: 64, eye: [0, 0, 2, 0], tiho: [35, 37], plan: [{ t: 0, scene: 'str-loshadi', opt: solo }, { t: 0.2, once: 'l-pasutsya' }, { t: 2.6, once: 'l-monety' }, { t: 10.4, once: 'l-kopyta' }, { t: 19, once: 'l-shtukaturka' }, { t: 26.1, once: 'l-venik' }, { t: 26.5, bed: 0.15, sec: 3.5 }, { t: 37, scene: null, opt: { sec: 8 } }] },
  // 1873 год. Ключ со словом года, потому что perehod занят 1861-м; сцена у перехода та же, perehod
  'perehod-1873': { god: 1873, sec: 50, eye: [104, -24, 26, 90], plan: [{ t: 0, scene: 'perehod' }, { t: 0.6, once: 'voz' }, { t: 23.8, once: 'poezd-mimo' }, { t: 42, scene: null }] },
  'proba-1873': { god: 'poezd', sec: 16, eye: [0, 0, 2, 0], plan: [{ t: 0, scene: null }, { t: 0.5, once: 'poezd-mimo' }] },
  'str-pole': { god: 1873, sec: 58, eye: [80, -10, 2, 270], plan: [{ t: 0, scene: 'str-pole', opt: solo }, { t: 0.3, once: 'pole-soha' }, { t: 14.5, once: 'pole-grachi' }, { t: 30.6, once: 'pole-zhavoronok' }, { t: 33.5, bed: 0.15, sec: 3.5 }, { t: 40, scene: null, opt: { sec: 8 } }] },
  'str-prutiki': { god: 1873, sec: 58, eye: [-54, 72, 2, 0], tiho: [33, 36], plan: [{ t: 0, scene: 'str-prutiki', opt: solo }, { t: 0.3, once: 'sad-topor' }, { t: 14.1, once: 'sad-kozy' }, { t: 21, once: 'sad-pchela' }, { t: 29, bed: 0.15, sec: 3.5 }, { t: 40, scene: null, opt: { sec: 8 } }] },
  'str-pechi': { god: 1873, sec: 58, eye: [-66, -32, 2, 90], plan: [{ t: 0, scene: 'str-pechi', opt: solo }, { t: 0.3, once: 'pech-glina' }, { t: 6.9, once: 'pech-gusi' }, { t: 15.6, once: 'pech-ogon' }, { t: 31.2, once: 'pech-stena' }, { t: 34, bed: 0.15, sec: 3.5 }, { t: 40, scene: null, opt: { sec: 8 } }] },
  // 1886 год. Осень, метель и капель у трёх страниц одни и те же, секунды в сцене ставит сборка
  'perehod-1886': { god: 1886, sec: 46, eye: [-20, -40, 60, 0], plan: [{ t: 0, scene: 'perehod' }, { t: 0.6, once: 'vecher' }, { t: 13, once: 'noch' }, { t: 27, once: 'petuhi' }, { t: 38, scene: null }] },
  zhrebiy: { god: 1886, sec: 12, eye: [-9, 24, 2, 0], plan: [{ t: 0, scene: null }, { t: 1.5, once: 'zhrebiy' }] },
  'str-roshcha': { god: 1886, sec: 62, eye: [-60, 50, 2, 280], plan: [{ t: 0, scene: 'str-roshcha', opt: solo }, { t: 0.3, once: 'osen' }, { t: 7.5, once: 'r-topory' }, { t: 14.5, once: 'r-derevo' }, { t: 18, once: 'metel' }, { t: 29, once: 'kapel' }, { t: 38, once: 'r-pole' }, { t: 41, bed: 0.15, sec: 3.5 }, { t: 46, scene: null, opt: { sec: 8 } }] },
  'str-sklon': { god: 1886, sec: 62, eye: [-20, 30, 2, 270], tiho: [44, 46], plan: [{ t: 0, scene: 'str-sklon', opt: solo }, { t: 0.3, once: 'osen' }, { t: 7.5, once: 's-sruby' }, { t: 16, once: 'metel' }, { t: 25, once: 's-dveri' }, { t: 32.5, once: 'kapel' }, { t: 39.5, bed: 0, sec: 1.5 }, { t: 41.5, once: 's-osyp' }, { t: 47, scene: null, opt: { sec: 8 } }] },
  'str-doroga': { god: 1886, sec: 62, eye: [90, -20, 2, 90], plan: [{ t: 0, scene: 'str-doroga', opt: solo }, { t: 0.3, once: 'osen' }, { t: 8, once: 'metel' }, { t: 17.5, once: 'd-sani' }, { t: 25.5, once: 'd-stuk' }, { t: 32, once: 'kapel' }, { t: 39.5, once: 'd-petuhi' }, { t: 41, bed: 0.15, sec: 3.5 }, { t: 47, scene: null, opt: { sec: 8 } }] }
}

// Запасной конец для каждой страницы: какие реплики чем заменить. Остальное то же
const swap = (name, from, plan) => { const P = PLANS[name]; const tail = P.plan.filter(p => 'bed' in p && !p.id || p.scene === null); return { ...P, plan: [...P.plan.filter(p => p.t < from && !tail.includes(p)), ...plan, ...tail.map(p => ({ ...p }))] } }
export const ZAPAS = {
  'str-derevnya': swap('str-derevnya', 35, [{ t: 37.5, once: 'd-glotok' }]),
  'str-ovrag': swap('str-ovrag', 35, [{ t: 33, once: 'o-opyat' }]),
  'str-vorota': swap('str-vorota', 33, [{ t: 33, once: 'v-ruka' }]),
  'str-pustit': swap('str-pustit', 37, [{ t: 36.5, once: 'p-hrap' }]),
  'str-hleb': swap('str-hleb', 32, [{ t: 32, once: 'h-lay' }]),
  'str-rospis': swap('str-rospis', 30, [{ t: 27.5, once: 'r-lesa' }]),
  'str-shkola': swap('str-shkola', 26.4, [{ t: 26.5, once: 'k-odin' }]),
  'str-loshadi': swap('str-loshadi', 26, [{ t: 26.1, once: 'l-rzhet' }])
}
for (const P of Object.values(ZAPAS)) { const b = P.plan.find(p => 'bed' in p && !p.id); const last = P.plan.filter(p => p.once).at(-1); b.t = Math.max(b.t, last.t + 5) }

// Лавочка у воды, 1898 год: идём к ней, слушаем, уходим. Место здесь пробное, настоящее ставит сцена
export const LAVKA = { god: 1898, sec: 150, eye: [-38, -14, 2, 180], places: { chitaet: [[-38, -57, 1.2]] }, plan: [{ t: 0, scene: null }, ...Array.from({ length: 41 }, (_, i) => ({ t: 1 + i * 0.25, hear: [-38, -14 - i * 0.75, 2, 180] })), ...Array.from({ length: 41 }, (_, i) => ({ t: 128 + i * 0.25, hear: [-38, -44 + i * 0.75, 2, 0] }))] }

// Музыка зрителя на своих местах внутри лет, song это вызов в muzyka.js. Рассвет начинается на 31-й секунде, солнце показывается на 38-й, с 52-й камера идёт по улице
const LUG = [12, 20, 2, 0]
export const PESNI = {
  nachalo: { god: 1800, sec: 96, eye: LUG, plan: [...PLANS.nachalo.plan, { t: 31.3, song: 'in' }, { t: 62, song: 'down' }] },
  plennye: { god: 1812, sec: 54, eye: [104, -27, 2, 300], plan: [{ t: 0, scene: null }, { t: 4, song: 'in' }, { t: 17.6, song: 'down' }] },
  parad: { god: 1837, sec: 40, eye: [86, -28, 3, 20], plan: [{ t: 0, scene: null }, { t: 3, song: 'in' }, { t: 35, song: 'out' }] },
  'posle-1861': { god: 1861, sec: 132, eye: LUG, plan: [{ t: 0, scene: null }, { t: 3, song: 'in' }] },
  'posle-1873': { god: 1873, sec: 104, eye: LUG, plan: [{ t: 0, scene: null }, { t: 3, song: 'in' }] },
  snop: { god: 1898, sec: 90, eye: [12, 20, 12, 335], plan: [{ t: 0, scene: null }, { t: 3, song: 'in' }, { t: 55, song: 'down' }] },
  'posle-1898': { god: 1898, sec: 90, eye: [-20, -120, 4, 10], plan: [{ t: 0, scene: null }, { t: 3, song: 'in' }] }
}
