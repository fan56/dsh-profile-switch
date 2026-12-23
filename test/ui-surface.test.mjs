/**
 * Optional Tier-A `ctx.uiSurface` integration tests (ADR-0015).
 */

import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { apply } from '../lib/index.js'
import {
  buildProfilesPanelActions,
  buildProfilesPanelBlocks,
  buildProfilesStatusSpec,
  mountUiSurface,
  resolveUiSurface,
} from '../lib/ui-surface.js'
import { MODEL_PROFILES_VERSION, PROFILE_PIN_FILE } from '../lib/model-profiles.js'

function makeStubSurface() {
  const statuses = new Map()
  const panels = new Map()
  const opened = []
  const toasts = []
  let disposed = 0
  const surface = {
    registerStatus(def) {
      statuses.set(def.id, def)
      return {
        dispose() {
          statuses.delete(def.id)
          disposed += 1
        },
      }
    },
    registerPanel(def) {
      panels.set(def.id, def)
      return {
        dispose() {
          panels.delete(def.id)
          disposed += 1
        },
      }
    },
    openPanel(panelId) {
      opened.push(panelId)
    },
    updatePanel(panelId, patch) {
      const prev = panels.get(panelId)
      if (!prev) return
      panels.set(panelId, { ...prev, ...patch })
    },
    toast(message, tone) {
      toasts.push({ message, tone })
    },
  }
  return { surface, statuses, panels, opened, toasts, getDisposed: () => disposed }
}

function makeFakeContext(extraGet = () => undefined) {
  const rootValues = new Map()
  const root = {
    provide: (key, value) => rootValues.set(key, value),
    get: key => rootValues.get(key),
  }
  const effects = []
  const commands = []
  const ctx = {
    root,
    get: name => extraGet(name),
    effect: fn => effects.push(fn),
    commands: {
      register(def) {
        commands.push(def)
        return () => {}
      },
    },
  }
  return { ctx, effects, commands }
}

async function withTempWorkspace(fn) {
  const prevHome = process.env.DSH_HOME
  const prevCwd = process.cwd()
  const base = mkdtempSync(join(tmpdir(), 'dsh-profile-switch-ui-'))
  const home = join(base, 'home')
  const work = join(base, 'work')
  process.env.DSH_HOME = home
  try {
    return await fn({ base, home, work })
  } finally {
    process.chdir(prevCwd)
    if (prevHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = prevHome
    rmSync(base, { recursive: true, force: true })
  }
}

test('absent ctx.uiSurface returns a no-op handle and /profile-switch ui falls back to text', async () => {
  await withTempWorkspace(async ({ home, work }) => {
    const { mkdirSync } = await import('node:fs')
    mkdirSync(home, { recursive: true })
    mkdirSync(work, { recursive: true })
    writeFileSync(join(home, 'model-profiles.json'), JSON.stringify({
      version: MODEL_PROFILES_VERSION,
      profiles: [
        { name: 'work', defaultModel: { provider: 'zai', model: 'glm-5', reasoningEffort: 'high' }, agents: { reviewer: { model: 'zai/glm-4.5' } } },
        { name: 'personal', agents: {} },
      ],
    }))
    writeFileSync(join(work, PROFILE_PIN_FILE), 'work\n')
    process.chdir(work)

    const noop = mountUiSurface({ ctx: {}, snapshot: () => ({ cwd: work, profiles: [] }) })
    assert.equal(noop.active, false)
    assert.doesNotThrow(() => noop.refresh())
    assert.doesNotThrow(() => noop.openPanel())
    assert.doesNotThrow(() => noop.dispose())

    const { ctx, effects, commands } = makeFakeContext()
    apply(ctx)
    assert.equal(effects.length, 2, 'no dispose effect added when uiSurface is absent')
    for (const effect of effects) await effect()

    const switchCmd = commands.find(cmd => cmd.name === 'profile-switch')
    const res = await switchCmd.handler({ rawInput: 'ui', signal: new AbortController().signal })
    assert.equal(res.kind, 'success')
    assert.match(res.text, /Model Profiles/)
    assert.match(res.text, /● work/)
    assert.match(res.text, /personal/)
  })
})

test('resolveUiSurface guards Cordis 4 throwing getters and scopes via forPlugin', () => {
  const throwingCtx = {
    get() {
      return undefined
    },
    get uiSurface() {
      throw new Error('cannot get property "uiSurface" without inject')
    },
  }
  assert.equal(resolveUiSurface(throwingCtx), undefined)

  const seen = []
  const base = makeStubSurface().surface
  const scoped = makeStubSurface().surface
  base.forPlugin = pluginId => {
    seen.push(pluginId)
    return scoped
  }
  const resolved = resolveUiSurface({
    get(name) {
      return name === 'uiSurface' ? base : undefined
    },
  })
  assert.equal(resolved, scoped)
  assert.deepEqual(seen, ['@aiwayds/dsh-profile-switch'])

  const brokenScope = makeStubSurface().surface
  brokenScope.forPlugin = () => {
    throw new Error('scope error')
  }
  assert.equal(resolveUiSurface({ uiSurface: brokenScope }), brokenScope)
})

test('status spec, panel blocks, and actions render active and unbound states', () => {
  const unbound = { cwd: '/tmp/repo', profiles: [{ name: 'work', agents: {} }] }
  assert.equal(buildProfilesStatusSpec(unbound).id, 'profile')
  assert.equal(buildProfilesStatusSpec(unbound).text, 'profile: unbound')
  assert.equal(buildProfilesStatusSpec(unbound).tone, 'muted')

  const bound = {
    cwd: '/tmp/repo',
    bound: 'work',
    profiles: [
      { name: 'work', defaultModel: { provider: 'openai', model: 'gpt-5', reasoningEffort: 'medium' }, agents: { coder: {} } },
      { name: 'personal', agents: {} },
    ],
  }
  assert.equal(buildProfilesStatusSpec(bound).text, 'profile: work')
  assert.equal(buildProfilesStatusSpec(bound).tone, 'accent')

  const blocks = buildProfilesPanelBlocks(bound)
  assert.equal(blocks[0].type, 'badges')
  assert.equal(blocks[1].type, 'kv')
  assert.equal(blocks[2].type, 'table')
  assert.equal(blocks[2].rows[0][0], 'work')
  assert.equal(blocks[2].rows[0][1], '● active')
  assert.equal(blocks[2].rows[0][2], 'openai/gpt-5 · think medium')
  assert.equal(blocks[2].rows[0][3], '1')
  assert.equal(blocks[2].rows[1][1], '')

  const actions = buildProfilesPanelActions(bound)
  assert.deepEqual(actions.map(a => a.id), ['refresh', 'switch:work', 'switch:personal'])
})

test('with ctx.uiSurface, mounts pill + panel, opens on /profile-switch ui, handles refresh & switch, and disposes cleanly', async () => {
  await withTempWorkspace(async ({ home, work }) => {
    const { mkdirSync } = await import('node:fs')
    mkdirSync(home, { recursive: true })
    mkdirSync(work, { recursive: true })
    writeFileSync(join(home, 'model-profiles.json'), JSON.stringify({
      version: MODEL_PROFILES_VERSION,
      profiles: [
        { name: 'work', defaultModel: { provider: 'zai', model: 'glm-5', reasoningEffort: 'high' }, agents: {} },
        { name: 'personal', defaultModel: { provider: 'anthropic', model: 'claude-sonnet-4' }, agents: {} },
      ],
    }))
    process.chdir(work)

    const stub = makeStubSurface()
    const appliedRoutes = []
    const tuiBridge = {
      apply(route) {
        appliedRoutes.push(route)
      },
      current() {
        return appliedRoutes.at(-1)
      },
    }
    const { ctx, effects, commands } = makeFakeContext(name => {
      if (name === 'uiSurface') return stub.surface
      if (name === 'dshTuiModelSelection') return tuiBridge
      return undefined
    })

    apply(ctx)
    const disposers = []
    for (const effect of effects) {
      const cleanup = await effect()
      if (typeof cleanup === 'function') disposers.push(cleanup)
    }

    assert.equal(stub.statuses.has('profile'), true)
    assert.equal(stub.statuses.get('profile').text, 'profile: unbound')
    assert.equal(stub.panels.has('profiles'), true)
    assert.equal(stub.panels.get('profiles').title, 'Model Profiles')

    const switchCmd = commands.find(cmd => cmd.name === 'profile-switch')
    const openRes = await switchCmd.handler({ rawInput: 'ui', signal: new AbortController().signal })
    assert.equal(openRes.kind, 'success')
    assert.deepEqual(stub.opened, ['profiles'])

    const panel = stub.panels.get('profiles')
    const refreshRes = await panel.onAction('refresh')
    assert.deepEqual(refreshRes, { refreshed: true })

    // Button-style action id (`switch:<name>`)
    const switchRes1 = await panel.onAction('switch:work')
    assert.equal(switchRes1.ok, true)
    assert.equal(switchRes1.profile, 'work')
    assert.equal(readFileSync(join(work, PROFILE_PIN_FILE), 'utf8').trim(), 'work')
    assert.equal(stub.statuses.get('profile').text, 'profile: work')
    assert.deepEqual(appliedRoutes[0], { provider: 'zai', model: 'glm-5', reasoningEffort: 'high' })

    // Payload-style action id (`switch` with `{ name }`)
    const switchRes2 = await panel.onAction('switch', { name: 'personal' })
    assert.equal(switchRes2.ok, true)
    assert.equal(switchRes2.profile, 'personal')
    assert.equal(readFileSync(join(work, PROFILE_PIN_FILE), 'utf8').trim(), 'personal')
    assert.equal(stub.statuses.get('profile').text, 'profile: personal')
    assert.deepEqual(appliedRoutes[1], { provider: 'anthropic', model: 'claude-sonnet-4' })

    // Unknown profile and missing name fail safely
    const badRes = await panel.onAction('switch:nonexistent')
    assert.equal(badRes.ok, false)
    const missingRes = await panel.onAction('switch')
    assert.equal(missingRes.ok, false)
    const ignoredRes = await panel.onAction('unknown')
    assert.deepEqual(ignoredRes, { ignored: 'unknown' })

    // Dispose cleans up pill + panel
    for (const dispose of disposers) dispose()
    assert.equal(stub.statuses.size, 0)
    assert.equal(stub.panels.size, 0)
    assert.ok(stub.getDisposed() >= 2)
  })
})

test('throwing onSwitch callback is caught inside onAction and reported via toast', async () => {
  const stub = makeStubSurface()
  const ui = mountUiSurface({
    ctx: { uiSurface: stub.surface },
    snapshot: () => ({ cwd: '/tmp', profiles: [{ name: 'work', agents: {} }] }),
    onSwitch: () => {
      throw new Error('boom')
    },
  })
  assert.equal(ui.active, true)
  const panel = stub.panels.get('profiles')
  const res = await panel.onAction('switch:work')
  assert.equal(res.ok, false)
  assert.equal(res.error, 'boom')
  assert.equal(stub.toasts.at(-1)?.tone, 'danger')
  ui.dispose()
  ui.dispose()
  assert.equal(stub.panels.size, 0)
  assert.equal(stub.statuses.size, 0)
})
