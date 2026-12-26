# dsh-profile-switch — configuration & reference

This guide carries the technical detail that used to live in the README: the commands in full, the store schema, the tree pin rules, per-surface behavior and the dsh-tui-pi pairing notes. For a quick start see the [README](../README.md) · [简体中文](configuration.zh.md).

> **Naming note — "profile" means two things in dsh.** A host *profile* (`~/.dsh/profiles/<name>/`, `dsh --profile <name>`) is the boot-time plugin composition; it cannot change while the process runs. The *model profiles* this plugin switches live in `~/.dsh/model-profiles.json`, apply at runtime, and are scoped to the workspace tree that binds them.

## Requirements

- dsh ≥ **0.3.0-rc.1** — the peer-dependency floor declared in `package.json` (`@deepseek-ai/dsh-agent` / `dsh-commands` / `dsh-llm` / `dsh-user-questions`, all `>=0.3.0-rc.1 <0.4.0`, all optional peers). Both the rc/stable line (`ctx.root`) and the alpha line (`ctx[Context.root]`) are supported; the root accessor detects the host shape automatically.
- Node `^24.22.3 || >=26.13.1` (the `engines` range).
- No settings-page config: the plugin declares no `static Config`, so there is nothing in the settings UI and nothing to migrate from a pre-0.1.7 `settings.yaml`. All state is wizard-edited store + tree pins below.

## Install / uninstall

```bash
# install
dsh plugin --profile <your-profile> add @aiwayds/dsh-profile-switch

# uninstall
dsh plugin --profile <your-profile> remove @aiwayds/dsh-profile-switch
```

The plugin mounts with `inject: ['commands', 'userQuestions']` — both dsh-base services — so it coexists with any surface and any plugin stack. It owns no daemons and holds no host resources; removal is clean on the next boot. Your data is intentionally preserved:

- `~/.dsh/model-profiles.json` — delete it if you want the store gone;
- `<workspace>/.dsh-profile` pins — delete per tree (`rm .dsh-profile`); a pin naming a missing profile simply binds nothing.

## `/profile-switch`

One question: which profile this workspace tree binds to. Answering applies the profile in layers:

1. **Live default model** — when a live-selection channel exists: on the TUI through dsh-tui-pi's selection bridge (`dshTuiModelSelection`), on the web through the session controller. The current conversation continues on the new model immediately. Without a channel the summary says so; the route still lands through the tree pin on the next session.
2. **Tree binding** — writes `.dsh-profile` into the current directory (nearest file up the tree wins), so every NEW session in this tree assembles its initial selection from the profile. Other trees are untouched.
3. **Subagent overrides** — written nowhere at apply time. Each agent's runtime model/thinking is composed at spawn from the agent file's frontmatter baseline ⊕ this pinned profile's overrides (recomputed on every dispatch, including continuations), which is what keeps a switch fully workspace-scoped.

The switch deliberately does NOT write the global `agent-default-model` setting — that stays `/model`'s write, and crossing tree boundaries is exactly what a profile switch must not do.

The list also carries **`(unbind this tree)`** when the tree is bound: removes the pin (guarded — a hand-decorated pin file is never clobbered; the plugin refuses and says so). If an ancestor directory has a different pin, the summary notes that the new binding overrides it.

## `/profile-cfg`

An operation menu, then the matching wizard:

| Operation | What it asks |
| --- | --- |
| `new` | name → default model chain → per-subagent overrides |
| `edit` | pick a profile → re-answer the same chain (current values shown in the questions) |
| `save-current` | name → captures the live selection (or the deployment default) → optionally snapshot every discovered agent's baseline |
| `rename` | pick a profile → new name (the store's informational `current` pointer follows the rename) |
| `delete` | pick a profile → confirm (the last remaining profile is refused) |

Every model choice is a **three-step narrowing chain** of separate ask-user questions — provider → that provider's models → that model's think levels — because each step's options depend on the previous answer. All three lists are read live from the installed llm adapters (`listProviders` / `listModels` / `resolveModelInfo`), so think levels are exactly what the adapter serves — never hardcoded (for example the `llm-deepseek` route rejects `medium`; only the adapter knows what a model accepts). Degradations:

- A provider that lists no models falls back to typing a model id.
- A model with no selectable think levels skips the think step (no override recorded).
- With no model context (an inherited subagent model), think-level options fall back to the agent-file whitelist `off / low / medium / high / max` — exactly the set the spawn-time composer accepts.

`save-current` reads the current route through the channels in order: the TUI bridge, then the web session controller, then the host's saved `agent-default-model`. Its optional agent snapshot records EVERY discovered agent, inherit ones as empty entries, so the snapshot is complete.

Cancel anywhere (Esc / closing the question) aborts the wizard with **nothing saved** — the store is written exactly once, at the end. Deleting the last remaining profile is refused (the store never goes empty).

## Per-subagent overrides (with dsh-subagent-registry)

When [@aiwayds/dsh-subagent-registry](https://www.npmjs.com/package/@aiwayds/dsh-subagent-registry) is installed, the `new`/`edit` wizards add a multi-select over your discovered agents (`~/.dsh/agents/*.md`), then the same provider → model → think chain per selected agent — with **`(inherit)`** leading every step. Composing semantics (recomputed on every dispatch):

- a recorded non-empty value wins over the agent file's frontmatter;
- an empty entry (both steps inherited) records an *explicit inherit*;
- agents absent from the profile compose from the baseline.

Detection is a contract-member probe: the plugin dynamic-imports the registry package and checks `composeAgentRuntime` / `readModelProfilesDoc` / `workspaceProfileName` (present since registry 0.9.x). It runs once per process, never throws, and an old registry missing the members degrades to "not detected".

**Without the registry** the overrides would have no consumer, so the per-agent section is skipped with a note and profiles simply hold the main default model.

## Storage & files

### `~/.dsh/model-profiles.json` — the store

`$DSH_HOME` is honored (the same resolution the host and every dsh-* plugin use). Versioned (`version: 1`), self-healing (a corrupt, unknown-version, empty or malformed file degrades to the seeded `work` / `personal` / `other` profiles, never throws), atomically written (tmp sibling + rename), whole-document last-write-wins.

`current` is informational only — "last applied anywhere". No UI reads it: the `●` markers in the pickers show the tree's own binding, so workspaces never see each other's switches.

```jsonc
{
  "version": 1,
  "current": "work",            // informational, last applied anywhere
  "profiles": [
    {
      "name": "work",
      "defaultModel": { "provider": "zai-coding-cn", "model": "glm-5.3", "reasoningEffort": "high" },
      "agents": {
        "workhorse": { "model": "volc-ark-plan/deepseek-v4-flash", "thinking": "high" },
        "oldfox": {}              // empty entry = explicit inherit
      }
    }
  ]
}
```

**This file is a shared contract:** dsh-subagent-registry reads it (spawn-time composition) and dsh-tui-pi's session bootstrap reads it (new-session seeding from the pin). Duplicate profile names (case-insensitive) keep the first occurrence; a `current` pointing at a dropped profile is unset.

### `<workspace>/.dsh-profile` — the tree pin

One line naming the profile; blank lines and `#` comments allowed. The nearest `.dsh-profile` found walking UP from the working directory wins, so a subdirectory may drop its own file to override a parent's.

The plugin overwrites or removes it ONLY when it parses as exactly one entry line — a hand-decorated file (comments, extra entries, no entry) is refused and surfaced, never silently clobbered.

## Surfaces

| | TUI | web | headless |
| --- | --- | --- | --- |
| Question rendering | dsh-tui-pi's ask-user dock panel | the web composer takeover | — |
| Live default-model switch | yes (tui-pi bridge) | yes (session controller) | n/a |
| Tree binding + store | yes | yes | via files |
| No-answerer behavior | — | — | fast-fail with guidance |

On a surface with no ask-user answerer (headless runs one task and exits), the commands fail fast with guidance pointing at the non-interactive path: write `<workspace>/.dsh-profile` and edit `~/.dsh/model-profiles.json` directly. Nothing hangs.

## Relation to dsh-tui-pi

The model-profile feature moved here from dsh-tui-pi (which carried it as TUI-only panels). Pairing:

- **with** a dsh-tui-pi that provides the `dshTuiModelSelection` bridge: `/profile-switch` also live-switches the current TUI session's default model;
- with an older/newer tui-pi without the bridge: everything else works; the live leg degrades to "next session in this tree" and the summary says so;
- the per-agent editing entry in tui-pi's `/agents` manager writes the same store with the same schema — both editors coexist;
- **dsh-tui-pi ≥ 2.18.1 recommended on the TUI.** tui-pi 2.16.0–2.18.0 dropped these command names from its never-aborting dispatch list while moving the panels here, so a `/profile-cfg` session longer than 90s echoed a spurious `aborted due to timeout` (the panel itself kept working; 2.18.1 restored the dispatch). On web/headless surfaces no such guard exists and any plugin version pairs with anything.

No manual profile wiring is expected anywhere: `dsh plugin add` reconciles the bundle entry, the bundle patch mounts the plugin, and the commands register on every surface the profile boots.

## Development

```bash
pnpm install
pnpm build && pnpm check && pnpm test   # unit suite (builds first)
node scripts/smoke-boot.mjs             # real-host boot gate (needs global dsh)
pnpm contract                           # write↔read handshake with the registry
                                        # (auto-skips where no registry resolves)
```

The contract check proves the deployed three-repo shape on real files: the plugin's store write (pin + per-agent overrides) composed back through the registry's `composeAgentRuntime` — override wins, explicit-inherit and baseline fallback hold, and the probe leg confirms `registryDetected()` resolves through the profile's sibling node_modules exactly as it does in a live deployment. On machines/profiles without the registry it degrades to a documented skip, so it can run anywhere.

`scripts/link-dsh-closure.mjs` re-points `node_modules/@deepseek-ai/*` at the global dsh CLI's own closure so typecheck and tests see exactly one cordis. CI runs the same steps on Node 22/24 plus the boot smoke, and a daily canary schedule watches for upstream rc/stable drift.

## License

Licensed under the [Apache 2.0-NC License](../LICENSE) (identifier: LicenseRef-Apache-2.0-NC; NC = No Claude, not Non-Commercial). Source-available, not OSI-approved open source. The license text comes from [try-works/apachenc](https://github.com/try-works/apachenc) with its optional automated-agent notice removed. Copyright 2026 fan56.
