const {chromium}=require('playwright');const fs=require('fs');const mk=require('./cells.js'),{s1,s2}=require('./scenes.js');
const FD='file:///tmp/lyudi/fonts/fontsource-';
const css=['pt-sans-5.3.1/package/400.css','pt-sans-5.3.1/package/700.css','pt-serif-5.3.1/package/700.css'].map(p=>`<link rel="stylesheet" href="${FD}${p}">`).join('');
const C={Ж:'#c07a00',Б:'#8c2f2a',М:'#2a6a9e'},T={Ж:'#f8ecd2',Б:'#f4dfdb',М:'#dde9f2'},N={Ж:'#e6d3a9',Б:'#e3c3bd',М:'#bcd0df'},Q={Ж:'#c3ab74',Б:'#bf938c',М:'#86a7c0'},K={Ж:'#8a5600',Б:'#8c2f2a',М:'#235a87'};
const H={Ж:'Жердевы',Б:'Усадьба и сад',М:'Маврины'};
const who=[
['Игнат','Ж','Игнат','1810–1881','Сын Егора, вырос батраком у дяди. За стол его не звали, и он до старости ест стоя у двери'],
['Савелий','Ж','Савелий','1812–1887','Сын Фёдора. Мальчишкой облазил весь дуб и ничего не нашёл, поэтому всю жизнь роет землю'],
['Тимофей','Ж','Тимофей','1829–1855','Внук Егора. Марширует за дедом в его солдатской шапке. Через 12 лет его заберут по-настоящему'],
['Алексей','Б','Алексей','1826–1905','Тайный сын барина. Подбирает огрызки и сажает семечки. Из них вырастет сад Бровиных'],
['Пётр','Б','Пётр','1828–1894','Законный сын барина. Откусит от яблока один раз и бросит'],
['Елизавета','Б','Елизавета','1808–1869','Жена барина. Всё в доме поправляет. А портрет мужа оставила висеть криво, когда поняла, чья на нём красная лента'],
['Ефим','Б','Ефим','1786–1848','Хромой конюх. Его женили на Ульяне по приказу, а он вырастил чужого сына и сшил ему шапку, чтобы спрятать белую прядь'],
['Марья','М','Марья','1816–1848','Дочь Арины и пленного. Свистит через овраг в ответ брату. На шее пуговица отца'],
['Егор 1837','Ж','Егор вернулся','46 лет','Двадцать пять лет службы позади. На дороге он слышит свою свистульку: свистит его внук']];
const nb=t=>t.replace(/(^|[\s(])([А-Яа-яЁё]{1,2})\s/g,'$1$2\u00a0').replace(/([\s\u00a0])([А-Яа-яЁё]{1,2})\s/g,'$1$2\u00a0').replace(/(\d+)\s(лет)/g,'$1\u00a0$2').replace(/([А-Яа-яЁё]+-[А-Яа-яЁё]+)/g,'<span class="nw">$1</span>');
const cell=([id,k,n,y,t])=>`<div class="c"><svg viewBox="0 0 360 300" style="background:${T[k]}">${mk(C[k],T[k],N[k],Q[k])[id]}</svg><u style="color:${K[k]}">${H[k]}</u><b>${n}</b><i>${y}</i><p>${nb(t)}</p></div>`;
const html=`<!doctype html><html lang="ru"><meta charset="utf-8">${css}<style>
*{box-sizing:border-box;margin:0}
body{width:1240px;background:#fbfaf6;color:#23211c;font:400 25px/1.27 "PT Sans",sans-serif;padding:54px 44px 56px}
h1{font:700 60px/1.08 "PT Serif",serif;letter-spacing:-.01em}
h2{font:700 40px/1.1 "PT Serif",serif;margin-top:56px}
.sub{font-size:28px;color:#5a564b;margin-top:14px;max-width:1080px;text-wrap:pretty}
h2+.sub{font-size:26px;margin-top:8px}
.g{display:grid;grid-template-columns:repeat(3,1fr);column-gap:26px;row-gap:34px;margin-top:34px}
.c svg{width:100%;display:block;border-radius:16px}
.c u{display:block;text-decoration:none;font-weight:700;font-size:21px;line-height:1;margin-top:14px}
.c b{display:inline-block;font-size:30px;line-height:1.1;margin:5px 10px 0 0}.c i{font-style:normal;color:#5a564b;font-size:22px;white-space:nowrap}
.nw{white-space:nowrap}.c p{margin-top:5px;text-wrap:pretty;font-size:24.5px}
.w svg{width:100%;display:block;border-radius:16px;margin-top:20px}
.n{font:700 26px "PT Sans";fill:#23211c}.t{font:400 25px "PT Sans";fill:#3d3a32}
</style><h1>Кто живёт в 1825 и 1837 годах</h1>
<p class="sub">Восемь новых людей и один, кто вернулся. Ниже две сцены, на которых держатся эти годы.</p>
<div class="g">${who.map(cell).join('')}</div>
<div class="w"><h2>1825. На что показывает Тихон</h2><p class="sub">Он немой и показывает на дупло, где спрятано серебро. Каждый понимает его <span class="nw">по-своему</span>.</p>${s1()}</div>
<div class="w"><h2>1837. Почему встаёт забор</h2><p class="sub">Фёдор всем говорил, что топор соскочил. Егор видит руку и понимает: палец отрублен нарочно. А деревня решит, что братья поссорились <span class="nw">из-за</span> денег.</p>${s2()}</div></html>`;
(async()=>{const b=await chromium.launch();const pg=await b.newPage({viewport:{width:1240,height:1200},deviceScaleFactor:+(process.argv[2]||1)});
fs.writeFileSync('/tmp/lyudi4/sheet.html',html);await pg.goto('file:///tmp/lyudi4/sheet.html');await pg.evaluate(()=>document.fonts.ready);
await pg.screenshot({path:'/tmp/lyudi4/sheet.png',fullPage:true});
console.log(await pg.evaluate(()=>[document.documentElement.scrollWidth,document.documentElement.scrollHeight,document.fonts.check('25px "PT Sans"','Ж'),document.fonts.check('700 40px "PT Serif"','Ж')].join(' ')),'тире',(html.match(/[—→]/g)||[]).length);await b.close()})();
