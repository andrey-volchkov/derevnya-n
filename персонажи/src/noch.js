// Ночь начерно: только чтобы увидеть огонь факелов. Свет убавляем, небо закрываем тёмно-синим. Настоящую ночь для деревни делает «Движок».
import { T, U, full } from '../../деревня/src/core.js'

const DARK = { uSunC: [0.16, 0.23, 0.42], uSkyC: [0.040, 0.062, 0.135], uLowC: [0.022, 0.028, 0.045], uHazeA: [0.022, 0.034, 0.075], uHazeB: [0.034, 0.048, 0.095] }
export function night (scene) {
  const day = {}; for (const k in DARK) day[k] = U[k].value.clone(); const sky = full('void main() { float e = normalize(vD).y; o = vec4(mix(vec3(.17, .21, .34), vec3(.08, .12, .24), smoothstep(0., .5, e)), 1.); }', {}, 72)
  Object.assign(sky.material, { depthTest: true, transparent: true, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.ZeroFactor, blendDst: T.SrcColorFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor }); sky.visible = false; scene.add(sky)
  return on => { sky.visible = on; for (const k in DARK) if (on) U[k].value.set(...DARK[k]); else U[k].value.copy(day[k]) }
}
