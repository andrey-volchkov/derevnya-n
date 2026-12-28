// Расстановка. Каждый предмет: строка данных (что, где, с какого года). Здесь решается, насколько подробно его рисовать.
import * as T from 'three'
import { solidGeometry, solidMaterial } from './house.js'
import { strawGeometry, strawMaterial } from './straw.js'
import { leafGeometry, leafMaterial, plantGeometry, plantMaterial, appleGeometry, farTrees } from './trees.js'
import { FULL } from './modes.js'

const M4 = T.Matrix4
export function place (r) {
  const m = new M4().makeRotationY(r.rz || 0); const t = new M4(); if (r.ry) m.multiply(t.makeRotationZ(-r.ry)); if (r.rx) m.multiply(t.makeRotationX(r.rx)); const s = r.sc || 1
  m.multiply(t.makeScale(s * (r.sx || 1), s * (r.sz || 1), s)); m.setPosition(r.x, r.z, -r.y); return m
}

// Много одинаковых предметов: на каждую ступень подробности один вызов отрисовки.
class Crowd {
  constructor (group, levels, order = 10) { this.group = group; this.levels = levels; this.items = []; this.order = order; this.meshes = [] }
  add (M) { const s = this.levels[0].geo.boundingSphere; const c = s.center.clone().applyMatrix4(M); const it = { M, c, r: s.radius * M.getMaxScaleOnAxis(), on: true }; this.items.push(it); return it }
  build () { for (const m of this.meshes) { this.group.remove(m); m.dispose() } this.meshes = this.levels.map(l => { const m = new T.InstancedMesh(l.geo, l.mat, Math.max(this.items.length, 1)); m.frustumCulled = false; m.count = 0; m.renderOrder = this.order; m.instanceMatrix.setUsage(T.DynamicDrawUsage); this.group.add(m); return m }) }
  update (eye, fr, k, force = -1) {
    for (const m of this.meshes) m.count = 0
    for (const it of this.items) {
      if (!it.on || (fr && !fr.intersectsSphere(sphere.set(it.c, it.r)))) continue; let i = force
      if (i < 0) { const d = it.c.distanceTo(eye) - it.r; i = 0; while (i < this.levels.length && d > this.levels[i].upto * k) i++ } else i = Math.min(i, this.levels.length - 1)
      if (i < this.levels.length) { const m = this.meshes[i]; m.setMatrixAt(m.count++, it.M) }
    }
    let tris = 0; this.meshes.forEach((m, i) => { m.visible = m.count > 0; if (m.count) { m.instanceMatrix.needsUpdate = true; tris += m.count * this.levels[i].geo.index.count / 3 } }); return tris
  }
}
const sphere = new T.Sphere()

export class World {
  constructor (packs, land, treeA, treeN) {
    this.p = packs; this.land = land; this.group = new T.Group(); this.crowds = new Map(); this.roofs = []; this.crowns = []; this.treeItems = []; this.solid = solidMaterial(true)
    this.far = farTrees(packs.plants, treeA, treeN, 7000); this.group.add(this.far.mesh); this.head = packs.land.head
    const f = packs.land.arr('forest'); const kinds = { 2: 'oak2', 6: 'oak6' }; for (let i = 0; i < f.length; i += 6) this.far.put(f[i], f[i + 1], f[i + 2], f[i + 3], f[i + 4], this.far.row[kinds[f[i + 5]]]); this.forest = this.far.count; this.far.commit()
  }

  pack (name) { for (const k of ['izba', 'var', 'yard', 'plants', 'small']) if (this.p[k] && (this.p[k].has(name + '.p'))) return this.p[k]; return null }

  crowd (key, levels, order) { if (!this.crowds.has(key)) { const c = new Crowd(this.group, levels(), order); this.crowds.set(key, c) } return this.crowds.get(key) }

  solidLevels (names, upto) { return () => names.map((n, i) => ({ geo: solidGeometry(this.pack(n), n), mat: this.solid, upto: upto[i] })) }

  // строки данных -> предметы; tag помогает потом убрать или вернуть всю группу
  add (rows, tag = 'main') {
    for (const r of rows) {
      const M = place(r); const m = r.m; const its = []
      if (r.tree) {
        its.push(this.crowd(m + '.w', () => [{ geo: solidGeometry(this.p.plants, m + '.w0'), mat: this.solid, upto: 22 }, { geo: solidGeometry(this.p.plants, m + '.w1'), mat: this.solid, upto: 90 }], 12).add(M))
        if (m.startsWith('apple')) its.push(this.crowd(m + '.a', () => [{ geo: appleGeometry(this.p.plants, m), mat: plantMaterial(), upto: 64 }], 25).add(M))
        const me = new T.Mesh(leafGeometry(this.p.plants, m, 1), leafMaterial(this.p.plants, m, 1)); me.matrixAutoUpdate = false; me.matrix.copy(M); me.matrixWorldAutoUpdate = false; me.matrixWorld.copy(M); me.frustumCulled = false; me.renderOrder = 30; this.group.add(me)
        const s = me.geometry.boundingSphere; const it = { me, name: m, c: s.center.clone().applyMatrix4(M), r: s.radius * r.sc, on: true, row: r }; this.crowns.push(it); its.push(it)
      } else if (['sun', 'mallow', 'cabbage', 'pumpkin'].includes(m)) {
        const n = m + r.v; its.push(this.crowd(n, () => [{ geo: plantGeometry(this.p.plants, n), mat: plantMaterial(), upto: 90 }], 25).add(M))
      } else if (m === 'fence') its.push(this.crowd('wattle' + r.v, this.solidLevels([0, 1, 2].map(l => `wattle${r.v}.${l}`), [14, 48, 260]), 14).add(M))
      else {
        const L = [0, 1, 2].filter(l => this.pack(`${m}.${l}`)); if (L.length) { const up = { 0: 26, 1: 75, 2: 900 }; its.push(this.crowd(m, this.solidLevels(L.map(l => `${m}.${l}`), L.map(l => m === 'stack' ? 2000 : up[l])), 8).add(M)) } else if (this.pack(m + (r.v ?? ''))) { const n = m + (r.v ?? ''); its.push(this.crowd(n, this.solidLevels([n], [m === 'church' || m === 'mill' ? 3000 : 120]), 8).add(M)) } else { console.warn('нет предмета', m); continue }
        const pk = this.pack(m + '.straw'); if (pk) {
          const g = strawGeometry(pk, m + '.straw', { n: 4, seg: 1, share: 1 }); const me = new T.Mesh(g, strawMaterial(4)); me.matrixAutoUpdate = false; me.matrix.copy(M); me.matrixWorldAutoUpdate = false; me.matrixWorld.copy(M); me.frustumCulled = false; me.renderOrder = 20; this.group.add(me)
          const s = g.boundingSphere; const it = { me, pk, name: m + '.straw', c: s.center.clone().applyMatrix4(M), r: s.radius * (r.sc || 1), on: true }; this.roofs.push(it); its.push(it)
        }
      }
      for (const it of its) it.tag = tag
    }
  }

  build () { for (const c of this.crowds.values()) c.build() }

  show (tag, on) { const f = it => { if (it.tag === tag) { it.on = on; if (it.me && !on) it.me.visible = false } }; for (const c of this.crowds.values()) c.items.forEach(f); this.roofs.forEach(f); this.crowns.forEach(f) }

  update (eye, fr, mode, shadow = false) {
    let tris = 0; const k = mode.solid; for (const c of this.crowds.values()) tris += c.update(eye, fr, k, shadow ? 0 : -1)
    for (const r of this.roofs) {
      let L = null; if (r.on && (!fr || fr.intersectsSphere(sphere.set(r.c, r.r)))) { const d = r.c.distanceTo(eye) - r.r * .8; L = shadow ? FULL.straw : mode.straw.find(l => d < l.upto) }
      r.me.visible = !!L; if (L) { const stack = r.name === 'stack.straw'; if (stack) L = { ...L, n: Math.min(26, L.n * 3), share: 1 };      // пучков в стоге мало, соломин в них можно больше
        r.me.geometry = strawGeometry(r.pk, r.name, L); r.me.material = strawMaterial(L.n, 1, (L.tint || 1) * (stack ? 0.80 : 1)); tris += r.me.geometry.instanceCount * r.me.geometry.index.count / 3 }
    }
    this.far.reset(this.forest)
    for (const t of this.crowns) {
      let L = null; if (t.on && (!fr || fr.intersectsSphere(sphere.set(t.c, t.r)))) { const d = t.c.distanceTo(eye) - t.r; L = shadow ? FULL.leaves : mode.leaves.find(l => d < l.upto); if (!L) { const w = t.row; this.far.put(w.x, w.z, -w.y, w.sc, w.rz, this.far.row[t.name]) } }
      t.me.visible = !!L; if (L) { t.me.geometry = leafGeometry(this.p.plants, t.name, L.share, !!L.fine); t.me.material = leafMaterial(this.p.plants, t.name, Math.pow(1 / L.share, .5)); tris += t.me.geometry.instanceCount * t.me.geometry.index.count / 3 }
    }
    this.far.commit(); return tris + this.far.count * 2
  }
}
