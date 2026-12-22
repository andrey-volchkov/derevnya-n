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
// добавлено для 1849 и 1861 годов
const LIT='#ffe3a0';
H.hair=(c=I)=>D('M-24 8C-32 -24 -14 -36 4 -34C20 -32 28 -20 24 -8L6 -14C-8 -12 -12 0 -10 14Z',c);
H.kartuz=(c=I)=>D('M-25 -13Q-42 -27 -32 -37Q-6 -47 24 -41Q42 -35 36 -23L26 -13Z',c)+D('M-26 -14H26V-2Q0 -8 -26 -1Z',c)+D('M18 -8Q38 -8 46 3Q34 7 18 1Z',c);
H.long=(c=I)=>D('M-12 10C-14 34 0 60 18 58C28 46 26 22 20 10Q4 22 -12 10Z',c);
H.brim=(c=I)=>D('M-58 -21Q0 -5 60 -25Q42 -35 26 -37C24 -57 14 -65 0 -63C-14 -63 -24 -53 -24 -35Q-44 -31 -58 -21Z',c);
// край лица, на который падает свет
H.lit=()=>D('M8 -23C17 -19 22 -11 21 0L27 7L20 11C19 19 12 25 4 25C11 12 13 -8 8 -23Z',LIT);
// фонарь: 0,0 это верх кольца, низ на y=74
const lamp=(x,y,A,s=1)=>at(x,y,s,`<path d="M-12 12a12 12 0 0 1 24 0" fill="none" stroke="${A}" stroke-width="4"/>`+D('M-18 14h36l5 10h-46Z',A)+`<path d="M-21 26h42l-4 40h-34Z" fill="#fff3cf" stroke="${A}" stroke-width="5"/>`+D('M0 34c8 10 8 18 0 24c-8-6-8-14 0-24Z',A)+D('M-22 66h44v8h-44Z',A));
const glow=(id,x,y,r,o=1)=>`<radialGradient id="${id}"><stop offset="0" stop-color="#ffd97a" stop-opacity="${o}"/><stop offset=".45" stop-color="#ffd97a" stop-opacity="${.55*o}"/><stop offset="1" stop-color="#ffd97a" stop-opacity="0"/></radialGradient><circle cx="${x}" cy="${y}" r="${r}" fill="url(#${id})"/>`;
const whistle=(x,y,A,{s=1,r=0,dir=1}={})=>at(x,y,s,D('M-24 -2L-2 -10Q16 -16 20 -4Q22 10 6 14Q-8 16 -16 6Z',A)+D('M16 -12l10-6l-2 14Z',A),r,dir);
const apple=(x,y,r=10,A='#8c2f2a')=>O(x,y,r,A)+L([[x-1,y-r+1],[x+2,y-r-6]],3,A);
module.exports={I,W,L,cut,D,O,G,at,H,head,foot,lamp,glow,whistle,apple,LIT};
