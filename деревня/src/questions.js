// Какой вопрос задаёт год. Жест общий (choice.js), а что было до вопроса и что будет после ответа, у каждого года своё.
// name: что написано на кнопке под годами; cast: люди, которых ведёт рассказ (те же строки, что в people.js, с пометкой led); make: сам рассказ с begin() и step(dt); things: нужны вещи, которые двигаются (podvizh.js)
import { CAST as WELL, Kolodec } from './kolodec.js'
import { CAST, Snop } from './snop.js'

export const QUESTIONS = {
  1800: { name: 'Колодец', things: true, cast: WELL, make: app => new Kolodec(app) },
  1898: { name: 'Последний сноп', cast: CAST, make: app => new Snop(app) }
}
