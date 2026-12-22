// Общие части силуэтов. Все фигуры плоские, земля в ячейке 360x300 на y=278
const I='#23211c',W='#fff';
const L=(pts,w,c=I,extra='')=>`<path d="M${pts.map(p=>p.join(' ')).join(' L')}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
// рука с обводкой цветом фона; t: доля первого отрезка, где обводки нет (плечо сливается с телом)
const cut=(bg,pts,w,g=6,t=.4,c=I)=>{const [a,b]=pts,m=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];return L(pts,w+g,bg)+L(pts,w,c)+(t?L([a,m],w+g+1.5,c):'')};
const D=(d,f=I,extra='')=>`<path d="${d}" fill="${f}" ${extra}/>`;
const O=(x,y,r,f=I,extra='')=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" ${extra}/>`;
const G=(tone,y=278)=>`<path d="M0 ${y}H360V300H0Z" fill="${tone}"/>`;
const at=(x,y,s,inner,r=0,dir=1)=>`<g transform="translate(${x} ${y}) rotate(${r}) scale(${dir*s} ${s})">${inner}</g>`;
// голова в профиль, смотрит вправо; dir=-1 влево
const H={
 face:(c=I)=>D('M-22 0C-24 -16 -12 -26 2 -24C16 -22 22 -12 21 0L27 7L20 11C19 19 12 25 2 25C-12 25 -20 14 -22 0Z',c),
 bowl:(c=I)=>D('M-27 10C-34 -20 -17 -35 4 -33C21 -31 27 -18 24 -7L6 -13C-6 -13 -10 0 -9 12Z',c),
 beard:(c=I)=>D('M-12 12C-13 30 2 46 18 40C25 30 23 18 19 11Z',c),
 stubble:(c=I)=>D('M-10 14C-10 26 2 34 14 30C20 25 21 17 18 12Z',c),
 cap:(c=I)=>D('M-25 -4L-26 -15Q-33 -25 -31 -31Q-22 -40 2 -40Q28 -40 35 -30Q36 -23 28 -14L28 -3Q2 -10 -25 -4Z',c),
 band:(c=I)=>'',
 lock:()=>D('M3 -34C15 -32 24 -23 27 -9C21 -13 13 -15 7 -13C3 -19 1 -27 3 -34Z',W)
};
const head=(x,y,parts,{r=0,dir=1,s=1,c=I}={})=>at(x,y,s,parts.map(p=>H[p](c)).join(''),r,dir);
const foot=(x,y,dir=1,s=1,c=I)=>at(x,y,s,D('M-10 0q0-13 12-13h12q14 2 15 13Z',c),0,dir);
module.exports={I,W,L,cut,D,O,G,at,H,head,foot};
