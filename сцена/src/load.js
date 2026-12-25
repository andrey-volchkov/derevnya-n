// Загрузка. Файлы .bin: заголовок JSON и массивы подряд, всё сжато gzip (см. prep/common.py, Pack).
import * as T from 'three'

const TYPES = { f4: Float32Array, i1: Int8Array, u1: Uint8Array, i2: Int16Array, u2: Uint16Array, u4: Uint32Array }
const BASE = import.meta.env.BASE_URL + 'data/'

export class Loader {
  constructor (total, onProgress) { this.total = total; this.done = 0; this.onProgress = onProgress }

  async bytes (name) {
    const r = await fetch(`${BASE}${name}?v=${__DATA__}`)
    if (!r.ok) throw new Error(`Не загрузился файл ${name}: ответ ${r.status}`)
    const reader = r.body.getReader(); const parts = []
    for (;;) {
      const { done, value } = await reader.read(); if (done) break
      parts.push(value); this.done += value.length; this.onProgress(Math.min(this.done / this.total, 1))
    }
    return new Blob(parts)
  }

  async bin (name) {
    const blob = await this.bytes(name)
    const b = await new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
    const n = new Uint32Array(b, 0, 1)[0]; const head = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 8, n)))
    return new Pack(b, 8 + n, head)
  }

  async image (name) { return createImageBitmap(await this.bytes(name), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }) }

  async pixels (name) {
    const im = await this.image(name); const c = new OffscreenCanvas(im.width, im.height); const g = c.getContext('2d', { willReadFrequently: true, colorSpace: 'srgb' })
    g.drawImage(im, 0, 0); im.close(); return g.getImageData(0, 0, c.width, c.height)
  }
}

export class Pack {
  constructor (b, base, head) { this.b = b; this.base = base; this.head = head }
  has (k) { return k in this.head }
  arr (k) { const e = this.head[k]; return new TYPES[e.t](this.b, this.base + e.o, e.n * e.c) }
  attr (k) { const e = this.head[k]; return new T.BufferAttribute(this.arr(k), e.c, e.norm) }
  inst (k) { const e = this.head[k]; return new T.InstancedBufferAttribute(this.arr(k), e.c, e.norm) }
}

export function tex (image, { srgb = false, wrap = T.RepeatWrapping, mips = true, aniso = 8, flip = false, nearest = false } = {}) {
  const t = new T.Texture(image); t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; t.wrapS = t.wrapT = wrap; t.flipY = flip; t.generateMipmaps = mips
  t.minFilter = nearest ? T.NearestFilter : mips ? T.LinearMipmapLinearFilter : T.LinearFilter; t.magFilter = nearest ? T.NearestFilter : T.LinearFilter; t.anisotropy = aniso; t.needsUpdate = true; return t
}

export function layers (img, n, srgb) {
  const t = new T.DataArrayTexture(new Uint8Array(img.data.buffer), img.width, img.height / n, n)
  t.format = T.RGBAFormat; t.type = T.UnsignedByteType; t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping
  t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t
}

export function data (a, w, h, format, type, filter = T.NearestFilter) {
  const t = new T.DataTexture(a, w, h, format, type); t.minFilter = t.magFilter = filter; t.wrapS = t.wrapT = T.ClampToEdgeWrapping; t.generateMipmaps = false; t.needsUpdate = true; return t
}
