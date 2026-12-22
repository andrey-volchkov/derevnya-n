const {chromium}=require('playwright');const fs=require('fs');const {P}=require('./cells.js');
const FD='file:///home/user/work/fonts/fontsource-';
const css=['pt-sans-5.3.1/package/400.css','pt-sans-5.3.1/package/700.css','pt-serif-5.3.1/package/700.css'].map(p=>`<link rel="stylesheet" href="${FD}${p}">`).join('');
const X={м:['#2a6a9e','#dde9f2','#bcd0df','#86a7c0','#235a87'],к:['#8c2f2a','#f4dfdb','#e3c3bd','#cfa8a2','#8c2f2a'],ж:['#c07a00','#f8ecd2','#e6d3a9','#c3ab74','#8a5600'],с:['#a8661a','#c3d0d8','#d9d2c0','#8b9ca8','#4a5f6d']};
const R=[
[1800,'м','Где копать колодец','Мельницу и мост барин вычеркнул',
 ['a1','Посреди деревни','1848: из него расходится холера. 1943: Нюра ночью идёт к нему через сгоревшую деревню'],
 ['a2','У оврага, возле хаты Мавриных','1848: кричат, что Арина отравила воду, колодец заколачивают. 1943: из него пьют дети']],
[1825,'к','Где гулять по вечерам','Барин смотрит в подзорную трубу',
 ['b1','На лугу, у всех на виду','1943: там, где водили хороводы, братская могила'],
 ['b2','В овраге, куда труба не достаёт','1942: туда же Нюра уводит детей от карателей']],
[1837,'ж','Где держать хлеб на чёрный день','Недавно был неурожай',
 ['c1','Один общий амбар','1849: кормит всю деревню. 1933: хлеб в нём под замком, а люди голодают у стены'],
 ['c2','Каждый прячет у себя','1849: бедные ходят с сумой. 1933: хлеб ищут щупами под дубом, а серебро над головой']],
[1849,'с','Как найти дорогу в метель','Зимой на дороге замерзают',
 ['d1','Звонить в колокол','Помогает сразу. 1930: колокол сброшен, и в первую же метель человек не находит дом'],
 ['d2','Посадить ракиты','Помогут только внукам. 1919: по ним приходит война. 1950: по ним возвращается Пелагея']]];
const nb=t=>t.replace(/(^|[\s(])([А-Яа-яЁё]{1,2})\s/g,'$1$2\u00a0').replace(/([\s\u00a0])([А-Яа-яЁё]{1,2})\s/g,'$1$2\u00a0');
const card=(k,[id,h,t])=>{const c=X[k];return `<div class="c"><svg viewBox="0 50 360 250" style="background:${c[1]}">${P[id](c[0],c[1],c[2],c[3])}</svg><h3>${nb(h)}</h3><p>${nb(t).replace(/(\d{4}):/g,`<b style="color:${c[4]}">$1:</b>`)}</p></div>`};
const html=`<!doctype html><html lang="ru"><meta charset="utf-8">${css}<style>
*{box-sizing:border-box;margin:0}
body{width:1240px;background:#fbfaf6;color:#23211c;font:400 27px/1.27 "PT Sans",sans-serif;padding:54px 44px 56px}
h1{font:700 60px/1.08 "PT Serif",serif;letter-spacing:-.01em}
.sub{font-size:29px;color:#5a564b;margin-top:14px}
.r{margin-top:46px}
.q{display:flex;align-items:baseline;gap:18px}
.q b{font:700 46px/1 "PT Serif",serif}
.q h2{font:700 36px/1.1 "PT Sans",sans-serif}
.q i{font-style:normal;color:#5a564b;margin-left:auto;font-size:25px}
.g{display:grid;grid-template-columns:1fr 1fr;column-gap:32px;margin-top:18px}
.c svg{width:100%;display:block;border-radius:16px}
h3{font-size:31px;line-height:1.12;margin-top:14px}
.c p{margin-top:6px;text-wrap:pretty}
</style><h1>Что решает зритель при барине</h1>
<p class="sub">Решения мелкие, большего барин не даст. Но последствия дойдут до войны.</p>
${R.map(([y,k,q,n,a,b])=>`<div class="r"><div class="q"><b style="color:${X[k][4]}">${y}</b><h2>${nb(q)}</h2><i>${nb(n)}</i></div><div class="g">${card(k,a)}${card(k,b)}</div></div>`).join('')}</html>`;
(async()=>{const b=await chromium.launch();const pg=await b.newPage({viewport:{width:1240,height:1200},deviceScaleFactor:+(process.argv[2]||1)});
fs.writeFileSync(__dirname+'/sheet.html',html);await pg.goto('file://'+__dirname+'/sheet.html');await pg.evaluate(()=>document.fonts.ready);
await pg.screenshot({path:__dirname+'/sheet.png',fullPage:true});
console.log(await pg.evaluate(()=>[document.documentElement.scrollWidth,document.documentElement.scrollHeight,document.fonts.check('25px "PT Sans"','Ж'),document.fonts.check('700 40px "PT Serif"','Ж')].join(' ')));await b.close()})();
