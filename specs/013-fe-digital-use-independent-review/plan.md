# Plan · 家庭整案回顾

## Upstream Traceability

见 [Spec](spec.md)。复用现有家庭进展、照护计划、确认回执与回顾组件。

## Constitution Check

以同案、当前本人、准确 Plan 和真实回顾作为每次请求的边界。已公开的命令与响应由真实 Transport 和正式生成类型解释。

## Scope Contract

原 CASE_OVERALL 任务继续用 `plan-review-*` 与原测试。专题历史只归 `pages/family-review` 与 `tests/family-review/history.test.mjs`，在原普通入口使用当前案授权；A5001 只读 FE-009 的活动目标，A5002 只读 FE-012 准确生效约定，不重复实现其组件。当前生成合同可提供节点、版本和已获准历史；新专业答卷或专业效果写须先有各自批准的真实来源和 readiness。

用稳定 `8f81a05` 的回顾面板、回顾读写和定向测试。保留查看、OPEN 的再次手势、本人原反馈、COMPLETE 三个行动、准确回读、历史和相关冲突。沿既有 reviewreturn 事件接回准确原计划；FE-007 组件保有实际 Plan、后继草稿和已有关系，仅该组接其回顾入口。FE-003 保有当前进展和安全优先。FE-014 保有已安排的自行回访读与返回。定位缺失时保留可读信息并等待合法来源。

在交付树使用正式受审的 FE-007 准入与共用 helper，避免重复登记 Plan 和 case-history 路径。原根测试的相关逻辑、负例和双路回放保留，历史 fixture 使用已有允许的同款合成输入。

T105 在没有本次会话计划版次时，复用「查看照护计划」和 `readVoluntaryReview`。仅在明确查看后，使用同案本人、ACTIVE 和真实同版恢复史，或当前 OPEN/REVIEW 可用的 `PAUSE_PLAN` 目标定位准确 Plan。对比案版本、Plan ID/version/contentHash、本人所有及确认和当前状态，清理已失效或晚到的读取。依据有效时继续原版组件，保留原只读权限和后续每项动作的独立前提。已有准确定位优先；查不到、受限或服务失败保留入口及其可核实状态。同版读取不触发暂停、恢复、反馈、回顾或排期写入。

### T106

T106 沿 FE-014 准确预约与 FE-007 原计划面板加载原 CASE_OVERALL 历史。本人两步动作之前零写，最后复读同一预约时点、时区、Plan ID 和 ETag，再给原 OPEN 的 If-Match 与本次独立幂等键。已开或 409 重读；最后 500 或坏回包显示未核实，重新明确确认才可重试。保留 T105、原普通 OPEN/COMPLETE 和专题读取，不接 #436。

### T107

在正式 #436 合同已入主线后继承 `c2b38c23f0b1c1ba89767257d259e535d3a2fce8` 的十二条应用和测试路径。新组件只承接本人明确 WAIT、补报、恢复的界面与原组件交接。复用现有 Transport、已确认方案回执、当前身份和 Case、原 CASE_OVERALL 的准确历史及命令。用服务端目标和同读 Case ETag、新意图键，以及命令回执和后续权威重读核对。补报正文仅显示当前仍获准内容，失权或服务端收束时清除。沿原页面校验同案、同版方案及原 v1 后恢复，#85 回访入口核验、原暂停／恢复与已确认计划读回均保留。

两条共享 `plan.ts` 和 `plan.wxml` 仅为原宿主等待入口、重登读取和准确返回接缝，FE-007／009 的原业务与归属保持。T107 与 T101/T102/T104/T105/T106 共用已有组，保留其 operation、路径和全部既有证据。只增加等待实现的五个精确文件。

### T108

复用家庭首页当前问题分支，限定 index.ts 的维持读取、请求取消和换页清理，以及 index.wxml 的只读内容。保留其他共有人及 FE-006 T107 的目标确认后回到同案行为。其余家庭入口文件均不可改。沿用 #121 的 plan-review.ts 对四字段完成行和完整快照的区分，保留原 OPEN 回执核验及 CONTINUE、ADJUST_PLAN、REASSESS。维持或依据到期的完成行与同 ID 开放行不得进入原待办；混合历史保留原三种结果，正确区分维持完成及依据到期完成。保留 #121 对 mayWrite 和 adjustReview 的两处禁写及 OPEN 回执的 openedAt 判别，不得用 c90acfe 的旧文件覆盖。原 plan-review.test.mjs 覆盖新读取及正常首页重登。沿原整案任务组，仅扩三条路径，不增加操作。

用当前本人会话、家庭及唯一 OPEN 主案授权，核 MAINTENANCE 后无计划 ID 读取 FULL_HISTORY。根 planVersionId 必须可核，Case ETag 必须与当前主案版本相符。第二读只用第一读根级计划引用和原案 ID，不从旧回执恢复。本人同案同计划 v1 配对唯一同 ID 当前案版本的 v2 MAINTENANCE，才携准确计划 ID 读取 MAINTENANCE。第二读核同一 ETag、caseVersion、planVersionId 和 review.id、review.version=2。顶层 id 属维持记录。若为严格四字段 COMPLETED_BASIS_EXPIRED 与已授权同 ID v1 配对，止于完成历史。返回前复核当前案和授权。验证两读与到期单读、无缓存、撤权与重试、旧三动作及 FE-014 读取，另验零业务写。

[ALLOW] apps/miniprogram/pages/action-feedback/maintenance.ts
[ALLOW] apps/miniprogram/pages/family-entry/index.ts
[ALLOW] apps/miniprogram/pages/family-entry/index.wxml
[ALLOW] apps/miniprogram/pages/action-feedback/plan-review-panel.json
[ALLOW] apps/miniprogram/pages/action-feedback/plan-review-panel.ts
[ALLOW] apps/miniprogram/pages/action-feedback/plan-review-panel.wxml
[ALLOW] apps/miniprogram/pages/action-feedback/plan-review.ts
[ALLOW] tests/action-feedback/plan-review.test.mjs
[ALLOW] apps/miniprogram/pages/action-feedback/plan.json
[ALLOW] apps/miniprogram/pages/action-feedback/plan.ts
[ALLOW] apps/miniprogram/pages/action-feedback/plan.wxml
[ALLOW] apps/miniprogram/pages/action-feedback/plan-voluntary.json
[ALLOW] apps/miniprogram/pages/action-feedback/plan-voluntary.ts
[ALLOW] apps/miniprogram/pages/action-feedback/plan-voluntary.wxml
[ALLOW] apps/miniprogram/pages/action-feedback/review-time.ts
[ALLOW] apps/miniprogram/pages/action-feedback/voluntary-review.ts
[ALLOW] apps/miniprogram/pages/family-review/index.json
[ALLOW] apps/miniprogram/pages/family-review/index.ts
[ALLOW] apps/miniprogram/pages/family-review/index.wxml
[ALLOW] apps/miniprogram/pages/family-review/index.wxss
[ALLOW] apps/miniprogram/pages/family-review/reader.ts
[ALLOW] tests/family-review/history.test.mjs
[ALLOW] apps/miniprogram/pages/action-feedback/review-wait-form.json
[ALLOW] apps/miniprogram/pages/action-feedback/review-wait-form.ts
[ALLOW] apps/miniprogram/pages/action-feedback/review-wait-form.wxml
[ALLOW] apps/miniprogram/pages/action-feedback/review-wait.ts
[ALLOW] tests/action-feedback/review-wait-form.test.mjs
[FORBID] apps/miniprogram/app.ts
[FORBID] apps/miniprogram/app.json
[FORBID] apps/miniprogram/pages/family-entry/entry-screen.ts
[FORBID] apps/miniprogram/pages/family-entry/index.json
[FORBID] apps/miniprogram/pages/family-entry/index.wxss
[FORBID] apps/miniprogram/pages/family-entry/journey.ts
[FORBID] apps/miniprogram/pages/family-entry/session.ts
[FORBID] apps/miniprogram/pages/action-feedback/planning.ts
[FORBID] apps/miniprogram/pages/action-feedback/draft-receipt.ts
[FORBID] apps/miniprogram/pages/plan-followups/
[FORBID] apps/miniprogram/transport/
[FORBID] packages/generated/
[FORBID] .github/
[ADMISSION] {"tasks":["T101","T102","T104","T105","T106","T107","T108"],"paths":["apps/miniprogram/pages/action-feedback/plan-review-panel.json","apps/miniprogram/pages/action-feedback/plan-review-panel.ts","apps/miniprogram/pages/action-feedback/plan-review-panel.wxml","apps/miniprogram/pages/action-feedback/plan-review.ts","tests/action-feedback/plan-review.test.mjs","apps/miniprogram/pages/action-feedback/plan.json","apps/miniprogram/pages/action-feedback/plan.ts","apps/miniprogram/pages/action-feedback/plan.wxml","apps/miniprogram/pages/action-feedback/plan-voluntary.json","apps/miniprogram/pages/action-feedback/plan-voluntary.ts","apps/miniprogram/pages/action-feedback/plan-voluntary.wxml","apps/miniprogram/pages/action-feedback/review-time.ts","apps/miniprogram/pages/action-feedback/voluntary-review.ts","apps/miniprogram/pages/action-feedback/review-wait-form.json","apps/miniprogram/pages/action-feedback/review-wait-form.ts","apps/miniprogram/pages/action-feedback/review-wait-form.wxml","apps/miniprogram/pages/action-feedback/review-wait.ts","tests/action-feedback/review-wait-form.test.mjs","apps/miniprogram/pages/action-feedback/maintenance.ts","apps/miniprogram/pages/family-entry/index.ts","apps/miniprogram/pages/family-entry/index.wxml"],"operations":["GET /api/v1/me","GET /api/v1/families/current","GET /api/v1/cases","GET /api/v1/cases/{id}","GET /api/v1/cases/{id}/return-summary","GET /api/v1/plans/{id}","GET /api/v1/cases/{id}/reviews","POST /api/v1/cases/{id}/reviews","GET /api/v1/cases/{id}/followups","GET /api/v1/cases/{id}/tasks","GET /api/v1/cases/{id}/goals/current","GET /api/v1/cases/{id}/interventions","POST /api/v1/cases/{id}/plans/propose"],"gaps":[]}
[ADMISSION] {"tasks":["T103"],"paths":["apps/miniprogram/pages/family-review/index.json","apps/miniprogram/pages/family-review/index.ts","apps/miniprogram/pages/family-review/index.wxml","apps/miniprogram/pages/family-review/index.wxss","apps/miniprogram/pages/family-review/reader.ts","tests/family-review/history.test.mjs"],"operations":["GET /api/v1/me","GET /api/v1/families/current","GET /api/v1/cases","GET /api/v1/cases/{id}","GET /api/v1/cases/{id}/scene","GET /api/v1/cases/{id}/scene/nodes/{nodeCode}","GET /api/v1/cases/{id}/digital-use/contract/current/versions"],"gaps":[]}

T104 与原整案回顾共用现有组件和根测试。三个 Plan 宿主文件仅允许恢复已确认版入口及处理同版暂停／恢复的界面交接，保留 FE-007／009 的现有归属与行为，五个新增位置均为具体文件。原整案续约和同版恢复共用 `review-time.ts` 中沿用的本地日期、显式时区与将来时间检查。前端 Main 已经同步正式合同。复用隔离成果 `94f8781`，只合入其应用和测试增量。

T105 的实现差异只用本组已登记的 `plan.ts`、`voluntary-review.ts` 及 `plan-review.test.mjs`，沿原 Plan 宿主并由共有人复核。FE-007/009 的现有计划与反馈仍保持原准入。

## Verification Plan

沿普通家庭角色进入准确计划，核回顾 OPEN、继续和自行回访、调整及新旧版往返、重评和失权／越权。保持用原同案原回执读取以及原观察和本次选取的证据含义。对有专业发布要求的完整运行单独留证。用锁定版本跑定向测试、verify-all 和认证远端治理。

T105 在普通入口复演无旧会话定位时的两条可用读取。覆盖无披露依据、他人、换案、失权、安全、错版及晚到，检查零业务写、原版及原执行与回顾的接入和未触发本次恢复提示，并保留 T104 的原暂停与恢复验证。

T107 用原等待表单与复盘定向测试覆盖选择和确认、按需投影、强 ETag、原键恢复、换案/失权和正文清理。复跑 #85 已约进入后的实际集成路径，核对 WAIT → 本人补报 → 恢复同一 v1、无重复 OPEN，原方案反馈仍可读。前端技术证据与正式环境实测分别保留。

## STOP Conditions

正式交付继续依独立 A1、有效 Ownership、Owner 和正式验收。获准生产真实判断不可用的个案保留真实状态。A5001/A5002 和目标部署按各自交接。暂停恢复所需真实专业保护和生产资格由独立责任线按正式证据确认。
