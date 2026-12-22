// мазковая живопись: слои кистей от крупной к мелкой, мазки вдоль формы, рельеф щетины
#include <stdlib.h>
#include <math.h>
#include <string.h>
static unsigned long long S=88172645463325252ULL;
static inline float rnd(){S^=S<<13;S^=S>>7;S^=S<<17;return (S>>40)/16777216.f;}
static inline float gs(){float u=rnd()+1e-6f,v=rnd();return sqrtf(-2*logf(u))*cosf(6.2831853f*v);}
static inline float cl(float x,float a,float b){return x<a?a:(x>b?b:x);}
#define IX(x,y) ((y)*W+(x))
// ref: размытый под кисть эталон, ori: угол вдоль мазка, det: маска детальности 0..1
void layer(float*can,float*hgt,const float*ref,const float*ori,const float*coh,const float*det,int W,int H,float w,float thr,float minl,float maxl,float jit,int bg,float detmin,float hscale){
  float sp=w*.50f; int gx=(int)(W/sp)+2,gy=(int)(H/sp)+2,n=gx*gy; int*ord=malloc(n*sizeof(int)); for(int i=0;i<n;i++)ord[i]=i;
  for(int i=n-1;i>0;i--){int j=(int)(rnd()*(i+1)); if(j>i)j=i; int t=ord[i];ord[i]=ord[j];ord[j]=t;}
  int*id=calloc(W*H,sizeof(int)); int sid=0;
  for(int q=0;q<n;q++){
    int cx=ord[q]%gx,cy=ord[q]/gx; float x=(cx+rnd()-.5f)*sp,y=(cy+rnd()-.5f)*sp; int ix=(int)cl(x,0,W-1),iy=(int)cl(y,0,H-1); int p=IX(ix,iy);
    if(det[p]<detmin*(0.55f+.9f*rnd()))continue;
    float e=0; int c=0; int r=(int)(w*.5f)+1; for(int j=-r;j<=r;j+=(r>4?r/3:1))for(int i=-r;i<=r;i+=(r>4?r/3:1)){int X=ix+i,Y=iy+j;if(X<0||Y<0||X>=W||Y>=H)continue;int k=IX(X,Y);float a=can[3*k]-ref[3*k],b=can[3*k+1]-ref[3*k+1],d=can[3*k+2]-ref[3*k+2];e+=sqrtf(a*a*.3f+b*b*.59f+d*d*.11f);c++;}
    if(!bg && e/c<thr)continue;
    float col[3]; for(int k=0;k<3;k++)col[k]=ref[3*p+k]; float jv=gs()*jit,jh=gs()*jit*.55f; col[0]=cl(col[0]*(1+jv)+jh*.5f,0,1.2f);col[1]=cl(col[1]*(1+jv),0,1.2f);col[2]=cl(col[2]*(1+jv)-jh*.6f,0,1.2f);
    // путь
    float PX[40],PY[40]; int np=0; float L=w*(minl+(maxl-minl)*rnd())*(.6f+.6f*coh[p]); float st=w*.55f+1.f; int m=(int)(L/st)+1; if(m>18)m=18;
    float X=x,Y=y,a0=ori[p]+gs()*.10f; if(rnd()<.5f)a0+=3.14159265f; float dx=cosf(a0),dy=sinf(a0);
    // отступаем назад на половину длины
    for(int b=0;b<m/2;b++){int k=IX((int)cl(X,0,W-1),(int)cl(Y,0,H-1));float a=ori[k];float ex=cosf(a),ey=sinf(a);if(ex*dx+ey*dy<0){ex=-ex;ey=-ey;}dx=.6f*dx+.4f*ex;dy=.6f*dy+.4f*ey;float l=sqrtf(dx*dx+dy*dy)+1e-6f;dx/=l;dy/=l;float NX=X-dx*st,NY=Y-dy*st;int k2=IX((int)cl(NX,0,W-1),(int)cl(NY,0,H-1));float d=fabsf(ref[3*k2]-ref[3*p])+fabsf(ref[3*k2+1]-ref[3*p+1])+fabsf(ref[3*k2+2]-ref[3*p+2]);if(d>.20f)break;X=NX;Y=NY;}
    PX[0]=X;PY[0]=Y;np=1;
    for(int b=0;b<m;b++){int k=IX((int)cl(X,0,W-1),(int)cl(Y,0,H-1));float a=ori[k];float ex=cosf(a),ey=sinf(a);if(ex*dx+ey*dy<0){ex=-ex;ey=-ey;}dx=.55f*dx+.45f*ex;dy=.55f*dy+.45f*ey;float l=sqrtf(dx*dx+dy*dy)+1e-6f;dx/=l;dy/=l;float NX=X+dx*st,NY=Y+dy*st;if(NX<-w||NY<-w||NX>W+w||NY>H+w)break;int k2=IX((int)cl(NX,0,W-1),(int)cl(NY,0,H-1));float d=fabsf(ref[3*k2]-ref[3*p])+fabsf(ref[3*k2+1]-ref[3*p+1])+fabsf(ref[3*k2+2]-ref[3*p+2]);if(d>.20f&&b>0)break;X=NX;Y=NY;PX[np]=X;PY[np]=Y;np++;}
    if(np<2){PX[1]=PX[0]+cosf(a0)*st;PY[1]=PY[0]+sinf(a0)*st;np=2;}
    float len[40];len[0]=0;for(int i=1;i<np;i++)len[i]=len[i-1]+hypotf(PX[i]-PX[i-1],PY[i]-PY[i-1]); float T=len[np-1]+1e-3f;
    float R=w*.5f*(.80f+.40f*rnd()); int nb=(int)(R*1.3f)+3; if(nb>48)nb=48; float br[50],bl[50]; for(int i=0;i<=nb+1;i++){br[i]=.45f+.55f*rnd();bl[i]=.72f+.38f*rnd();} float ph=rnd()*100; sid++;
    float load=.75f+.35f*rnd();
    for(int s=0;s<np-1;s++){float ax=PX[s],ay=PY[s],bx=PX[s+1],by=PY[s+1];int x0=(int)(fminf(ax,bx)-R-1),x1=(int)(fmaxf(ax,bx)+R+2),y0=(int)(fminf(ay,by)-R-1),y1=(int)(fmaxf(ay,by)+R+2);if(x0<0)x0=0;if(y0<0)y0=0;if(x1>W)x1=W;if(y1>H)y1=H;float vx=bx-ax,vy=by-ay,l2=vx*vx+vy*vy+1e-6f,ll=sqrtf(l2);
      for(int yy=y0;yy<y1;yy++)for(int xx=x0;xx<x1;xx++){int k=IX(xx,yy);if(id[k]==sid)continue;float t=((xx-ax)*vx+(yy-ay)*vy)/l2;if(t<0){if(s>0)t=0;else if(t*ll<-R*.55f)continue;}if(t>1){if(s<np-2)continue;else if((t-1)*ll>R*.55f)continue;}
        float tc=cl(t,0,1);float ox=xx-(ax+vx*tc),oy=yy-(ay+vy*tc);float sd=(vx*oy-vy*ox)/ll;float ds=hypotf(ox,oy);if(ds>R)continue;float v=cl(sd/R,-1,1);float along=(len[s]+tc*ll)/T;
        float fb=(v*.5f+.5f)*nb;int bi=(int)fb;float bf=fb-bi;float b=br[bi]*(1-bf)+br[bi+1]*bf;float bll=bl[bi]*(1-bf)+bl[bi+1]*bf;
        float ed=1-ds/R;float a=cl(ed*R*.85f,0,1);float dry=cl((bll-along*.92f)*3.2f+.35f,0,1);float al=a*cl(.35f+b*.95f,0,1)*(bg?1.f:(.30f+.70f*dry))*load;al=cl(al,0,bg?1.f:.97f);
        float ton=1+(b-.72f)*.17f;id[k]=sid;for(int c2=0;c2<3;c2++)can[3*k+c2]=can[3*k+c2]*(1-al)+col[c2]*ton*al;
        float hh=(b*.8f+.35f*(1-v*v)+.25f*expf(-ed*ed*R*R*.02f))*hscale;hgt[k]=hgt[k]*(1-al*.85f)+hh*al*.85f+0*ph;}
    }
  }
  free(ord);free(id);
}
// гладкое поле направлений: сглаженный тензор считается снаружи
