// Тело: кости, куда они повёрнуты, руки и ноги, которые сами дотягиваются до цели. Считает процессор, видеокарте уходит готовая строка чисел на человека.
import * as T from 'three'

export const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)); export const ease = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }; export const mix = (a, b, t) => a + (b - a) * t
const m4 = new T.Matrix4(); const e = new T.Euler(); const qa = new T.Quaternion(); const qb = new T.Quaternion(); const [x, y, z, d1, d2, h, g] = Array.from({ length: 7 }, () => V())
// поворот, который ведёт ось вдоль along, а второй осью смотрит в сторону side
function frame (along, side, out) { x.copy(along).normalize(); y.copy(side).addScaledVector(x, -side.dot(x)).normalize(); z.crossVectors(x, y); return out.setFromRotationMatrix(m4.makeBasis(x, y, z)) }

export class Body {
  constructor (head, bones) {
    this.head = head; this.id = Object.fromEntries(bones.map((b, i) => [b, i])); this.rest = head.joints.map(j => V(...j)); this.q = bones.map(() => new T.Quaternion()); this.p = this.rest.map(j => j.clone()); this.k = head.H / 1.72; this.back = {}; this.len = {}
    for (const [a, b, c, side] of [['armL', 'foreL', 'handL', [0, 0, -1]], ['armR', 'foreR', 'handR', [0, 0, -1]], ['thighL', 'shinL', 'footL', [0, 0, 1]], ['thighR', 'shinR', 'footR', [0, 0, 1]]]) { const [i, j, k] = [a, b, c].map(n => this.id[n]); const s = V(...side); for (const [n, from, to] of [[a, i, j], [b, j, k]]) { const d = this.rest[to].clone().sub(this.rest[from]); this.len[n] = d.length(); this.back[n] = frame(d, s, new T.Quaternion()).invert() } }
    for (const s of 'LR') this.back['hand' + s] = frame(V(head.arm[0] * (s === 'L' ? 1 : -1), head.arm[1], 0), V(0, 0, 1), new T.Quaternion()).invert()
    this.gaze = [0, 0]; this.blink = 0; this.at = V(); this.yaw = 0; this.world = this.rest.map(() => new T.Matrix4())
  }
  // поставить кость child на своё место относительно parent и повернуть
  bone (child, parent, rx = 0, ry = 0, rz = 0) { const i = this.id[child]; const j = this.id[parent]; this.q[i].copy(this.q[j]).multiply(qa.setFromEuler(e.set(rx, ry, rz, 'YXZ'))); this.p[i].copy(this.rest[i]).sub(this.rest[j]).applyQuaternion(this.q[j]).add(this.p[j]) }
  // корпус: сдвиг таза и наклоны
  trunk ({ x = 0, y = 0, z = 0, pelvis = [0, 0, 0], waist = [0, 0, 0], chest = [0, 0, 0], neck = [0, 0, 0], head = [0, 0, 0] }) { const i = this.id.pelvis; this.p[i].copy(this.rest[i]).add(h.set(x, y, z)); this.q[i].setFromEuler(e.set(...pelvis, 'YXZ')); this.bone('waist', 'pelvis', ...waist); this.bone('chest', 'waist', ...chest); this.bone('neck', 'chest', ...neck); this.bone('head', 'neck', ...head); for (const s of 'LR') { this.bone('arm' + s, 'chest'); this.bone('thigh' + s, 'pelvis') } }
  // рука или нога тянется концом к цели to, локоть или колено смотрит в сторону side
  reach (a, b, c, to, side) {
    const [i, j, k] = [this.id[a], this.id[b], this.id[c]]; const A = this.len[a]; const B = this.len[b]; const from = this.p[i]; d1.copy(to).sub(from); const L = clamp(d1.length(), Math.abs(A - B) + 0.01, (A + B) * 0.9995); d1.normalize(); h.copy(side).addScaledVector(d1, -side.dot(d1)).normalize(); const cos = clamp((A * A + L * L - B * B) / (2 * A * L), -1, 1); const sin = Math.sqrt(1 - cos * cos)
    this.p[j].copy(from).addScaledVector(d1, A * cos).addScaledVector(h, A * sin); this.p[k].copy(from).addScaledVector(d1, L); d2.copy(this.p[j]).sub(from); g.copy(h); this.q[i].copy(frame(d2, g, qb)).multiply(this.back[a]); d2.copy(this.p[k]).sub(this.p[j]); this.q[j].copy(frame(d2, g, qb)).multiply(this.back[b])
  }
  arm (s, to, side) { this.reach('arm' + s, 'fore' + s, 'hand' + s, to, side); this.q[this.id['hand' + s]].copy(this.q[this.id['fore' + s]]) }
  // кисть: куда смотрят пальцы и куда большой палец
  hand (s, fingers, thumb) { this.q[this.id['hand' + s]].copy(frame(fingers, thumb, qb)).multiply(this.back['hand' + s]) }
  // обхватить кистью палку: место на палке, направление палки (к большому пальцу), куда смотрят пальцы. Возвращает, где должно быть запястье
  grip (s, at, stick, fingers, out) { const sg = s === 'L' ? 1 : -1; const k = 0.98 * this.k; const w = d1.copy(stick).normalize(); const u = d2.copy(fingers).addScaledVector(w, -fingers.dot(w)).normalize(); const v = h.crossVectors(u, w).multiplyScalar(sg); return out.copy(at).addScaledVector(u, -0.090 * k).addScaledVector(v, -0.034 * k) }
  leg (s, to, side, pitch = 0, yaw = 0) { this.reach('thigh' + s, 'shin' + s, 'foot' + s, to, side); this.q[this.id['foot' + s]].setFromEuler(e.set(pitch, yaw, 0, 'YXZ')) }
  prop (name, at, q) { const i = this.id[name]; this.p[i].copy(at); this.q[i].copy(q) }
  // подол идёт за ногами: перед за той, что впереди, зад за той, что сзади
  skirt (soft = 0.8, lag = 0, side = 0) {
    const pitch = s => { const a = this.p[this.id['thigh' + s]]; const b = this.p[this.id['shin' + s]]; const c = this.p[this.id['foot' + s]]; const up = (b.z - a.z) / (a.y - b.y + 0.02); const low = (c.z - a.z) / (a.y - c.y + 0.02); const knee = up * 0.62; return Math.abs(knee) > Math.abs(low) ? knee : low }; const l = pitch('L'); const r = pitch('R'); const f = Math.max(l, r, 0) * soft; const b = Math.min(l, r, 0) * soft
    this.bone('skirtF', 'pelvis', -f - lag, 0, 0); this.bone('skirtB', 'pelvis', -b - lag, 0, 0); this.bone('skirtL', 'pelvis', -lag, 0, side); this.bone('skirtR', 'pelvis', -lag, 0, side)
  }
  place (v, yaw) { this.at.copy(v); this.yaw = yaw }
  // строка чисел: по три четвёрки на кость (поворот и сдвиг из покоя в мир), потом взгляд и моргание
  write (a, o) {
    m4.makeRotationY(this.yaw).setPosition(this.at); const place = m4.elements.slice(); const P = new T.Matrix4().fromArray(place)
    for (let i = 0; i < this.q.length; i++) { const M = this.world[i].makeRotationFromQuaternion(this.q[i]); const r = this.rest[i]; h.copy(r).applyMatrix4(M); M.setPosition(this.p[i].x - h.x, this.p[i].y - h.y, this.p[i].z - h.z); M.premultiply(P); const E = M.elements; for (let k = 0; k < 3; k++) { a[o++] = E[k]; a[o++] = E[4 + k]; a[o++] = E[8 + k]; a[o++] = E[12 + k] } }
    a[o++] = this.gaze[0]; a[o++] = this.gaze[1]; a[o++] = this.blink; a[o++] = 0
  }
  point (bone, v, out) { return out.copy(v).applyMatrix4(this.world[this.id[bone]]) }
}
