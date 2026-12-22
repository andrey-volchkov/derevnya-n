import math, plan98 as P
pts={h['id']:(h['x'],h['y']) for h in P.yards()}; pts.update(INN=P.INN,CH=P.CHURCH,MAN=P.MANOR,M1=P.MILLS[0],M2=P.MILLS[1],CEM=P.CEM[:2],SM=P.SMITHY)
def proj(cam,x,y,z=2,W=1600,H=900):
    (cx,cy,cz),az,p,lens=cam; az,p=math.radians(az),math.radians(p); f=lens/36*W
    vx,vy,vz=x-cx,y-cy,z-cz; X=vx*math.cos(az)-vy*math.sin(az); Y=vx*math.sin(az)+vy*math.cos(az); d=Y*math.cos(p)+vz*math.sin(p); u=-Y*math.sin(p)+vz*math.cos(p)
    return W/2+X/d*f, H/2-u/d*f, d
if __name__=="__main__":
    best=[]
    for cx in range(120,300,20):
        for cy in range(-420,-200,20):
            for z in (120,140,160,180):
                for az in range(-46,-18,4):
                    for p in (-20,-23,-26,-29):
                        for lens in (30,34,38,42):
                            c=((cx,cy,z),az,p,lens); q=[proj(c,*v) for v in pts.values()]
                            xs=[a for a,_,_ in q]; ys=[b for _,b,_ in q]
                            if min(xs)<45 or max(xs)>1555 or min(ys)<110 or max(ys)>860: continue
                            area=(max(xs)-min(xs))*(max(ys)-min(ys)); best.append((area,c,round(min(ys)),round(max(ys)),round(min(xs)),round(max(xs))))
    best.sort(reverse=True); [print(b) for b in best[:8]]
