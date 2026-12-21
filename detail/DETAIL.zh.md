### [模型配置档](https://github.com/fan56/dsh-profile-switch) —— 觉得好用？[点个 Star](https://github.com/fan56/dsh-profile-switch/stargazers)，或在[小红书关注作者](https://xhslink.cn/o/Qf1iWPJZiM)。

![功能预览](preview.zh.svg)

dsh 的命名模型配置档插件：一条命令切换工作区的默认模型、思考等级与子代理模型，全程走宿主原生 ask-user 流。

- **一条命令，整份配置。** `/profile-switch` 应用默认模型 + 思考等级并重新绑定工作区树——存在实时选择通道时（TUI 桥、web 会话控制器），当前会话立即切换。
- **按工作区隔离。** 切换只写一个 `.dsh-profile` 钉子（`.nvmrc` 风格，向上就近者胜）；其他项目保持各自绑定，永不全局串台。
- **按子代理配模型。** 装了 [dsh-subagent-registry](https://www.npmjs.com/package/@aiwayds/dsh-subagent-registry) 后：按 agent 记录模型/思考覆盖，每次派发按「配置档覆盖 ⊕ agent 文件基线」现场合成。
- **选项实时读取。** provider → 模型 → 思考等级都从已装适配器现读——零硬编码。
- **零设置页。** 数据放在版本化、自愈的 `~/.dsh/model-profiles.json` 与树钉子里，全部通过命令管理——不声明任何设置表单。
- **headless 安全。** 没有 ask-user 回答者？命令快速失败并给出非交互路径，不会挂起。

## 安装

```bash
dsh plugin --profile <your-profile> add @aiwayds/dsh-profile-switch
```

要求 dsh ≥ 0.3.0-rc.1。装完重启 dsh 以注册命令。

## 使用

| 命令 | 作用 |
| --- | --- |
| `/profile-switch` | 把当前树绑定到配置档；已绑定时提供 `(unbind this tree)` 解绑。 |
| `/profile-cfg` | `new` / `edit` / `save-current` / `rename` / `delete`，每项都是引导式向导。 |

完整参考（存储 schema、钉子规则、各表面行为、tui-pi 搭配）：[GitHub 上的配置指南](https://github.com/fan56/dsh-profile-switch/blob/main/docs/configuration.zh.md)。
