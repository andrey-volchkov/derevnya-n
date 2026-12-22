// Два режима. «Плавно»: для ноутбука Андрея. «Красиво»: для мощного компьютера. Всё, чем они отличаются, собрано здесь.
// upto: до какого расстояния (в метрах от предмета) держится эта ступень подробности.
export const MODES = {
  smooth: {
    name: 'Плавно', taps: 4, maxPixels: 2.3e6, minScale: 0.6, adapt: true, solid: 1,
    grass: { d0: 95, from: 5, pow: 1.25, far: 130, blades: [8, 8, 7, 5, 4], segs: [3, 2, 2, 1, 1], wide: [1.25, 1.35, 1.6, 2.2, 2.8], spread: 0.95, px: 0.62 },
    straw: [{ upto: 16, n: 12, seg: 2, share: 1 }, { upto: 40, n: 6, seg: 1, share: 1 }, { upto: 95, n: 4, seg: 1, share: 0.5 }, { upto: 170, n: 3, seg: 1, share: 0.22 }],
    leaves: [{ upto: 18, share: 0.75 }, { upto: 48, share: 0.4 }, { upto: 90, share: 0.2 }, { upto: 130, share: 0.09 }], flowers: 26
  },
  beauty: {
    name: 'Красиво', taps: 9, maxPixels: 9e6, minScale: 1, adapt: false, solid: 1.8,
    grass: { d0: 230, from: 5, pow: 1.15, far: 190, blades: [8, 8, 8, 8, 6], segs: [4, 3, 2, 2, 1], wide: [1, 1.05, 1.15, 1.35, 1.8], spread: 0.95, px: 0.6 },
    straw: [{ upto: 30, n: 26, seg: 2, share: 1 }, { upto: 80, n: 12, seg: 1, share: 1 }, { upto: 170, n: 6, seg: 1, share: 0.6 }, { upto: 300, n: 4, seg: 1, share: 0.3 }],
    leaves: [{ upto: 45, share: 1 }, { upto: 110, share: 0.45 }, { upto: 200, share: 0.16 }], flowers: 60
  }
}
export const FULL = { straw: { n: 26, seg: 1, share: 1 }, leaves: { share: 1 } }     // для карты теней
