# FE-004 评估与分流规划准备

**Plan AI 2 预评估**　候选可审阅，正式 Audit 1 尚未启动，当前开发准入受阻。Spec 尚未冻结，正向接入、获批题目和适用恢复的端到端证据待交回。当前没有产品联调、视觉保真、真机或 Audit 2 结论。

前端基线为 `74c62e217420464d76284f121744236a712fb18c`，后端正式主线为 `dd1e3b8203903f485f7c6362e59d9736026d1f91`。已逐文件比对 9 份导入 Authority 和 2 份生成合同，11 项 blob 均相同。后端 #187 只新增 Slice 25 规划文档，本 Slice 合同未漂移。前端合同来源为 `cb77a57b5cba035db5706621d10f1ab8da88d766`，OpenAPI blob 为 `be6a5f072de17c863b387e7364c31eb9f09a1ec5`，生成类型 blob 为 `e626152321affc9ad012540af342ddb1fcfed9cc`。依据为产品 U05、集成分流及 D7/D8 恢复条款、技术 §28.11 与 §38 Phase 2、Step 2 的 Assessment 入口和 Step 3 的 Focus Flow。FE-002 正向交接还依赖 Phase 1，AI 及专业内容按涉及范围核 Phase 3。 [前端基线](https://github.com/pyxm1618/xiaoshuyin-frontend/tree/74c62e217420464d76284f121744236a712fb18c) · [后端正式基线](https://github.com/pyxm1618/xiaoshuyin/tree/dd1e3b8203903f485f7c6362e59d9736026d1f91) · [合同来源及 SHA-256](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/74c62e217420464d76284f121744236a712fb18c/.specify/contract-source.json)

## 正式准入所需交回

| 条件 | 负责交回与复验 |
| --- | --- |
| 身份、家庭、目标、开放与用途授权 | Owner 协调产品、合规与后端明确目标环境、受众、purpose/scope/version、最小 Family/Person 事实和合法可用的评估目标。FE-002 提供获准且与当前身份、家庭绑定的事实与隔离证据。当前 `service-entry` 的开放与一般入口授权均为 `UNAVAILABLE`，监护同意管理主体也不足以证明资料或评估授权。 [后端接入记录](https://github.com/pyxm1618/xiaoshuyin/blob/dd1e3b8203903f485f7c6362e59d9736026d1f91/specs/fe002-upstream-integration-readiness/evidence.md) |
| 评估可进入与首次写入顺序 | FE-003 提供已授权的同家庭当前主案与服务端给出的可进入依据。Owner 明确建案、首份可追溯陈述、目标选择、并发与重试的写入归属，FE-003 保持候选范围内的只读。现有 `createCase` 在已有主案时可创建候选，`startDigitalUseAssessment` 首次建立 A1001 要有效陈述。待正式决定前，用户提交陈述、建案及启动的顺序和所有权保持阻断。 [FE-003 上游交接](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/0acee359fbfb07b703da035060582838cf98ff7d/specs/003-fe-current-problem-journey-entry/upstream-request.md) |
| 题目、选项、来源及节点提交 | 专业内容负责人交回 A1001、01002、01003 及实际纳入范围的题目、选项、批准版本与适用范围。后端和合同负责人交回获准的 viewer-scoped 内容、每节点提交结构和运行校验。现有 GET Scene/Node 返回节点和版本等元数据，提交的 `response` 在生成合同中仍是开放对象。协议缺口应落实到 Zod/Fastify 与生成合同链。 [节点 Zod 与提交结构](https://github.com/pyxm1618/xiaoshuyin/blob/dd1e3b8203903f485f7c6362e59d9736026d1f91/packages/contracts/src/digital-use-assessment-schemas.ts#L60-L169) |
| 补充、冲突、退出与支持 | 已合入的后端 #97 提供 `INSUFFICIENT` 恢复。服务端在 01002/01003 因缺项挂起且判定 A1001 为纠正目标时允许已完成 A1001 补答，写入后用新的权威当前证据重算。`recovery` 返回原因、缺失项和纠正目标。待交回面向家长的获批题面及补答展示、目标的当前可读/可写资格与隔离端到端证据，以及冲突和不可用时允许的操作。页内返回、暂停与真实退出分别追溯上游。正式退出、真实外部支持、补充评估或 AI 流式能力若被纳入，逐项核其授权和合同。当前生成合同无 `GET /ai-runs/{id}/stream` 和 `GET /ai-runs/{id}`。 [后端 #97](https://github.com/pyxm1618/xiaoshuyin/pull/97) · [恢复投影](https://github.com/pyxm1618/xiaoshuyin/blob/dd1e3b8203903f485f7c6362e59d9736026d1f91/apps/server/api/src/services/digital-use-assessment.ts#L427-L476) |
| 同案交给 FE-005 | 已对齐交接约定。FE-004 只交合法 viewer/session 世代与同案标识，并如实呈现服务端分流和待处理状态。FE-005 重读正式 current，按同一 Case、受众、版本和操作许可独立验收。U06 的 current、confirm、dispute、corrections 已列入合同，受权的 `current` 可能为空，生成链路及目标环境仍待验。FE-005 可独立准备空、未知、冲突和版本变更用例，当前写集限 `specs/005-fe-current-understanding/`。共享路由及验证入口由相应负责人统一交付。 [当前理解读取实现](https://github.com/pyxm1618/xiaoshuyin/blob/dd1e3b8203903f485f7c6362e59d9736026d1f91/apps/server/api/src/services/problem-formulations.ts#L524-L549) |
| 体验冻结、授权和真实环境 | Owner 交回 Step 4 的局部正式批准、冻结上游文件、负责人、隔离部署 SHA、合成账号及数据、微信 App 测试权限与设备。前端依次登记导入单元、同步并评估影响。前端 Developer AI 才能执行正式交付。上游 #159、#164、#179、#185 仍开放，合入后须重查所声明 Authority、operation 及传递组件。 [同步与准入规范](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/74c62e217420464d76284f121744236a712fb18c/Docs/frontend/engineering/前后端合同与集成规范.md) |

## 工作区、写入与提交顺序

1. **候选可并行审阅。** 使用 `codex/fe-004-assessment-triage` 的独立工作区。从当前主线独立起步，依赖 FE-003 的候选结论时记录读到的提交。Plan AI 1 负责本 Slice 的 Spec 与交互候选。交接负责人写上游请求，Plan AI 2 负责本准备稿。公开候选前确认文件内只有合成示例和可公开来源，提交范围限于 `specs/004-fe-assessment-triage/`。正式合同未具备时，可离线核对候选的展示、返回、缺失与不可用分支以及追溯覆盖。
2. **独立同步先行。** 后端 Owner 处理 Authority 和合同 PR。前端同步负责人从新主线走 Step 4 独立 Registry 准入、独立 Authority/合同同步及影响评估。只由同步线更新相应 `Docs/`、`packages/generated/`、source/impact manifests，以及规范准用的已有生成索引。FE-004 只消费正式合同和共用 FE-001 transport。
3. **验证入口独立排队。** [#32](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/32) 的 `abb7be3747a3c0e2d0e36ad512f1406fa69a16e8` 只改 `scripts/verify-all.mjs`，增加 FE-003，仍拒绝 `tests/fe-004/`。Owner 指派治理负责人等待 #32 合入，以合入后的 main 为基线，另提最小治理 PR 扩充 FE-004 白名单并核对发现/执行覆盖。若 #32 变化或撤回，先重查相邻 PR 和主线再决定接续。候选规划可先走，正式 FE-004 测试目录须在其入口准入后进入实现 PR。
4. **冻结后完成规划及所有权准入。** Plan AI 2 依据 Frozen Spec 交付 `plan.md`、`checklist.md`、`tasks.md`、`analyze.md` 与正式 Audit 1。受审规划 PR 可登记直接相关路径，所有权必须在实现前落入目标基线。暂拟独占允许前缀为 `apps/miniprogram/pages/assessment/`、`tests/fe-004/`、`tests/evidence/fe-004/`，以冻结规划登记的最小路径为准。当前 `app.json`、`app.ts`、`app.wxss`、transport、`package.json` 与 `bun.lock` 仅登记给 FE-001。确需新增页面注册时，Owner 与相邻 Slice 确认唯一提交顺序或显式联合所有权，先审 `.specify/implementation-ownership.json` 变更，再由已获准负责人按统一路由表修改 `app.json`。优先复用已获准入口。共享文件、FE-001/002/003/005 文件、`Docs/`、`packages/generated/`、`.github/`、治理脚本与登记文件均在 FE-004 默认禁写范围。实现 PR 的例外仅为经准入的确切共享路径及当前 `.specify/change-binding.json`、`.specify/task-evidence.json` 和本 Slice 的任务完成标记。
5. **Developer AI 实现与交接。** 从已合并规划和治理的最新 main 实现。接入共享路由的实际顺序遵守 Owner 的路径分派。#33 目前仅增加 FE-003 的 Spec、交互稿、上游请求，无应用路由。#30 目前仅增加 FE-002 Spec，#29 涉及 FE-001 transport、全局样式及本次证据，#26 涉及治理和证据规则。提交前重查两仓 main、开放 PR 文件及着手分支的未提交变更；有重叠即协调归属和写入顺序。改变基线或候选时，重新核对相关证据。独立 Audit 2 只读审核最终 PR SHA。Owner 在审计、六项 CI、讨论和适用批准齐备后行使合并权。 [前端开放 PR](https://github.com/pyxm1618/xiaoshuyin-frontend/pulls) · [当前路径所有权](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/74c62e217420464d76284f121744236a712fb18c/.specify/implementation-ownership.json)

## 正式规划四份工件的准备

| 工件 | 冻结后填入及复核 |
| --- | --- |
| Plan | 按已获准的操作和路径冻结入场、答复、恢复、结果四段，登记版本、授权、失败边界和 STOP 条件。记录锁定 Node、Bun、Vitest、适用微信环境、合成数据、真实后端及现有 transport 分工。 |
| Checklist | 逐项核对 U05 内容、缺失与冲突区分、受众和来源、已授权状态、隐私、安全和正常分流；核对无新领域状态机、无本地资格或分流判定。登记两道质量门、适用核心时刻、视觉和真机证据计划。 |
| Tasks | 候选顺序为入口/重新读取 → 获批题目投影与答复 → 失败/中断/补充 → 服务端分流与 FE-005 交接 → 真实联调及视觉真机。以稳定 Task ID 追溯实际 REQ，绑定实际 `tests/fe-004/*.test.mjs` 或获准的 manual/visual/device 证据。当前没有可勾选的实现任务。 |
| Analyze | 对 Frozen Spec、Plan、Checklist、Tasks 与 Authority、合同和批准设计逐条核对，列未覆盖与冲突。核审相关 upstream blobs、operation 及传递组件闭包、路径所有权、用例与实际命令。当前合同缺口阻断整体实现准入。独立候选审阅和不依赖缺口且已获授权的工作可继续。若 Owner 批准缩小正式范围，应先修订 Scope、验收及合同依赖。 |

## 验证及证据

- **候选现在可验**　前端 diff/路径、上游来源与合同字段、静态稿离线展示和键盘/触控可达、缺失和不可用状态表达、操作的预期读写矩阵。静态稿可从合成示例检查 320/375/390 CSS px 下的溢出、焦点和退出。经审阅的规格与合成状态可在本 Slice 隔离准备，正式 `tests/fe-004/` 随获准实现进入。
- **Correctness Gate**　锁定工具链为主线指定 Node `26.13.0`、Bun `1.4.4`、Vitest `3.2.7`。在获准实现和有效 CI 入口上先运行 `bun exec vitest run tests/fe-004`，再运行 `bun run verify-all` 和 `GOVERNANCE_BASE=<目标主线SHA> node scripts/governance.mjs --remote`。验证打开/返回/重查零业务写入，家庭或受众变更使旧响应失效，拒绝/撤回/安全停止，真实服务端允许的目标和节点。覆盖 01002 两选且 A 可同选、第三项要求用户取舍、01003 单选、估计和未知来源不丢失，按实际合同覆盖版本冲突、相同幂等键重放、响应未知后复读。服务端实际给出缺失/冲突、普通或优先分流结果，客户端分别如实呈现，无结果时保留未知。拒绝和退出语义按上游凭据逐项核对。
- **Experience Quality Gate**　独立核对 Clarity、Continuity、Emotional Response、Distinctiveness、Reality Orientation 及适用核心时刻与 Signature Experience。家长能理解为何此时提问、选择暂离、知道补充什么并在回访后重新确认真实状态。尊重权利中立、非惩罚和现实行动。Growth World 适用时用删除测试检验其连续性贡献。Visual Fidelity 对冻结 Step 4 核对表单、缺失/冲突、真实分流、返回与窄屏，按批准设计和内容版本留证。两门分别通过才可 Overall PASS。
- **微信与跨 Slice**　在获准隔离后端及真机，用合成家长身份按 FE-002 → FE-003 → FE-004 → FE-005 执行。覆盖微信登录、家庭权限、进入评估、答复中途返回或退后台、断网与重开、重复提交、过期版本、授权撤回、服务端分流、同案交给真实当前理解。回到小程序应从服务器刷新已授权的当前状态，按实际合同恢复。记录构建、后端部署 SHA、设备/系统/微信/基础库/DevTools、实际操作、截图/录屏、结果和未验项。按规范绑定 `base`、`candidateFiles`、冻结设计摘要和本次媒体。证据中仅用合成或隔离数据。 [适用验收和证据规范](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/74c62e217420464d76284f121744236a712fb18c/Docs/frontend/engineering/V1前端开发与验收规范.md)

Audit 1 只在 Owner 授权、Spec 冻结、真实依赖及适用设计就绪、路径和测试入口有受审落点、四份配套工件满足准入后作正式判断。通过时由 Plan AI 2 提交仓库格式的 `audit1.json`，精确绑定五件摘要与 `semanticAssessment`，并从合入主线读回。本次为候选预评估，当前未进入正式 Audit 1。
