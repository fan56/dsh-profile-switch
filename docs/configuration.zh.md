# dsh-profile-switch — 配置与参考

本指南承接原 README 里的技术细节：命令全解、存储 schema、钉子文件规则、各表面行为与 dsh-tui-pi 搭配说明。快速上手见 [README](../README.zh.md) · [English](configuration.md)。

> **命名注意——dsh 里 "profile" 有两义。** 宿主的 *profile*（`~/.dsh/profiles/<name>/`，`dsh --profile <name>`）是启动期的插件组合，进程运行中不可变。本插件切换的*模型配置档*存在 `~/.dsh/model-profiles.json`，运行时生效，作用域是绑定它的那棵工作区树。

## 环境要求

- dsh ≥ **0.3.0-rc.1** —— `package.json` 声明的 peer 依赖下限（`@deepseek-ai/dsh-agent` / `dsh-commands` / `dsh-llm` / `dsh-user-questions`，均 `>=0.3.0-rc.1 <0.4.0`，均为可选 peer）。rc/stable（`ctx.root`）与 alpha（`ctx[Context.root]`）两条宿主线都支持，根访问器自动探测宿主形态。
- Node `^24.22.3 || >=26.13.1`（`engines` 范围）。
- 无设置页配置：插件不声明任何 `static Config`，设置界面里没有它，也不存在需要从 0.1.7 之前 `settings.yaml` 迁移的东西。全部状态是下面向导编辑的存储 + 目录树钉子。

## 安装 / 卸载

```bash
# 安装
dsh plugin --profile <your-profile> add @aiwayds/dsh-profile-switch

# 卸载
dsh plugin --profile <your-profile> remove @aiwayds/dsh-profile-switch
```

插件以 `inject: ['commands', 'userQuestions']` 挂载——都是 dsh-base 服务——可与任意表面、任意插件栈共存。它不持有守护进程和宿主资源，下次启动即干净移除。数据刻意保留：

- `~/.dsh/model-profiles.json` —— 想清空存储就删掉它；
- `<workspace>/.dsh-profile` 钉子 —— 按树删除（`rm .dsh-profile`）；钉子指向已不存在的 profile 时不绑定任何东西。

## `/profile-switch`

一个问题：这棵工作区树绑定到哪个配置档。回答后分层应用：

1. **实时默认模型** —— 存在实时选择通道时生效：TUI 走 dsh-tui-pi 的选择桥（`dshTuiModelSelection`），web 走会话控制器。当前对话立即在新模型上继续。没有通道时摘要会说明；路由仍会通过树钉子在下一个会话落地。
2. **树绑定** —— 往当前目录写入 `.dsh-profile`（向上就近者胜），此后这棵树里的每个新会话都从该配置档组装初始选择。其他树不受影响。
3. **子代理覆盖** —— 应用时不写任何地方。每个 agent 的运行时模型/思考在派发时从「agent 文件 frontmatter 基线 ⊕ 此钉住配置档的覆盖」现场合成（含续跑的每次派发重新计算），这正是切换保持工作区作用域的原因。

切换刻意不写全局 `agent-default-model` 设置——那是 `/model` 的写入权，跨越目录树边界恰恰是配置档切换不能做的事。

树已绑定时，列表还会带 **`(unbind this tree)`**：移除钉子（有守卫——手工装饰过的钉子文件绝不会被覆盖，插件会拒绝并说明）。若祖先目录有不同钉子，摘要会注明新绑定覆盖了它。

## `/profile-cfg`

先选操作，再进对应向导：

| 操作 | 询问内容 |
| --- | --- |
| `new` | 名称 → 默认模型链 → 按子代理覆盖 |
| `edit` | 选一个配置档 → 重新回答同一条链（问题里显示当前值） |
| `save-current` | 名称 → 采集实时选择（或部署默认值）→ 可选快照所有发现 agent 的基线 |
| `rename` | 选一个配置档 → 新名称（存储里的信息性 `current` 指针随改名更新） |
| `delete` | 选一个配置档 → 确认（拒绝删除最后一个配置档） |

每次选模型都是**三级逐级收窄链**——provider → 该 provider 的模型 → 该模型的思考等级——因为每一步的选项依赖上一步的答案。三份列表都从已装的 llm 适配器实时读取（`listProviders` / `listModels` / `resolveModelInfo`），思考等级恰好是适配器提供的——绝不硬编码（例如 `llm-deepseek` 路由拒绝 `medium`；只有适配器知道模型接受什么）。降级行为：

- provider 没有列出任何模型时，回退为手输模型 id。
- 模型没有可选思考等级时，跳过该步（不记录覆盖）。
- 无模型上下文时（继承来的子代理模型），思考等级选项回退为 agent 文件白名单 `off / low / medium / high / max`——恰好是派发时合成器接受的全集。

`save-current` 按顺序经过通道读取当前路由：TUI 桥 → web 会话控制器 → 宿主保存的 `agent-default-model`。可选的 agent 快照记录所有发现的 agent，继承者也记为空条目，保证快照完整。

任意位置取消（Esc / 关闭问题）都会中止向导且**什么都没保存**——存储只在最后写一次。删除最后一个配置档会被拒绝（存储永不为空）。

## 按子代理覆盖（配合 dsh-subagent-registry）

装了 [@aiwayds/dsh-subagent-registry](https://www.npmjs.com/package/@aiwayds/dsh-subagent-registry) 后，`new`/`edit` 向导会对发现的 agent（`~/.dsh/agents/*.md`）加一个多选，再对选中的每个走同样的 provider → 模型 → 思考链——每步都以 **`(inherit)`** 打头。合成语义（每次派发重新计算）：

- 记录的非空值胜过 agent 文件的 frontmatter；
- 空条目（两步都继承）记录的是*显式继承*；
- 配置档里没有的 agent 从基线合成。

探测方式是契约成员探测：插件动态 import registry 包并检查 `composeAgentRuntime` / `readModelProfilesDoc` / `workspaceProfileName`（registry 0.9.x 起提供）。每进程探测一次，绝不抛错；缺成员的旧 registry 降级为「未检测到」。

**没有 registry 时**覆盖没有消费者，按子代理环节会带说明跳过，配置档只保存主默认模型。

## 存储与文件

### `~/.dsh/model-profiles.json` —— 存储

遵循 `$DSH_HOME`（与宿主及所有 dsh-* 插件同一解析）。版本化（`version: 1`）、自愈（损坏、未知版本、空或畸形文件降级为种子配置档 `work` / `personal` / `other`，绝不抛错）、原子写入（tmp 兄弟文件 + rename）、整文档后写者胜。

`current` 仅为信息——「最后一次在任何地方应用」。没有 UI 读它：选择器里的 `●` 标记显示的是这棵树自己的绑定，工作区之间永远看不到彼此的切换。

```jsonc
{
  "version": 1,
  "current": "work",            // 信息性，最后一次在任意处应用
  "profiles": [
    {
      "name": "work",
      "defaultModel": { "provider": "zai-coding-cn", "model": "glm-5.3", "reasoningEffort": "high" },
      "agents": {
        "workhorse": { "model": "volc-ark-plan/deepseek-v4-flash", "thinking": "high" },
        "oldfox": {}              // 空条目 = 显式继承
      }
    }
  ]
}
```

**这个文件是共享契约：** dsh-subagent-registry 读它（派发时合成），dsh-tui-pi 的会话引导读它（从钉子给新会话播种）。重名配置档（大小写不敏感）保留第一个；指向已删除配置档的 `current` 会被清空。

### `<workspace>/.dsh-profile` —— 树钉子

一行配置档名；允许空行与 `#` 注释。从工作目录向上找最近的 `.dsh-profile`，就近者胜，所以子目录可以放自己的文件覆盖父目录的。

插件只在文件能解析为恰好一行条目时才会覆盖或删除它——手工装饰过的文件（注释、多余条目、无条目）会被拒绝并明说，绝不静默破坏。

## 各表面行为

| | TUI | web | headless |
| --- | --- | --- | --- |
| 问题渲染 | dsh-tui-pi 的 ask-user 停靠面板 | web 输入框接管 | — |
| 实时默认模型切换 | 有（tui-pi 桥） | 有（会话控制器） | 不适用 |
| 树绑定 + 存储 | 有 | 有 | 通过文件 |
| 无回答者行为 | — | — | 快速失败并给指引 |

在没有 ask-user 回答者的表面上（headless 跑一个任务就退出），命令快速失败并给出非交互路径指引：手写 `<workspace>/.dsh-profile` 并直接编辑 `~/.dsh/model-profiles.json`。不会挂起。

## 与 dsh-tui-pi 的关系

模型配置档功能从 dsh-tui-pi 迁来（原先只是 TUI 面板）。搭配关系：

- **搭配**提供 `dshTuiModelSelection` 桥的 dsh-tui-pi：`/profile-switch` 还能实时切换当前 TUI 会话的默认模型；
- 搭配没有桥的旧/新 tui-pi：其余功能照常；实时这条腿降级为「这棵树的下一个会话」，摘要会说明；
- tui-pi 的 `/agents` 管理器里的按 agent 编辑入口写同一个存储、同一 schema——两个编辑器共存；
- **TUI 上建议 dsh-tui-pi ≥ 2.18.1。** tui-pi 2.16.0–2.18.0 在把面板迁来这里时，把这些命令名从它的永不超时派发名单里去掉了，导致超过 90 秒的 `/profile-cfg` 会话回显一条假的 `aborted due to timeout`（面板本身照常工作；2.18.1 恢复了派发）。web/headless 表面没有这个守卫，任意插件版本都能搭配。

任何地方都不需要手动接线：`dsh plugin add` 调和 bundle 条目，bundle patch 挂载插件，命令在 profile 启动的每个表面注册。

## 开发

```bash
pnpm install
pnpm build && pnpm check && pnpm test   # 单元套件（先构建）
node scripts/smoke-boot.mjs             # 真宿主启动门（需要全局 dsh）
pnpm contract                           # 与 registry 的写↔读握手
                                        # （无 registry 环境自动跳过）
```

契约检查在真实文件上验证部署形态的三仓协作：插件的存储写入（钉子 + 按 agent 覆盖）经 registry 的 `composeAgentRuntime` 合回——覆盖胜出、显式继承与基线回退都成立；探测腿确认 `registryDetected()` 经 profile 的兄弟 node_modules 解析，与真实部署一致。没有 registry 的机器/profile 上降级为有文档说明的跳过，任何地方都能跑。

`scripts/link-dsh-closure.mjs` 把 `node_modules/@deepseek-ai/*` 重指到全局 dsh CLI 自己的闭包，让 typecheck 和测试只看到一个 cordis。CI 在 Node 22/24 上跑同样步骤加启动冒烟，每日 canary 定时盯上游 rc/stable 漂移。

## 许可

本项目基于 [Apache 2.0-NC 许可证](../LICENSE) 发布（标识：LicenseRef-Apache-2.0-NC；NC 指 No Claude，不是 Non-Commercial）。该许可证为 source-available 许可，不是 OSI 认可的开源许可证。许可证文本取自 [try-works/apachenc](https://github.com/try-works/apachenc)，仅删去了其中可选的自动化代理提示段。Copyright 2026 fan56。
