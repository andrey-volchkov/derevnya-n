// Полевые цветы: вблизи настоящие, дальше цветная точка того же цвета и на том же месте.
import * as T from 'three'
import { material } from './light.js'
import { plantGeometry, plantMaterial } from './trees.js'
import { CX, CY } from './land.js'

const KINDS = [['daisy0', [0.86, 0.84, 0.74], 0.030], ['daisy0', [0.86, 0.84, 0.74], 0.030], ['corn0', [0.075, 0.11, 0.52], 0.030], ['poppy0', [0.66, 0.045, 0.02], 0.042], ['tansy0', [0.70, 0.44, 0.03], 0.034]]
const DOT_V = /* glsl */`
in vec3 position; in vec4 iP; in vec4 iC; uniform float uFrom; out vec3 vC;
void main() {
  vec3 p = iP.xyz; float d = distance(p, uEye); vC = vec3(0.); gl_Position = vec4(2., 2., 2., 1.); if (d < uFrom || d > 120.) return;
  float ph = p.x * 1.7 + p.z * 2.3; p.xz += vec2(.8, .6) * (sin(uTime * 1.7 + ph) * .012 * uWind); vec3 f = normalize(uEye - p), r = normalize(vec3(f.z, 0., -f.x)), u = cross(f, r); float s = max(iC.w, uPx * d * .75);
  vec4 q = vec4(p + r * (position.x * s) + u * (position.y * s) + f * .05, 1.); gl_Position = projectionMatrix * viewMatrix * q; vC = air(tone(iC.rgb * (uSunCol * (.62 * sunAt(p)) + skyLight(vec3(0., 1., 0.)) * .8) / PI), p);
}`

export class Flowers {
  constructor (pk, land, packs) {
    const c = pk.arr('cover_near'); let s = 9; const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 }; this.items = []; this.group = new T.Group(); const R = 62
    for (let i = 0; i < 26000; i++) {
      const u = rnd(); const v = rnd(); const b = rnd(); const k = Math.floor(rnd() * 5); const X = (u * 2 - 1) * R; const Y = (v * 2 - 1) * R; const o = (Math.floor((Y + 64) * 8) * 1024 + Math.floor((X + 64) * 8)) * 4; if (c[o + 1] || c[o + 3] < 127 || c[o] < 70 || b > 0.8) continue
      const x = X + CX; const z = -(Y + CY); const sc = 0.95 + rnd() * 0.5; const y = land.height(x, z) + 0.15 + 0.15 * rnd(); this.items.push({ p: new T.Vector3(x, y, z), k, sc, M: new T.Matrix4().makeRotationY(rnd() * 6.28).scale(new T.Vector3(sc, sc, sc)).setPosition(x, y, z) })
    }
    const n = this.items.length; this.near = ['daisy0', 'corn0', 'poppy0', 'tansy0'].map(name => { const g = plantGeometry(packs, name); const m = new T.InstancedMesh(g, plantMaterial(), 700); m.frustumCulled = false; m.count = 0; m.renderOrder = 26; m.userData.noShadow = true; m.userData.name = name; m.userData.tris = g.index.count / 3; m.userData.top = g.boundingBox.max.y; this.group.add(m); return m })
    const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, 0, 0, 0, -1, 0, 1, 0, 0, 0, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const P = new Float32Array(n * 4); const C = new Float32Array(n * 4)
    this.items.forEach((it, i) => { const [name, col, r] = KINDS[it.k]; const m = this.near.find(q => q.userData.name === name); P.set([it.p.x, it.p.y + m.userData.top * it.sc * 0.93, it.p.z, 0], i * 4); C.set([...col, r * it.sc], i * 4); it.m = m })
    g.setAttribute('iP', new T.InstancedBufferAttribute(P, 4)); g.setAttribute('iC', new T.InstancedBufferAttribute(C, 4)); g.instanceCount = n; this.from = { value: 26 }
    const dots = new T.Mesh(g, material(DOT_V, 'in vec3 vC; out vec4 o; void main() { o = vec4(vC, 1.); }', { uniforms: { uFrom: this.from } })); dots.frustumCulled = false; dots.renderOrder = 27; dots.userData.noShadow = true; this.group.add(dots); this.n = n
  }

  update (eye, fr, upto) {
    this.from.value = upto; for (const m of this.near) m.count = 0; let tris = this.n * 2
    for (const it of this.items) { if (it.p.distanceToSquared(eye) > upto * upto || !fr.containsPoint(it.p) || it.m.count >= 700) continue; it.m.setMatrixAt(it.m.count++, it.M) }
    for (const m of this.near) { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; tris += m.count * m.userData.tris } return tris
  }
}
