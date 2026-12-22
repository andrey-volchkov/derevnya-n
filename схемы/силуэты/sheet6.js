const {chromium}=require('playwright');const fs=require('fs');const {P}=require('./cells6.js');
const FD='file:///tmp/lyudi/fonts/fontsource-';
const css=['pt-sans-5.3.1/package/400.css','pt-sans-5.3.1/package/700.css','pt-serif-5.3.1/package/700.css'].map(p=>`<link rel="stylesheet" href="${FD}${p}">`).join('');
const C={Ж:'#c07a00',Б:'#8c2f2a',М:'#2a6a9e'},T={Ж:'#f8ecd2',Б:'#f4dfdb',М:'#dde9f2'},N={Ж:'#e6d3a9',Б:'#e3c3bd',М:'#bcd0df'},Q={Ж:'#c3ab74',Б:'#bf938c',М:'#86a7c0'},K={Ж:'#8a5600',Б:'#8c2f2a',М:'#235a87'};
const F={Ж:'Жердевы',Б:'Бровины',М:'Маврины'};
const S=[
[1914,'М','Дуня уходит на войну','Одна женщина среди новобранцев, она едет лечить раненых'],
[1919,'Ж','Мать показывает на соседа','Белые бьют Семёна, он молчит. Мать от страха показывает на Никиту. Погибнут оба'],
[1926,'Ж','Стол из забора','Дети Семёна и Никиты женятся. Одна вдова подвигает другой хлеб'],
[1930,'Ж','Младенец в дыре забора','Половину семьи увозят в ссылку. Ваню успевают отдать дяде Матвею'],
[1933,'Б','Сад цветёт, а есть нечего','Голод. Маленькая Даша Бровина не доживёт до яблок'],
[1938,'М','Машина едет мимо','Муж Дуни ждёт ареста. Но увозят Илью: на него показал Матвей, чтобы спасти Ваню'],
[1942,'М','Трое уходят оврагом','Каратели жгут деревню. Нюра уводит с фонарём Ваню и Веру'],
[1943,'Б','Уцелела одна яблоня','Лёша Бровин идёт с колонной мимо дома. Остановиться ему нельзя'],
[1950,'Ж','Мать находит сына','Узнаёт Ваню по свисту. Поднимает палец к небу и видит в дубе серебро']];
const nb=t=>t.replace(/(^|[\s(])([А-Яа-яЁё]{1,2})\s/g,'$1$2\u00a0').replace(/([\s\u00a0])([А-Яа-яЁё]{1,2})\s/g,'$1$2\u00a0');
const cell=([y,k,h,t])=>`<div class="c"><svg viewBox="0 0 360 300" style="background:${T[k]}">${P[y](C[k],T[k],N[k],Q[k])}</svg><u style="color:${K[k]}"><b>${y}</b> ${y===1950?'все три семьи':F[k]}</u><h3>${nb(h)}</h3><p>${nb(t)}</p></div>`;
const html=`<!doctype html><html lang="ru"><meta charset="utf-8">${css}<style>
*{box-sizing:border-box;margin:0}
body{width:1240px;background:#fbfaf6;color:#23211c;font:400 25px/1.27 "PT Sans",sans-serif;padding:54px 44px 56px}
h1{font:700 60px/1.08 "PT Serif",serif;letter-spacing:-.01em}
.sub{font-size:28px;color:#5a564b;margin-top:14px}
.g{display:grid;grid-template-columns:repeat(3,1fr);column-gap:26px;row-gap:40px;margin-top:30px}
.c svg{width:100%;display:block;border-radius:16px}
.c u{display:flex;align-items:baseline;gap:10px;text-decoration:none;font-weight:700;font-size:21px;line-height:1;margin-top:16px}
.c u b{font:700 32px/1 "PT Serif",serif}
h3{font-size:28px;line-height:1.12;margin-top:8px}
.c p{margin-top:6px;text-wrap:pretty;font-size:24.5px}
</style><h1>С 1914 по 1950 год</h1>
<p class="sub">Девять остановок, у каждой одна главная сцена.</p>
<div class="g">${S.map(cell).join('')}</div></html>`;
(async()=>{const b=await chromium.launch();const pg=await b.newPage({viewport:{width:1240,height:1200},deviceScaleFactor:+(process.argv[2]||1)});
fs.writeFileSync('/tmp/lyudi8/sheet.html',html);await pg.goto('file:///tmp/lyudi8/sheet.html');await pg.evaluate(()=>document.fonts.ready);
await pg.screenshot({path:'/tmp/lyudi8/sheet.png',fullPage:true});
console.log(await pg.evaluate(()=>[document.documentElement.scrollWidth,document.documentElement.scrollHeight,document.fonts.check('25px "PT Sans"','Ж'),document.fonts.check('700 40px "PT Serif"','Ж')].join(' ')),'тире',(html.match(/[—→]/g)||[]).length);await b.close()})();
