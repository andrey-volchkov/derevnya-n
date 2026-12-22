const {chromium}=require('playwright');const fs=require('fs');const mk=require('./cells4.js'),{s1,s2}=require('./scenes4.js');
const FD='file:///tmp/lyudi/fonts/fontsource-';
const css=['pt-sans-5.3.1/package/400.css','pt-sans-5.3.1/package/700.css','pt-serif-5.3.1/package/700.css'].map(p=>`<link rel="stylesheet" href="${FD}${p}">`).join('');
const C={Ж:'#c07a00',Б:'#8c2f2a',М:'#2a6a9e'},T={Ж:'#f8ecd2',Б:'#f4dfdb',М:'#dde9f2'},N={Ж:'#e6d3a9',Б:'#e3c3bd',М:'#bcd0df'},Q={Ж:'#c3ab74',Б:'#bf938c',М:'#86a7c0'},K={Ж:'#8a5600',Б:'#8c2f2a',М:'#235a87'};
const H={Ж:'Жердевы',Б:'Бровины',М:'Маврины'};
const fresh=[
['Катерина','М',1886,'1864–1888','Дочь Стеши, 22 года. Всё делает бегом: то к матери, то к Павлу'],
['Павел','М',1886,'1858–1920','Молодой фельдшер. Моет руки у каждого крыльца, и деревня над ним смеётся'],
['Семён и Никита','Ж',1886,'обоим 9 лет','Их отцы враждуют, а они дружат через дыру в заборе. Семён молчит, Никита свистит']];
const nb=t=>t.replace(/(^|[\s(])([А-Яа-яЁё]{1,2})\s/g,'$1$2\u00a0').replace(/([\s\u00a0])([А-Яа-яЁё]{1,2})\s/g,'$1$2\u00a0').replace(/(\d+)\s(лет|года|год)/g,'$1\u00a0$2');
const cell=([id,k,y,l,t])=>`<div class="c"><svg viewBox="0 0 360 300" style="background:${T[k]}">${mk(C[k],T[k],N[k],Q[k])[id]}</svg><u style="color:${K[k]}">${H[k]}, ${y} год</u><b>${id}</b><i>${l}</i><p>${nb(t)}</p></div>`;
const html=`<!doctype html><html lang="ru"><meta charset="utf-8">${css}<style>
*{box-sizing:border-box;margin:0}
body{width:1240px;background:#fbfaf6;color:#23211c;font:400 25px/1.27 "PT Sans",sans-serif;padding:54px 44px 56px}
h1{font:700 60px/1.08 "PT Serif",serif;letter-spacing:-.01em}
h2{font:700 40px/1.1 "PT Serif",serif;margin-top:56px}
.sub{font-size:28px;color:#5a564b;margin-top:14px;max-width:1090px;text-wrap:pretty}
h2+.sub{font-size:26px;margin-top:8px}
.g{display:grid;grid-template-columns:repeat(3,1fr);column-gap:26px;row-gap:34px;margin-top:28px}
.g.two{grid-template-columns:repeat(2,1fr);margin-top:34px;row-gap:38px}
.c svg{width:100%;display:block;border-radius:16px}
.c u{display:block;text-decoration:none;font-weight:700;font-size:21px;line-height:1;margin-top:14px}
.c b{display:inline-block;font-size:30px;line-height:1.1;margin:5px 10px 0 0}.c i{font-style:normal;color:#5a564b;font-size:22px;white-space:nowrap}
.c p{margin-top:5px;text-wrap:pretty;font-size:24.5px}.two .c b{font-size:36px}.two .c p{font-size:26px}
.w svg{width:100%;display:block;border-radius:16px;margin-top:20px}
.n{font:700 26px "PT Sans";fill:#23211c}.t{font:400 25px "PT Sans";fill:#3d3a32}
</style><h1>Кто живёт в 1873 и 1886 годах</h1>
<p class="sub">Новых людей четверо. У каждого года одна главная сцена.</p>
<div class="g">${fresh.map(cell).join('')}</div>
<div class="w"><h2>1873. Яма</h2><p class="sub">${nb('Арина умерла, и девять лет фонарь не горел. Стеша вернулась. В первую же ночь её зовут на помощь.')}</p>${s1()}</div>
<div class="w"><h2>1886. Два брата</h2><p class="sub">${nb('Законный сын разорился и продаёт сад. Покупает его тайный. Оба знают, что они братья, и оба молчат.')}</p>${s2()}</div></html>`;
(async()=>{const b=await chromium.launch();const pg=await b.newPage({viewport:{width:1240,height:1200},deviceScaleFactor:+(process.argv[2]||1)});
fs.writeFileSync('/tmp/lyudi6/sheet.html',html);await pg.goto('file:///tmp/lyudi6/sheet.html');await pg.evaluate(()=>document.fonts.ready);
await pg.screenshot({path:'/tmp/lyudi6/sheet.png',fullPage:true});
console.log(await pg.evaluate(()=>[document.documentElement.scrollWidth,document.documentElement.scrollHeight,document.fonts.check('25px "PT Sans"','Ж'),document.fonts.check('700 40px "PT Serif"','Ж')].join(' ')),'тире',(html.match(/[—→]/g)||[]).length);await b.close()})();
