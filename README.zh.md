<div align="center">
  <img src="icon.svg" width="72" height="72" alt="dsh-profile-switch 图标">

  # dsh-profile-switch

  **[dsh](https://www.npmjs.com/package/@deepseek-ai/dsh) 的命名模型配置档插件 —— 一条命令切换整个工作区的默认模型、思考等级与子代理模型。**

  [![npm version](https://img.shields.io/npm/v/@aiwayds/dsh-profile-switch.svg?label=npm)](https://www.npmjs.com/package/@aiwayds/dsh-profile-switch)
  [![dsh](https://img.shields.io/badge/dsh-%3E%3D0.3.0--rc.1-2A7BFF.svg)](https://www.npmjs.com/package/@deepseek-ai/dsh)
  [![CI](https://github.com/fan56/dsh-profile-switch/actions/workflows/ci.yml/badge.svg)](https://github.com/fan56/dsh-profile-switch/actions/workflows/ci.yml)

  [English](README.md) | [简体中文](README.zh.md)
</div>

<div align="center">
  <h3>觉得好用？<a href="https://github.com/fan56/dsh-profile-switch/stargazers">给作者点个 Star</a><br>也可以在<a href="https://xhslink.cn/o/Qf1iWPJZiM">小红书</a>关注作者</h3>
</div>

## 为什么

一个*模型配置档*是一份完整模型配置的命名快照：默认模型 + 思考等级，外加可选的按子代理覆盖。在 `work` ↔ `personal` 之间切换，从「跑一遍 `/model` 再逐个改 agent」变成一条命令。

- **一条命令，整份配置。** `/profile-switch` 应用默认模型与思考等级，并重新绑定工作区——表面有实时选择通道时，当前会话立即生效。
- **按工作区隔离，永不全局串台。** 切换只往当前目录树写入一个 `.dsh-profile` 钉子文件（`.nvmrc` 风格），其他项目保持各自的绑定。
- **每个表面都能交互。** 两条命令都走宿主原生 ask-user 流——TUI 的问题面板与 web 的输入框接管。无回答者的 headless 运行会快速失败并给出指引，不会挂起。
- **按子代理配模型。** 装了 [dsh-subagent-registry](https://www.npmjs.com/package/@aiwayds/dsh-subagent-registry) 后，配置档可以对发现的每个 agent 记录模型/思考覆盖；每次派发按「配置档覆盖 ⊕ agent 文件基线」现场合成。
- **选项列表实时读取，零硬编码。** provider → 模型 → 思考等级都从已装适配器现读，每个选项都恰好是你的环境真正支持的。
- **刻意零设置页。** 不声明任何设置表单：数据放在版本化、自愈的 `~/.dsh/model-profiles.json` 与每棵目录树的钉子文件里，全部通过命令管理。

> dsh 里 "profile" 一词有两义——本插件切换的是*模型*这一种。宿主启动期的 profile（`dsh --profile <name>`）在启动时组合插件；这里的模型配置档在运行时生效。详见 [docs/configuration.zh.md](docs/configuration.zh.md)。

## 安装

```bash
dsh plugin --profile <your-profile> add @aiwayds/dsh-profile-switch
```

要求 dsh ≥ **0.3.0-rc.1**（peer 依赖下限，`>=0.3.0-rc.1 <0.4.0`）：支持 dsh 0.3.0-rc.x 与 0.3.x 正式版，不支持 alpha 预览线。装完重启 dsh，让 profile 重新启动并注册命令。

## 使用

| 命令 | 作用 |
| --- | --- |
| `/profile-switch` | 把当前工作区树绑定到一个配置档：有实时通道时立即切换默认模型与思考等级，写入 `.dsh-profile` 钉子；已绑定时提供 `(unbind this tree)` 解绑。 |
| `/profile-cfg` | 配置档管理：`new` / `edit` / `save-current` / `rename` / `delete`，每次选模型都按 provider → 模型 → 思考等级逐级收窄。 |

未装 dsh-subagent-registry 时，配置档只保存主默认模型；装了之后，`new`/`edit`/`save-current` 还会采集按子代理的覆盖。

## 更多

命令全解、存储 schema、钉子文件规则、各表面行为与 tui-pi 搭配说明都在配置指南：

- [docs/configuration.zh.md](docs/configuration.zh.md) · [English](docs/configuration.md)

<div align="center">
  <h3><a href="https://github.com/fan56/dsh-profile-switch/stargazers">点个 Star</a> · <a href="https://xhslink.cn/o/Qf1iWPJZiM">小红书</a></h3>
</div>

## 许可

本项目基于 [Apache 2.0-NC 许可证](./LICENSE) 发布（标识：LicenseRef-Apache-2.0-NC；NC 指 No Claude，不是 Non-Commercial）。该许可证为 source-available 许可，不是 OSI 认可的开源许可证。许可证文本取自 [try-works/apachenc](https://github.com/try-works/apachenc)，仅删去了其中可选的自动化代理提示段。Copyright 2026 fan56。
