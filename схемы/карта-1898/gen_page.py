"""Собирает страницу «План деревни N»: ползунок по годам, список построек, карта и виды 1898 года"""
import json, re
import postroiki as L
A = json.load(open("anchors.json")); old = open("страница-1898.html").read()
D = []
for r in ("к1", "к4", "о1", "о2"): D.append((r, "Три семьи"))
D += [(c[0], "Общее") for c in L.C] + [(i, "Остальные дворы") for i in L.Y if i not in ("к1", "к4", "о1", "о2")]
items = []
for k, g in D:
    if k in L.Y: ph = [dict(a=p[0], b=p[1], t=p[4], e=p[5], s=list(p[6]) if len(p) > 6 else 0) for p in L.Y[k]]; pub = [list(q[1:]) for q in L.PUB if q[0] == k]; nm = L.NAME[k]; st = [y for y in L.STOPS if k in L.stoves(y)]
    else: c = next(c for c in L.C if c[0] == k); ph = [dict(a=p[0], b=p[1], t=p[2], e=p[3], s=0) for p in c[4]]; pub = []; nm = c[1]; st = []
    items.append(dict(k=k, g=g, n=nm, x=A[k][0], y=A[k][1], p=ph, u=pub, o=st, d=L.DEPEND.get(k, 0)))
years = [dict(y=y, n=sum(L.lived(i, y) for i in L.Y), t=L.NOTE[y]) for y in L.STOPS]
head, rest = old.split("<body>", 1); views = rest[rest.index("<main>") + 6:rest.index("</main>")]; views = views.replace("<h2>Карта</h2>", "<h2>Карта 1898 года</h2>")
head = re.sub(r'<meta name="claude:search"[^>]*>', '<meta name="claude:search" content="Вымышленная деревня по годам, с 1800 по 1950. Ползунок показывает её с высоты на девятнадцати остановках: избы появляются, горят и исчезают. Нажатие на постройку открывает её историю, ниже список всех дворов и построек с полосами жизни. Дальше карта и объёмные виды 1898 года.">', head)
css = """
#stage{position:relative;aspect-ratio:16/9;background:#4b5a2c;overflow:hidden}
#stage img{position:absolute;inset:0;height:100%;object-fit:cover;margin:0;opacity:0;transition:opacity .45s}#stage img.on{opacity:1}
#dots button{position:absolute;width:26px;height:26px;margin:-13px 0 0 -13px;padding:0;border:0;background:none;cursor:pointer}
#dots button::after{content:"";position:absolute;inset:8px;border-radius:50%;background:#fff;opacity:.62;box-shadow:0 0 0 1.5px #1f2413a0;transition:transform .15s}
#dots button:hover::after{opacity:1;transform:scale(1.4)}#dots button.fam::after{background:#e2402f;opacity:.95;inset:7px}
#dots button.sel{z-index:2}#dots button.sel::after{inset:0;background:none;border:3px solid #fff;box-shadow:0 0 0 2px #c4231b;opacity:1}
button:focus-visible,input:focus-visible{outline:3px solid #1b3f94;outline-offset:2px}
#bar{display:flex;gap:14px 20px;align-items:center;margin-top:14px}#bar b{font:700 clamp(44px,5vw,60px)/1 "Old Standard TT",Georgia,serif;min-width:2.15em}#bar input{flex:1;min-width:120px;height:44px;margin:0;accent-color:light-dark(#8a2a1c,#e8b95a);cursor:pointer}
#bar button{font:700 16px "PT Sans",sans-serif;min-height:44px;padding:0 18px;border:0;background:var(--ink);color:var(--bg);cursor:pointer}
#two{display:grid;grid-template-columns:minmax(0,1fr) 316px;gap:0 28px;margin-top:12px;align-items:start}#pan{overflow:hidden}#say p{margin:0;font-size:17px;line-height:1.4}#say p+p{font-weight:700;margin-top:6px}#say{min-height:160px}
#card{border-top:3px solid var(--ink);padding-top:12px}.bio h3{font:700 23px/1.1 "Old Standard TT",Georgia,serif;margin:0 0 8px}.bio ol{list-style:none;margin:0;padding:0;display:grid;gap:9px}.bio li{font-size:16px;line-height:1.38;opacity:.72}.bio li.now{opacity:1}.bio li b{display:block}.bio small{font-size:15px;display:block;margin-top:9px}
.open{padding:4px 0 18px}.open li{display:grid;grid-template-columns:300px minmax(0,72ch);gap:0 18px;opacity:1}.open h3{display:none}#hint{display:none}header.band{padding-top:clamp(16px,3.4vh,40px)}header.band>.in{padding-top:0}#dots{transition:opacity .3s}#stage.play #dots{opacity:0}
#list h3{font:700 24px/1.1 "Old Standard TT",Georgia,serif;margin:30px 0 8px}
.ax,.row{display:grid;grid-template-columns:minmax(0,300px) minmax(0,1fr);gap:0 18px;align-items:center}
.row{width:100%;min-height:38px;padding:0;border:0;border-top:1px solid light-dark(#1f241322,#eceadb22);background:none;color:var(--ink);font:16px/1.25 "PT Sans",sans-serif;text-align:left;cursor:pointer}.row:hover,.row.sel{background:light-dark(#edc75c40,#4b3c1280)}
.tr{position:relative;height:16px;display:block}.tr i{position:absolute;top:0;bottom:0;background:light-dark(#b98a2f,#d6a847);box-shadow:inset 0 0 0 1px var(--bg)}.tr i.off{background:repeating-linear-gradient(115deg,light-dark(#9a9a8c,#77776a) 0 3px,transparent 3px 7px)}.tr i.pub{background:light-dark(#4b6b8c,#7f9fc0)}.tr i.st{background:#c4231b;width:5px;margin-left:-2px;top:-3px;bottom:-3px}
.tr::after{content:"";position:absolute;left:var(--p);top:-9px;bottom:-9px;width:2px;background:light-dark(#1b3f94,#9db7ff);opacity:.75}
.ax span{position:relative;height:22px;font-size:14px;color:var(--soft)}.ax em{position:absolute;font-style:normal;transform:translateX(-50%)}.ax em:first-child{transform:none}.ax em:last-child{transform:translateX(-100%)}
.key{display:flex;flex-wrap:wrap;gap:6px 22px;margin-top:14px;font-size:16px}.key span{display:flex;gap:8px;align-items:center}.key .tr{width:34px}.key .tr::after{display:none}
@media(max-width:1000px){#two{grid-template-columns:1fr}#say{margin-top:14px;min-height:0}#card{margin-top:16px}}
@media(pointer:coarse),(max-width:700px){.row{min-height:44px}}
@media(max-width:700px){#bar{flex-wrap:wrap}#bar input{order:3;flex-basis:100%}#bar button{margin-left:auto}#pan{overflow-x:auto;margin:0 calc(50% - 50vw);overscroll-behavior-x:contain}#stage{width:900px}#dots button{width:34px;height:34px;margin:-17px 0 0 -17px}#dots button::after{inset:11px}#dots button.fam::after{inset:10px}#dots button.sel::after{inset:3px}#hint{display:block;margin:8px 0 0;font-size:15px}#say{min-height:128px}.ax,.row{grid-template-columns:1fr;gap:4px}.row{padding:7px 0 9px}.open li{grid-template-columns:1fr}.ax span{margin-top:6px}}
@media(prefers-reduced-motion:reduce){#stage img{transition:none}}
"""
head = head.replace("</style>", css + "</style>")
body = f"""<body>
<header class="band"><div class="in">
<h1>План деревни N</h1>
<p style="max-width:none">Веди ползунок и смотри, как деревня растёт, горит и начинается заново. Нажми на точку, чтобы узнать, что стало с двором.</p>
<div id="bar"><b id="y"></b><input id="year" type="range" min="0" max="{len(years) - 1}" step="1" value="8" aria-label="Год"><button id="play" type="button">Пройти все годы</button></div>
<div id="two"><div><div id="pan"><div id="stage"><img id="a" alt=""><img id="b" alt=""><div id="dots"></div></div></div><p id="hint">Картинку можно двигать вбок.</p></div>
<div><div id="say" aria-live="polite"><p id="t"></p><p id="n"></p></div><div id="card" class="bio"></div></div></div>
</div></header>
<main>
<section class="band"><div class="in">
<h2>Что с каким двором стало</h2>
<p style="margin-top:12px">Полоса показывает, сколько лет постройка простояла. Нажми на строку, чтобы прочитать её историю.</p>
<div class="key"><span><span class="tr"><i style="left:0;right:0"></i></span>живут или пользуются</span><span><span class="tr"><i class="off" style="left:0;right:0"></i></span>стоит пустой</span><span><span class="tr"><i class="pub" style="left:0;right:0"></i></span>дом есть, но он уже общий</span><span><span class="tr"><i class="st" style="left:50%"></i></span>сожгли в 1942-м</span></div>
<div id="list"></div>
</div></section>
{views.strip()}
</main>
<section class="band" id="note"><div class="in">
<h2>Что здесь пока грубо</h2>
<p>Это список и набросок расстановки, а не готовая сцена. Люди и животные временные. Погода и время года везде одинаковые: летний вечер. Самих событий, вроде пожаров и боёв, на кадрах нет, видно только, что было до них и после.</p>
<p>Общие виды ниже ползунка показывают только 1898 год. Последняя остановка, наши дни с полем и дубом, не нарисована.</p>
</div></section>
<script>{{
const I={json.dumps(items, ensure_ascii=False, separators=(",", ":"))};
const Y={json.dumps(years, ensure_ascii=False, separators=(",", ":"))};
const $=i=>document.getElementById(i),pc=y=>Math.max(0,Math.min(100,(y-1800)/1.52));
const cur=(o,y)=>o.p.find(p=>p.a<=y&&(p.b===null||y<=p.b));
const span=p=>(p.a?p.a:"до 1800")+(p.b===null?", стоит":p.b===p.a?"":" – "+p.b);
let at=8,sel="к1",front="a",timer=0;
const bars=o=>o.p.map(p=>{{const e=p.b===null?1950:p.b,seg=(a,b,c)=>`<i class="${{c}}" style="left:${{pc(a)}}%;width:${{Math.max(.9,pc(b+1)-pc(a))}}%"></i>`;let h=seg(Math.max(1800,p.a),Math.min(e,1951.8),"");if(p.s)h+=seg(p.s[0],p.s[1],"off");for(const u of o.u)if(p.a<=u[1]&&u[0]<=e)h+=seg(Math.max(u[0],p.a),Math.min(u[1],e,1951.8),"pub");if(e===1942&&/сожгли/.test(p.e))h+=`<i class="st" style="left:${{pc(1943)}}%"></i>`;return h}}).join("");
const axis=`<div class="ax"><span style="height:0"></span><span>${{[1800,1850,1900,1950].map(y=>`<em style="left:${{pc(y)}}%">${{y}}</em>`).join("")}}</span></div>`;
$("list").innerHTML=["Три семьи","Общее","Остальные дворы"].map(g=>`<h3>${{g}}</h3>${{axis}}`+I.filter(o=>o.g===g).map(o=>`<button class="row" type="button" aria-expanded="false" data-k="${{o.k}}"><span>${{o.n}}</span><span class="tr">${{bars(o)}}</span></button>`).join("")).join("");
const bio=(o,y)=>{{const now=cur(o,y);return `<h3>${{o.n}}</h3><ol>${{o.p.map(p=>`<li class="${{p===now?"now":""}}"><b>${{span(p)}}</b><span>${{p.t}}.${{p.e?" "+p.e+".":""}}</span></li>`).join("")}}</ol>`+(o.d?`<small>Зависит от решения зрителя: ${{o.d}}.</small>`:"")}};
const card=()=>{{const o=I.find(o=>o.k===sel),y=Y[at].y;$("card").innerHTML=bio(o,y)+(cur(o,y)?"":`<small>В ${{y}} году ${{o.o.includes(y)?"здесь стоит одна печь":"здесь пусто"}}.</small>`);
document.querySelectorAll(".row").forEach(r=>r.classList.toggle("sel",r.dataset.k===sel));document.querySelectorAll("#dots button").forEach(r=>r.classList.toggle("sel",r.dataset.k===sel))}};
const draw=()=>{{const q=Y[at],im=$(front==="a"?"b":"a"),src=`gody/${{q.y}}.jpg`;$("y").textContent=q.y;$("t").textContent=q.t;$("n").textContent=q.n?"Дворов, где живут: "+q.n:"Дворов не осталось";$("year").setAttribute("aria-valuetext",q.y);
document.documentElement.style.setProperty("--p",pc(q.y)+"%");
const old=$(front),show=()=>{{if(Y[at]!==q)return;im.classList.add("on");old.classList.remove("on");front=im.id}};im.onload=show;im.alt="Деревня с высоты, "+q.y+" год";if(im.getAttribute("src")===src)show();else im.src=src;
$("dots").innerHTML=I.filter(o=>cur(o,q.y)||o.o.includes(q.y)).map(o=>`<button type="button" class="${{o.g==="Три семьи"?"fam":""}}" data-k="${{o.k}}" style="left:${{o.x*100}}%;top:${{o.y*100}}%" aria-label="${{o.n}}" title="${{o.n}}"></button>`).join("");card();
for(const d of[1,-1])if(Y[at+d])new Image().src=`gody/${{Y[at+d].y}}.jpg`}};
const stop=()=>{{clearInterval(timer);timer=0;$("stage").classList.remove("play");$("play").textContent="Пройти все годы"}};
$("year").addEventListener("input",e=>{{stop();at=+e.target.value;draw()}});
$("play").addEventListener("click",()=>{{if(timer)return stop();if(at===Y.length-1)at=-1;const step=()=>{{at++;$("year").value=at;draw();if(at===Y.length-1)stop()}};$("play").textContent="Остановить";$("stage").classList.add("play");timer=setInterval(step,2600);step()}});
$("dots").addEventListener("click",e=>{{const b=e.target.closest("button");if(b){{sel=b.dataset.k;card()}}}});
$("list").addEventListener("click",e=>{{const b=e.target.closest(".row");if(!b)return;const was=b.getAttribute("aria-expanded")==="true";document.querySelectorAll(".open").forEach(x=>x.remove());document.querySelectorAll(".row").forEach(r=>r.setAttribute("aria-expanded","false"));if(was)return;sel=b.dataset.k;card();b.setAttribute("aria-expanded","true");const d=document.createElement("div");d.className="open bio";d.innerHTML=bio(I.find(o=>o.k===sel),Y[at].y);b.after(d)}});
if(innerWidth<=700)$("pan").scrollLeft=250;
draw()}}</script>
</body>
</html>
"""
open("страница.html", "w").write(head + body); print(len(head + body), "байт", len(items), "мест")
