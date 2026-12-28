// Какой вопрос задаёт год. Жест общий (choice.js), а что было до вопроса и что будет после ответа, у каждого года своё.
// name: что написано на кнопке под годами; ask: то же большой строкой внизу, если фильм года пропустили; cast: люди, которых ведёт рассказ (те же строки, что в people.js, с пометкой led); make: сам рассказ с begin() и step(dt); things: нужны вещи, которые двигаются (podvizh.js)
import { CAST as WELL, Kolodec } from './kolodec.js'
import { CAST as TWELVE, Plennye } from './plennye.js'
import { CAST, Snop } from './snop.js'
import { CAST as MEETING, Tserkov } from './tserkov.js'
import { CAST as LIVING, Chem } from './chem.js'
import { CAST as LOTS, Tesno } from './tesno.js'

export const QUESTIONS = {
  1800: { name: 'Колодец', ask: 'Где копать колодец?', things: true, cast: WELL, make: app => new Kolodec(app) },
  1812: { name: 'Пленные', ask: 'Что делать с пленными?', things: true, cast: TWELVE, make: app => new Plennye(app) },
  1861: { name: 'Церковь', ask: 'На что пустить общие деньги?', things: true, cast: MEETING, make: app => new Tserkov(app) },
  1873: { name: 'Чем жить', ask: 'Чем деревне жить дальше?', things: true, cast: LIVING, make: app => new Chem(app) },
  1886: { name: 'Теснота', ask: 'Куда селить тех, кому не хватило?', things: true, cast: LOTS, make: app => new Tesno(app) },
  1898: { name: 'Последний сноп', ask: 'Кому нести последний сноп?', cast: CAST, make: app => new Snop(app) }
}
