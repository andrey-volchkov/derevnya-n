import { Pora, FILES, fetch86 } from './pora.js'
export const CAST = []
export class Tesno {
  constructor (app) { this.app = app; this.pora = {} }
  async season (key, pause) { const p = this.pora[key] ??= new Pora(this.app, key); if (!p.loaded) await p.ready(pause); return p }
  begin () {} end () {} step () {} touched () {}
}
