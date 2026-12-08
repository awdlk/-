# 测试目录

这里的测试全部验证当前游戏代码。文件按功能命名，历史版本号只保留在旧存档兼容场景里。

| 当前文件                     | 原文件                 | 覆盖范围                                                 |
| ---------------------------- | ---------------------- | -------------------------------------------------------- |
| `companion-market.cases.cjs` | `v6.cases.cjs`         | 六系同行、独立伤害、静默炼化、商城、拍卖与托管           |
| `party-support.cases.cjs`    | `v7.cases.cjs`         | 先天魂力、背景、琉璃塔、阵型、社交、小队、宗门、多人战斗 |
| `world-skills.cases.cjs`     | `v8.cases.cjs`         | 世界日历、离屏成长、路线分支、魂兽年限、魂技预算与定型   |
| `skill-effects.cases.cjs`    | `v8-effects.cases.cjs` | 生成魂技的治疗、护盾、精力、逐敌控制和小舞专属技能       |
| `characters.cases.cjs`       | `v9.cases.cjs`         | 26 人人物书、阶段覆盖、秘密隔离、旧档补齐与生命周期      |

`spirit-catalog` 以用户原始清单检查武魂/进化形态覆盖、别名去重、全部抽取槽位、旧 ID 与数值保留、新角色属性及读档；`spirit-catalog-ui` 覆盖分类搜索、自选和无结果保护。

其他用例继续分为 `core`、`combat`、`ecology`、`refactor`、`ui`；异步对话、模型错误、HTTP 与启动器有独立入口。

## 执行方式

在游戏目录运行：

```sh
npm test
node tests/run.cjs
node tests/run.cjs characters skill-effects
node tests/async.cjs
```

`npm test` 执行完整检查。`tests/run.cjs` 不带参数时执行全部游戏分组；带名称时只执行指定分组。未知名称会直接报错，避免拼写错误导致漏测。

## 公共工具

- `harness.cjs`：共用游戏清单、文件读取和编译缓存，每个用例仍有独立 VM，错误定位到实际的 `.cases.cjs` 文件行号。
- `helpers/game.cjs`：提供 `TestGame.player`、`battlePlayer`、`roundTripSave`、`withRandom`。
- `random.cjs`：为规则测试提供固定随机序列。
- `ui-mock.cjs`：提供 DOM、计时器与浏览器存储替身。

`battlePlayer` 的 `ringCount` 是场景参数。满环状态使用 `Math.floor(level / 10)`，等待突破的状态使用 `Math.floor((level - 1) / 10)`，不能把这两类角色合并成同一种初始化。

`withRandom` 只包裹同步操作，并在断言失败时恢复原随机函数。`roundTripSave` 只合并“序列化 + 重新载入”操作；迁移后的金币、魂环、人物引用等检查仍写在用例中。

保留必要的交叉覆盖：草药炼化与魂环炼化、传统治疗与生成魂技、各旧规则版本的存档迁移，都通过不同入口，不能仅因描述相似就删除。此次整理保留了原五个文件的全部 287 处断言。

增加分组时，在 `harness.cjs` 的 `suites` 中登记名称和说明；需要 DOM 的分组设置 `ui: true`。模型测试使用替身，不调用真实付费模型。
