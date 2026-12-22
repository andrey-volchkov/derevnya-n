const { chromium } = require('playwright');
const fs=require('fs');
const {years,lead,cross,F,small}=require('./story.js');
const FD='file:///tmp/lyudi/fonts/fontsource-';
const css=['pt-sans-5.3.1/package/400.css','pt-sans-5.3.1/package/700.css','pt-serif-5.3.1/package/700.css'].map(p=>`<link rel="stylesheet" href="${FD}${p}">`).join('');
const C={Ж:'#c07a00',Б:'#8c2f2a',М:'#2a6a9e'},T={Ж:'#f8ecd2',Б:'#f4dfdb',М:'#dde9f2'},K=['Ж','Б','М'];
const petal=a=>`<ellipse cx="40" cy="22" rx="11" ry="15" transform="rotate(${a} 40 40)" fill="#fff" stroke="${C.Б}" stroke-width="4"/>`;
const icon={
Ж:`<svg viewBox="0 0 80 80"><path d="M34 74c2-12 2-20 0-30h12c-2 10-2 18 0 30z" fill="${C.Ж}"/><path d="M40 6c9-3 18 2 19 9 9 0 15 7 13 15-1 8-8 12-15 11-4 6-13 7-17 3-5 4-13 3-17-3-8 1-14-4-15-11C6 22 12 15 21 15 22 8 31 3 40 6z" fill="#fbfaf6" stroke="${C.Ж}" stroke-width="4.5" stroke-linejoin="round"/><ellipse cx="40" cy="53" rx="3.6" ry="5.2" fill="#fbfaf6"/></svg>`,
Б:`<svg viewBox="0 0 80 80">${[0,72,144,216,288].map(petal).join('')}<circle cx="40" cy="40" r="7" fill="${C.Б}"/></svg>`,
М:`<svg viewBox="0 0 80 80"><path d="M28 20a12 12 0 0 1 24 0" fill="none" stroke="${C.М}" stroke-width="4.5"/><path d="M24 24h32l4 8H20z" fill="${C.М}"/><path d="M23 32h34l-3 32H26z" fill="#fff" stroke="${C.М}" stroke-width="4.5" stroke-linejoin="round"/><path d="M40 38c6 7 7 11 7 14a7 7 0 0 1-14 0c0-3 1-7 7-14z" fill="${C.М}"/><path d="M20 64h40v8H20z" fill="${C.М}"/></svg>`};
const row=([y,k,t])=>{
  const L=lead[y]||'';
  const r=`<div class="r" data-y="${y}"><div class="yr"><b class="${k==='событие'?'ev':''}">${y||'Эпилог'}</b><i>${t}</i></div>${K.map(f=>`<div class="c" style="${L.includes(f)?`background:${T[f]}`:''}"><p class="${L.includes(f)?'on':''}">${F[f].y[y][0]}</p></div>`).join('')}</div>`;
  const x=cross[y]?`<div class="x" data-y="${y}"><span></span><p>${cross[y][1]}</p></div>`:'';
  return r+x;};
const html=`<!doctype html><html lang="ru"><meta charset="utf-8">${css}<style>
*{box-sizing:border-box;margin:0}
body{width:1240px;background:#fbfaf6;color:#23211c;font:400 25px/1.27 "PT Sans",sans-serif;padding:54px 44px 50px}
h1{font:700 60px/1.08 "PT Serif",serif;letter-spacing:-.01em}
.sub{font-size:28px;color:#5a564b;margin-top:14px;max-width:1080px;text-wrap:pretty}
.h{display:grid;grid-template-columns:150px repeat(3,1fr);column-gap:14px;margin-top:38px;align-items:start}
.h>div{padding:0 8px 22px 0}.h svg{width:74px;height:74px;display:block;margin-left:-6px}
.h b{display:block;font:700 34px/1.12 "PT Serif",serif;margin-top:10px}.h em{font-style:normal;font-weight:700;display:block;margin-top:2px}
.h p{color:#3d3a32;margin-top:8px;font-size:24px;text-wrap:pretty}
.g{position:relative}
.r,.x{display:grid;grid-template-columns:150px repeat(3,1fr);column-gap:14px}
.r{border-top:1.5px solid #e4dfd0;padding:7px 0}
.yr{padding:10px 0 8px}.yr b{font-size:31px;line-height:1;display:inline-block}
.yr b.ev{background:#23211c;color:#fbfaf6;border-radius:8px;padding:5px 10px 6px;margin:-5px 0 0 -10px}
.yr i{font-style:normal;display:block;color:#5a564b;font-size:21px;line-height:1.15;margin-top:8px}
.c{padding:10px 12px 14px 48px;border-radius:14px;min-height:92px}.c p{text-wrap:pretty}.c p.on{font-weight:700}
.x p{grid-column:2/5;justify-self:start;position:relative;z-index:2;margin:18px 0 14px 48px;padding:5px 14px 7px;border-radius:0 0 9px 9px;background:#23211c;color:#fbfaf6;font-size:22.5px;font-weight:700}
.g>svg{position:absolute;left:0;top:0;overflow:visible;pointer-events:none}
.key{margin-top:16px;color:#5a564b;font-size:22px;line-height:1.35;text-wrap:pretty}
h2{font:700 38px/1.1 "PT Serif",serif;margin-top:44px}
.s{display:grid;grid-template-columns:repeat(3,1fr);column-gap:34px;margin-top:18px}
.s b{font-size:28px;display:block}.s i{font-style:normal;color:#5a564b;font-size:22px;display:block;margin:2px 0 8px}.s p{font-size:23.5px;text-wrap:pretty}
</style><h1>Три семьи, три своих сюжета</h1>
<p class="sub">Все три идут одновременно. Закрашено то, что на этой остановке главное. Чёрная черта показывает, где один сюжет меняет другой.</p>
<div class="h"><div></div>${K.map(f=>`<div>${icon[f]}<b>${F[f].name}</b><em>${F[f].title}</em><p>${F[f].gist}</p></div>`).join('')}</div>
<div class="g"><svg></svg>${[...years,[0,'','наши дни']].map(row).join('')}</div>
<p class="key">На чёрном: годы событий. Двойная линия: двор Жердевых разделён забором. Тонкая линия рядом с Бровиными: барская семья Дубровиных. Пунктир у Мавриных: годы, когда фонарь никто не носил.</p>
<h2>Три коротких сюжета</h2><div class="s">${small.map(s=>`<div><b>${s[0]}</b><i>${s[1]}</i><p>${s[2]||s[3]}</p></div>`).join('')}</div></html>`;
const draw=([C,cross])=>{
  const g=document.querySelector('.g'),svg=g.querySelector('svg'),B=g.getBoundingClientRect(),NS='http://www.w3.org/2000/svg';
  svg.setAttribute('width',B.width);svg.setAttribute('height',B.height);
  const add=(t,a)=>{const e=document.createElementNS(NS,t);for(const k in a)e.setAttribute(k,a[k]);svg.appendChild(e)};
  const rows={},X={};
  for(const r of g.querySelectorAll('.r')){const c=[...r.querySelectorAll('.c')];rows[r.dataset.y]=c[0].getBoundingClientRect().top-B.top+27;['Ж','Б','М'].forEach((k,i)=>X[k]=c[i].getBoundingClientRect().left-B.left+24)}
  const y=v=>rows[v];
  const path=(d,c,w,dash)=>add('path',{d,fill:'none',stroke:c,'stroke-width':w,'stroke-linecap':dash?'butt':'round','stroke-linejoin':'round',...(dash?{'stroke-dasharray':'9 8'}:{})});
  const j=C.Ж,x=X.Ж,s=8,k=30;
  const split=(a,b,open)=>{for(const q of[-s,s])path(`M${x},${y(a)} C${x},${y(a)+k/2} ${x+q},${y(a)+k/2} ${x+q},${y(a)+k} L${x+q},${y(b)-k} C${x+q},${y(b)-k/2} ${x},${y(b)-k/2} ${x},${y(b)}`,j,6)};
  path(`M${x},${y(1800)} L${x},${y(1837)}`,j,9);split(1837,1926);path(`M${x},${y(1926)} L${x},${y(1930)}`,j,9);split(1930,1942);path(`M${x},${y(1942)} L${x},${y(1950)}`,j,9);path(`M${x},${y(1950)} L${x},${y(0)}`,j,7,1);
  const b=X.Б;path(`M${b},${y(1800)} L${b},${y(1950)}`,C.Б,9);path(`M${b},${y(1950)} L${b},${y(0)}`,C.Б,7,1);
  path(`M${b},${y(1825)} C${b},${y(1825)+20} ${b-15},${y(1825)+20} ${b-15},${y(1825)+44} L${b-15},${y(1905)-44} C${b-15},${y(1905)-20} ${b},${y(1905)-20} ${b},${y(1905)}`,C.Б,3.5);
  const m=X.М,mid=y(1861)+(y(1873)-y(1861))*0.28;
  path(`M${m},${y(1800)} L${m},${mid}`,C.М,9);path(`M${m},${mid+6} L${m},${y(1873)-12}`,C.М,7,1);path(`M${m},${y(1873)} L${m},${y(1950)}`,C.М,9);path(`M${m},${y(1950)} L${m},${y(0)}`,C.М,7,1);
  for(const r of g.querySelectorAll('.r'))['Ж','Б','М'].forEach((k,i)=>{const on=r.querySelectorAll('.c')[i].querySelector('p').className==='on';add('circle',{cx:X[k],cy:rows[r.dataset.y],r:10,fill:on?C[k]:'#fbfaf6',stroke:C[k],'stroke-width':5})});
  for(const e of g.querySelectorAll('.x')){const [who]=cross[e.dataset.y],yy=e.getBoundingClientRect().top-B.top+17,xs=[...who].map(k=>X[k]);
    add('line',{x1:Math.min(...xs),x2:Math.max(...xs),y1:yy,y2:yy,stroke:'#23211c','stroke-width':5});xs.forEach(cx=>add('circle',{cx,cy:yy,r:9,fill:'#23211c'}))}
};
(async()=>{
  const br=await chromium.launch();const pg=await br.newPage({viewport:{width:1240,height:1200},deviceScaleFactor:+(process.argv[2]||1)});
  fs.writeFileSync('/tmp/lyudi2/map.html',html);await pg.goto('file:///tmp/lyudi2/map.html');await pg.evaluate(()=>document.fonts.ready);
  await pg.evaluate(draw,[C,cross]);
  await pg.screenshot({path:'/tmp/lyudi2/map.png',fullPage:true});
  console.log(await pg.evaluate(()=>[document.documentElement.scrollWidth,document.documentElement.scrollHeight,document.fonts.check('25px "PT Sans"','Ж'),document.fonts.check('700 60px "PT Serif"','Ж')].join(' ')));
  await br.close();
})();
