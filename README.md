<div align="center">
  <img src="icon.svg" width="72" height="72" alt="dsh-profile-switch icon">

  # dsh-profile-switch

  **Named model profiles for [dsh](https://www.npmjs.com/package/@deepseek-ai/dsh) — switch the default model, think level and per-subagent models of a workspace in one command.**

  [![npm version](https://img.shields.io/npm/v/@aiwayds/dsh-profile-switch.svg?label=npm)](https://www.npmjs.com/package/@aiwayds/dsh-profile-switch)
  [![dsh](https://img.shields.io/badge/dsh-%3E%3D0.3.0--rc.1-2A7BFF.svg)](https://www.npmjs.com/package/@deepseek-ai/dsh)
  [![CI](https://github.com/fan56/dsh-profile-switch/actions/workflows/ci.yml/badge.svg)](https://github.com/fan56/dsh-profile-switch/actions/workflows/ci.yml)

  [English](README.md) | [简体中文](README.zh.md)
</div>

<div align="center">
  <h3>Found it useful? <a href="https://github.com/fan56/dsh-profile-switch/stargazers">Give it a Star on GitHub</a><br>Follow the author on <a href="https://xhslink.cn/o/Qf1iWPJZiM">Xiaohongshu</a></h3>
</div>

## Why

A *model profile* is a named snapshot of your whole model configuration: the default model + think level, plus optional per-subagent overrides. Switching between contexts (`work` ↔ `personal`) becomes one command instead of a `/model` tour plus per-agent edits.

- **One command, whole configuration.** `/profile-switch` applies the default model and think level, then rebinds the workspace — current session included when the surface has a live-selection channel.
- **Workspace-scoped, never machine-global.** A switch pins the current directory tree with a `.dsh-profile` file (`.nvmrc` style). Other projects keep their own binding.
- **Interactive on every surface.** Both commands run through the host's native ask-user flow — the TUI's question dock and the web composer. On headless runs they fail fast with guidance instead of hanging.
- **Per-subagent models.** With [dsh-subagent-registry](https://www.npmjs.com/package/@aiwayds/dsh-subagent-registry) installed, profiles carry model/thinking overrides per discovered agent; every spawn composes `profile override ⊕ agent-file baseline`.
- **Live option lists, nothing hardcoded.** Provider → model → think-level choices are read live from your installed adapters, so every option is exactly what your setup serves.
- **Settings-free by design.** No settings-page form fields: data lives in a versioned, self-healing `~/.dsh/model-profiles.json` plus per-tree pins, managed through the commands.

> dsh has two things called "profile" — this plugin switches the *model* kind. The host's boot-time profile (`dsh --profile <name>`) composes plugins at startup; the model profiles here apply at runtime. Details in [docs/configuration.md](docs/configuration.md).

## Install

```bash
dsh plugin --profile <your-profile> add @aiwayds/dsh-profile-switch
```

Requires dsh ≥ **0.3.0-rc.1** (the peer-dependency floor, `>=0.3.0-rc.1 <0.4.0`): dsh 0.3.0-rc.x and 0.3.x stable releases are supported; the alpha preview line is not. Restart dsh afterwards so the profile re-boots and the commands register.

## Use

| Command | What it does |
| --- | --- |
| `/profile-switch` | Bind this workspace tree to a profile: applies the default model + think level live where a channel exists, writes the `.dsh-profile` pin, and offers `(unbind this tree)` when bound. |
| `/profile-cfg` | Configure profiles: `new` / `edit` / `save-current` / `rename` / `delete` — every model choice narrows provider → model → think level. |

Without dsh-subagent-registry, profiles hold the main default model; with it, `new`/`edit`/`save-current` also capture per-subagent overrides.

## More

Command reference, store schema, pin-file rules, surface behavior and the tui-pi pairing notes live in the configuration guide:

- [docs/configuration.md](docs/configuration.md) · [简体中文](docs/configuration.zh.md)

<div align="center">
  <h3><a href="https://github.com/fan56/dsh-profile-switch/stargazers">Star on GitHub</a> · <a href="https://xhslink.cn/o/Qf1iWPJZiM">Xiaohongshu</a></h3>
</div>

## License

Licensed under the [Apache 2.0-NC License](./LICENSE) (identifier: LicenseRef-Apache-2.0-NC; NC = No Claude, not Non-Commercial). Source-available, not OSI-approved open source. The license text comes from [try-works/apachenc](https://github.com/try-works/apachenc) with its optional automated-agent notice removed. Copyright 2026 fan56.
