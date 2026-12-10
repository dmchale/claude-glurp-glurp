import type { EngineInterface, Register } from 'claude-code'

const PHRASE = 'dungeon crawler carl'
const SCENE = 'glurp'
const W = 1600
const H = 900
const HOLD = 1 // seconds of tilting
const LEAD = 0.35 // invisible lead-in, so the backdrop can finish loading before the intro starts

// One animation drives the whole sticker. A stop is [seconds, x, y, scale, rotate, easing-after].
type Stop = [number, number, number, number, number, string?]
type Fade = [number, number] // [seconds, opacity]
type Fx = { dur: number; move: Stop[]; fade?: Fade[] }

const rand = (a: number, b: number) => a + Math.random() * (b - a)
const pick = <T,>(xs: T[]): T => xs[Math.floor(Math.random() * xs.length)]!
const r0 = (n: number) => Math.round(n)

const focal = () => ({ x: r0(rand(-550, 550)), y: r0(rand(-280, 280)) })
const edge = () =>
  pick([
    { x: -1300, y: r0(rand(-300, 300)) },
    { x: 1300, y: r0(rand(-300, 300)) },
    { x: r0(rand(-500, 500)), y: -800 },
    { x: r0(rand(-500, 500)), y: 800 },
  ])

const SNAP = 'cubic-bezier(.2,.9,.3,1)'
const IN = 'cubic-bezier(.6,0,.9,.4)'
const SOFT = 'cubic-bezier(.45,0,.55,1)'

const intros: (() => Fx)[] = [
  // grows from a random focal point
  () => { const f = focal(); return { dur: 0.55, move: [[0, f.x, f.y, 0.01, -25, SNAP], [0.3, 0, 0, 1.08, 3, SNAP], [0.55, 0, 0, 1, 0]], fade: [[0, 0], [0.12, 1]] } },
  // zips in from off-screen
  () => { const e = edge(); return { dur: 0.45, move: [[0, e.x, e.y, 1, r0(rand(-30, 30)), SNAP], [0.45, 0, 0, 1, 0]] } },
  // pops out of nowhere
  () => ({ dur: 0.4, move: [[0, 0, 0, 0.01, -10, SNAP], [0.24, 0, 0, 1.3, 6], [0.4, 0, 0, 1, 0]], fade: [[0, 0], [0.1, 1]] }),
  // drops in with a bounce
  () => ({ dur: 0.6, move: [[0, 0, -800, 1, 0, IN], [0.36, 0, 30, 1, 0], [0.48, 0, -12, 1, 0], [0.6, 0, 0, 1, 0]] }),
]
// Every outro ends fully transparent, so the sticker is already invisible when the backdrop goes.
const outros: (() => Fx)[] = [
  // zips off-screen
  () => { const e = edge(); return { dur: 0.45, move: [[0, 0, 0, 1, 0, IN], [0.45, e.x, e.y, 1, r0(rand(-40, 40))]], fade: [[0.44, 1], [0.45, 0]] } },
  // shrinks into a random focal point
  () => { const f = focal(); return { dur: 0.5, move: [[0, 0, 0, 1, 0, IN], [0.5, f.x, f.y, 0.01, 25]], fade: [[0, 1], [0.5, 0]] } },
  // blasts toward the viewer
  () => ({ dur: 0.38, move: [[0, 0, 0, 1, 0, IN], [0.38, 0, 0, 4, 0]], fade: [[0, 1], [0.38, 0]] }),
  // spins away like a coin
  () => ({ dur: 0.45, move: [[0, 0, 0, 1, 0, IN], [0.45, 0, 0, 0.01, 540]], fade: [[0, 1], [0.45, 0]] }),
]

// The sticker itself: four text layers (two lines each), fills only where a stroke is not needed.
const STICKER = (() => {
  const font =
    `font-family="Montserrat, Arial Black, Helvetica Neue, Impact, sans-serif" font-weight="900" ` +
    `font-size="215" letter-spacing="-8" text-anchor="middle" stroke-linejoin="round"`
  const layers = [
    { d: 9, fill: '#ffffff', sw: 64 },
    { d: 9, fill: '#000000', sw: 36 },
    { d: 9, fill: '#f6ee1b', sw: 0 },
    { d: 0, fill: '#08a8e8', sw: 0 },
  ]
  return layers
    .map(l => {
      const stroke = l.sw ? ` stroke="${l.fill}" stroke-width="${l.sw}"` : ''
      const x = Math.round(l.d * 0.67)
      return (
        `<text ${font} fill="${l.fill}"${stroke}>` +
        `<tspan x="${x}" y="${-35 + l.d}">GLURP!</tspan><tspan x="${x}" y="${170 + l.d}">GLURP!</tspan></text>`
      )
    })
    .join('')
})()

const pct = (t: number, total: number) => ((t / total) * 100).toFixed(3) + '%'

/** One full animation, intro and outro chosen at random; returns the markup and its length in seconds. */
function buildScene(): { svg: string; seconds: number } {
  const inFx = pick(intros)()
  const outFx = pick(outros)()
  const tIn = LEAD + inFx.dur
  const tOut = tIn + HOLD
  const total = tOut + outFx.dur

  const first = inFx.move[0]!
  const wobble: Stop[] = [0, 0.2, 0.4, 0.6, 0.8, 1].map((k, i) => [
    tIn + k * HOLD, 0, 0, 1, [0, -9, 9, -5, 3, 0][i]!, SOFT,
  ])
  const stops: Stop[] = [
    [0, first[1], first[2], first[3], first[4]], // waits, invisible, at the intro's first pose
    ...inFx.move.map((s): Stop => [LEAD + s[0], s[1], s[2], s[3], s[4], s[5]]),
    ...wobble.slice(1).map((s): Stop => s),
    ...outFx.move.map((s): Stop => [tOut + s[0], s[1], s[2], s[3], s[4], s[5]]),
  ]
  // wobble's first stop equals the intro's last; skip the duplicate by dropping it above (slice(1))
  const move = stops
    .map(([t, x, y, s, r, ease]) => {
      const e = ease ? `animation-timing-function:${ease};` : ''
      return `${pct(t, total)}{transform:translate(${x}px,${y}px) scale(${s}) rotate(${r}deg);${e}}`
    })
    .join('')

  const fadeStops: Fade[] = [
    [0, 0],
    [LEAD - 0.01, 0],
    ...(inFx.fade ? inFx.fade.map((f): Fade => [LEAD + f[0], f[1]]) : [[LEAD, 1] as Fade]),
    ...(outFx.fade ? outFx.fade.map((f): Fade => [tOut + f[0], f[1]]) : []),
    [total, 0],
  ]
  const fade = fadeStops.map(([t, o]) => `${pct(t, total)}{opacity:${o}}`).join('')

  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}">` +
    `<style>.s{opacity:0;transform-origin:0 0;animation:m ${total.toFixed(3)}s linear both,f ${total.toFixed(3)}s linear both}` +
    `@keyframes m{${move}}@keyframes f{${fade}}</style>` +
    `<g transform="translate(${W / 2} ${H / 2})"><g class="s"><g transform="scale(0.9)">${STICKER}</g></g></g></svg>`
  return { svg, seconds: total }
}

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ')

let scene = buildScene() // built ahead of time; a fresh one is prepared after each play
let isArmed = true
let isShowing = false

async function play($: EngineInterface) {
  if (isShowing) return
  isShowing = true
  // a scene behind the conversation; the sticker shows through lightly frosted panels
  const set = await $.theme
    .set({ backdrop: { scene: SCENE, glass: { blur: 0, opacity: 0.3 } } })
    .catch(() => ({ isDrawn: false }) as { isDrawn: false })
  if (!set.isDrawn) {
    isShowing = false
    $.ui.toast('GLURP! GLURP!')
    return
  }
  $.clock.after(Math.round(scene.seconds * 1000) + 250, () => {
    void $.theme.clear().finally(() => {
      scene = buildScene()
      isShowing = false
    })
  })
}

// fires once when the phrase appears (case-insensitive); re-arms once it leaves the box
function watch($: EngineInterface, text: string) {
  const has = norm(text).includes(PHRASE)
  if (has && isArmed) {
    isArmed = false
    void play($)
  } else if (!has) {
    isArmed = true
  }
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({ name: 'glurp', description: 'Replay the GLURP! GLURP! sticker' })
    return next(e)
  })

  on('command.run', { command: 'glurp' }, async $ => {
    void play($)
    return { text: 'GLURP! GLURP!' }
  })

  // typed or pasted text arrives as prompt.edit; the result is the box after the edit
  on('prompt.edit', async ($, e, next) => {
    const after = await next(e)
    watch($, after.text)
    return after
  })

  // everything else that writes the box (history recall, completions, fills)
  on('prompt.change', ($, e, next) => {
    watch($, e.text)
    return next(e)
  })

  on('ui.render', { component: 'Backdrop' }, ($, e, next) => {
    if (e.props.plugin !== 'glurp-glurp' || (e.surface !== 'desktop' && e.surface !== 'mobile')) return next(e)
    const { Svg } = $.ui.resolve(e) as any
    return <Svg source={scene.svg} alt="GLURP! GLURP! sticker" isInteractive />
  })
}
