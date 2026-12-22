import sys, time, json; sys.path.insert(0,'.')
from scene import *
# python shot.py style state out W H spp q
style,state,out=sys.argv[1:4]; q=float(sys.argv[4])
opt=json.loads(sys.argv[5]) if len(sys.argv)>5 else {}
bpy.ops.wm.read_factory_settings(use_empty=True); s=bpy.context.scene
CAM=dict(natura=dict(loc=(18.5,-32,13.2),az=-25,pitch=-11,lens=36), maket=dict(loc=(58,-84,56),look=(3.2,9.5,-.6),lens=62))[style]; CAM.update(opt.get('cam',{}))
t0=time.time(); W=build(style,state,CAM['loc'],q,wooden=(style=='maket')); print('built',round(time.time()-t0,1),flush=True)
s['zfloor']=getattr(W,'zfloor',0.); bpy.ops.wm.save_as_mainfile(filepath=out+'.blend',compress=False); print('blend',round(time.time()-t0,1))
