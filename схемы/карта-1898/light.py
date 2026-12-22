import sys, time, json; sys.path.insert(0,'.')
from assets import *
# python light.py blend style state out W H spp opts
blend,style,state,out=sys.argv[1:5]; Wd,Hg,spp=map(int,sys.argv[5:8]); opt=json.loads(sys.argv[8]) if len(sys.argv)>8 else {}
bpy.ops.wm.open_mainfile(filepath=blend); s=bpy.context.scene
class W: zfloor=s.get('zfloor',0.)
CAM=dict(natura=dict(loc=(18.5,-32,13.2),az=-25,pitch=-9.3,lens=30.5), maket=dict(loc=(64,-104,52),look=(-1.9,13.0,-1.9),lens=48.5))[style]; CAM.update(opt.get('cam',{}))
c=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',c); s.collection.objects.link(co); s.camera=co; co.location=CAM['loc']; c.lens=CAM['lens']; c.clip_end=6000; c.sensor_width=36
if 'top' in CAM:
    cx,cy,tw,th=CAM['top']; c.type='ORTHO'; c.ortho_scale=max(tw,th); co.location=(cx,cy,400); co.rotation_euler=(0,0,0)
elif 'look' in CAM: co.rotation_euler=(Vector(CAM['look'])-Vector(CAM['loc'])).to_track_quat('-Z','Y').to_euler()
else: co.rotation_euler=(math.radians(90+CAM['pitch']),0,math.radians(-CAM['az']))
w=bpy.data.worlds.new('w'); s.world=w; w.use_nodes=True; nt=w.node_tree; nt.nodes.clear(); N=nt.nodes.new; l=nt.links.new; o=N('ShaderNodeOutputWorld'); bg=N('ShaderNodeBackground'); l(bg.outputs[0],o.inputs[0])
def sun(rot,el,e,col,ang):
    L=bpy.data.lights.new('sun','SUN'); L.energy=e; L.color=col; L.angle=math.radians(ang); ob=bpy.data.objects.new('sun',L); s.collection.objects.link(ob); d=Vector((math.sin(rot)*math.cos(el),math.cos(rot)*math.cos(el),math.sin(el))); ob.rotation_euler=d.to_track_quat('Z','Y').to_euler(); return ob
def area(loc,look,size,e,col):
    L=bpy.data.lights.new('a','AREA'); L.size=size; L.energy=e; L.color=col; ob=bpy.data.objects.new('a',L); s.collection.objects.link(ob); ob.location=loc; ob.rotation_euler=(Vector(loc)-Vector(look)).to_track_quat('Z','Y').to_euler(); return ob
if style=='natura':
    burnt=state=='burnt'; rot=math.radians(opt.get('sun',230)); el=math.radians(opt.get('el',22 if not burnt else 12))
    sk=N('ShaderNodeTexSky'); sk.sky_type='MULTIPLE_SCATTERING'; sk.sun_disc=False; sk.sun_elevation=el; sk.sun_rotation=rot; sk.aerosol_density=2.2
    sun(rot,el,4.6 if not burnt else 1.6,(1,.80,.56),1.2)
    # облака
    tc=N('ShaderNodeTexCoord'); sp=N('ShaderNodeSeparateXYZ'); l(tc.outputs['Generated'],sp.inputs[0]); mz=N('ShaderNodeMath'); mz.operation='ADD'; mz.inputs[1].default_value=.10; l(sp.outputs[2],mz.inputs[0]); cb=N('ShaderNodeCombineXYZ')
    for i in range(2): dv=N('ShaderNodeMath'); dv.operation='DIVIDE'; l(sp.outputs[i],dv.inputs[0]); l(mz.outputs[0],dv.inputs[1]); l(dv.outputs[0],cb.inputs[i])
    n1=N('ShaderNodeTexNoise'); n1.inputs['Scale'].default_value=.62; n1.inputs['Detail'].default_value=9; n1.inputs['Roughness'].default_value=.56; n1.inputs['Distortion'].default_value=.35; l(cb.outputs[0],n1.inputs[0]); rp=N('ShaderNodeValToRGB'); e=rp.color_ramp.elements; e[0].position=.47; e[1].position=.70; l(n1.outputs[0],rp.inputs[0])
    mx=N('ShaderNodeMix'); mx.data_type='RGBA'; ml=N('ShaderNodeVectorMath'); ml.operation='SCALE'; ml.inputs[3].default_value=.115 if not burnt else .06; l(sk.outputs[0],ml.inputs[0]); l(rp.outputs[0],mx.inputs[0]); l(ml.outputs[0],mx.inputs[6]); mx.inputs[7].default_value=(1.05,.93,.82,1) if not burnt else (.42,.40,.40,1); l(mx.outputs[2],bg.inputs[0]); bg.inputs[1].default_value=1.
else:
    burnt=state=='burnt'
    bg.inputs[0].default_value=(.060,.074,.082,1); bg.inputs[1].default_value=1.
    sun(math.radians(opt.get('sun',262)),math.radians(opt.get('el',36)),opt.get("key",11.) if not burnt else opt.get("key",5.),(1,.86,.66) if not burnt else (.82,.90,1),3.2)
    area((-60,-60,95),(0,10,0),75,opt.get("fill",230000)*(1 if not burnt else .55),(.80,.90,1)); area((75,70,50),(0,10,0),45,opt.get("rim",90000)*(1 if not burnt else .6),(1,.80,.58) if not burnt else (1,.5,.25))
    m=NT('stage'); m.out(m.pb('#4a5552' if not burnt else '#2c2f33',1.,spec=0.)); F=MB(); th=np.linspace(0,1,40); pr=np.concatenate([[(-400,W.zfloor),(140,W.zfloor)],[(140+130*math.sin(a),W.zfloor+130-130*math.cos(a)) for a in np.linspace(0,math.pi/2,24)],[(270,W.zfloor+500)]]); 
    dv=nrm(np.array([CAM['look'][0]-CAM['loc'][0],CAM['look'][1]-CAM['loc'][1]])); pv=np.array([-dv[1],dv[0]]); G=np.array([[(dv[0]*a+pv[0]*b,dv[1]*a+pv[1]*b,z) for b in (-700,700)] for a,z in pr]); F.grid(G,0,flip=False); F.build('stage',[m.m])
    c.dof.use_dof=True; c.dof.focus_distance=(Vector((1.5,-3.5,2))-Vector(CAM['loc'])).length; c.dof.aperture_fstop=opt.get('f',.16)
if opt.get('soot'):   # soot_on: копоть на печи
  for mn,sc_,lo_,hi_ in (('brick',1.5,.40,.66),('plaster',.42,.50,.72)):
    m=bpy.data.materials[mn]; nt=m.node_tree; pb=next(n for n in nt.nodes if n.type=='BSDF_PRINCIPLED'); src=pb.inputs['Base Color'].links[0].from_socket
    g=nt.nodes.new('ShaderNodeNewGeometry'); mp=nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(1.6,1.6,.55); nt.links.new(g.outputs['Position'],mp.inputs[0]); n=nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=sc_; n.inputs['Detail'].default_value=9; n.inputs['Roughness'].default_value=.66; nt.links.new(mp.outputs[0],n.inputs[0])
    r=nt.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position=lo_; r.color_ramp.elements[1].position=hi_; nt.links.new(n.outputs[0],r.inputs[0]); mx=nt.nodes.new('ShaderNodeMix'); mx.data_type='RGBA'; nt.links.new(r.outputs[0],mx.inputs[0]); nt.links.new(src,mx.inputs[6]); mx.inputs[7].default_value=(.030,.025,.022,1); nt.links.new(mx.outputs[2],pb.inputs['Base Color'])
s.render.engine='CYCLES'; cy=s.cycles; cy.samples=spp; cy.use_adaptive_sampling=True; cy.adaptive_threshold=.03; cy.use_denoising=True; cy.max_bounces=5; cy.diffuse_bounces=2; cy.glossy_bounces=2; cy.transmission_bounces=3; cy.transparent_max_bounces=4; cy.sample_clamp_indirect=4; cy.caustics_reflective=False; cy.caustics_refractive=False
s.render.resolution_x=Wd; s.render.resolution_y=Hg; s.render.use_persistent_data=False; vl=s.view_layers[0]; vl.use_pass_z=True; vl.use_pass_normal=True
s.view_settings.view_transform='AgX'; s.view_settings.look=opt.get('look','AgX - Medium High Contrast' if style=='natura' else 'AgX - Base Contrast'); s.view_settings.exposure=opt.get('exp',(.35 if style=='natura' else .1) if state=='live' else .45)
bd=opt.get('border')
if bd: s.render.use_border=True; s.render.use_crop_to_border=True; s.render.border_min_x,s.render.border_max_x,s.render.border_min_y,s.render.border_max_y=bd
ims=s.render.image_settings
try: ims.media_type='MULTI_LAYER_IMAGE'
except Exception: pass
ims.file_format='OPEN_EXR_MULTILAYER'; ims.color_depth='16'; s.render.filepath=out+'.exr'
t0=time.time(); bpy.ops.render.render(write_still=True); print('render',round(time.time()-t0,1),flush=True)
im=bpy.data.images.get('Render Result')
try: ims.media_type='IMAGE'
except Exception: pass
ims.file_format='PNG'; ims.color_depth='8'; im.save_render(out+'.png',scene=s); print('saved',out,flush=True)
