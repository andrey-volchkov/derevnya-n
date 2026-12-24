// Что зритель решил в прежних годах: следующие годы это помнят. Хранит браузер зрителя, поэтому и прямая ссылка на год видит его выбор.
const KEY = 'derevnya-n'; let mind = null
const all = () => { if (!mind) { try { mind = JSON.parse(localStorage.getItem(KEY)) || {} } catch { mind = {} } } return mind }
export const remember = (year, key) => { all()[year] = key; try { localStorage.setItem(KEY, JSON.stringify(mind)) } catch {} }
/** что выбрал зритель в том году; не выбирал: обычный ответ */
export const recall = (year, usual) => all()[year] || usual

// Вещи, которые остались от прежних решений: те же строки, что в THINGS (veshchi.js)
const LEFT = {
  // колодец 1800 года стоит там, где его выкопали; ANSWERS в kolodec.js
  1812: () => recall(1800, 'posredi') === 'ovrag'
    ? [['kolodec_ovrag', -42.6, -0.6, 262], ['vedro', -41.1, -2.0, 20, { up: 0.1 }]]
    : [['kolodec', 33.6, 57, 225], ['koryto', 35.6, 54.4, 38, { size: 0.86 }], ['vedro', 34.7, 55.7, 20, { size: 1.1 }]]
}
export const left = year => LEFT[year]?.() || []
