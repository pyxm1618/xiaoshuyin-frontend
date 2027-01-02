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

### T111 实施计划

沿用既有 T101/T102 `ADMISSION` 组，仅改 4 文件：`apps/miniprogram/pages/action-feedback/plan-review.ts`、`apps/miniprogram/pages/action-feedback/plan-review-panel.ts`、`apps/miniprogram/pages/action-feedback/plan-review-panel.wxml`、`tests/action-feedback/plan-review.test.mjs`。零新增接口、请求与权限，复用原 `GET /api/v1/plans/{id}`、`GET /api/v1/cases/{id}/reviews`（`planVersionId` + `FULL_HISTORY`）及原写入、`If-Match` 与幂等键。
1. `plan-review.ts`：保留原面板依赖的 `source.id`、`record.taskId`/`id`、`action`、`phase` 等内部操作键；新增对照投影仅含必要显示文本。`taskAction` 须同 ID 唯一且归本人；`goalParentActions` 仅直取原字段；来源归属仅按同次快照具体可披露依据的类型和 ID 精确匹配 `sourceIndex` 后去重映射；沿用 `separate` 语义防止过期与维持行新增展示；`conflicts` 经运行时窄化仅提取 `topic`。
2. `plan-review-panel.ts`：维护按项索引的纯展示展开态，展开/收起不发请求；`loadReview`、提交、返回、暂停联动、失权、`clear`/`hide`/`detached` 全量撤下并清空状态。禁止在可见文案、日志或持久缓存泄露原始标识与内部枚举。
3. `plan-review-panel.wxml`：仅调整 FE-013 内容与绑定，保持 FE-018 共享组件、样式与视觉边界，不改 WXSS、A5001/A5002、维护等待模块、其他业务页、传输层、合同、依赖或治理文档。
4. 验证与回退：先跑基线再跑变更，留存 `bun run typecheck`、定向 `plan-review.test.mjs` 及 `action-feedback`/`plan-followups`/`family-review` 回归结果。测试分别核对内部操作键完好与可见文案无标识枚举泄露。JS 单测证据与微信原生 WXML 渲染、窄屏真机及联调证据分开标注，互不替代。回退仅撤销该 4 文件差量，不触碰历史记录。

### T110 同版精读不可见时重新核实历史

仅改 action-feedback/maintenance.ts、family-entry/index.wxml 和 tests/action-feedback/plan-review.test.mjs。沿用首页刷新清空、会话和序号守卫。复用首读核验，仅指定计划的 MAINTENANCE 精读明确返回 404 时，重新核实本人和当前主案后追加一次无计划 FULL_HISTORY。核原强 ETag、案版、根计划、同一回顾的唯一 v1/v2 及各自行版本和可见案版，展示前再核当前授权。不得递归精读。

完整 MAINTENANCE 且 completionBasis 为 null 时，独立分支只显示新读完成时间与已完成事实。严格四字段到期行须配原获准 v1，沿原到期展示。拒绝、错配、失权或迟到均不留旧内容。无业务写入。

### T109 本人保护观察与进入维持

- 仅修改 apps/miniprogram/pages/family-entry/index.ts、index.wxml，限当前本人首页、处理中、回顾区接入独立操作。复用现有控件，沿当前会话与唯一 OPEN 主案核实 REVIEW。与 readHomePlan 的回执、homeActionText、openReview 和旧打卡条件解耦，保留其余展示及请求。单独取消本次读写，核对会话、家庭、人员、案版和页面代次，离页、切案、换人、失权或安全变更立即清除私有内容和失效意图，拒收迟到结果。
- 新增 apps/miniprogram/pages/action-feedback/protection-observations.ts，限表单投影、选择和原 transport.request 的 GET、POST /api/v1/cases/{id}/reviews。首读仅传 view=REVIEW_PROTECTION_OBSERVATIONS。AVAILABLE 核同案、caseVersion 与强 ETag、planVersionId、review.id 及 version=1、goal.id 与版本。按原 conditionIndex 保留条件和 observationMethod，按 input 提供允许的值类型、单位、值状态和发生时间状态。未知发生时间用 null，不以记录时刻代填。UNAVAILABLE、失败及空 choices 分开，允许的空列表可记第一条。不得从可见序号推断完整条件数。
- 本人提交单项时核最新上下文和定义，RECORD_REVIEW_PROTECTION_OBSERVATION 沿原计划、复盘、目标、conditionIndex、definitionRef、occurredTimeState、occurredAt、value。核对同次回执的定位、观察引用、记录时间、案版与 ETag。即使案版未变也重新读取，不缓存列表，不把回执自动选中。非 KNOWN 可按定义保存，不能用作入选依据。
- 按条件展示 choices 的值、单位、发生时间状态与记录时间，保留可辨精度。按原条件和 sourceRef 选择，禁止代选最新项、重复使用或跨条件挪用。确认前再取当前集合，逐项核原身份、方案、复盘、目标、条件定义及所选引用仍一致。失效时撤销旧确认并提示重选。本人明确确认后只传 ENTER_MAINTENANCE、planVersionId、review 和所选 OBSERVATION 的 sourceRefs，禁止并入原 COMPLETE。服务决定条件是否齐全。200 核对同案同计划和同一复盘 v2，刷新当前案，仅确认 MAINTENANCE 后沿 T108 原两读，不从写回执拼出建议。
- 两类写入各用本次 If-Match 和本意图 Idempotency-Key，防连点。结果未知先重读，不按同文或列表位置认定成功，不自动重发；只允许当前授权及请求完全不变的本人原键重试。409 重查当前案与可用条件，授权丧失或身份不可核时撤下旧内容。只读不写。仅在 tests/action-feedback/plan-review.test.mjs 追加上述普通入口及读写回归。沿现有 replay() 和 createTransport 覆盖五个请求场景，核实际查询、请求头、命令体、回执与重读。保留 FE-001 的三条直接解码校验，不改传输层和合同测试。

[ALLOW] apps/miniprogram/pages/action-feedback/protection-observations.ts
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
[ADMISSION] {"tasks":["T101","T102","T104","T105","T106","T107","T108","T109","T110","T111","T113","T115","T116","T118"],"paths":["apps/miniprogram/pages/action-feedback/plan-review-panel.json","apps/miniprogram/pages/action-feedback/plan-review-panel.ts","apps/miniprogram/pages/action-feedback/plan-review-panel.wxml","apps/miniprogram/pages/action-feedback/plan-review.ts","tests/action-feedback/plan-review.test.mjs","apps/miniprogram/pages/action-feedback/plan.json","apps/miniprogram/pages/action-feedback/plan.ts","apps/miniprogram/pages/action-feedback/plan.wxml","apps/miniprogram/pages/action-feedback/plan-voluntary.json","apps/miniprogram/pages/action-feedback/plan-voluntary.ts","apps/miniprogram/pages/action-feedback/plan-voluntary.wxml","apps/miniprogram/pages/action-feedback/review-time.ts","apps/miniprogram/pages/action-feedback/voluntary-review.ts","apps/miniprogram/pages/action-feedback/review-wait-form.json","apps/miniprogram/pages/action-feedback/review-wait-form.ts","apps/miniprogram/pages/action-feedback/review-wait-form.wxml","apps/miniprogram/pages/action-feedback/review-wait.ts","tests/action-feedback/review-wait-form.test.mjs","apps/miniprogram/pages/action-feedback/maintenance.ts","apps/miniprogram/pages/family-entry/index.ts","apps/miniprogram/pages/family-entry/index.wxml","apps/miniprogram/pages/action-feedback/protection-observations.ts"],"operations":["GET /api/v1/me","GET /api/v1/families/current","GET /api/v1/cases","GET /api/v1/cases/{id}","GET /api/v1/cases/{id}/return-summary","GET /api/v1/plans/{id}","GET /api/v1/cases/{id}/reviews","POST /api/v1/cases/{id}/reviews","GET /api/v1/cases/{id}/followups","GET /api/v1/cases/{id}/tasks","GET /api/v1/cases/{id}/goals/current","GET /api/v1/cases/{id}/interventions","POST /api/v1/cases/{id}/plans/propose","GET /api/v1/cases/{id}/plans/current-draft"],"gaps":[]}
[ADMISSION] {"tasks":["T103","T112","T117"],"paths":["apps/miniprogram/pages/family-review/index.json","apps/miniprogram/pages/family-review/index.ts","apps/miniprogram/pages/family-review/index.wxml","apps/miniprogram/pages/family-review/index.wxss","apps/miniprogram/pages/family-review/reader.ts","tests/family-review/history.test.mjs"],"operations":["GET /api/v1/me","GET /api/v1/families/current","GET /api/v1/cases","GET /api/v1/cases/{id}","GET /api/v1/cases/{id}/scene","GET /api/v1/cases/{id}/scene/nodes/{nodeCode}","GET /api/v1/cases/{id}/digital-use/contract/current/versions","GET /api/v1/cases/{id}/digital-use/review-entry/{nodeCode}","POST /api/v1/cases/{id}/scene/nodes/{nodeCode}/responses"],"gaps":[]}

T104 与原整案回顾共用现有组件和根测试。三个 Plan 宿主文件仅允许恢复已确认版入口及处理同版暂停／恢复的界面交接，保留 FE-007／009 的现有归属与行为，五个新增位置均为具体文件。原整案续约和同版恢复共用 `review-time.ts` 中沿用的本地日期、显式时区与将来时间检查。前端 Main 已经同步正式合同。复用隔离成果 `94f8781`，只合入其应用和测试增量。

T105 的实现差异只用本组已登记的 `plan.ts`、`voluntary-review.ts` 及 `plan-review.test.mjs`，沿原 Plan 宿主并由共有人复核。FE-007/009 的现有计划与反馈仍保持原准入。

## Verification Plan

沿普通家庭角色进入准确计划，核回顾 OPEN、继续和自行回访、调整及新旧版往返、重评和失权／越权。保持用原同案原回执读取以及原观察和本次选取的证据含义。对有专业发布要求的完整运行单独留证。用锁定版本跑定向测试、verify-all 和认证远端治理。

T105 在普通入口复演无旧会话定位时的两条可用读取。覆盖无披露依据、他人、换案、失权、安全、错版及晚到，检查零业务写、原版及原执行与回顾的接入和未触发本次恢复提示，并保留 T104 的原暂停与恢复验证。

T107 用原等待表单与复盘定向测试覆盖选择和确认、按需投影、强 ETag、原键恢复、换案/失权和正文清理。复跑 #85 已约进入后的实际集成路径，核对 WAIT → 本人补报 → 恢复同一 v1、无重复 OPEN，原方案反馈仍可读。前端技术证据与正式环境实测分别保留。

## STOP Conditions

正式交付继续依独立 A1、有效 Ownership、Owner 和正式验收。获准生产真实判断不可用的个案保留真实状态。A5001/A5002 和目标部署按各自交接。暂停恢复所需真实专业保护和生产资格由独立责任线按正式证据确认。

### T112 · 区分 A5001 两个目标名称

沿 T103 已审专题组，仅追加 T112 的任务 ID；六个既有路径、七个既有读取操作与空缺口集保持不变。T112 实际可改的业务/测试文件仅两份：`apps/miniprogram/pages/family-review/reader.ts` 的两个标签，以及 `tests/family-review/history.test.mjs` 的针对性验证。不得改宿主、WXML、行动端、后端、合同或其他专题；不把同路径重复登记为另一准入组。行动端现有标签为依据，不从行动端导入新的运行时依赖。所有当前/历史投影继续使用原 code → label；返回仍沿已有按钮的 data-id、目标版本校验与正常用户手势。

先在 `integration/dot-v1` 走有限规划 PR：五份工件经独立 Plan AI 2 审核、按实际记录续签 Audit 1，门禁通过并合入后，实施 PR 从该已准入基线起步。只迁移保全候选的两文件增量（不合并整棵旧树）；绑定实际基线与文件哈希，完成 T112 并在现有 Change Binding / Task Evidence 登记，不改 T103。实施验证：同输入、同权限、历史与当前 ID 不同、当前顺序反排，先核旧同名再核新双标签；从两个不同可见按钮各返回一次。以既有回归及必要的定向补证核对发出的目标与下游实际接收的目标，若只测组件事件，要写明边界，不能代称整条返回已实测。失权/过期/安全及 A5002 继承不变的覆盖；只为变动或未有证据的接缝补验。新基线按实际要求跑类型与正式检查、独立 Audit 2，不用旧次数抵新证据。

### T113 · 单文件测试兼容

唯一可改实施/测试路径：`tests/action-feedback/plan-review.test.mjs`。现有 ALLOW 与独占所有权已核，沿原整案组仅追加 T113 和 GET /api/v1/cases/{id}/plans/current-draft；严格 GET /api/v1/plans/{id}?view=CURRENT_DRAFT 是同组已有操作的新查询方式；其余任务、路径、操作、缺口集不变。不得改原业务源码、其他测试、Contract、Authority、权限、共有人、维护规则、CI 或其它 Slice。

以私有真实组合 745ab77c071f5709474ee67d2f88ab36ca880cf1 为本次验证基线。先复现原 `opens the paused predecessor’s full review history without replacing the current draft or writing` 失败，再**仅**修改本用例及其原录制传输辅助：将确切新 locator 转送已有 createTransport；路由按实际 method/path 和显式查询匹配，旧普通 GET 行为和其它夹具不变。仅本场景按 successorLocator/current case 版次、既有 nextDraft.id/version/contentHash 提供精确 AVAILABLE locator + 强 Case-v ETag 和 Cache-Control:no-store；已有普通 Plan detail 原样，严格详情只在准确 CURRENT_DRAFT 单值查询提供原 nextDraft DTO + Cache-Control:no-store。不得复用旧默认 GET 或给 locator 漫无边际的通用成功响应。不得替换真实 decoder/授权函数；目标错误/未知则不得显示草稿。

保持原所有断言：暂停前任的历史仍按旧 Plan ID/FULL_HISTORY 读取，完成依据与反馈、不可完成/不可拟后继、零 POST、返回原后继草稿、原短生命周期 receipt、关闭历史组件。附加核实入口与回返的实际 locator 无查询/无正文、严格详情精确 query 和同 ID、真实请求头/版次，证明走严格路径且不伪造回顾。单测以合成响应经真实 transport/原组件交互；先定向 RED→GREEN，再本文件和关联 007 Plan 原组件回归，锁定工具链，保持原语义及既有真实 PG 足迹。无额外 PG、后端、设备或生产验证。

本轮仅冻结此一兼容任务；在获独立 A1 前不得实施。正式交付必须等待真实 BE 合同发布和共享同步、U09 FE-007 实施与审计顺序，以实际正式基线核对本冻结的依赖、重新核验并按现有治理领取 T113。私有组合中的计划和代码证据不签发正式合并；不重开 T101–T112，不使用 transport-maintenance 例外，不建立新的治理分支规则。


## T115 · M1 旧合同兼容：原整案回顾的执行程度只读标签

仅对现 executionLabels 的有限键域以 HistoryItem['executionState'] | 'DECLINED' 保留 Record 穷尽检查；不加通用 string 或兜底映射。保持旧 plan-review 汇总和原 feedback 明细独立取值、原身份/案/版、GET-only。不得改变复盘输入、提交、授权、导航、transport、schema 或操作。

实施唯一路径：`apps/miniprogram/pages/action-feedback/plan-review.ts`、`tests/action-feedback/plan-review.test.mjs`；旧 ADMISSION 路径集合、operations 和 gaps 不变，不因此授予其他路径或操作。用真原 transport/复盘组件覆盖旧五态，至少一组汇总与反馈用不同状态；断言原五个中文字面和各自来源。静态准确定址 executionLabels 的 DECLINED 单键精确字面（不得误验相邻 effect/protection 表）。旧 pin 的未准响应只做真实 decoder 拒绝、无显示观测；不把模拟新值注入读函数当作原 wire 成功。

验收环境为原锁定依赖 Node 26.13.0 / Bun 1.4.4、合成数据与真实小程序宿主/transport；按原路径先核旧行为，针对新增条件作红绿或保留旧行为证据（不伪造旧失败），运行全仓 typecheck 与目标 Vitest 文件。私有前向试编仅诊断，独立于正式旧 pin 的测试。上游引用、基线、权属、生成差异或需扩大路径时停；不改权限、同步或治理，不在本项实现时改规划。无需另行视觉改版；真机、生产和新接口端到端不在本项验收。

旧 pin 第六值的拒绝仅在准确旧 pin 上留独立观测证据；勿写成不分合同版本的永久测试，或假称未来正式同步后仍应被拒。产品审批不等于原服务已可返回该值。


## M1 / T116 · 旧夹具准确目标响应头

本项由本 Slice 单写，实施净差仅 必核 tests/action-feedback/plan-review.test.mjs。仅在实际的当前目标 GET 成功 200 旧合成响应补一个 Cache-Control: no-store。按原请求方法、精确案路径、成功状态及原合法模拟分支定位；不得成为所有 mock、错误、其他方法、其他路径或显式错误头/缺头构造的默认值。保留原用例注册及顺序、完整 matcher/参数、调用计数/先后、业务数据及期望、失权/错版/冲突等负例；T025 缺头、错头、混合或重复头的拒绝仍按实际合同检查，不宽松解码。验原失败 1 条（1 次相符读取）、这几份完整原测试及受影响组合全量门禁；不代真正后端或家庭联调。没有新增 operation、路由、权限、产品源码或 A1 实现许可之外的路径。

## T117 · M2 双专题各自的当前填答

来源：FE #231 合后 79d6356815edd4ca6126e7b2b97cfaf8e46b00e5/tree aabd3d9893cf3b49e3710879cb680550f584eabf，BE #531 合后 52048dca9ad02862c74eb9e8adcacb504b0b4930/tree 1ecb97db3341a4ee01a1298d78e120b7f3cae32a。U15、V1-D27/28/29、技术 §8.4/§12.3B.5 Phase 2、IA §9.5、交互 §22.6、Screens §4.6、原冻结视觉。T103/T112 双专题历史及对象回返保留，原 CASE_OVERALL/Phase 4 不动。

**两独立读取。** 普通家长从首页“回顾与复盘”点原两卡之一，复用原当前登录的人、家庭、主案及原权利和生命周期；只读会话不从历史取得写许可。原 GET /api/v1/cases/{id}/scene/nodes/{nodeCode} 读取获权历史，与新增 getDigitalUseReviewEntry GET /api/v1/cases/{id}/digital-use/review-entry/{nodeCode} 各自判定，后者 path 仅 A5001/A5002，无 query/body，200/401/404/409/422/500/503 唯一 Cache-Control: private, no-store 按正式 FE001 解码。旧历史特定409 SCENE_NODE_UNREACHABLE、新现势200 READY（第一次 expectedNodeRevision=0）可填；已有获权历史/现势503 DEPENDENCY_UNAVAILABLE 保获权历史并当前暂不可填，可重查。普通409按真实 code 区分，不皆作暂无历史；401/失权/安全/错家人、案及旧响应优先撤除不获权内容。
READY 共用 caseId、expectedCaseVersion、expectedScenePackageVersion=v1、expectedNodeRevision(可0)、targetPersonId、actorPersonId(须本人)、professionalPackage{packageId,packageVersion,contentHash(sha256:64hex)}、fields；核本人、家庭/案及当前授权、目标及页面代次。A5001：nodeCode/stream= A5001/FAMILY_ALLIANCE_REVIEW，expectedSelectionRevision 等于 subject.selectionRevision，selectedTargets 各 targetId/targetCode/targetRevision，真实对象与旧两个技能名字保持区分；A5002：nodeCode/stream=A5002/PHONE_USE_CONTRACT_REVIEW，subject{contractId,contractVersion,contractRevision,contractStatus:'ACTIVE'}，同版有效双签，待签新版不替原有效版。之后核对应分支。首次 nodeRevision 0 与旧 history 已有实体>0 两规则独立。
**实际题面、写入、回读。** 按正式 fields 原顺序和 label，SINGLE_CHOICE 用正式 options[].value/label、TEXT 用 maxLength（1..8000）、required 控件关联，不预选；纯文字节点/原控件文本插值（比较符/箭头/中英文/空格原样，不 rich-text、不主动外链），拒绝未准/未知定义但不另造专业规则。必填空不准确认、合法“不知道”及合法自由文字按真实类型和值原样交包；选填可省略；不自创拒答枚举、归一化、指标或评分。不以历史、另一专题或夹具补题。
本人确认提交时重新读取当前资格，精确核本人/案/目标/subject/各修订/包 ID、版本、hash 及完整字段与选项是否仍同；变化需重新核/明选，不将旧答签新对象。POST /api/v1/cases/{id}/scene/nodes/{nodeCode}/responses (completeDigitalUseSceneNode) 采用原公共 envelope：targetPersonId、expectedCaseVersion、expectedNodeRevision、expectedScenePackageVersion；仅 A5001 带 expectedSelectionRevision 且等于本次 subject.selectionRevision，A5002 不带该键(非null/0)，两者均不额外传 expectedTargetRevision。不盲 spread 入口 DTO；映射原 strict A5001FamilyAllianceReviewSubmission/A5002PhoneUseContractReviewSubmission response={kind:stream,subject,professionalPackage:{packageId,packageVersion,contentHash},packageResponse:本人实际键值,evidenceRefs:[],provenance:[]}。仅真实且明确的本人观察允许原 PARENT_AUTHORED_OBSERVATION/sourcePersonId 为实际 actor；不伪造证据、子女或第二家长同意。原 generic response 是开放对象，实际服务严格解析才负责编号/专业包校验，不复制第二协议或前端编造内容。
原 Idempotency-Key 每明确新意图生成，防连点；中断未知先读，不自动重发；只有真实准确提交结果并通过本人历史读回同次产物 id/revision/stream、subject及提交人和可核包身份才报告完成，不以文字/日期相近或其它历史认领。旧历史最小受众投影继续保密，真实本人值由受控业务对账验证，页面只显示可披露内容。首次无史、现势暂不可用、有效但仅查看、失败或未提交各有可见真实状态。A 与 B 成功互不推进。

**最小实施与验证。** 只限 apps/miniprogram/pages/family-review/{reader.ts,index.ts,index.wxml,必要时index.wxss} 与 tests/family-review/history.test.mjs。原 T103/T112 组增未勾 T117 和上述两个 operation；原 CASE_OVERALL 组及其任务、ALLOW/FORBID、所有已完成任务及验证标记不变。index.ts/.wxml/.wxss 与 FE018 共有，独立审核核视觉适用，不改注册表/冻结设计；FE003 原挂载/FE009/FE012/FE001 只复用，不改跨组 action-feedback、Transport/生成件及权限。先原自动测试明确首次正常入口红例、保原历史与只读/过滤/两技能/取消/准确回返等断言，再运行锁定 Node26.13/Bun1.4.4/Vitest3.2.7：bunx --no-install vitest run tests/family-review/history.test.mjs；bun run typecheck；bun run verify-all；正式精确 CI。
整 M2 的主案原家长正常首页→两张复盘卡，WXML实际绑定、真实公开HTTP与受控合成数据库；直接由本人点确认代旧 helper 预写历史。受控主案可先 B 后 A，独立适格家庭反向；拒签案先 A 保 B 不可填、不阻 A；两专题分别不同选择及原题原字、选项顺序/选填，自由文本按真实包，对照本人同案状态、对象/修订、产物/历史、另一专题前后业务记录。Case F 依 Owner 16:54:06：一位家长可先表达和改变自己，另一未参与意见只能转述待本人确认，不给对方或孩子义务，不冒双签，不新增第二成人自助入户。原意见/意愿、邀约/绑定/孩子明确参与、真实同版签署与拒绝分案核，已有符合能力保留并取实证；FE012 无改稿422不显示已保存，真实修改沿原归属，不增 FE013 写层。视觉/宿主/DevTools/实体设备/产品正式环境分证；缺适用设备或能力如实未验，不以原测试或 WXML 仿真代实际设备。若缺必要公开能力、真实共同前提或需改外域，停相应动作并按原归属交接。

## T118 · M2 专题原宿主合法退章（最小补差）

正式基线 FE #232 合后 d3682cf67e30867ecbc4beb4ed4f50214bb3914c / tree 4b9f61b2e9a3418eeae7b6f27e3f0fffa1037027；合后 53284492342 六项 SUCCESS。T118 依 U15/V1-D29、Phase 2、冻结 Experience §9、Interaction §4 与 §22.6、原 T117 本人主动确认/准确回返规则。上游和本仓生成合同不变；这是当前用户退出处理，不新建权限、专业流程、永久退出或撤销业务写。当前题包的 private, no-store 解码由 FE001 原责任线独立交付，不纳本次。

**唯一实施路径与事件：** apps/miniprogram/pages/family-entry/index.ts 的 showChapter 已通过原 detail/focusUnderstanding、合法 chapter、reviewVisible/contractVisible 等检查后，在现有 goal 离章通知旁、任何 closeSavedSummary、focusedStory 分支、正常 setData 导航前，仅当前 chapter==='review' 且合法目标 value!=='review' 时，用原 connectedComponent 取当前已挂载 #family-review，调用其既有 returnToReviewChoices()（仅该组件的窄类型需要时可用交叉类型）。组件未挂载时保持原导航，不改变其它组件和共享类型/生命周期；对重选 review、无效/不许可目标、原未处 review 的操作不通知。不得改原 WXML hidden 设计、另加 chapter 属性、全局页面嗅探、轮询、通用生命周期、页面结构、权限、传输层或其它章节逻辑。保留原 goal 通知/已确认返回、原确切导航、当前身份、目标和产品视觉不变。

**前后果与两层验收：** 通知使用原专题组件取消 owner、撤旧 draft/intent、恢复仅两卡；T117 在 createKey 和资格 preflight 之后、本次 POST 之前均核 owner.active，退出须实际在仍未派发时取消；晚到的旧读或旧事件不得写或恢复旧视图，即使立即重进也要重新选择并读当前资格。已派发的 POST 退出只取消客户端链/私有界面，服务器事实不做逆向请求/假撤销；重入按本人获权当前及历史读取实际结果，不自动重交。继续停在原章且合法确认的对照仍依法提交。本人从组件原返回按钮和原其它合法导航行为保留。

T118 仅在原归属 tests/action-feedback/plan-review.test.mjs 新增针对真实 Page registration/showChapter 的宿主通知测试：成功退到 '' 或其它有效可见章，通知当前 #family-review 一次并先于导航；留在 review、其它章切换、非法/隐藏/不许可目标、非 detail 或 focusUnderstanding、不存在挂载均不误通知，保原 goal 通知与原导航/返回。使用现有 Page 注册方式、对目标组件通知与顺序作明确断言，不将 spy 算本次整链业务通过。与原 T117 tests/family-review/history.test.mjs 已有真实组件+宿主的红例联验（两原组各自拥有测试）；普通 top Back 和退章立即重选的预派发场景 0 POST/无迟到重画，未退章对照可写，已派发场景不能假报撤销、自动再写，重进真实读取。原 WXML 中原顶部 bindtap=showChapter / data-chapter='' 仍旧，无需改样式。实际 M2 受控 WXML/HTTP/库及物理设备适用证据另核，不能拿测试替代。

**治理与验证：** 以上一个源文件和一原测试文件是 T118 唯一允许实施差量（T117 其它既有路径仍由 T117 自己持有）；原 T101/T102/T104–111/T113/T115/T116 组已有此宿主和测试，故仅该组追加 T118，原 ALLOW/FORBID、group paths/operations/gaps 和 T117 专题组不动。T118 通知自身无 API 操作，子组件的业务请求仍归 T117 的完整原组；两组正式准入合后可由 FE013 的同一业务候选综合验证，不据此扩大 CASE_OVERALL。family-entry/index.ts 已有 FE013 与 FE006/002/014/004/010/015/018 共属，须对原共同责任路径/基线变动和原 goal/授权等原回归审查影响；测试唯一 FE013。实现才运行锁定 Vitest3.2.7 的 tests/action-feedback/plan-review.test.mjs 与 tests/family-review/history.test.mjs 两整文件、bun run typecheck、bun run verify-all 及正式精确 CI。禁止为救红改其它测试、弱化原断言或改领域权限；发现超出两文件的宿主需求停原技术小项报告。不得在本规划获保护合入前实施。
