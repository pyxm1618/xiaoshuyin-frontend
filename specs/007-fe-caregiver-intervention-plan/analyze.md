# Analyze · FE-007 照护者干预与行动计划

## 当前证据

- 前端公共 main `94d10eaadeb5971fb192f16a64641dd8c70666c1`。本地计划以正常宿主、已审核的 FE-003 `8bd9ece4b68edcdda42ee38b6990ae6200857316` 作真实父，直接使用它已包含的后端 #411 OpenAPI JSON 与 TypeScript 原始生成件。后端 main 后续 `af01e1d` 的 #412 只改后端所有权/计划，范围内的生成文件未变。#413 核对为开放 Draft `bbf58a3`。
- 独立重跑整合 `d08da4c44632421ed11db295093bd09921d463bd`，`bun x vitest run tests/action-feedback tests/plan-followups` 为 5 文件、48 用例通过。范围包括同版反馈回读、计划回顾、六题自评、沟通准备、所选目标定义和进展。该结果属于整合代码与合成数据，冻结候选的各任务仍未完成。敬请查证已有真实实现与提取路径，禁止把历史结果盖到后续头。
- 历史五件来自 `0814d517eeb621ca548e1310f5db7bd155b6ab10`。总产品、V1 要求、相应技术和冻结体验的职责沿用。已把过期的“合同仍缺”“#50 待合”或“只读首包”更新为当前实际范围。没有发现获准把当时的历史运行、专业材料或审批转用于当前正式交付的记录。

## 当前范围与交接

从整合 `pages/action-feedback` 取 `planning.ts`、`draft-receipt.ts`、`plan.{json,ts,wxml,wxss}`、`command-key.ts`，将完整专用回访、回顾子件拆线，避免导入其他 Slice 在本基线尚无的 widget。原 `tests/action-feedback/plan.test.mjs` 中空目录、同一幂等键、精确草稿和前任、可行性、确认及调整停点移入 FE-007 定向入口。保留同源夹具的适用部分，放在定向测试中，避免直接依赖整批 `tests/family-entry`。执行反馈用例归 FE-009。

回顾交接见 FE-013 原本的 CASE_OVERALL 范围及整合版 `action-feedback/plan-review{,-panel}.ts` 与 `plan-review.test.mjs`。实际普通宿主还要补齐：整合 `openPlanReview` 另要求 `caregiverReviewOpen`，而整合宿主未发该字段。现行后端校验当前 ordinary 会话、本人 Plan 确认、同案版本和阶段。FE-013 必须以正式接口和当前可信来源完成此接缝并回归普通家长实际 POST。测试夹具注入 true 或仅有读回投影不构成这一证据。

原窄线登记 9 条准确实现与测试路径及 T001–T003。本次直接接稳定测试和 T004。共享改动按 Plan 中单一写入顺序接入。Plan AI 1 冻结来源和本地候选，独立 Audit 1 待审。

## 稳定整合差额

以 `4923205` 的 Case G 独立复核和 `53d76f2` 的原生计划 21 项为复用证据。同案调整后继既有路径仍由 FE-013 提供已发布回顾依据。

规划父 `362a42de4eda2fc16d920c867b27ad75c0332f04`，实现证据源 `53d76f2a3cb0bc5acb9a6b737d19325f45de0af7`。源测试结果只用于已覆盖行为。各原任务及独立审查保留在 `07a56b0`，新提交按共同技术父上的真实差异登记。

## #425

Backend Main `f0b21072a33db21baa50d35cdd034a1c9d20dd04` / frontend contract candidate `7ced9e3bc5175d5982c56e7b955b3cb31b535a76`.

沿用已独审 e5858378ca69154de9e1be42e7d2c16592130313 的同版任务、历史反馈和可打开反馈表单证据。两按需 GET 与 Plan/Task/Feedback 操作闭包和已审草稿相同。最终核准确候选，FE-009 不改生产文件。
