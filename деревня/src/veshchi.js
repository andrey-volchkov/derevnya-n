// Крупные неподвижные вещи: телеги, поленницы, лодки, пугало, сруб. Тела готовит prep/veshchi.py, здесь: что, где и в каком году стоит.
// Андрей, 23 декабря 2026: нужны детали, на которые ложится взгляд, «чуть покрупнее», «побольше, разнообразнее». Поэтому у каждого двора своё занятие, а одинаковое рядом не повторяется.
// Новому году хватит записи в THINGS. Проверить, что никто сквозь них не ходит: node tools/lyudi.mjs 1898
import { left } from './pamyat.js'
import { T, V } from './core.js'

// чем забита снаружи крайняя изба, чьи хозяева уехали в Сибирь (izba.js): вещь, точка карты, высота над нулём карты, а не над землёй
export const NAILED = [['okno_zabito', 24.17, 115.185, 4.5], ['dver_zabita', 26.01, 117.78, 4.0]]; const WALL = /^(okno_zabito|dver_zabita)$/
// постоялый двор с 1843 года: вместо дома-коробки из карты стоит вещь dvor_belyi, а навесы за ним остаются прежние. deg: куда смотрит крыльцо
export const INN = { id: 'двор-2', at: [120.5, -21.86], deg: 164.6 }
/** точка принадлежит самому дому, а не навесам: его из готового тела вынимаем */
export const inn = (x, y) => { const a = INN.deg * Math.PI / 180; const u = x - INN.at[0]; const v = y - INN.at[1]; const f = u * Math.cos(a) + v * Math.sin(a); return f > -4.3 && f < 7 && Math.abs(-u * Math.sin(a) + v * Math.cos(a)) < 9.8 }
const OIL = 24      // метров: сколько вещей склеиваем в одну сетку
const DRAPE = /^(holsty|svinya|yama|sugrob|gorka|lapnik)/      // лежит по земле, повторяя её бугры
const AFLOAT = /^(lodka|mostki|prorub)$/; const PLUMB = /^(dvor_belyi|golubyatnya|melnitsa|krest|versta|srub|stan|seti|gorshki|pugalo|kacheli|podsolnuhi|malvy|luk|konovyaz|lestnitsa|grabli|borona|koleso|soha|gnezdo|molbert|zontik|pavlin|tsaplya|beryozka|lyulka|lopata|snezhnaya_baba|vorota_\w+|zherdi|kolodec_dvor|fasad|truba|podpora|berezka|korova_doska)/; const GREEN = /^(podsolnuhi|malvy|tykvy|krest|pugalo|seti|gorshki|golubyatnya|konovyaz|kozly|molbert|holsty|beryozka|lyulka|tsaplya|vedro|koromyslo|lopata)/
const CLEAN = /^(dvor_belyi|luk|gnezdo|zabor|podpora|truba|berezka|melnitsa|okno_z|dver_z)/      // трава под вещью не ложится
// насколько вещь мешает пройти: полуширины по её осям, высота. 0: не мешает. Чего здесь нет, берём по размерам самой вещи
const BULK = { dvor_belyi: 0, kolodec_dvor: 0, melnitsa: 0, koloda: [0.55, 0.55, 0.9], srub: [2.9, 2.4, 2.2], shalash: [1.6, 1.4, 2.3], kacheli: 0, luk: 0, gnezdo: 0, zontik: 0, malvy: [1.1, 0.25, 1.9], tykvy: [1.2, 1, 0.6], brevna: [2.8, 1, 1.2], mostki: 0, lodka: 0, okno_zabito: 0, dver_zabita: 0, krest: [0.55, 0.55, 3.8], stol: [1, 1, 1.3], stol_v_mae: [1, 1, 1.3], versta: [0.2, 0.2, 3.2], pugalo: [0.3, 0.9, 2.1], golubyatnya: [0.95, 0.85, 4.7], lestnitsa: 0, grabli: [0.8, 0.3, 1.8], koleso: [0.5, 0.2, 1], holsty: [4.6, 1.9, 0.3], beryozka: [0.35, 0.35, 4], lyulka: [0.9, 0.9, 2.3], tsaplya: 0, vedro: [0.2, 0.2, 0.3], koromyslo: 0, lopata: 0, pavlin: [0.6, 1.2, 1.6], vorota_otkryty: 0, vorota_zakryty: 0, zherdi: 0, salazki: 0, prorub: 0, lapnik: 0, truba_belaya: 0, holmik: 0, berezki: 0, berezka_a: [0.5, 0.5, 3.1], berezka_b: [0.5, 0.5, 3.1], podpora: [0.9, 1.5, 1.6], fasad: [4, 1.3, 4.6], hleb: 0, kiver: 0, bugorok: 0, sugrob: 0, snezhnaya_baba: [0.6, 0.6, 1.9], gorka: [3, 1, 1.4], sani_pustye: [1.7, 0.8, 0.8], drovni: [1.7, 0.8, 1.2], furgon: [2.4, 1.4, 2] }

// [вещь, x, y, куда повёрнута (градусы против часовой, 0 на восток), рост, выше земли на столько метров]
/** все вещи года: свои и те, что остались от прежних решений зрителя */
export const things = year => [...(THINGS[year] || []), ...left(year), ...(year >= 1843 && year < 1942 ? [['dvor_belyi', ...INN.at, INN.deg]] : [])]
export const THINGS = {
  1800: [
    // первый двор: павлин из усадьбы, ДЕТАЛИ.md, 8
    ['pavlin', 1.6, -5, -52, 0.82], ['bochka', 2.8, -2.8, 2], ['stupa', -7.6, 2.6, 0], ['polennitsa', 3.9, 1, 92], ['koloda', 8.4, 1.2, 40], ['lestnitsa', 0.2, 8.6, -83],
    ['telega', 18.2, -4.4, 96],
    // соседи: большая изба и двор под дранкой
    ['borona', 29.4, 11.5, -107], ['rozvalni', 29.2, 3.6, 24], ['gorshki', 18.5, 14, 90], ['stan', 15.4, 24.6, -20], ['kadki', 17, 31, 60], ['pugalo_gorshok', 39.8, 36.4, 200, 1.2],
    // плотник у лужайки: брёвна, козлы, новый сруб за выгоном
    ['kozly', 8.6, 47, 40], ['brevna', 10.8, 43.4, 64], ['srub', 65, 56.4, 14], ['brevna', 70.6, 61.6, -30], ['kozly', 61.8, 63, 30],
    // изба у колеи, высокая крыша, двор над оврагом
    ['telega', -2.2, 50.4, 38], ['koleso', -14.1, 36.2, 33], ['lestnitsa', -11.7, 47.2, -117], ['kadki', 3.4, 60.4, -20], ['stupa', 7.2, 66.4, -115], ['soha', -28, 56.3, -6],
    ['rozvalni', -13.6, 71.4, 62], ['koryto', -12.6, 61.6, 70],
    // дом священника: троицкая берёзка у ворот
    ['beryozka', -3.4, 80.4, 20, 1.15], ['stan', -0.6, 91.4, 70], ['tachka_trava', 22, 88, 150], ['gorshki', 9.4, 75.2, 0],
    // у развилки: гусиное корыто, бедный двор
    ['koryto', 35, -11.6, -12], ['telega_bez_kolesa', 44.8, -6.6, 62], ['koleso', 40.6, -5, 99], ['kozly', 37.2, -22.8, -20], ['kadki', 49.6, -24.4, 0], ['lestnitsa', 42.5, -31, -66],
    // пасека под яблоней
    ['uli', 55, 12.2, -70], ['uli', 44, 20.6, 190], ['bochka', 46.7, 0.6, 1], ['grabli', 50.4, 13, 8], ['stupa', 53.7, 0, 1],
    // богатый двор и люлька у края пашни
    ['telega', 67.4, -8.4, -40], ['polennitsa', 71.8, 4.9, 139], ['kadki', 78.6, 1.6, 0], ['lyulka', 82.4, -6, 30], ['borona', 84.8, -1.6, 70], ['bochka', 67.2, -32.9, 51],
    ['gorshki', 72.6, -27.8, 0],
    // у пруда: холсты белят, рыбацкий двор, лодка на починке
    ['holsty', 17.4, -43.6, 8], ['vedro_polnoe', 23.2, -45.4, 0], ['seti', -24, -52.4, 4, 1.2], ['vershi', -26.7, -42.7, 13], ['lodka_dnom', 59.8, -58.6, 24], ['koryto', -2.8, -52, 20],
    ['uli', -39, -29.6, 150], ['koloda', 12.6, -21.4, 30], ['soha', -12, -27.7, -118], ['tachka_trava', 26.8, -21.2, 200], ['mostki', -79, -71.0, -90], ['lodka', -75.4, -72.6, -70],
    // кострище на берегу, где стерегут лошадей (nochnoe.js)
    ['golovni', -47.6, -50.6, 20, 0.9],
    // длинная изба на две семьи: берёзка и вторая полоса холста на выгоне
    ['beryozka', -13.8, -15.2, 60], ['zhernova', -28.6, -16.4, 20], ['polennitsa', -20.2, -26.3, 8], ['holsty', -20.6, -1.4, 80],
    // за оврагом
    ['rozvalni', -87.6, -38.4, 30], ['koleso', -80.8, -42.4, -178], ['vershi', -74.4, -50.6, 0], ['soha', -86, -27.4, 110],
    // большая дорога: барин и свинья, ДЕТАЛИ.md, 5; крест, постоялый двор
    ['krest', 77.2, -75, -78], ['kareta', 92.42, -57.5, -110.4], ['svinya', 88.5, -68.3, -100], ['konovyaz', 115.9, -15.6, -105], ['koryto', 113.4, -22.8, 75], ['telega', 119.4, -7, -20],
    ['kadki', 116.4, -32.2, 0], ['telega_bez_kolesa', 99.4, -26, 30],
    // дальний берег: цапля рядом с рыбаком, ДЕТАЛИ.md, 7
    ['tsaplya', 11.4, -118.4, 150, 1.25],
    // холм, церковь, дальние дворы
    ['zhernova', -62.4, 79.6, 20], ['beryozka', -17.6, 90.6, 0, 1.1], ['polennitsa', 14.2, 135.7, -115], ['kadki', -13.6, 153.6, 174], ['telega', 17.6, 167.8, 40], ['stupa', 23.7, 162.4, -96],
    ['borona', -2.4, 161.4, 20], ['kozly', 21.6, 130, 30],
    // лужайка перед усадьбой: садовник отлучился
    ['tachka_trava', -43.4, 173.2, -35, 1.1], ['kadki', -48, 184.6, 20, 1.2], ['kadki', -40.6, 175.4, 75], ['grabli', -46.2, 171.4, 40]
  ],
  1812: [
    // первый двор
    ['bochka', 2.8, -2.8, 2], ['stupa', -7.6, 2.6, 0], ['polennitsa', 3.9, 1, 92], ['koloda', 8.4, 1.2, 40], ['lestnitsa', 0.2, 8.6, -83], ['sani_pustye', 18.4, -5.6, 96], ['sugrob', -10.6, 5.4, 96, 0.9],
    // дети: ледяная горка к пруду, салазки; снежная баба у дальней улицы, ждёт шапку
    ['snezhnaya_baba', 64.4, -4.5, -60, 1], ['gorka', 14.4, -42.2, -100], ['salazki', 11.6, -46.4, 60], ['salazki', 9.8, -12.4, 15],
    // соседи и двор под дранкой
    ['borona', 29.4, 11.5, -107], ['rozvalni', 29.2, 3.6, 24], ['kadki', 17, 31, 60], ['polennitsa', 16.6, 24.4, 70], ['sugrob', 16.4, 7.6, 98, 0.8],
    // плотник: брёвна под снегом, козлы
    ['kozly', 8.6, 47, 40], ['brevna', 10.8, 43.4, 64], ['brevna', 70.6, 61.6, -30], ['srub', 65, 56.4, 14],
    // изба у колеи и дворы над оврагом
    ['drovni', -2.2, 50.4, 38], ['koleso', -14.1, 36.2, 33], ['lestnitsa', -11.7, 47.2, -117], ['kadki', 3.4, 60.4, -20], ['stupa', 7.2, 66.4, -115], ['soha', -28, 56.3, -6], ['rozvalni', -13.6, 71.4, 62], ['koryto', -12.6, 61.6, 70],
    ['sugrob', -20.4, 60.2, 20, 0.9], ['sani_pustye', 22, 88, 150],
    // у развилки, бедный двор
    ['telega_bez_kolesa', 44.8, -6.6, 62], ['koleso', 40.6, -5, 99], ['kozly', 37.2, -22.8, -20], ['kadki', 49.6, -24.4, 0], ['lestnitsa', 42.5, -31, -66], ['polennitsa', 51.4, -30.6, 78], ['sugrob', 27.6, -9.4, -58, 0.8],
    // богатый двор: своих дров на две зимы
    ['drovni', 85.4, -5.6, 62], ['polennitsa', 71.8, 4.9, 139], ['kadki', 78.6, 1.6, 0], ['borona', 77.6, -5.4, 70], ['bochka', 67.2, -32.9, 51], ['bochka', 46.7, 0.6, 1], ['sugrob', 84.6, 6.6, 62, 1.1],
    // въезд с большой дороги: околица от двора до двора, жердяные ворота ставит plennye.js
    ['zherdi', 80, -14.75, 6], ['zherdi', 80, -27.3, 174],
    // у пруда: прорубь, лодка до весны вверх дном, рыбацкий двор
    ['prorub', 0.6, -61.4, 78], ['lodka_dnom', 59.8, -58.6, 24], ['seti', -24, -52.4, 4, 1.2], ['vershi', -26.7, -42.7, 13], ['koryto', -2.8, -52, 20], ['koloda', 12.6, -21.4, 30], ['soha', -12, -27.7, -118], ['polennitsa', -20.2, -26.3, 8],
    ['zhernova', -28.6, -16.4, 20], ['sugrob', -34.6, -21, 84], ['sugrob', 32.4, -31.4, -48, 0.9],
    // за оврагом
    ['rozvalni', -87.6, -38.4, 30], ['koleso', -80.8, -42.4, -178], ['vershi', -74.4, -50.6, 0], ['soha', -86, -27.4, 110],
    // большая дорога: крест, разбитый французский фургон, постоялый двор
    ['krest', 77.2, -75, -78], ['furgon', 93.6, -80.8, -152], ['konovyaz', 115.9, -15.6, -105], ['koryto', 113.4, -22.8, 75], ['sani_pustye', 119.8, -6.4, -20], ['kadki', 116.4, -32.2, 0], ['versta', 94.4, -44.6, 10], ['sugrob', 126.6, 6.4, 76, 1.2],
    // холм, церковь, дальние дворы
    ['zhernova', -62.4, 79.6, 20], ['polennitsa', 14.2, 135.7, -115], ['kadki', -13.6, 153.6, 174], ['drovni', 17.6, 167.8, 40], ['stupa', 23.7, 162.4, -96], ['borona', -2.4, 161.4, 20], ['kozly', 21.6, 130, 30], ['sugrob', -14.6, 98.6, 30, 1.2],
    ['kadki', -48, 184.6, 20, 1.2], ['lopata', -46.2, 176.4, 40], ['sugrob', -50.6, 178.2, -35, 1.1]
  ],
  // всё, что касается самой парадной стороны (забор, берёзки, подпорки, гнильё, изба из одного фасада), расставляет parad.js
  1837: [
    // белили до последнего дня: лестница у стены, кадки с известью; воз свежих берёзок у ворот и ещё одна куча на обочине
    ['lestnitsa', 23.3, 5.9, 5], ['kadki', 21.4, 3.2, 40], ['telega', 73.6, -23.4, 24], ['berezki', 73.4, -23.4, 24, 0.8, 1.02], ['berezki', 27.4, -12.1, -28, 0.95], ['berezki', 101.2, -14.4, 70, 1], ['lestnitsa', 33.5, -9.4, 100], ['kadki', 37.4, -10.6, 0],
    // первый двор
    ['kolodec_dvor', 66, -4, 22.9],
    ['bochka', 2.8, -2.8, 2], ['stupa', -7.6, 2.6, 0], ['polennitsa', 3.9, 1, 92], ['koloda', 8.4, 1.2, 40], ['malvy', 4.7, -3.6, 2, 1.25], ['stol', -8.2, 8.4, 20], ['grabli', -5.2, 11.8, 3],
    // соседи, плотник, изба у колеи
    ['borona', 29.4, 11.5, -107], ['rozvalni', 29.2, 3.6, 24], ['stan', 27.4, 22, 60], ['kozly', 8.6, 47, 40], ['brevna', 10.8, 43.4, 64], ['srub', 65, 56.4, 14], ['brevna', 70.6, 61.6, -30],
    ['telega_bez_kolesa', -17.4, 50.6, 38], ['koleso', -14.1, 36.2, 33], ['soha', -28, 56.3, -6], ['koryto', -12.6, 61.6, 70], ['uli', 2, 73.4, 25], ['tykvy', 12.6, 57.6, 0], ['tachka', -2.6, 25.4, 164], ['tykvy', -4.4, 31.6, 30],
    // у развилки и за пригорком
    ['telega_bez_kolesa', 39.6, 5.6, 62], ['koleso', 44.6, 3.4, 99], ['kozly', 37.2, -22.8, -20], ['podsolnuhi', 28, -8.2, 190], ['stupa', 53.7, 0, 1], ['uli', 44, 20.6, 190], ['polennitsa', 71.8, 6.2, 139], ['kadki', 78.6, 1.6, 0], ['bochka', 67.2, -32.9, 51],
    // огород посреди деревни
    ['pugalo', 37.4, 42.6, 200, 1.2], ['tykvy', 31.4, 36.2, 0],
    // у пруда
    ['seti', -24, -52.4, 4, 1.2], ['vershi', -26.7, -42.7, 13], ['lodka_dnom', 59.8, -58.6, 24], ['koryto', -2.8, -52, 20], ['koloda', 12.6, -21.4, 30], ['soha', -12, -27.7, -118], ['podsolnuhi', 1.4, -19.4, 200], ['mostki', -79, -71.0, -90], ['lodka', -75.4, -72.6, -70],
    ['zhernova', -28.6, -16.4, 20], ['polennitsa', -20.2, -26.3, 8], ['uli', -39, -29.6, 150], ['holsty', -20.6, -1.4, 80],
    // за оврагом
    ['rozvalni', -87.6, -38.4, 30], ['koleso', -80.8, -42.4, -178], ['vershi', -74.4, -50.6, 0], ['tykvy', -84.6, -30, 0],
    // большая дорога: крест, верста, постоялый двор, кузница
    ['krest', 77.2, -75, -78], ['versta', 92.1, -45, 10], ['konovyaz', 115.9, -15.6, -105], ['koryto', 113.4, -22.8, 75], ['telega', 119.4, -7, -20], ['kadki', 116.4, -32.2, 0], ['stanok_kuznechny', 109.8, -41, -20], ['koleso', 112.9, -48, -108],
    // холм, дальние дворы, лужайка перед усадьбой
    ['zhernova', -62.4, 79.6, 20], ['polennitsa', 14.2, 135.7, -115], ['kadki', -13.6, 153.6, 174], ['telega', 17.6, 167.8, 40], ['stupa', 23.7, 162.4, -96], ['borona', -2.4, 161.4, 20], ['kozly', 21.6, 130, 30],
    ['stol', -53.4, 172.2, -20, 1.12], ['kadki', -48, 184.6, 20, 1.2], ['tachka_trava', -38.4, 170.2, -35, 1.1], ['suslon', -57.4, 20.6, 0], ['suslon', -52.2, 20.2, 50], ['suslon', -58.2, 25, 100]
  ],
  1861: [
    // сад у оврага: ульи между рядами, лестница, шалаш сторожа, кадка и лопата с посадки
    ['uli', -61.8, 6, 200], ['uli', -57.6, -7.6, 160], ['uli', -69.8, 14.4, 150], ['lestnitsa', -55.4, 7.0, 100], ['shalash', -65.6, -10.2, 14], ['bochka', -61, -8, 30], ['tachka', -49, 14.6, 200],
    // первый двор
    ['kolodec_dvor', 66, -4, 22.9],
    ['bochka', 2.8, -2.8, 2], ['stupa', -7.6, 2.6, 0], ['polennitsa', 3.9, 1, 92], ['koloda', 8.4, 1.2, 40], ['stol_v_mae', -8.2, 8.4, 20], ['telega', 18.2, -4.4, 96],
    // соседи; плотник рубит сруб на продажу
    ['borona', 29.4, 11.5, -107], ['rozvalni', 29.2, 3.6, 24], ['stan', 27.4, 22, 60], ['kozly', 8.6, 47, 40], ['brevna', 10.8, 43.4, 64], ['srub', 65, 56.4, 14], ['brevna', 70.6, 61.6, -30], ['kozly', 61.8, 63, 30],
    ['koleso', -14.1, 36.2, 33], ['soha', -28, 56.3, -6], ['koryto', -12.6, 61.6, 70], ['uli', 2, 73.4, 25], ['tachka_trava', -2.6, 25.4, 164],
    // пустое место солдатки, двор вымер в холеру: остались ступа и колесо в траве
    ['stupa', 7.2, 66.4, -115], ['koleso', 11.4, 61, 20],
    // у развилки и за пригорком
    ['telega_bez_kolesa', 39.6, 5.6, 62], ['koleso', 44.6, 3.4, 99], ['kozly', 37.2, -22.8, -20], ['uli', 44, 20.6, 190], ['polennitsa', 71.8, 6.2, 139], ['kadki', 78.6, 1.6, 0], ['bochka', 67.2, -32.9, 51], ['telega', 67.4, -8.4, -40], ['borona', 84.8, -1.6, 70],
    ['pugalo', 37.4, 42.6, 200, 1.2],
    // у пруда: май, холсты белят на траве
    ['holsty', 17.4, -43.6, 8], ['holsty', -20.6, -1.4, 80], ['vedro_polnoe', 23.2, -45.4, 0], ['seti', -24, -52.4, 4, 1.2], ['vershi', -26.7, -42.7, 13], ['lodka_dnom', 59.8, -58.6, 24], ['koryto', -2.8, -52, 20], ['koloda', 12.6, -21.4, 30], ['soha', -12, -27.7, -118],
    ['mostki', -79, -71.0, -90], ['lodka', -75.4, -72.6, -70], ['polennitsa', -20.2, -26.3, 8], ['uli', -39, -29.6, 150],
    // за оврагом
    ['rozvalni', -87.6, -38.4, 30], ['koleso', -80.8, -42.4, -178], ['vershi', -74.4, -50.6, 0], ['soha', -86, -27.4, 110],
    // большая дорога: крест, верста, постоялый двор, кузница
    ['krest', 77.2, -75, -78], ['versta', 91.3, -45, 10], ['konovyaz', 115.9, -15.6, -105], ['koryto', 113.4, -22.8, 75], ['telega', 119.4, -7, -20], ['kadki', 116.4, -32.2, 0], ['stanok_kuznechny', 109.8, -41, -20], ['koleso', 112.9, -48, -108],
    // холм, дальние дворы, лужайка перед усадьбой: стол вынесли, гостей нет
    ['zhernova', -62.4, 79.6, 20], ['polennitsa', 14.2, 135.7, -115], ['kadki', -13.6, 153.6, 174], ['telega', 17.6, 167.8, 40], ['stupa', 23.7, 162.4, -96], ['borona', -2.4, 161.4, 20], ['kozly', 21.6, 130, 30], ['stol_v_mae', -53.4, 172.2, -20, 1.12], ['tachka_trava', -38.4, 170.2, -35, 1.1]
  ],
  1873: [
    // сад у оврага: ульи, лестница, шалаш, свежая посадка с лопатой
    ['uli', -61.8, 6, 200], ['uli', -57.6, -7.6, 160], ['uli', -69.8, 14.4, 150], ['lestnitsa', -55.4, 7.0, 100], ['shalash', -65.6, -10.2, 14], ['bochka', -61, -8, 30],
    // первый двор
    ['kolodec_dvor', 66, -4, 22.9],
    ['bochka', 2.8, -2.8, 2], ['stupa', -7.6, 2.6, 0], ['polennitsa', 3.9, 1, 92], ['koloda', 8.4, 1.2, 40], ['stol_v_mae', -8.2, 8.4, 20], ['telega', 18.2, -4.4, 96],
    // соседи; у новой избы напротив остались брёвна и щепа
    ['borona', 29.4, 11.5, -107], ['stan', 28.6, 21.4, 60], ['kozly', 8.6, 47, 40], ['brevna', 8.8, 51.4, 24], ['kozly', 61.8, 63, 30],
    ['koleso', -14.1, 36.2, 33], ['soha', -28, 56.3, -6], ['koryto', -12.6, 61.6, 70], ['uli', 2, 73.4, 25], ['tachka_trava', -2.6, 25.4, 164],
    // у развилки и за пригорком: телега без колеса так и стоит с двенадцатого года, возить больше нечего
    ['telega_bez_kolesa', 39.6, 5.6, 62], ['kozly', 37.2, -22.8, -20], ['uli', 44, 20.6, 190], ['polennitsa', 71.8, 6.2, 139], ['kadki', 78.6, 1.6, 0], ['telega', 67.4, -8.4, -40], ['borona', 84.8, -1.6, 70],
    ['pugalo', 37.4, 42.6, 200, 1.2],
    // у пруда
    ['holsty', 17.4, -43.6, 8], ['holsty', -20.6, -1.4, 80], ['vedro_polnoe', 23.2, -45.4, 0], ['seti', -24, -52.4, 4, 1.2], ['vershi', -26.7, -42.7, 13], ['lodka_dnom', 59.8, -58.6, 24], ['koryto', -2.8, -52, 20], ['koloda', 12.6, -21.4, 30], ['soha', -12, -27.7, -118],
    ['mostki', -79, -71.0, -90], ['lodka', -75.4, -72.6, -70], ['polennitsa', -20.2, -26.3, 8],
    // за оврагом
    ['rozvalni', -87.6, -38.4, 30], ['vershi', -74.4, -50.6, 0], ['soha', -86, -27.4, 110],
    // большая дорога: у постоялого двора пусто, коновязь и ни одной телеги
    ['krest', 77.2, -75, -78], ['versta', 91.3, -45, 10], ['konovyaz', 115.9, -15.6, -105], ['koryto', 113.4, -22.8, 75], ['kadki', 116.4, -32.2, 0], ['stanok_kuznechny', 109.8, -41, -20], ['koleso', 112.9, -48, -108],
    // холм и дальние дворы
    ['zhernova', -62.4, 79.6, 20], ['polennitsa', 14.2, 135.7, -115], ['kadki', -13.6, 153.6, 174], ['telega', 17.6, 167.8, 40], ['stupa', 23.7, 162.4, -96], ['borona', -2.4, 161.4, 20], ['kozly', 21.6, 130, 30]
  ],
  1886: [
    // барский сад у оврага доживает: шалаш, пустые ульи
    ['uli', -61.8, 6, 200], ['uli', -57.6, -7.6, 160], ['shalash', -65.6, -10.2, 14], ['lestnitsa', -55.4, 7.0, 100], ['bochka', -61, -8, 30],
    // первый двор: дров к зиме две поленницы
    ['kolodec_dvor', 66, -4, 22.9],
    ['bochka', 2.8, -2.8, 2], ['stupa', -7.6, 2.6, 0], ['polennitsa', 3.9, 1, 92], ['koloda', 8.4, 1.2, 40], ['stol', -8.2, 8.4, 20], ['telega', 18.2, -4.4, 96],
    // соседи: у каждого к зиме своё
    ['borona', 29.4, 11.5, -107], ['kozly', 8.6, 47, 40], ['brevna', 8.8, 51.4, 24], ['kozly', 61.8, 63, 30],
    ['koleso', -14.1, 36.2, 33], ['soha', -28, 56.3, -6], ['kadki', -12.6, 61.6, 70], ['tachka_trava', -2.6, 25.4, 164], ['gorshki', 17.4, 22.6, 0], ['luk', 18.5, 24.9, -112],
    ['kozly', 37.2, -22.8, -20], ['polennitsa', 71.8, 6.2, 139], ['kadki', 78.6, 1.6, 0], ['borona', 84.8, -1.6, 70],
    // у пруда
    ['holsty', 17.4, -43.6, 8], ['seti', -24, -52.4, 4, 1.2], ['vershi', -26.7, -42.7, 13], ['lodka_dnom', 59.8, -58.6, 24], ['koryto', -2.8, -52, 20], ['koloda', 12.6, -21.4, 30], ['soha', -12, -27.7, -118],
    ['mostki', -79, -71.0, -90], ['lodka_dnom', -75.4, -68.6, -70], ['polennitsa', -20.2, -26.3, 8],
    // за оврагом
    ['rozvalni', -87.6, -38.4, 30], ['vershi', -74.4, -50.6, 0],
    // большая дорога
    ['krest', 77.2, -75, -78], ['versta', 91.3, -45, 10], ['konovyaz', 115.9, -15.6, -105], ['koryto', 113.4, -22.8, 75], ['kadki', 116.4, -32.2, 0], ['stanok_kuznechny', 109.8, -41, -20], ['koleso', 112.9, -48, -108],
    // холм и дальние дворы
    ['zhernova', -62.4, 79.6, 20], ['polennitsa', 14.2, 135.7, -115], ['kadki', -13.6, 153.6, 174], ['telega', 17.6, 167.8, 40], ['stupa', 23.7, 162.4, -96], ['kozly', 21.6, 130, 30]
  ],
  1898: [
    ...NAILED.map(([name, x, y, h]) => [name, x, y, -34, 1, h]),      // изба уехавших в Сибирь
    ['kolodec_dvor', 66, -4, 22.9],      // колодец крайнего двора собран вместе с домами, это его мазки (Over в prep/veshchi.py)
    // первый двор, Жердевы: запасливый хозяин
    ['malvy', 4.7, -3.6, 2, 1.25], ['bochka', 3.1, -3.7, 2], ['polennitsa', 6.4, 0.6, 92], ['koloda', 8.9, 2.6, 40], ['lestnitsa', 7.2, 12.3, -90], ['kadki', 2.2, 6.6, 30, 1.15],
    ['grabli', -5.2, 11.8, 3], ['stol', -8.2, 8.4, 20], ['telega', 20.9, -4.9, 152], ['rozvalni', -14.2, -7.2, 6],
    // старый дуб: качели на суку
    ['kacheli', -15.5, 19.5, 128],
    // соседи и двор под дранкой
    ['podsolnuhi', 21.4, 0.4, 215], ['soha', 28.6, 11.8, -107], ['golubyatnya', 15.8, 25.5, -90], ['gorshki', 17.4, 22.6, 0], ['luk', 18.5, 24.9, -112], ['kadki', 27.4, 22, 60],
    // к4: тачка с огорода
    ['tachka', 4.6, 22.6, 164], ['borona', 2.8, 32, 69],
    // плотник: сруб на продажу, брёвна, козлы
    ['srub', 20, 57.9, 18], ['brevna', 25.6, 62.4, -24], ['kozly', 13, 51.8, 40],
    // изба у колеи и высокая крыша
    ['stupa', -6.5, 42.8, 63], ['koleso', -4.5, 49.4, 63], ['gorshki', 4.4, 58.2, 0], ['tykvy', 12.6, 57.6, 0],
    // над оврагом и дом священника
    ['koryto', -12.6, 61.6, 70], ['uli', 2, 73.4, 25], ['malvy', 2.2, 87, -97], ['stol', -1.6, 86.4, 80],
    // у развилки, бедный двор и изба на подпорках
    ['borona', 44.7, -0, 8], ['podsolnuhi', 28, -8.2, 190], ['koleso', 45.5, -31.2, 24], ['kadki', 53.6, -27, 0], ['lestnitsa', 66.9, -39.2, 180], ['stupa', 65.9, -26.5, 141],
    // богатый двор: возит чужой груз
    ['telega', 54.6, 3.4, -70], ['koryto', 64.4, -6.6, -28], ['polennitsa', 71.8, 6.2, 139], ['kozly', 80.6, -2.6, 30],
    // дом фельдшера: чай под деревом
    ['malvy', 90.5, -8.4, -142], ['stol', 88, -22.4, 30],
    // огород посреди деревни
    ['pugalo', 37.4, 42.6, 200, 1.2], ['tykvy', 31.4, 36.2, 0],
    // задворки, двор с бельём, пасека, конопляник
    ['kozly', 69.6, 16.4, 20], ['luk', 78.3, 20.2, 17], ['stan', 51.4, 58, -38], ['bochka', 43.5, 56.5, 142], ['telega_bez_kolesa', 63, 36.6, 70], ['uli', 98.2, 55, -60],
    ['uli', 101.4, 63, -90], ['polennitsa', 75.6, 56, -1], ['gorshki', 50.6, 71.2, 0], ['soha', 81.7, 86, 33], ['podsolnuhi', 60, 92.6, 200],
    // у пруда: рыбак, баня
    ['seti', -24, -52.4, 4, 1.2], ['vershi', -26.7, -42.7, 13], ['lodka_dnom', 58.6, -59.6, 24], ['polennitsa', 17.2, -54.1, 29], ['kadki', 21.6, -49.6, 0], ['vershi', 61.2, -58, 40],
    ['podsolnuhi', 1.4, -19.4, 200], ['stupa', 27, -42.1, -123], ['yabloki', 62.6, -48.6, 20], ['mostki', -79, -71.0, -90], ['lodka', -75.4, -72.6, -70],
    // сад за оврагом и сторож
    ['shalash', -65.6, -10.2, 14], ['yabloki', -58, -8.6, 40], ['lestnitsa', -55.8, -6.3, -90],
    // за оврагом
    ['golubyatnya', -77, -9.4, 190], ['tykvy', -84.6, 8.6, 0], ['koleso', -77.2, -47.6, 2], ['vershi', -88.4, -51, 0], ['tachka', -101.2, -6, 20], ['telega', -112.6, -34.8, 24],
    ['polennitsa', -114.9, -49.4, 60], ['rozvalni', -121, 10.8, 24], ['luk', -121.9, 16.7, 24], ['kozly', -147.4, -10.6, 0], ['borona', -135.4, 45.6, 50], ['soha', -164.4, 80.3, 41],
    // большая дорога: крест, сломанная телега, постоялый двор, кузница
    ['krest', 77.2, -75, -78], ['telega_bez_kolesa', 86.8, -89.6, 66], ['konovyaz', 115.9, -15.6, -105], ['koryto', 120.4, -8.4, 165], ['stanok_kuznechny', 109.8, -41, -20], ['koleso', 112.9, -48, -108],
    // лужайка перед усадьбой: чай остыл
    ['stol', -53.4, 172.2, -20, 1.12], ['kadki', -48, 184.6, 20, 1.2], ['grabli', -46.4, 171, 60],
    // холм и поле
    ['zhernova', -62.4, 79.6, 20], ['tachka', -84.6, 103.8, -30],
    // гнездо аистов, художник, красный зонтик: ДЕТАЛИ.md, 3, 10, 12
    ['gnezdo', 1.7, -0.45, -60, 1.25, 6.75], ['molbert', 8.1, -121.4, 0], ['zontik', 110.7, -45.3, -18], ['suslon', -57.4, 20.6, 0], ['suslon', -52.2, 20.2, 50], ['suslon', -58.2, 25, 100],
    ['suslon', 154, -28, 0], ['suslon', 155.2, -19, 37], ['suslon', 156.4, -10, 74], ['suslon', 163, -27.2, 111], ['suslon', 164.2, -18.2, 148], ['suslon', 165.4, -9.2, 185],
    ['suslon', 172, -26.4, 222], ['suslon', 173.2, -17.4, 259], ['suslon', 174.4, -8.4, 296], ['suslon', 181, -25.6, 333], ['suslon', 182.2, -16.6, 370], ['suslon', 183.4, -7.6, 407],
    // под усадьбой и дальние дворы
    ['polennitsa', 13.6, 135.1, -115], ['podsolnuhi', 10.6, 131, 200], ['kadki', -13.8, 153.8, 174], ['telega', 17.6, 167.8, 40], ['gorshki', 19.8, 152.6, 0], ['malvy', -29.5, 128.7, 11],
    ['podsolnuhi', 78, -119, 150], ['luk', 82.4, -126.5, -103], ['kozly', 30, -134, 0], ['rozvalni', 146.2, 59, 20], ['tykvy', 150.6, 38.6, 0]
  ]
}

/** где стоит вещь: место, повороты по уклону, матрица */
function stand (land, box, [name, x, y, deg = 0, size = 1, up = 0]) {
  const a = deg * Math.PI / 180; const c = Math.cos(a); const s = Math.sin(a); const at = (u, v) => land.height(x + (u * c - v * s) * size, -(y + (u * s + v * c) * size)); const [[x0, y0], [x1, y1]] = box; const m = new T.Matrix4(); let h; let rx = 0; let ry = 0
  // звено забора стоит отвесно и концами сходится с соседями: по уклону не наклоняем, а сдвигаем доски вверх и вниз
  if (name === 'zabor') { const l = at(-0.956, 0); const r = at(0.956, 0); m.set(1, 0, 0, 0, (r - l) / 1.913 / size, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1).premultiply(new T.Matrix4().makeRotationY(a)).scale(V(size, 1, 1)).setPosition(x, (l + r) / 2 - 0.02, -y); return { name, x, y, a, size, m, h: (l + r) / 2 } }
  if (WALL.test(name)) h = 0; else if (AFLOAT.test(name)) h = land.water; else if (PLUMB.test(name) || DRAPE.test(name)) h = at(0, 0) - 0.02; else {
    const u = Math.min(1.6, x1, -x0) * 0.8 || 0.4; const v = Math.min(1.6, y1, -y0) * 0.8 || 0.4; const f = at(u, 0); const b = at(-u, 0); const l = at(0, v); const r = at(0, -v); h = (f + b + l + r) / 4; ry = Math.atan2(f - b, 2 * u * size); rx = Math.atan2(l - r, 2 * v * size)
  }
  // оси вещи в браузере: x вперёд, y вверх, z вправо
  m.makeRotationY(a).multiply(new T.Matrix4().makeRotationZ(ry)).multiply(new T.Matrix4().makeRotationX(-rx)).scale(V(size, size, size)).setPosition(x, h + up, -y); return { name, x, y, a, size, m, h: h + up }
}

/** объём вещи для камеры и для проверки дорожек, такой же записью, как у построек */
function bulk (box, o) {
  let q = BULK[o.name.replace('_gorshok', '')]; if (q === 0) return null; let cx = 0; let cy = 0; if (!q) { const [[x0, y0], [x1, y1, z1]] = box; q = [(x1 - x0) / 2 * 0.92, (y1 - y0) / 2 * 0.9, z1]; cx = (x0 + x1) / 2; cy = (y0 + y1) / 2 }
  const c = Math.cos(o.a) * o.size; const s = Math.sin(o.a) * o.size; return ['вещь', o.x + cx * c - cy * s, o.y + cx * s + cy * c, o.h, o.h + q[2] * o.size, q[0] * o.size, q[1] * o.size, o.a]
}

/** расставить: где что стоит, какие объёмы мешают пройти. Трава под вещами ложится */
export function lay (pk, land, list) {
  const K = pk.head.veshchi; const all = list.map(q => { if (!K[q[0]]) throw new Error('нет вещи ' + q[0]); return stand(land, K[q[0]].box, q) }); const boxes = all.map(o => bulk(K[o.name].box, o)).filter(Boolean)
  const spots = []; all.forEach(o => {
    if (AFLOAT.test(o.name) || CLEAN.test(o.name)) return; const b = bulk(K[o.name].box, o) || (o.name === 'kacheli' ? [0, o.x + 2.55 * Math.cos(o.a), o.y + 2.55 * Math.sin(o.a), 0, 0, 0.7, 1.1, o.a] : o.name === 'zontik' ? [0, o.x, o.y, 0, 0, 2, 1.4, o.a] : null); if (!b) return
    const green = GREEN.test(o.name); land.trample(b[1], b[2], b[5] + 0.1, b[6] + 0.1, o.a, green ? 0.45 : 0); spots.push([b[1], b[2], b[5] + 0.5, b[6] + 0.5, o.a, green ? 0.35 : 0.72])
  }); return { all, boxes, spots }
}

// материал 5: белое, но не побелка, её дождь не смывает (pobelka.js): кора берёзок
/** склеить соседние вещи в сетки того же вида, что у построек: точки, волокна, краски и три списка граней */
export function * glue (pk, all, land) {
  const K = pk.head.veshchi; const cells = new Map(); for (const o of all) { const k = Math.floor(o.x / OIL) + ',' + Math.floor(o.y / OIL); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(o) }
  for (const list of cells.values()) {
    const lo = V(1e9, 1e9, 1e9); const hi = V(-1e9, -1e9, -1e9); const p = V(0, 0, 0); const parts = list.map(o => {
      const I = K[o.name]; const soft = DRAPE.test(o.name); const P = pk.arr(o.name + '.p'); const n = P.length / 4; const W = new Float32Array(n * 3); for (let i = 0; i < n; i++) { p.set(P[i * 4], P[i * 4 + 1], P[i * 4 + 2]).multiplyScalar(I.half / 32767).applyMatrix4(o.m); if (soft) p.y += land.height(p.x, p.z) - o.h; lo.min(p); hi.max(p); p.toArray(W, i * 3) } return { o, I, P, n, W }
    })
    const mid = lo.clone().add(hi).multiplyScalar(0.5); const half = Math.max(hi.x - lo.x, hi.y - lo.y, hi.z - lo.z) / 2; const N = parts.reduce((a, q) => a + q.n, 0); const pos = new Int16Array(N * 4); const nor = new Int8Array(N * 4); const col = new Uint8Array(N * 4); const uv = new Int16Array(N * 2); const steps = [[], [], []]; let from = 0; const r = new T.Matrix3()
    for (const { o, I, P, n, W } of parts) {
      r.getNormalMatrix(o.m); const bark = /^berez/.test(o.name); const A = pk.arr(o.name + '.n'); for (let i = 0; i < n; i++) { const k = (from + i) * 4; for (let j = 0; j < 3; j++) pos[k + j] = Math.round((W[i * 3 + j] - mid.getComponent(j)) / half * 32767); pos[k + 3] = bark && P[i * 4 + 3] < 500 ? 5000 : P[i * 4 + 3]; p.set(A[i * 4], A[i * 4 + 1], A[i * 4 + 2]).applyMatrix3(r).normalize(); nor[k] = p.x * 127; nor[k + 1] = p.y * 127; nor[k + 2] = p.z * 127 }
      col.set(pk.arr(o.name + '.c'), from * 4); uv.set(pk.arr(o.name + '.u'), from * 2); const X = pk.arr(o.name + '.i'); let at = 0; I.n.forEach((c, l) => { for (let i = at; i < at + c * 3; i++) steps[l].push(X[i] + from); at += c * 3 }); from += n
    }
    const g = new T.BufferGeometry(); const put = (k, a, c, norm) => g.setAttribute(k, new T.BufferAttribute(a, c, norm)); put('position', pos, 4, true); put('aN', nor, 4, true); put('aC', col, 4, true); put('aU', uv, 2, false); const idx = steps.flat(); g.setIndex(new T.BufferAttribute(N > 65535 ? new Uint32Array(idx) : new Uint16Array(idx), 1)); g.boundingSphere = new T.Sphere(V(0, 0, 0), 1.74)
    yield { g, at: [0, 0, 0], solid: { mid: mid.toArray(), half, n: steps.map(q => q.length / 3) } }
  }
}
