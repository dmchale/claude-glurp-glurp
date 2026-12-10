import { expect, mock, test } from 'claude-code/testing'
import type { On } from 'claude-code'

const PHRASE = 'dungeon crawler carl'

const backdrop = (surface: 'desktop' | 'mobile' | 'terminal', plugin = 'glurp-glurp') =>
  ({
    plugin: 'glurp-glurp',
    component: 'Backdrop',
    requestId: 'backdrop',
    surface,
    props: { scene: 'glurp', plugin, glass: { blur: 0, opacity: 0.3 } },
  }) as const

/**
 * Stands in for the engine: the prompt box applies each edit, the theme is
 * drawn by a client, and a clock moves only when the test moves it.
 */
function engine(on: On, isDrawn = true) {
  const themes: unknown[] = []
  const toasts: string[] = []
  let clears = 0
  const clock = mock.clock(on, { now: 1_000 })
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('command.register', () => ({ value: { command: 'glurp' } }))
  on('prompt.edit', (_, e) => ({
    text: e.text.slice(0, e.start) + e.inputText + e.text.slice(e.end),
    cursor: e.start + e.inputText.length,
  }))
  on('prompt.change', (_, e) => ({ text: e.text, cursor: e.cursor }))
  on('theme.set', (_, e) => {
    themes.push(e)
    return { value: isDrawn ? { isDrawn: true, requestId: 'backdrop' } : { isDrawn: false, reason: 'no client' } }
  })
  on('theme.clear', () => {
    clears += 1
    return { value: { isDrawn: false, reason: 'cleared' } }
  })
  on('ui.toast', (_, e) => {
    toasts.push(e.text)
    return { value: undefined }
  })
  return { themes, toasts, clock, clears: () => clears }
}

/** Types `text` into the box one character at a time, as a person does. */
async function type($: Parameters<Parameters<typeof test>[1]>[0], from: string, text: string) {
  let box = from
  for (const ch of text) {
    const edit = await $.prompt.edit({
      origin: { kind: 'composer' },
      text: box,
      cursor: box.length,
      start: box.length,
      end: box.length,
      inputText: ch,
    })
    box = edit.text
  }
  return box
}

const ANIMATION = 3_000 // longer than any intro, hold and outro together

test('typing the phrase, in any case, sets the sticker as the backdrop', async ($, on) => {
  const { themes } = engine(on)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  await type($, '', 'Dungeon CRAWLER Carl')

  expect(themes).toHaveLength(1)
  expect(themes[0]).toMatchObject({ backdrop: { scene: 'glurp' } })
})

test('other text does not trigger it', async ($, on) => {
  const { themes } = engine(on)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  await type($, '', 'dungeon crawler and a carl')

  expect(themes).toHaveLength(0)
})

test('it plays once while the phrase stays, and again after the phrase leaves', async ($, on) => {
  const { themes, clock } = engine(on)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  let box = await type($, '', PHRASE)
  await clock.advance(ANIMATION)
  box = await type($, box, ' is great')
  expect(themes).toHaveLength(1)

  // Back to an empty box re-arms it.
  await $.prompt.change({ text: '', cursor: 0, origin: { kind: 'clear' } })
  await type($, '', PHRASE)
  expect(themes).toHaveLength(2)
})

test('a pasted or recalled phrase triggers it too', async ($, on) => {
  const { themes } = engine(on)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  await $.prompt.change({ text: `reading ${PHRASE.toUpperCase()} again`, cursor: 5, origin: { kind: 'history' } })

  expect(themes).toHaveLength(1)
})

test('the backdrop is cleared once the animation has finished, and not before', async ($, on) => {
  const { clock, clears } = engine(on)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  await type($, '', PHRASE)
  await clock.advance(1_000)
  expect(clears()).toBe(0)

  await clock.advance(ANIMATION)
  expect(clears()).toBe(1)
})

test('where the app draws no theme, it shows a toast instead', async ($, on) => {
  const { toasts, clock, clears } = engine(on, false)
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })

  await type($, '', PHRASE)
  await clock.advance(ANIMATION)

  expect(toasts).toEqual(['GLURP! GLURP!'])
  expect(clears()).toBe(0)
})

test('/glurp plays it without typing anything', async ($, on) => {
  const { themes } = engine(on)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  const ran = await $.command.run({
    command: 'glurp',
    args: '',
    origin: { kind: 'composer' },
    presentation: { layout: 'main', columns: 80 },
  } as never)

  expect(ran.text).toBe('GLURP! GLURP!')
  expect(themes).toHaveLength(1)
})

test('the sticker is drawn as one animated SVG on the desktop and mobile apps', async ($, on) => {
  engine(on)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await type($, '', PHRASE)

  for (const surface of ['desktop', 'mobile'] as const) {
    const ui = await $.ui.mount(backdrop(surface))
    const svg = await ui.find({ type: 'Svg' })
    const source = String((svg?.props as { source?: string } | undefined)?.source)

    expect(source).toContain('GLURP!')
    expect(source).toContain('@keyframes')
    expect(source.length).toBeLessThan(131_072)
    await ui.unmount()
  }
})

test("another mod's backdrop is left to the engine", async ($, on) => {
  engine(on)
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>engine</Text>
  })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  const ui = await $.ui.mount(backdrop('desktop', 'someone-else'))

  expect((await ui.find({ type: 'Text', text: /engine/ }))?.text).toBe('engine')
  expect(await ui.find({ type: 'Svg' })).toBeUndefined()
  await ui.unmount()
})

test('every intro and outro ends invisible, so nothing is cut off when the backdrop goes', async ($, on) => {
  const { clock } = engine(on)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  // The intro and outro are picked at random; sample plenty of them.
  for (let i = 0; i < 24; i++) {
    await type($, '', PHRASE)
    const ui = await $.ui.mount(backdrop('desktop'))
    const svg = await ui.find({ type: 'Svg' })
    const source = String((svg?.props as { source?: string } | undefined)?.source)

    // The last stop of the fade, and of the animation's own end state.
    expect(source).toMatch(/100\.000%\{opacity:0\}/)
    // Waits invisible first: the animation starts at opacity 0.
    expect(source).toMatch(/@keyframes f\{0\.000%\{opacity:0\}/)
    await ui.unmount()

    await clock.advance(ANIMATION)
    await $.prompt.change({ text: '', cursor: 0, origin: { kind: 'clear' } })
  }
})
