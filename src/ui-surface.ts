/**
 * Optional Tier-A declarative UI integration for `ctx.uiSurface` (ADR-0015).
 *
 * Zero runtime dependencies: uses structural typing only so headless, web,
 * Feishu, and `dsh-tui-pi` hosts remain completely unaffected. When
 * `ctx.uiSurface` is absent, `mountUiSurface()` returns a safe no-op handle.
 *
 * @module @aiwayds/dsh-profile-switch/ui-surface
 */

import {
  formatProfileRoute,
  PROFILE_PIN_FILE,
  type ModelProfile,
} from './model-profiles.ts'
import type { FlowResult } from './flows.ts'

export type UiTone = 'base' | 'muted' | 'accent' | 'success' | 'warning' | 'danger' | 'code'

export interface UiDisposable {
  dispose(): void
}

export interface UiActionSpec {
  readonly id: string
  readonly label: string
  readonly tone?: 'primary' | 'ghost' | 'danger'
}

export interface UiStatusSpec {
  readonly id: string
  readonly text: string
  readonly tone?: UiTone
  readonly priority?: number
  readonly align?: 'left' | 'right'
}

export type UiBlockSpec =
  | { readonly type: 'text'; readonly text: string; readonly tone?: UiTone; readonly bold?: boolean }
  | { readonly type: 'badges'; readonly items: readonly { readonly label: string; readonly tone?: UiTone }[] }
  | { readonly type: 'kv'; readonly rows: readonly { readonly key: string; readonly value: string; readonly tone?: UiTone }[] }
  | { readonly type: 'table'; readonly columns: readonly string[]; readonly rows: readonly (readonly string[])[] }
  | { readonly type: 'tabs'; readonly activeId?: string; readonly tabs: readonly { readonly id: string; readonly title: string; readonly body: readonly UiBlockSpec[] }[] }

export interface UiPanelRegistration {
  readonly id: string
  readonly title: string
  readonly size?: 'medium' | 'large' | 'xlarge' | 'full'
  readonly blocks?: readonly UiBlockSpec[]
  readonly actions?: readonly UiActionSpec[]
  onAction?(actionId: string, payload?: unknown, sessionId?: string): unknown | Promise<unknown>
}

export interface UiSurfaceLike {
  forPlugin?(pluginId: string): UiSurfaceLike
  registerStatus(def: UiStatusSpec): UiDisposable
  registerPanel(def: UiPanelRegistration): UiDisposable
  openPanel(panelId: string, params?: Record<string, unknown>): void
  updatePanel(panelId: string, patch: { title?: string; blocks?: readonly UiBlockSpec[]; actions?: readonly UiActionSpec[] }): void
  toast?(message: string, tone?: UiTone): void
}

export interface MountedUiSurface {
  readonly active: boolean
  refresh(): void
  openPanel(): void
  dispose(): void
}

export interface ProfilesUiSnapshot {
  readonly cwd: string
  readonly bound?: string
  readonly current?: string
  readonly profiles: readonly ModelProfile[]
}

const PLUGIN_NAME = '@aiwayds/dsh-profile-switch'
const STATUS_ID = 'profile'
const PANEL_ID = 'profiles'
const PANEL_TITLE = 'Model Profiles'
const SWITCH_ACTION_PREFIX = 'switch:'

function isSameProfile(a: string | undefined, b: string): boolean {
  return a !== undefined && a.toLowerCase() === b.toLowerCase()
}

function extractSwitchTarget(actionId: string, payload: unknown): string | undefined {
  if (actionId.startsWith(SWITCH_ACTION_PREFIX)) {
    const name = actionId.slice(SWITCH_ACTION_PREFIX.length).trim()
    return name === '' ? undefined : name
  }
  if (actionId === 'switch') {
    if (typeof payload === 'string') {
      const name = payload.trim()
      return name === '' ? undefined : name
    }
    if (payload !== null && typeof payload === 'object') {
      const record = payload as { name?: unknown; profile?: unknown }
      const raw = typeof record.name === 'string'
        ? record.name
        : typeof record.profile === 'string'
          ? record.profile
          : ''
      const name = raw.trim()
      return name === '' ? undefined : name
    }
  }
  return undefined
}

/** Probe for an optional `ctx.uiSurface` service without declaring a hard inject. */
export function resolveUiSurface(ctx: unknown, pluginName: string = PLUGIN_NAME): UiSurfaceLike | undefined {
  if (ctx === null || typeof ctx !== 'object') return undefined
  const host = ctx as { get?(name: string): unknown; uiSurface?: unknown }
  let candidate: unknown
  try {
    candidate = host.get?.('uiSurface')
  } catch {
    candidate = undefined
  }
  if (candidate === undefined) {
    try {
      candidate = host.uiSurface
    } catch {
      candidate = undefined
    }
  }
  if (candidate === null || typeof candidate !== 'object') return undefined
  const svc = candidate as Partial<UiSurfaceLike>
  if (
    typeof svc.registerStatus !== 'function' ||
    typeof svc.registerPanel !== 'function' ||
    typeof svc.openPanel !== 'function' ||
    typeof svc.updatePanel !== 'function'
  ) {
    return undefined
  }
  if (typeof svc.forPlugin === 'function') {
    try {
      const scoped = svc.forPlugin(pluginName)
      if (scoped && typeof scoped === 'object') return scoped
    } catch {
      // Fall back to the unscoped handle if scoping fails.
    }
  }
  return svc as UiSurfaceLike
}

/** Build the compact right-aligned status pill for the active model profile. */
export function buildProfilesStatusSpec(snapshot: ProfilesUiSnapshot): UiStatusSpec {
  const active = snapshot.bound
  return {
    id: STATUS_ID,
    text: active !== undefined ? `profile: ${active}` : 'profile: unbound',
    tone: active !== undefined ? 'accent' : 'muted',
    priority: 5,
    align: 'right',
  }
}

/** Build declarative `UiBlock` content for the Model Profiles panel. */
export function buildProfilesPanelBlocks(snapshot: ProfilesUiSnapshot): UiBlockSpec[] {
  const count = snapshot.profiles.length
  const blocks: UiBlockSpec[] = [
    {
      type: 'badges',
      items: [
        {
          label: snapshot.bound !== undefined ? `● ${snapshot.bound}` : 'unbound',
          tone: snapshot.bound !== undefined ? 'success' : 'muted',
        },
        {
          label: `${count} profile${count === 1 ? '' : 's'}`,
          tone: 'accent',
        },
      ],
    },
    {
      type: 'kv',
      rows: [
        {
          key: 'Bound (this tree)',
          value: snapshot.bound ?? '(none — global default)',
          tone: snapshot.bound !== undefined ? 'success' : 'muted',
        },
        { key: 'Workspace', value: snapshot.cwd, tone: 'code' },
        { key: 'Pin file', value: PROFILE_PIN_FILE, tone: 'muted' },
      ],
    },
  ]

  if (count > 0) {
    blocks.push({
      type: 'table',
      columns: ['Profile', 'State', 'Default Model', 'Agents'],
      rows: snapshot.profiles.map(profile => [
        profile.name,
        isSameProfile(snapshot.bound, profile.name) ? '● active' : '',
        formatProfileRoute(profile.defaultModel),
        String(Object.keys(profile.agents).length),
      ]),
    })
  } else {
    blocks.push({ type: 'text', text: 'No model profiles configured.', tone: 'muted' })
  }

  return blocks
}

/** Build panel actions: refresh plus one-click switch button per profile. */
export function buildProfilesPanelActions(snapshot: ProfilesUiSnapshot): UiActionSpec[] {
  const actions: UiActionSpec[] = [
    { id: 'refresh', label: 'Refresh', tone: 'primary' },
  ]
  for (const profile of snapshot.profiles) {
    const active = isSameProfile(snapshot.bound, profile.name)
    actions.push({
      id: `${SWITCH_ACTION_PREFIX}${profile.name}`,
      label: active ? `● ${profile.name}` : `Switch: ${profile.name}`,
      tone: 'ghost',
    })
  }
  return actions
}

/** Plain-text fallback for `/profile-switch ui` when no `ctx.uiSurface` is present. */
export function formatProfilesTextFallback(snapshot: ProfilesUiSnapshot): string {
  const lines = [
    `${PANEL_TITLE} (${snapshot.bound !== undefined ? `bound: ${snapshot.bound}` : 'unbound'})`,
  ]
  for (const profile of snapshot.profiles) {
    const marker = isSameProfile(snapshot.bound, profile.name) ? '●' : ' '
    const agents = Object.keys(profile.agents).length
    const agentText = agents > 0 ? ` · ${agents} agent${agents === 1 ? '' : 's'}` : ''
    lines.push(`${marker} ${profile.name} — ${formatProfileRoute(profile.defaultModel)}${agentText}`)
  }
  lines.push('Tip: run /profile-switch to bind this tree interactively.')
  return lines.join('\n')
}

const NOOP_SURFACE: MountedUiSurface = Object.freeze({
  active: false,
  refresh() {},
  openPanel() {},
  dispose() {},
})

/**
 * Mount the status pill and Model Profiles panel when `ctx.uiSurface` exists.
 * Always fails open: any host UI error is swallowed so command execution never breaks.
 */
export function mountUiSurface(options: {
  ctx: unknown
  snapshot: () => ProfilesUiSnapshot
  onSwitch?: (profileName: string, sessionId?: string) => FlowResult | Promise<FlowResult>
}): MountedUiSurface {
  const surface = resolveUiSurface(options.ctx)
  if (!surface) return NOOP_SURFACE

  let statusHandle: UiDisposable | undefined
  let panelHandle: UiDisposable | undefined
  let disposed = false

  const readSnapshot = (): ProfilesUiSnapshot => {
    try {
      return options.snapshot()
    } catch {
      return { cwd: process.cwd(), profiles: [] }
    }
  }

  const refresh = (): void => {
    if (disposed) return
    try {
      const snap = readSnapshot()
      statusHandle?.dispose()
      statusHandle = surface.registerStatus(buildProfilesStatusSpec(snap))
      surface.updatePanel(PANEL_ID, {
        blocks: buildProfilesPanelBlocks(snap),
        actions: buildProfilesPanelActions(snap),
      })
    } catch {
      // UI refresh must never interfere with profile commands.
    }
  }

  const notify = (message: string, tone: UiTone): void => {
    try {
      surface.toast?.(message, tone)
    } catch {
      // Ignore host toast errors.
    }
  }

  const handleAction = async (actionId: string, payload?: unknown, sessionId?: string): Promise<unknown> => {
    if (actionId === 'refresh') {
      refresh()
      return { refreshed: true }
    }
    const target = extractSwitchTarget(actionId, payload)
    if (target !== undefined) {
      if (!options.onSwitch) {
        return { ok: false, error: 'switch handler unavailable' }
      }
      try {
        const result = await options.onSwitch(target, sessionId)
        refresh()
        notify(result.text, result.kind === 'success' ? 'success' : 'warning')
        return { ok: result.kind === 'success', profile: target, result }
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        notify(`Switch failed: ${message}`, 'danger')
        return { ok: false, profile: target, error: message }
      }
    }
    if (actionId === 'switch') {
      return { ok: false, error: 'missing profile name' }
    }
    return { ignored: actionId }
  }

  try {
    const snap = readSnapshot()
    statusHandle = surface.registerStatus(buildProfilesStatusSpec(snap))
    panelHandle = surface.registerPanel({
      id: PANEL_ID,
      title: PANEL_TITLE,
      size: 'medium',
      blocks: buildProfilesPanelBlocks(snap),
      actions: buildProfilesPanelActions(snap),
      onAction(actionId, payload, sessionId) {
        return handleAction(actionId, payload, sessionId)
      },
    })
  } catch {
    statusHandle?.dispose()
    panelHandle?.dispose()
    return NOOP_SURFACE
  }

  return {
    active: true,
    refresh,
    openPanel() {
      if (disposed) return
      refresh()
      try {
        surface.openPanel(PANEL_ID)
      } catch {
        // Ignore host open errors.
      }
    },
    dispose() {
      if (disposed) return
      disposed = true
      statusHandle?.dispose()
      panelHandle?.dispose()
    },
  }
}
