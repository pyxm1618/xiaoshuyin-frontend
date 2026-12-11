# FE-006 目标的读取、首次保存、修订和确认

**Slice**: FE-006
**Kind**: BUSINESS
**Business Semantics**: CHANGED
**Phase**: Phase 4：执行闭环

既有目标范围按原冻结交付。T106 补本人明确提供基线后的首次保存。原完整 FE-006 Audit 1 在 `de558a77da43d35ef1a704e4ecf38df3874d1c15` 为 BLOCKED，历史结论及未覆盖的原义务继续保留。

## Scope

- 从当前理解确认接进现有原生组合控件，按服务端查看已有目标与失败后重读。对于已确认理解且无目标的普通家长，可保留未提交的本地想法。服务端已有同一精确目标且真实返回 SAVE basis 时，保留不变字段和获准旧基线，只编辑允许的部分，另一次确认才提交该版 CONFIRM。

- 当前合法家庭管理者从同案进展查看已保存且获准展示的目标。区分当前理解、目标所绑定的理解、当前有效或需复核、待确认或已确认。无目标、内容被掩蔽、不可读取和服务失败各按明确的服务端事实处理。
- 当前为该案获权、回读对应同一份已确认有效理解和精确未确认目标时，按服务端 `save` 判定提供修改。以原目标陈述、观察方法、观察窗和已有可用基线为基础，允许家长调整自己能做的事、保护条件和回顾节点。提交一次 SAVE 后核对新版，仍保留待确认。
- 服务端 `confirm` 对该精确目标版本明确 ALLOWED 且正文和本次依据完整可读时，提供用户主动确认。核对同案、版本与实际回读。A2010 由服务端复验，读到 A2010 完成、GOALS、某个可达节点或旧确认均不足以开放动作。
- 有效的进展交接只提供当前会话和 Case 定位。本组重读服务器事实。具有可辨来源的 FE-005 同案确认可随后交接，已有已确认理解和已保存目标的同案可以独立进入本组。
- 当前获准家长在同案 `OPEN/GOALS`、当前理解已确认且有效、Goal `ABSENT` 并有明确 SAVE 依据时，可为第一版目标主动记录一条本人对现况的陈述。获准 201 收据与本次可辨正文可以由本人明确选作当前基线。再次核对当前 Case、准确理解及它的全部获准依赖后，由本人另行确认首次 SAVE。保存核实后处于待确认；目标 CONFIRM 继续沿既有精确操作。

## Non-goals

首次目标采用当前会话中本人才记录且可辨的实际陈述。跨会话的基线发现、其他来源、替他人承担责任、A2003–A2010 采集和专业内容、历史版本明细、方案/两条主线的资格、家庭进展接线与 Step 4 验收留在各自范围。

## Upstream Traceability

[AUTH:V1-PRODUCT] U07
[AUTH:V1-PRODUCT] V1-C20
[AUTH:V1-TECHNICAL] Phase 4：执行闭环
[AUTH:FE-IA] 8.3 Goal
[AUTH:FE-INTERACTION] 22.2 Goal

V1 产品 §2.6 的完整目标要求及 V1 技术 §28.3 的当前 Goal 有限投影继续适用。

## Business Semantics Assessment

本地首份想法保持未提交。本人明确记录的当前现况和目标首次 SAVE 是两项独立且各由本人授权的操作。当前基线来自该次获准记录的 ID 与本人辨认的原话。家长在保存目标前仍可暂缓，已记录的本人陈述保留其实际状态。

家长查看并主动修订或确认准确已保存目标。服务端拥有同案身份及当前理解、基线、适用责任和两种独立资格，确认事实和复核状态各有来源。前端明确呈现本次真实读取或写入的结果。

## Backend and Contract Dependencies

当前公共技术父 `362a42de4eda2fc16d920c867b27ad75c0332f04` 已同步后端 `af60173aefcf3540dc4f3cf3181c141ac80b74c9`。历史版本保留原证据。 [当前正式生成合同](https://github.com/pyxm1618/xiaoshuyin/blob/af60173aefcf3540dc4f3cf3181c141ac80b74c9/packages/generated/openapi.json)

[CONTRACT] GET /api/v1/me
[CONTRACT] GET /api/v1/families/current
[CONTRACT] GET /api/v1/cases
[CONTRACT] GET /api/v1/cases/{id}/goals/current
[CONTRACT] POST /api/v1/cases/{id}/goals
[CONTRACT] POST /api/v1/cases/{id}/messages
[CONTRACT] GET /api/v1/cases/{id}/problem-formulations/current
[CONTRACT] POST /api/v1/cases/{id}/problem-formulations/{version}/corrections
[CONTRACT] POST /api/v1/cases/{id}/problem-formulations/{version}/dispute
[CONTRACT] POST /api/v1/cases/{id}/problem-formulations/{version}/confirm

受控前端父 `5e365745d67bb8ebc4ec5cfec70fda16ab7baee8`，后端正式来源 `5eb7c00eacd5a48bea148bab38d31c4025956317`，OpenAPI JSON blob `71b9a0ea7bb31abff3d4f45c3ca3a0c61b16f54d`，类型 blob `ca11eb736da5c750aa53029e855253aa522bb7b2`。GET 当前 Goal 为当前受众独立投影。写入仅按各自指令、当前 Case If-Match 和幂等键执行。 [已发布合同](https://github.com/pyxm1618/xiaoshuyin/blob/5eb7c00eacd5a48bea148bab38d31c4025956317/packages/generated/openapi.json)

T106 使用前端 `57446008089462d37746b95e794f12e628e22501` 已同步的正式后端 `0936da22c0b6a08b42bef76d7ac9b20ae168c1b3`。原 `createCaseMessage` 的 `{content}` 分支以当前家长身份记录同案正文，201 返回 `id`、`caseId`、`recordedAt`，消息用 `Idempotency-Key`。本人所选的这一笔作为 `DIALOGUE_MESSAGE` 基线。原 Goal SAVE 用另一个键及当下 `If-Match`，服务端校验当前理解、证据、依赖及资格。 [消息分支](https://github.com/pyxm1618/xiaoshuyin/blob/0936da22c0b6a08b42bef76d7ac9b20ae168c1b3/apps/server/api/src/routes/messages.ts#L476-L528) · [首次 SAVE](https://github.com/pyxm1618/xiaoshuyin/blob/0936da22c0b6a08b42bef76d7ac9b20ae168c1b3/apps/server/api/src/services/goals.ts#L653-L742)

## Acceptance Scenarios

| 范围 | 可观察结果 |
| --- | --- |
| 查看已有目标 | 核对同账号、成人 Person、家庭管理与唯一当前案。按真实 PRESENT、ABSENT、MASKED、失权及失败呈现。需复核仍区别于历史确认。丢弃换人、换家、切案或取消后的旧结果。 |
| 修订后再看 | 当前 F 仍同版有效、获准正文和旧基线/依赖可用，且 SAVE 允许时才提交本人编辑。版本或来源变化须重读。以 201 和同案独立读回核对保存的新版本。 |
| 确认保存的版本 | CONFIRM 精确许可、用户手势与当前版本均具备时才发送所选 Goal ID 与 version。超时或冲突时重读，只报告能观察到的持久状态，有匹配的命令回执才归因到本次操作。 |
| 本地首次草案 | 当下无目标且已有确认理解时保留为未提交。切案、撤权及取消清除。当已有可核基线时走原版修订，读回仍须独立确认。 |
| 以本人现况保存第一版 | 本人先明确记录同案现况，见准确收据及当次可辨原话后选作基线。另行确认首次保存，读回同案 Goal v1 待确认。近同时出现目标或原状态、版次改变时阻断创建。未知保留未知，独立确认继续读实际资格。 |

## Acceptance Evidence

复用原生源码与测试来源 `53d76f2a3cb0bc5acb9a6b737d19325f45de0af7`。按原路径重跑，并核对合法普通入口与有意动作、版本变化、拒绝及撤场。待独立 Audit 1 与候选交付核验。

现成原生组件和定向合成测试作为实现来源。正式开发由独立 Audit 1、精确 Ownership 与实际授权准入。目标环境、真实微信、正式接线和视觉单独留证。
