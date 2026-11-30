# FE-005 跨 Slice 交接与联调候选

本轮复核前端 main `001db562402766d64e50f3e0dd97d8d3ac706c2c`、后端 main `65d935b6a7ee01406074ce95ae8357bbbda31542`，沿用后端源码调查基线 `d9c8e083c0bd4443af1297a48911551756b359f6`。前端 #38 固定生成合同源为后端 `41865a496bd2d1106392ca33d13c51880b9ff191`。本轮逐路径核对前后端两份生成文件和九份导入 Authority 的 blob 一致，FE-005 的当前读取、确认、异议和纠正四项操作及其全部引用组件与此前合同一致。正式联调时锁定实际部署、授权及合成测试身份。 [前端 #38](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/38) · [生成合同来源](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/58673994553734e291df5c054510aa30ce2fd6c4/.specify/contract-source.json#L1-L22)

## FE-002 至 FE-004 的入站条件

- FE-002 负责给出当前有效 actor、会话、现有家庭、适用 Person 关联及可进入的真实受众和用途。真实新鲜微信登录与 `code2session` 待 T007 现场验证。G02/G04 与 AC-17 仍须证明目标环境已开放、适用授权及最小资料可见性，涵盖回访、切换主体、权限拒绝和撤回。联调使用同一合成家庭与当前受众。 [FE-002 G02/G04](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/0f1eba40cc64df303c8bb768566ece09cb43b7b5/specs/002-fe-first-entry-identity-family/spec.md#L148-L180) · [AC-17](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/0f1eba40cc64df303c8bb768566ece09cb43b7b5/specs/002-fe-first-entry-identity-family/spec.md#L208-L231)
- FE-003 负责只读呈现和合法主动交接。FE-004 已由 Owner 指定承接首次表达、普通主案承接或原子建案、首份合法陈述及评估启动。W1/W2 已合入并同步，R1 沿用获准的当前家庭完整 Case 列表和详情。FE-003 打开、返回、重查均只读，并以当前家庭和真实主案身份、版本、可见内容及入口许可交接 U06。剩余 R2 仍需获准的回访变化、真实可做操作和可公开的等待/限制；W3 仍需验证 W2 的合法来源及精确 Case 版本绑定，并将同份证据交给 A1001。 [Owner 既定决定](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/33#issuecomment-7267608570) · [W1/W2/R1 交接](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/33#issuecomment-7272497286) · [已关闭与仍待的范围](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/8c2897d84bb83ce34448ac24ee051e46fd00d8bd/specs/003-fe-current-problem-journey-entry/upstream-request.md#L105-L125)
- FE-004 已接收 #97 限域恢复。服务端在 INSUFFICIENT 给出真实纠正目标时，按当前权限、版本和恢复窗口读取或提交，并据最新证据重算。批准题面、合法恢复动作、退出和正式 PRESENT 仍需目标环境证据。上游 #159、#164、#179 尚未合入，按实际承接范围及影响复核；评估结束、A2003、单独 Case phase 或 W1/W2 回执均不授予 U06 入口。 [#97 限域恢复](https://github.com/pyxm1618/xiaoshuyin/pull/97) · [FE-004 已收与待交](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/3444808d2334c0017b3ec09dd1eb1ab7690784da/specs/004-fe-assessment-triage/planning-readiness.md#L10-L17)

## FE-004 → FE-005 已约定

- FE-004 只在同一 Case 的 Common Core 已正式 PRESENT、当前受众对当前用途获准进入时交接同案标识和有效会话上下文。FE-005 进入、返回和恢复时重读 `GET /api/v1/cases/{id}/problem-formulations/current`，校验同案、`caseVersion`、理解 ID/版本、生命周期、复核状态和适用动作许可。当前为空、未呈现、不可披露、过期或受众变化时撤下旧正文和操作，只呈现可核实且获准的下一步。FE-004 Draft #34 的当前提交 `3444808d2334c0017b3ec09dd1eb1ab7690784da` 将来源可见性丢失或依赖授权失效后停止显示旧正文列入同案联调，正式 PRESENT、入口许可与隐私证据仍待回传。 [FE-004 FR-07](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/3444808d2334c0017b3ec09dd1eb1ab7690784da/specs/004-fe-assessment-triage/spec.md#L97) · [FE-004 联调请求](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/3444808d2334c0017b3ec09dd1eb1ab7690784da/specs/004-fe-assessment-triage/upstream-request.md#L48) · [当前读取合同](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/58673994553734e291df5c054510aa30ce2fd6c4/packages/generated/openapi.d.ts#L9976-L10033)
- 正式联调需回传获准隔离部署的 SHA、匹配的生成合同和合成 Case。分别证明确定性 Common Core PRESENT 正向与空、撤权、过期、拒绝、分流和 Safety 分支；同账号跨设备的真实操作另行验证。FE-005 可读取获准的正式确定性结果。适用范围需要 AI 生成、流和中断恢复时，另外取得真实能力、合同和微信网关证据。 [正式 PRESENT 的技术依据](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/58673994553734e291df5c054510aa30ce2fd6c4/Docs/V1技术设计.md#L2186-L2195) · [U05/U06 合同缺口](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/58673994553734e291df5c054510aa30ce2fd6c4/Docs/frontend/engineering/前后端合同与集成规范.md#L48-L53) · [来源及受众修复候选 #179](https://github.com/pyxm1618/xiaoshuyin/pull/179)

## FE-005 → FE-006 已对齐，联调证据待回传

- FE-006 负责人已接收同案、有效会话的交接方案。接收方重读真实 `caseId`、`caseVersion`，获准可见的理解 ID/精确版本和 `CONFIRMED`、`CURRENT` 事实，以及当前适用的同意、安全、合规、Scene 进度和动作许可。用户有效 CONFIRM 由 Common Core 原子推进 GOALS。当前版被更正、替换、待复核、过期或不可见时撤下旧基线；交接不转交私密原文。 [确认合同](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/58673994553734e291df5c054510aa30ce2fd6c4/packages/generated/openapi.d.ts#L10034-L10110) · [确认事务](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/58673994553734e291df5c054510aa30ce2fd6c4/Docs/V1技术设计.md#L4028-L4042)
- FE-006 负责 U07、服务端许可的 A2003–A2010、Goal SAVE 及精确 Goal CONFIRM。GOALS 阶段仍可有 A2003–A2010 未完成。A2010 solution-stage prerequisites 是 ConfirmGoal 的服务端前置；A3000、A4001 按各自获准条件开放。Goal SAVE 绑定精确问题理解版本并保存 UNCONFIRMED Goal；CONFIRM 针对已持久化的精确 Goal ID/版本，全部前置通过后由 Common Core 推进 PLANNING。当前合同有 Goal 写入，完整当前 Goal 读取、回访和参与者行动依据待正式材料；后端 #184 仍为 Draft。 [并行 Scene 和 A2010](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/58673994553734e291df5c054510aa30ce2fd6c4/Docs/V1技术设计.md#L2111-L2142) · [Goal SAVE/CONFIRM](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/58673994553734e291df5c054510aa30ce2fd6c4/Docs/V1技术设计.md#L3314-L3324) · [后端 #184](https://github.com/pyxm1618/xiaoshuyin/pull/184)
- FE-006 已提交 Draft #40，书面确认接收上述交接。双方以同一获准合成 Case 从正常家长入口取证。A2010 未完成时，在服务端准许 SAVE 的情况下保存未确认目标，CONFIRM 应被拒绝。A2010 完成后重读，仍有其他门槛时继续拒绝，全部门槛成立时才确认精确 Goal 版本并跨设备回访核对。隔离联调与微信真机结果待回传。FE-005 的同案确认和输出边界可以独立验收。 [FE-006 Draft #40](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/40) · [书面回执](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/0bb48e0086701e443d50ce61a83db44c9d5f997c/specs/006-fe-goal-solution-direction/handoff.md#L5-L11) · [跨线验收](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/0bb48e0086701e443d50ce61a83db44c9d5f997c/specs/006-fe-goal-solution-direction/acceptance.md#L18-L25)

## 共享文件与开发顺序

| 范围 | 写入责任与顺序 |
| --- | --- |
| `apps/miniprogram/app.json` 及共享导航 | 当前 `app.json` 登记给 FE-001。正式实现前由 Owner 指定协调写入人或批准精确共享路径，按已准入入口的顺序合入，各线基于最新 main 接自己的出入口。候选只更新规格文档。 |
| 生成合同和 `apps/miniprogram/transport/` | 合同由上游生成并独立同步。FE-005 复用已合入的 FE-001 普通 HTTP 与取消能力。#36 已冻结 FE-001 分项证据方法；#29 A 批已交付，T021 真机普通 HTTP 与生命周期加正式 transport 确定性回调，T022 同隔离部署身份探针。#26 的真实媒体治理、#37 的 FE-001 T023 纯证据入口已合入。T023 同一请求中真实网络变化仍待证，生产 Streaming readiness 尚未验证。FE-005 在本线真实目标环境重验调用、取消、退出、超时和恢复，适用流式范围另验证。 [FE-001 A 批合入](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/29#issuecomment-7268535203) · [任务台账](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/58673994553734e291df5c054510aa30ce2fd6c4/specs/001-fe-wechat-runtime-transport/tasks.md#L55-L60) |
| `scripts/verify-all.mjs` 与本线测试、证据 | #41 已在 `001db562402766d64e50f3e0dd97d8d3ac706c2c` 合入，验证入口发现时执行 FE-002、FE-003 和 FE-004 测试。FE-005 待受审接入，由治理负责人按批准的顺序协调并证明全部适用用例实际运行。 [验证入口](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/001db562402766d64e50f3e0dd97d8d3ac706c2c/scripts/verify-all.mjs#L70-L101) |
| `.specify/implementation-ownership.json`、`.specify/change-binding.json`、`.specify/task-evidence.json` | 独立受审治理变更登记有限路径。实际实现提交自己的差异与证据绑定。如 PR 重叠绑定文件，依合入顺序用最新 main 重建绑定并重跑适用验证。 [现有路径归属](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/58673994553734e291df5c054510aa30ce2fd6c4/.specify/implementation-ownership.json#L4-L41) · [媒体和 Task Evidence](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/58673994553734e291df5c054510aa30ce2fd6c4/specs/README.md#L45-L51) |

正式实现以适用局部 Step 4 获上游批准、冻结和同步、当前合同及真实依赖到位、冻结五份工件与 Audit 1 已合入、有限写入路径与 Owner 开发授权为前提。正式交付需要适用的设备、视觉和体验证据，独立 Audit 2 绑定最终候选，Owner 决定合并。 [工程与验收规范](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/58673994553734e291df5c054510aa30ce2fd6c4/Docs/frontend/engineering/V1前端开发与验收规范.md#L9-L38)

## 联调验收待执行

| 输入与操作 | 应能观察到的事实 |
| --- | --- |
| 同一合成 Case 分别进入「空、不可见、未呈现、正式呈现」。从获准入口打开、退出并重开。 | 正向重读同案真实当前版本，多种受阻分支只显示各自获准事实。查看、暂不确认、退出和重进均无 confirm 写请求。 |
| 设备 A 打开 v1，设备 B 更正生成 v2，A 尝试确认。分别复现回执中断后服务端已写、未写、无法归因。 | v1 冲突后重读当前 Case、受众和版本，用户另作决定。仅在获准、上下文及原命令仍适用时允许用户按原键、原版本和原语义重放；同账号另一设备的确认不归为本次操作成功。 |
| 用家长、孩子及缺少共享资格的身份读取同一合成 Case，并在获准时更正正式理解。 | 可见来源、争议和未知按事实呈现；私密材料及可反推标识按服务端受众规则隔离。只展示服务端给出的受影响复核/阻断事实。 |
| 正式确认 U06，分别保留 A2010 未完成、完成，再更正当前版本或撤回适用授权。 | 区分理解已确认、Scene 进度、Goal 已保存与已确认。未完成 A2010 时允许范围内可 SAVE，CONFIRM 应被拒；完成后按正式资格逐项核对，只有服务端接受的精确版本 CONFIRM 推进。版本或权限变化使旧基线失效。 |
