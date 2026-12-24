// Кто где и чем занят во дворе 1898 года. Метры карты: x на восток, y на север. view: откуда смотреть (поворот вокруг, 0 с юга, наклон, расстояние, на сколько можно отвернуть от юга, если за спиной стена)
import { crowd } from './put.js'
import { tableau } from './kartina.js'

const MEADOW = [[11.6, -24.0], [13.0, -27.5], [16.7, -29.7], [21.3, -29.7], [25.0, -27.5], [26.4, -24.0], [25.0, -20.5], [21.3, -18.3], [16.7, -18.3], [13.0, -20.5]]; const ROAD = [[-27.5, -14.6], [-33, -15.6], [-39, -17], [-40.2, -17.8], [-39, -18.4], [-33, -17], [-27.5, -16.1], [-26.3, -15.3]]
const talk = { at: [-0.4, -12.9] }; const pair = 1.25
export const CAST = [
  { key: 'grisha', who: 'grisha', act: 'idti', way: [[-4.7, -9.8], [-3.4, -9.0], [0.2, -8.6], [3.0, -8.0], [4.9, -7.6], [6.1, -8.2], [6.0, -9.3], [4.6, -9.9], [1.2, -10.2], [-2.4, -10.9], [-4.3, -10.9]], late: 6, stops: [{ at: [4.9, -7.6], wait: 7 }, { at: [-2.4, -10.9], wait: 6 }], name: 'Гриша', note: 'Гриша Ломакин, 21 год: идёт, постоит, оглядится и идёт дальше', view: [-0.62, 0.06, 4.4] },
  { key: 'kosar', who: 'muzhik', act: 'kosit', at: [11, -12.5], az: 250, look: 1, name: 'Косарь', note: 'Мужик косит', view: [-0.9, 0.12, 6] },
  { key: 'voda', who: 'baba', act: 'voda', way: [[-14.6, -12.9], [-11, -12.0], [-7.6, -11.4], [-6.3, -11.7], [-7.6, -12.5], [-11, -13.2], [-14.6, -14.0], [-15.8, -13.6]], late: 14, look: 0, name: 'С водой', note: 'Баба несёт воду на коромысле', view: [0.95, 0.08, 5] },
  { key: 'lavka', who: 'starik', act: 'sidit', at: [0.1, -5.24], az: 180, bench: 0.36, look: 0, name: 'На лавке', note: 'Старик с внучкой на лавке', view: [-0.35, 0.10, 4.6, 1.3], aim: 0.36 },
  { who: 'devochka', act: 'sidit', at: [0.82, -5.22], az: 188, bench: false, late: 0.7, look: 0 },
  { key: 'paren', who: 'paren', act: 'idti', way: [[4.4, -13.0], [5.4, -13.2], [6.7, -16.0], [7.6, -19.2], [7.0, -20.2], [6.2, -19.6], [5.4, -16.6]], look: 0, name: 'Парень', note: 'Парень в картузе', view: [-0.7, 0.06, 4.6] },
  { key: 'deti', who: 'devochka', act: 'bezhit', way: [[9.6, -5.7], [12.4, -4.4], [14.5, -4.6], [15.2, -6.8], [15.9, -9.2], [16.6, -11.6], [16.0, -12.4], [15.2, -10.4], [14.0, -7.6], [12.6, -6.2], [10.4, -6.8]], late: 0, look: 6, name: 'Дети', note: 'Дети бегают друг за другом', view: [-0.5, 0.12, 6] },
  { who: 'malchik', act: 'bezhit', way: [[9.6, -5.7], [12.4, -4.4], [14.5, -4.6], [15.2, -6.8], [15.9, -9.2], [16.6, -11.6], [16.0, -12.4], [15.2, -10.4], [14.0, -7.6], [12.6, -6.2], [10.4, -6.8]], late: 1.4, look: 0, tall: 1.076 },
  { key: 'razgovor', who: 'muzhik', act: 'govorit', at: talk.at, az: 112, look: 6, name: 'Разговор', note: 'Говорят по очереди, старик слушает', view: [0.15, 0.06, 5.2], aim: 0.6 },
  { who: 'baba', act: 'govorit', at: [talk.at[0] + pair, talk.at[1] + 0.05], az: 248, late: 5.83, look: 7 }, { who: 'starik', act: 'stoit', at: [talk.at[0] + 0.55, talk.at[1] + 0.95], az: 178, late: 3, look: 1 }, { who: 'devochka', act: 'stoit', at: [talk.at[0] + 2.0, talk.at[1] + 0.35], az: 232, late: 1, look: 1 },
  { key: 'meshok', who: 'muzhik', act: 'meshok', way: ROAD, late: 0, look: 3, name: 'С мешками', note: 'Несут мешки', view: [-0.5, 0.08, 5.2] }, { who: 'baba', act: 'meshok', way: ROAD, late: -2.1, look: 2 }, { who: 'paren', act: 'meshok', way: ROAD, late: -4.6, look: 3 },
  ...crowd(MEADOW, [{ who: 'paren', act: 'fakel', look: 0, key: 'tolpa', name: 'Толпа', note: 'Идут толпой, но не в ногу, потом встают', view: [0.6, 0.12, 8.5], dark: true }, { who: 'muzhik', look: 1 }, { who: 'muzhik', act: 'fakel', look: 2 }, { who: 'baba', look: 0 }, { who: 'starik', look: 0 }, { who: 'muzhik', look: 3 }, { who: 'paren', look: 1 }, { who: 'muzhik', look: 4 }, { who: 'baba', look: 3 }, { who: 'paren', act: 'fakel', look: 2, mirror: true }, { who: 'muzhik', look: 5 }, { who: 'baba', look: 1 }, { who: 'paren', look: 4 }], { late: 4, stops: [{ at: [19, -30], wait: 9 }] }),
  ...tableau([-27.5, -5], 188).map((o, i) => i ? o : { ...o, key: 'zamerli', name: 'Замерли', note: 'Толпа с факелами замерла, как на картине, живой только огонь', view: [0.10, 0.09, 8.2], aim: -0.5, dark: true })
]

// 1800 год. Двор пока тот же, 1898 года: здесь смотрим на людей, своё место для них в сцене «Движка»
const RING = MEADOW.map(([x, y]) => [19 + (x - 19) * 0.55, -24 + (y + 24) * 0.55])
export const CAST_1800 = [
  { key: 'yama', who: 'muzhik', act: 'kopat', at: [11, -12.5], az: 200, look: 0, name: 'Копает', note: 'Мужик копает колодец', view: [-0.9, 0.12, 6] }, { who: 'paren', act: 'kopat', at: [13.4, -11.6], az: 255, late: 1.5, look: 0 },
  { key: 'badya', who: 'baba', act: 'tyanut', at: [5.4, -13.4], az: 180, look: 0, name: 'Тянет бадью', note: 'Баба тянет бадью из колодца, колодец поставит «Движок»', view: [-0.9, 0.10, 5.4] },
  { key: 'voda', who: 'baba', act: 'voda', way: [[-14.6, -12.9], [-11, -12.0], [-7.6, -11.4], [-6.3, -11.7], [-7.6, -12.5], [-11, -13.2], [-14.6, -14.0], [-15.8, -13.6]], late: 14, look: 1, name: 'С водой', note: 'Баба несёт воду на коромысле', view: [0.95, 0.08, 5] },
  { key: 'razgovor', who: 'muzhik', act: 'govorit', at: talk.at, az: 112, look: 6, name: 'Разговор', note: 'Говорят по очереди, старик слушает', view: [0.15, 0.06, 5.2], aim: 0.6 },
  { who: 'baba', act: 'govorit', at: [talk.at[0] + pair, talk.at[1] + 0.05], az: 248, late: 5.83, look: 7 }, { who: 'starik', act: 'stoit', at: [talk.at[0] + 0.55, talk.at[1] + 0.95], az: 178, late: 3, look: 0 }, { who: 'devochka', act: 'stoit', at: [talk.at[0] + 2.0, talk.at[1] + 0.35], az: 232, late: 1, look: 1 },
  { key: 'deti', who: 'devochka', act: 'bezhit', way: [[9.6, -5.7], [12.4, -4.4], [14.5, -4.6], [15.2, -6.8], [15.9, -9.2], [16.6, -11.6], [16.0, -12.4], [15.2, -10.4], [14.0, -7.6], [12.6, -6.2], [10.4, -6.8]], late: 0, look: 0, name: 'Дети', note: 'Дети в одних рубашках', view: [-0.5, 0.12, 6] },
  { who: 'malchik', act: 'bezhit', way: [[9.6, -5.7], [12.4, -4.4], [14.5, -4.6], [15.2, -6.8], [15.9, -9.2], [16.6, -11.6], [16.0, -12.4], [15.2, -10.4], [14.0, -7.6], [12.6, -6.2], [10.4, -6.8]], late: 1.4, look: 0, tall: 1.076 },
  { key: 'lopaty', who: 'muzhik', act: 'lopata', way: ROAD, late: 0, look: 2, stops: [{ at: [-33, -15.6], wait: 6 }], name: 'С лопатами', note: 'Идут копать, лопаты на плече', view: [-0.5, 0.08, 5.2] }, { who: 'paren', act: 'lopata', way: ROAD, late: -2.4, look: 3, stops: [{ at: [-33, -15.6], wait: 6 }] },
  { key: 'mesto', who: 'starik', act: 'pokazyvaet', at: [-27.6, -4.4], az: 195, look: 1, name: 'Где копать', note: 'Старик показывает, где копать', view: [-0.35, 0.10, 6.4], aim: 0.8 }, { who: 'muzhik', act: 'stoit_lopata', at: [-26.0, -5.1], az: 235, look: 5 }, { who: 'paren', act: 'stoit_lopata', at: [-29.0, -5.4], az: 150, look: 2, late: 3 },
  { key: 'glina', who: 'devochka', act: 'lepit', at: [1.6, -6.6], az: 160, look: 1, name: 'Глина', note: 'Дети лепят из глины', view: [0.25, 0.20, 3.4], aim: 0.45 }, { who: 'malchik', act: 'lepit', at: [2.6, -6.4], az: 205, late: 1.7, look: 1 },
  { key: 'udochka', who: 'malchik', act: 'udit', at: [8.2, -15.2], az: 160, look: 2, name: 'Удочка', note: 'Стоит с удочкой, воды здесь нет', view: [-0.9, 0.10, 6] },
  { key: 'soha', who: 'muzhik', act: 'pahat', way: MEADOW, look: 3, name: 'Соха', note: 'Идёт за сохой, лошадь поставит «Движок»', view: [-0.8, 0.14, 7.5] },
  { key: 'zherdi', who: 'muzhik', act: 'nesut', way: RING, late: 2, look: 4, name: 'Несут', note: 'Держат жердь на плече, саму ношу поставит «Движок»', view: [-0.5, 0.08, 5.2] }, { who: 'paren', act: 'nesut', way: RING, late: 0.2, look: 0 },
  { key: 'shapka', who: 'muzhik', act: 'stoit', at: [-4.6, -13.6], az: 188, look: 7, mirror: false, doff: 9, don: 1e9, name: 'Без шапки', note: 'Снял шапку и стоит', view: [0.2, 0.06, 4.2] },
  { key: 'kucher', who: 'kucher', act: 'stoit', at: [-7.4, -8.2], az: 190, name: 'Кучер', note: 'Ливрейный кучер из усадьбы', view: [0.25, 0.06, 4.4] },
  { key: 'paren', who: 'paren', act: 'idti', way: [[-4.7, -9.8], [-3.4, -9.0], [0.2, -8.6], [3.0, -8.0], [4.9, -7.6], [6.1, -8.2], [6.0, -9.3], [4.6, -9.9], [1.2, -10.2], [-2.4, -10.9], [-4.3, -10.9]], late: 6, look: 1, name: 'Парень', note: 'Парень без шапки, в лаптях', view: [-0.62, 0.06, 4.4] }
]
