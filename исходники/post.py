import sys; sys.path.insert(0,'.')
import numpy as np, cv2, ctypes, math
from lib import fbm, sm, lin
TOP=0   # сколько строк неба добавлено сверху
def load_ext(stem,strip):
    global TOP
    a,az,aN=load(strip); b,bz,bN=load(stem); n=120; TOP=n; return np.concatenate([a[:n],b]),np.concatenate([az[:n],bz]),np.concatenate([aN[:n],bN])
def load(stem):
    import OpenEXR
    im=cv2.imread(stem+'.png')[...,::-1].astype(np.float32)/255.; f=OpenEXR.File(stem+'.exr',separate_channels=True); z=f.parts[1].channels['ViewLayer.Depth.Z'].pixels.astype(np.float32)
    n=f.parts[2].channels; N=np.stack([n['ViewLayer.Normal.'+k].pixels for k in 'XYZ'],-1).astype(np.float32); return im,z,N
srgb=lambda h: np.array([int(h[i:i+2],16)/255 for i in (1,3,5)],np.float32)
def rays(W,H,pitch=-9.3,az=-25,lens=30.5):
    f=lens/36*W; x,y=np.meshgrid(np.arange(W)+.5-W/2,TOP+(H-TOP)/2-np.arange(H)-.5); p=math.radians(pitch); d=np.stack([x/f,np.ones_like(x),y/f],-1); d/=np.linalg.norm(d,axis=-1,keepdims=True); c,s=math.cos(p),math.sin(p); d=np.stack([d[...,0],d[...,1]*c-d[...,2]*s,d[...,1]*s+d[...,2]*c],-1); return np.arctan2(d[...,0],d[...,1]),np.arcsin(d[...,2])   # азимут от оси камеры, высота
def sky(W,H,mode='natura'):
    a,e=rays(W,H); el=np.degrees(e); az=np.degrees(a); t=sm(-1,13,el)[...,None]
    if mode=='natura': c0,c1,c2=srgb('#f6e3c4'),srgb('#cfdbe0'),srgb('#86aecb')
    else: c0,c1,c2=srgb('#f7dca6'),srgb('#b9d2d2'),srgb('#5b94bd')
    B=np.where(t<.4,c0+(c1-c0)*(t/.4),c1+(c2-c1)*((t-.4)/.6)); glow=np.exp(-((az+34)/26)**2)*np.exp(-np.maximum(el,0)/7.); B=B+(srgb('#ffe2a8')-B)*(glow*.55)[...,None]
    v=1./(np.maximum(el,-.5)+3.4); U=az*.055+3.; V=v*9.5; k=1.9 if mode=='natura' else 1.55
    dens=lambda U,V: fbm(U*k,V*k,6,5,.54); D=dens(U,V); D2=dens(U-.09,V+.10)   # освещение слева
    lo,hi=(.50,.66) if mode=='natura' else (.46,.58); al=sm(lo,hi,D)*sm(-.5,1.6,el); lit=np.clip(.62+(D-D2)*5.5,0,1)[...,None]
    cl=srgb('#b9b8bf' if mode=='natura' else '#a9a7bb')*(1-lit)+srgb('#fff6e4' if mode=='natura' else '#fff3d2')*lit; return B*(1-al[...,None])+cl*al[...,None]
def project(P,W,H,loc=(18.5,-32,13.2),pitch=-9.3,az=-25,lens=30.5):
    P=np.asarray(P,float)-loc; a=math.radians(az); c,s=math.cos(a),math.sin(a); x=P[...,0]*c-P[...,1]*s; y=P[...,0]*s+P[...,1]*c; p=math.radians(pitch); cp,sp=math.cos(p),math.sin(p); yy=y*cp+P[...,2]*sp; zz=-y*sp+P[...,2]*cp; f=lens/36*W; return W/2+x/yy*f,TOP+(H-TOP)/2-zz/yy*f,yy
def smoke(im,z,tops,W,H,col,seed=0,h=7.,am=.55):
    X,Y=np.meshgrid(np.arange(W,dtype=np.float32),np.arange(H,dtype=np.float32))
    for i,p in enumerate(tops):
        x0,y0,d=project(p,W,H); s=30.5/36*W/d; hh=h*s; t=np.clip((y0-Y)/hh,0,1); m=(Y<y0)&(Y>y0-hh); cx=x0+hh*(.10*t+.95*t**1.7)+s*.35*np.sin(t*7+i*2)*t; w=s*(.20+1.55*t**.9); u=(X-cx)/w; nz=fbm(u*1.1+i*9,t*7.5-i*3,4,seed+i); a=np.exp(-u*u*1.3)*m*(1-t)**1.25*sm(.25,.62,nz)*am*sm(0,.03,t); a=a*(z>d-3); im=im*(1-a[...,None])+col*a[...,None]
    return im
def tops_():
    from scene_lay import LAYN; return LAYN
def grade(im,con=1.08,sat=1.08,warm=.02,vig=.22,grain=.010,bloom=.12,seed=1):
    H,W=im.shape[:2]; g=cv2.GaussianBlur(np.clip(im-.72,0,1),(0,0),W/110); im=im+g*bloom*3; l=im@np.array([.2126,.7152,.0722],np.float32); im=l[...,None]+(im-l[...,None])*sat; im=(im-.45)*con+.45; hi=sm(.4,.95,l)[...,None]; im=im+np.array([warm,warm*.35,-warm*.8],np.float32)*hi+np.array([-warm*.5,0,warm*.7],np.float32)*(1-hi)*.8
    x,y=np.meshgrid(np.linspace(-1,1,W),np.linspace(-1,1,H)); im=im*(1-vig*np.clip((x*x*.75+y*y*.85),0,1.6)[...,None]**1.6); im=im+np.random.default_rng(seed).normal(0,grain,(H,W,1)); return np.clip(im,0,1).astype(np.float32)
def save(im,p,q=94): cv2.imwrite(p,(np.clip(im,0,1)[...,::-1]*255+.5).astype(np.uint8),[cv2.IMWRITE_JPEG_QUALITY,q] if p.endswith('jpg') else [])
def natura(stem,mode='natura'):
    im,z,N=load_ext(stem,'F_strip') if stem=='F_natura' else load(stem); H,W=z.shape; S=sky(W,H,mode); far=(z>1e6).astype(np.float32); m=cv2.GaussianBlur(far,(0,0),.7*W/1920)[...,None]
    d=np.minimum(z,4000.); h=1-np.exp(-np.maximum(d-55,0)/(780 if mode=='natura' else 900)); a,e=rays(W,H); hz=srgb('#e9dcc6') if mode=='natura' else srgb('#c9d4d2'); h=np.where(far>.5,0,h); im=im*(1-h[...,None]*.86)+hz*h[...,None]*.86; im=np.where(far[...,None]>.5,S,im); b=cv2.GaussianBlur(im.astype(np.float32),(0,0),.65); ed=cv2.dilate(far,np.ones((3,3)))-cv2.erode(far,np.ones((3,3))); im=np.where(ed[...,None]>0,b,im)
    tp=[(-1.83,.61,7.9),(-1.5+.0,29,9.2),(22.4,27,9.0),(24.6,9.4,8.4),(-9,47,10.4),(5,84,13.),(9.5,63,10.)]; im=smoke(im,z,tp,W,H,srgb('#e9e4dc'),3); g=np.exp(-((a+.62)/.5)**2)*np.exp(-np.maximum(e+.02,0)/.16)*sm(-.32,.0,e); im=im+(srgb('#ffd890')*(g*.16)[...,None]); return im.astype(np.float32),z,N,far
def paint(ref,z,far,seed=3):
    lib=ctypes.CDLL('./paint.so'); H,W=z.shape; k=W/1920.; L=cv2.GaussianBlur(ref,(0,0),1.6*k)@np.array([.3,.59,.11],np.float32); gx=cv2.Sobel(L,cv2.CV_32F,1,0,ksize=3); gy=cv2.Sobel(L,cv2.CV_32F,0,1,ksize=3)
    def tens(s): a,b,c=[cv2.GaussianBlur(q,(0,0),s*k) for q in (gx*gx,gy*gy,gx*gy)]; th=.5*np.arctan2(2*c,a-b)+np.pi/2; co=np.sqrt((a-b)**2+4*c*c)/(a+b+1e-7); return th.astype(np.float32),co.astype(np.float32),(a+b)
    can=np.empty_like(ref); can[:]=srgb('#b08a5a'); can=np.ascontiguousarray(can); hg=np.zeros((H,W),np.float32); ed=np.sqrt(np.maximum(tens(5)[2],0)); near=np.clip(1.15-np.minimum(z,400)/150.,0,1); det=np.clip(ed/np.percentile(ed,93),0,1)*(.42+.75*near)*(1-far*.75); det=np.ascontiguousarray(cv2.GaussianBlur(det.astype(np.float32),(0,0),3*k))
    F=ctypes.POINTER(ctypes.c_float); P=lambda a:a.ctypes.data_as(F); f=ctypes.c_float
    for w,thr,l0,l1,j,bg,dm,hs,ts in ((64,.0,2.5,5.5,.07,1,0.,1.0,20),(38,.035,2.5,6.,.065,0,0.,1.0,13),(21,.040,2.5,6.5,.06,0,.0,.9,8),(12,.045,2.5,6.5,.05,0,.10,.75,5),(7,.048,2.,6.,.04,0,.24,.55,3.2),(4.2,.05,2.,5.,.03,0,.42,.4,2.2)):
        r=np.ascontiguousarray(cv2.GaussianBlur(ref,(0,0),max(w*k*.22,.3)).astype(np.float32)); th,co,_=tens(ts); sk=far>.5; a0=np.radians(-6)+.35*(fbm(np.arange(W)[None]*.004/k,np.arange(H)[:,None]*.009/k,3,9)-.5)*2; th=np.where(sk&(co<.55),a0,th).astype(np.float32); th=np.ascontiguousarray(th); co=np.ascontiguousarray(co)
        lib.layer(P(can),P(hg),P(r),P(th),P(co),P(det),W,H,f(w*k),f(thr),f(l0),f(l1),f(j),bg,f(dm),f(hs))
    h=cv2.GaussianBlur(hg,(0,0),.7*k); nx=cv2.Sobel(h,cv2.CV_32F,1,0,ksize=3)*.5; ny=cv2.Sobel(h,cv2.CV_32F,0,1,ksize=3)*.5; x,y=np.meshgrid(np.arange(W),np.arange(H)); wv=(np.sin(x*2*np.pi/(3.4*k))*np.sin(y*2*np.pi/(3.4*k)+(x//max(int(3.4*k),1)%2)*np.pi)).astype(np.float32)
    sh=1-.42*np.clip((nx*.75+ny*.66)*1.15,-.6,.6); sp=np.clip(-(nx*.75+ny*.66)-.10,0,1)**1.4*.32; out=can*sh[...,None]*(1+.016*wv[...,None])+sp[...,None]*.5; return out.astype(np.float32)
def maket(stem,burnt=False):
    im,z,N=load(stem); H,W=z.shape
    # фон студии: гладкая подгонка вместо пятен света
    look=np.array([-1.9,13.0,-1.9]); C=np.array([64,-104,52.]); f=(look-C)/np.linalg.norm(look-C); r=np.cross(f,[0,0,1]); r/=np.linalg.norm(r); u=np.cross(r,f); k=36/48.5/W; x,y=np.meshgrid((np.arange(W)+.5-W/2)*k,(H/2-np.arange(H)-.5)*k); D=f+x[...,None]*r+y[...,None]*u; P=C+D*z[...,None]
    zf=np.median(P[-60:-10,20:200,2]); obj=((P[...,2]>zf+.35)&(np.abs(P[...,0]+4.5)<46)&(np.abs(P[...,1]-18)<43)); obj=cv2.dilate(obj.astype(np.uint8),np.ones((3,3))); dist=cv2.distanceTransform(1-obj,cv2.DIST_L2,5); st=dist>0
    X=np.linspace(-1,1,W)[None]*np.ones((H,1)); Y=np.linspace(-1,1,H)[:,None]*np.ones((1,W)); B=np.stack([X**i*Y**j for i in range(3) for j in range(3) if i+j<=2],-1); sel=(dist>14)&~((X>.86)&(Y>.45)); idx=np.flatnonzero(sel.ravel())[::37]; A=B.reshape(-1,B.shape[-1])[idx]; T=im.reshape(-1,3)[idx]; c=np.linalg.lstsq(A,T,rcond=None)[0]; fit=np.clip(B@c,0,1); w=sm(4,70,dist)[...,None]; im=np.where(st[...,None],im*(1-w)+fit*w,im).astype(np.float32)
    im=im*(1.16 if burnt else 1.0); return grade(im,1.16 if not burnt else 1.10,1.16 if not burnt else 1.02,.022 if not burnt else .004,.26 if not burnt else .34,.006,.10,2)
def close(stem):
    im,z,N=load(stem); H,W=z.shape; C=np.array([13.2,-19.0,5.0]); L=np.array([1.7,.5,2.55]); f=(L-C)/np.linalg.norm(L-C); r=np.cross(f,[0,0,1]); r/=np.linalg.norm(r); u=np.cross(r,f); F=37/36*W
    def pj(P): q=np.asarray(P,float)-C; d=q@f; return W/2+(q@r)/d*F,H/2-(q@u)/d*F,d
    d=np.minimum(z,400.); h=(1-np.exp(-np.maximum(d-24,0)/95.))*.62; bg=(d>150); g=np.linspace(0,1,H)[:,None]; hz=srgb('#20262c')*(1-g[...,None])+srgb('#4a4a48')*g[...,None]; im=im*(1-h[...,None])+hz*h[...,None]
    X,Y=np.meshgrid(np.arange(W,dtype=np.float32),np.arange(H,dtype=np.float32))
    for i,(p,hh,am,c) in enumerate((((1.6,.3,.5),11.,.72,'#6d6a68'),((4.4,-.6,.4),8.,.55,'#5c5a59'),((-7.6,14.6,.4),13.,.60,'#55555a'),((22.6,9.5,.6),12.,.55,'#55555a'))):
        x0,y0,dd=pj(p); s=F/dd; hp=hh*s; t=np.clip((y0-Y)/hp,0,1); m=(Y<y0+2)&(Y>y0-hp); cx=x0+hp*(-.06*t-.55*t**1.6)+s*.5*np.sin(t*6+i*2)*t; w=s*(.45+2.6*t**.85); uu=(X-cx)/w; nz=fbm(uu*.9+i*9,t*5.5-i*3,5,31+i); a=np.exp(-uu*uu*1.1)*m*(1-t)**1.1*sm(.28,.70,nz)*am*sm(0,.05,t)*(z>dd-4); im=im*(1-a[...,None])+srgb(c)*a[...,None]
    return grade((im*1.13).astype(np.float32),1.10,.94,.006,.26,.007,.10,4)
if __name__=='__main__':
    if sys.argv[1]=='close': save(close(sys.argv[2]),sys.argv[3]); sys.exit()
    if sys.argv[1] in('maket','burnt'): save(maket(sys.argv[2],sys.argv[1]=='burnt'),sys.argv[3]); sys.exit()
    what,stem,out=sys.argv[1:4]
    crop=lambda q: cv2.resize(q[46:46+1146,30:1890],(1920,1183),interpolation=cv2.INTER_CUBIC) if TOP else q
    if what=='natura': im,z,N,far=natura(stem); save(grade(crop(im),1.10,1.06,.025,.20),out)
    if what=='paint':
        im,z,N,far=natura(stem,'paint'); im=crop(im); z=cv2.resize(z[46:46+1146,30:1890],(1920,1183),interpolation=cv2.INTER_NEAREST) if TOP else z; im=cv2.resize(im,(1920,1080),interpolation=cv2.INTER_CUBIC) if im.shape[1]<1920 else im; z=cv2.resize(z,(im.shape[1],im.shape[0]),interpolation=cv2.INTER_NEAREST); far=(z>1e6).astype(np.float32)
        l=(im@np.array([.2126,.7152,.0722],np.float32))[...,None]; ref=l+(im-l)*1.30; ref=(ref-.45)*1.12+.47; sh=1-sm(.10,.46,l); ref=ref+sh*(srgb('#3b4a78')-.30)*.30+sm(.45,.85,l)*np.array([.035,.018,-.035],np.float32); p=paint(np.clip(ref,0,1).astype(np.float32),z,far); save(grade(p,1.04,1.05,.01,.14,.004,.05),out)
