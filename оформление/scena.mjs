// Год внутри самой сцены: node scena.mjs A|B|C. Берёт собранную деревню, ставит в неё год и снимает кадр
import fs from 'node:fs'
const { open } = await import((process.env.PAGE || '../сцена/tools/page.mjs'))
const O = JSON.parse(process.argv[3] || '{}'); const W = O.w || 2880, H = Math.round(W * 9 / 16)
const { page, close } = await open({ query: '?shot&god=1898', width: W, height: H, root: process.env.ROOT })
await page.waitForFunction(() => window.app, null, { timeout: 60000 }); await page.evaluate(() => window.app.ready)
for (const v of process.argv[2]) {
  const png = 'data:image/png;base64,' + fs.readFileSync(`tex-${v}.png`).toString('base64')
  const url = await page.evaluate(async ({ v, png, O }) => {
    const a = window.app, { T, U, scene, camera, renderer } = a; const im = new Image(); im.src = png; await im.decode()
    U.uTime.value = 3; a.rig.jump('prud'); a.rig.aim(); camera.fov = 40; camera.updateProjectionMatrix(); camera.updateMatrixWorld()
    const eye = camera.position.clone(); const f = new T.Vector3(0, 0, -1).applyQuaternion(camera.quaternion); f.y = 0; f.normalize(); const right = new T.Vector3(-f.z, 0, f.x); const up = new T.Vector3(0, 1, 0)
    const extra = []; let glass = null; const real = renderer.render; renderer.render = function (s, c) { if (c.isPerspectiveCamera && s !== scene && c !== camera) glass = s; return real.call(this, s, c) }; a.draw(); renderer.render = real
    const V = 'in vec3 position; in vec2 uv; uniform mat4 viewMatrix, projectionMatrix; out vec2 q; void main() { q = uv; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }'
    const plane = (tex, c, w, h, yaw, frag, u = {}, o = {}, order = 30) => { const r = right.clone().applyAxisAngle(up, yaw); const p = [[-1, 0], [1, 0], [1, 1], [-1, 1]].flatMap(([i, j]) => c.clone().addScaledVector(r, i * w / 2).addScaledVector(up, j * h).toArray()); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3])
      const m = new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: 'precision highp float;' + V, fragmentShader: 'precision highp float; uniform sampler2D t, d; in vec2 q; out vec4 o;' + frag, uniforms: { t: { value: tex }, ...u }, side: T.DoubleSide, ...o }); for (const s of [scene, glass]) if (s) { const k = new T.Mesh(g, m); k.frustumCulled = false; k.matrixAutoUpdate = false; k.renderOrder = order; s.add(k); extra.push([s, k]) } }
    let keep = null
    if (v === 'A') {
      const t = new T.Texture(im); t.colorSpace = T.NoColorSpace; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = 8; t.needsUpdate = true; const D = O.d || 215, h = O.h || 56, wd = h * 3, side = O.side ?? 6; const c = eye.clone().addScaledVector(f, D).addScaledVector(right, side); c.y = O.y ?? a.land.height(c.x, c.z) - 1
      const yaw = O.yaw ?? .16, back = f.clone().applyAxisAngle(up, yaw); for (let i = 0; i <= 16; i++) plane(t, c.clone().addScaledVector(back, i * .42), wd, h, yaw, 'uniform float k; void main() { vec4 c = texture(t, q); if (c.a < .5) discard; vec3 s = c.rgb; s = mix(s * vec3(1.14, 1.07, .98), s * vec3(.52, .45, .50), k); s = mix(s, vec3(.80, .74, .78), .10); o = vec4(s, 1.); }', { k: { value: i ? .75 : 0 } })
    }
    if (v === 'C') { const t = new T.Texture(im); t.colorSpace = T.NoColorSpace; t.minFilter = T.LinearMipmapLinearFilter; t.premultiplyAlpha = false; t.needsUpdate = true; const h = O.h || 278, c = eye.clone().addScaledVector(f, 700).addScaledVector(right, O.side || 0); c.y = O.y ?? -50; plane(t, c, h * 4700 / 1700, h, 0, 'void main() { vec4 c = texture(t, q); o = vec4(c.rgb, c.a * .92); }', {}, { transparent: true, depthWrite: false }, 90) }
    if (v === 'D') { const t = new T.Texture(im); t.colorSpace = T.NoColorSpace; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.needsUpdate = true; const h = O.h || 460, c = eye.clone().addScaledVector(f, 700).addScaledVector(right, O.side ?? -22); c.y = O.y ?? -122; plane(t, c, h * 4700 / 1700, h, 0, 'void main() { float a = 1. - texture(t, q).r; if (a < .5) discard; float k = smoothstep(.36, .66, q.y); vec2 p = q * vec2(4.7, 1.7); vec3 n = texture(d, p * vec2(1.1, 2.6)).rgb, m = texture(d, p * vec2(.5, 1.1) + .3).rgb; k = clamp(k + (n.r - .5) * .35 + (m.g - .5) * .3, 0., 1.); vec3 s = mix(vec3(.93, .62, .40), vec3(.70, .15, .10), k) * (.84 + .32 * n.b); o = vec4(s, 1.); }', { d: { value: U.uDaub.value } }, {}, 30) }
    if (v === 'B') {
      keep = [U.uFluff.value, U.uShade.value]; const N = 4096, cv = document.createElement('canvas'); cv.width = cv.height = N; const x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, N, N); const k = N / 540
      a.look(O.p || [-52, -205, 150], O.t || [-24, 12, 0], 40); camera.updateMatrixWorld(); const F = new T.Vector3(0, 0, -1).applyQuaternion(camera.quaternion); F.y = 0; F.normalize(); const R = new T.Vector3(-F.z, 0, F.x)
      const at = O.at || [-26, 34], w = O.w2 || 235, h = w / 3 * (O.tall || 1.45); const u0 = at[0] / 540 + 3 * -.0016 + U.uSail.value.x, v0 = -at[1] / 540 + 3 * .0005 + U.uSail.value.y; const c2 = document.createElement('canvas'); c2.width = im.width; c2.height = im.height; const y = c2.getContext('2d'); y.drawImage(im, 0, 0)
      for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) { x.save(); x.setTransform(R.x * w * k / im.width, R.z * w * k / im.width, -F.x * h * k / im.height, -F.z * h * k / im.height, (((u0 % 1) + 1) % 1 + i) * N, (((v0 % 1) + 1) % 1 + j) * N); x.filter = 'blur(3px)'; x.globalCompositeOperation = 'darken'; x.drawImage(c2, -im.width / 2, -im.height / 2); x.restore() }
      const t = new T.Texture(cv); t.colorSpace = T.NoColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.flipY = false; t.minFilter = T.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true; U.uFluff.value = t; U.uShade.value = O.shade ?? .05; keep.push(U.uSunC.value.clone()); U.uSunC.value.multiplyScalar(O.sun || 1.25)
    }
    a.draw(); a.draw(); const url = renderer.domElement.toDataURL('image/jpeg', .94); for (const [s, k] of extra) s.remove(k); if (keep) { U.uFluff.value = keep[0]; U.uShade.value = keep[1]; U.uSunC.value.copy(keep[2]) } return url
  }, { v, png, O })
  fs.writeFileSync(`kadr/${v}.jpg`, Buffer.from(url.split(',')[1], 'base64')); console.log(v)
}
await close()
