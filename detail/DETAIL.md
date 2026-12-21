### [Model Profiles](https://github.com/fan56/dsh-profile-switch) — found it useful? [Give it a Star](https://github.com/fan56/dsh-profile-switch/stargazers) or [follow the author on Xiaohongshu](https://xhslink.cn/o/Qf1iWPJZiM).

![Example feature preview](preview.svg)

Named model profiles for dsh: switch the default model, think level and per-subagent models of a workspace in one command, through the host's native ask-user flow.

- **One command, whole configuration.** `/profile-switch` applies the default model + think level and rebinds the workspace tree — the current session switches immediately where a live-selection channel exists (TUI bridge, web session controller).
- **Workspace-scoped.** A switch writes a `.dsh-profile` pin (`.nvmrc` style, nearest up the tree wins); other projects keep their own binding, never machine-global.
- **Per-subagent models.** With [dsh-subagent-registry](https://www.npmjs.com/package/@aiwayds/dsh-subagent-registry): per-agent model/thinking overrides, composed at every spawn as `profile override ⊕ agent-file baseline`.
- **Live option lists.** Provider → model → think-level choices are read live from your installed adapters — nothing hardcoded.
- **Settings-free.** Data lives in a versioned, self-healing `~/.dsh/model-profiles.json` plus tree pins, managed through the commands — no settings-page form fields.
- **Headless-safe.** No ask-user answerer? The commands fail fast with the non-interactive path instead of hanging.

## Install

```bash
dsh plugin --profile <your-profile> add @aiwayds/dsh-profile-switch
```

Requires dsh ≥ 0.3.0-rc.1. Restart dsh so the commands register.

## Use

| Command | What it does |
| --- | --- |
| `/profile-switch` | Bind this tree to a profile; `(unbind this tree)` when bound. |
| `/profile-cfg` | `new` / `edit` / `save-current` / `rename` / `delete`, each a guided wizard. |

Full reference (store schema, pin rules, surfaces, tui-pi pairing): the [configuration guide on GitHub](https://github.com/fan56/dsh-profile-switch/blob/main/docs/configuration.md).
