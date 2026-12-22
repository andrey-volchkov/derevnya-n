const {chromium}=require('playwright');const fs=require('fs');const mk=require('./draw.js');
const FD='file:///tmp/lyudi/fonts/fontsource-';
const css=['pt-sans-5.3.1/package/400.css','pt-sans-5.3.1/package/700.css','pt-serif-5.3.1/package/700.css'].map(p=>`<link rel="stylesheet" href="${FD}${p}">`).join('');
const C={Ж:'#c07a00',Б:'#8c2f2a',М:'#2a6a9e'},T={Ж:'#f8ecd2',Б:'#f4dfdb',М:'#dde9f2'},N={Ж:'#e6d3a9',Б:'#e3c3bd',М:'#bcd0df'};
const H={Ж:'Жердевы',Б:'Усадьба и сад',М:'Маврины'};
const who={
Ж:[['Тихон','Тихон','1762–1826','Возчик. Прежде чем что-то сделать, оглядывается на усадьбу'],
 ['Прасковья','Прасковья','1766–1834','Жена Тихона. Вечером гладит сыновей по макушкам. С 1812 года вторая ладонь ложится на пустое место'],
 ['Фёдор','Фёдор','1788–1863','Старший сын. Отрубил себе палец, чтобы не идти в солдаты. С тех пор прячет руку и не подходит к колоде'],
 ['Егор','Егор','1791–1858','Младший сын. Ушёл вместо брата. Свистит, и его слышно раньше, чем видно']],
Б:[['Николай','Николай','1768–1831','Барин. Смотрит на деревню в подзорную трубу. Блеск стекла видно с любого двора'],
 ['Дмитрий','Дмитрий','1800–1863','Сын барина. Когда не решается, накручивает белую прядь на палец'],
 ['Лука','Лука','1774–1850','Садовник. Подойдёт к дереву, положит ладонь на ствол и постоит, будто здоровается'],
 ['Ульяна','Ульяна','1806–1868','Дочь садовника, от неё пойдут Бровины. Ловит яблоки в подол и ни одного не роняет']],
М:[['Мавра','Мавра','1745–1813','Повитуха. Если ребёнок родился, фонарь горит на пороге до утра. Если смерть, она гасит его пальцами'],
 ['Арина','Арина','1791–1864','Внучка Мавры, жена Егора. Дышит на ладони, прежде чем взять ребёнка'],
 ['Иоганн','Иоганн','1790–1848','Пленный печник. Стучит по кирпичу и слушает, целый ли он'],
 ['Игнат','Игнат и Савелий','родились в 1810 и 1812','Сыновья Егора и Фёдора. Один качает другого. Через 25 лет между ними встанет забор']]};
const nb=t=>t.replace(/(^|[\s(])([А-Яа-яЁё]{1,2})\s/g,'$1$2\u00a0').replace(/([\s\u00a0])([А-Яа-яЁё]{1,2})\s/g,'$1$2\u00a0');
const cell=(k,i)=>{let [id,n,y,t]=who[k][i];t=nb(t);return `<div class="c"><svg viewBox="0 0 360 300" style="background:${T[k]}">${mk(C[k],T[k],N[k])[id]}</svg><b>${n}</b><i>${y}</i><p>${t}</p></div>`};
const html=`<!doctype html><html lang="ru"><meta charset="utf-8">${css}<style>
*{box-sizing:border-box;margin:0}
body{width:1240px;background:#fbfaf6;color:#23211c;font:400 25px/1.27 "PT Sans",sans-serif;padding:54px 44px 56px}
h1{font:700 60px/1.08 "PT Serif",serif;letter-spacing:-.01em}
.sub{font-size:28px;color:#5a564b;margin-top:14px;max-width:1080px;text-wrap:pretty}
.g{display:grid;grid-template-columns:repeat(3,1fr);column-gap:26px;row-gap:34px;margin-top:22px}
.h{display:grid;grid-template-columns:repeat(3,1fr);column-gap:26px;margin-top:38px}
.h b{font:700 34px/1.12 "PT Serif",serif;padding-top:12px;border-top:7px solid}
.c svg{width:100%;display:block;border-radius:16px}
.c b{display:inline-block;font-size:30px;line-height:1.1;margin:14px 10px 0 0}.c i{font-style:normal;color:#5a564b;font-size:22px;white-space:nowrap}
.c p{margin-top:5px;text-wrap:pretty;font-size:24.5px}
</style><h1>Кто живёт в 1800 и 1812 годах</h1>
<p class="sub">Человека узнаём издалека, по одной привычке и одной вещи. Цветом выделена его главная примета.</p>
<div class="h">${Object.keys(H).map(k=>`<b style="border-color:${C[k]}">${H[k]}</b>`).join('')}</div>
<div class="g">${[0,1,2,3].map(i=>['Ж','Б','М'].map(k=>cell(k,i)).join('')).join('')}</div></html>`;
(async()=>{const b=await chromium.launch();const pg=await b.newPage({viewport:{width:1240,height:1200},deviceScaleFactor:+(process.argv[2]||1)});
fs.writeFileSync('/tmp/lyudi3/sheet.html',html);await pg.goto('file:///tmp/lyudi3/sheet.html');await pg.evaluate(()=>document.fonts.ready);
await pg.screenshot({path:'/tmp/lyudi3/sheet.png',fullPage:true});
console.log(await pg.evaluate(()=>[document.documentElement.scrollWidth,document.documentElement.scrollHeight,document.fonts.check('25px "PT Sans"','Ж')].join(' ')),'тире',(html.match(/[—→]/g)||[]).length);await b.close()})();
