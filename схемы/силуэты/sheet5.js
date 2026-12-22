const {chromium}=require('playwright');const fs=require('fs');const mk=require('./cells5.js'),{s1,s2}=require('./scenes5.js');
const FD='file:///tmp/lyudi/fonts/fontsource-';
const css=['pt-sans-5.3.1/package/400.css','pt-sans-5.3.1/package/700.css','pt-serif-5.3.1/package/700.css'].map(p=>`<link rel="stylesheet" href="${FD}${p}">`).join('');
const C={Ж:'#c07a00',Б:'#8c2f2a',М:'#2a6a9e'},T={Ж:'#f8ecd2',Б:'#f4dfdb',М:'#dde9f2'},N={Ж:'#e6d3a9',Б:'#e3c3bd',М:'#bcd0df'},Q={Ж:'#c3ab74',Б:'#bf938c',М:'#86a7c0'},K={Ж:'#8a5600',Б:'#8c2f2a',М:'#235a87'};
const H={Ж:'Жердевы',Б:'Бровины',М:'Маврины'};
const fresh=[
['Илья','Б',1898,'1885–1938','Внук Алексея, 13 лет. Кладёт ладонь на ствол, как его прапрадед Лука. От Луки и кривой нож'],
['Софья','Б',1898,'родилась в 1886','Внучка Петра, 12 лет. Ворует яблоки и учит Илью читать'],
['Дуня','М',1898,'1888–1942','Дочь Катерины, 10 лет. Мать умерла, и Дуня ездит к больным с бабкой и отцом']];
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
</style><h1>Кто живёт в 1898 и 1905 годах</h1>
<p class="sub">Новых людей трое. У каждого года одна главная сцена.</p>
<div class="g">${fresh.map(cell).join('')}</div>
<div class="w"><h2>1898. Две свадьбы</h2><p class="sub">${nb('Отцы назло друг другу назначили один день. А женихи чокаются через ту самую дыру в заборе.')}</p>${s1()}</div>
<div class="w"><h2>1905. Портрет</h2><p class="sub">${nb('Мужики жгут усадьбу. Старик выносит из огня портрет барина, своего отца.')}</p>${s2()}</div></html>`;
(async()=>{const b=await chromium.launch();const pg=await b.newPage({viewport:{width:1240,height:1200},deviceScaleFactor:+(process.argv[2]||1)});
fs.writeFileSync('/tmp/lyudi7/sheet.html',html);await pg.goto('file:///tmp/lyudi7/sheet.html');await pg.evaluate(()=>document.fonts.ready);
await pg.screenshot({path:'/tmp/lyudi7/sheet.png',fullPage:true});
console.log(await pg.evaluate(()=>[document.documentElement.scrollWidth,document.documentElement.scrollHeight,document.fonts.check('25px "PT Sans"','Ж'),document.fonts.check('700 40px "PT Serif"','Ж')].join(' ')),'тире',(html.match(/[—→]/g)||[]).length);await b.close()})();
