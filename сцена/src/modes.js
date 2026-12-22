// Два режима. «Плавно»: для ноутбука Андрея. «Красиво»: для мощного компьютера. Всё, чем они отличаются, собрано здесь.
// upto: до какого расстояния (в метрах от предмета) держится эта ступень подробности.
export const MODES = {
  smooth: {
    name: 'Плавно', taps: 4, maxPixels: 2.3e6, minScale: 0.6, adapt: true, solid: 1,
    grass: { d0: 180, from: 6, pow: 1.26, far: 130, blades: 8, segs: 0, wide: 1.2, spread: 0.95, px: 0.8 },
    straw: [{ upto: 16, n: 13, seg: 2, share: 1 }, { upto: 40, n: 9, seg: 1, share: 1, tint: 0.92 }, { upto: 95, n: 5, seg: 1, share: 0.6 }, { upto: 170, n: 3, seg: 1, share: 0.25 }],
    leaves: [{ upto: 16, share: 1, fine: true }, { upto: 24, share: 1 }, { upto: 48, share: 0.75 }, { upto: 80, share: 0.5 }, { upto: 130, share: 0.24 }], flowers: 26
  },
  beauty: {
    name: 'Красиво', taps: 9, maxPixels: 9e6, minScale: 1, adapt: false, solid: 1.8,
    grass: { d0: 400, from: 6, pow: 1.3, far: 190, blades: 8, segs: 1, wide: 1.05, spread: 0.95, px: 0.75 },
    straw: [{ upto: 30, n: 26, seg: 2, share: 1, tint: 0.92 }, { upto: 80, n: 12, seg: 1, share: 1, tint: 0.8 }, { upto: 170, n: 6, seg: 1, share: 0.6, tint: 0.88 }, { upto: 300, n: 4, seg: 1, share: 0.3 }],
    leaves: [{ upto: 40, share: 1, fine: true }, { upto: 70, share: 1 }, { upto: 110, share: 0.7 }, { upto: 200, share: 0.3 }], flowers: 60
  }
}
export const FULL = { straw: { n: 26, seg: 1, share: 1 }, leaves: { share: 1 } }     // для карты теней
