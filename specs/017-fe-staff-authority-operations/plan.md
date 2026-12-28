# Plan — FE-017 本人分派与范围核对接手

**状态**：FR-01 本人只读沿用原冻结。沿用 T005 接手登记，保留 [Spec](spec.md) 的 T006 同页核实，T007 本人重登继续核实待独立审核。FR-02–04 保留原验收义务，完整 FE-017 正式验收 0/4。

## Upstream Traceability

- 规格父提交 `87bad37d91be36cb97a52005092acc2975df99e6`，原 Spec blob `e4161ac0ce019d4594ffcb8b26872c80cf08e714`。沿用 V1-C34、技术 Phase 5 / §§28.10、28A 和 C3。原 BUSINESS / CHANGED 仍适用。
- 前端工程准入候选 `e8bd03b10d23ce2306ac42a291bf90efc1917466` 继承合同父 `f6500cc9489229e0eb95fbdc21cee6f03e9e9c2c`。后端发布提交 `6df6aaa0c7cf4de73a21a51e1f2fb219841d8e48`，JSON blob `06d2a48c39c52d7c5363448a4d5b54d8cc565e7f`，TypeScript blob `b10c697392dc6d4bf236b9feba00c28765b4a9e6`。原 FR-01 只消费 `getStaffMe`。 [正式合同](https://github.com/pyxm1618/xiaoshuyin/blob/6df6aaa0c7cf4de73a21a51e1f2fb219841d8e48/packages/generated/openapi.json)

## Constitution Check

服务端拥有会话、actor 与当前能力计算。采用批准的运营浏览器请求入口和生成契约，前端只呈现被批准披露的字段。数据限当前会话内存，换主体、会话失效或退出后清除，日志不得保存 bearer 或敏感业务标识。工程路径和验证独立获审后，正式规划再绑定对应候选，合成联验和真实浏览器分别取证。

## Scope Contract

FR-01 的本人分派请求为 `getStaffMe`（`GET /api/v1/staff/me`）。入口由认证负责人提供已知合法现有会话及同一 Account/Person 绑定，受众为运营端该会话本人。200 有效时按批准范围展示本人当前有效 assignment，包括 capability、GLOBAL / CASE 与必要的作用域标识。服务端投影还带 assignment ID、familyId、caseId、parentGrantId，浏览器接收和展示的范围均须明确批准。200 的 `staffPrincipal: null, assignments: []` 表示当前无有效分配，身份仍来自受控会话。尚未读取、加载、401 和运营入口保护层的 403 分别呈现。500、网络及解析失败按实际失败处理。切换会话或主体时使旧请求失效，采用结果前再次核对当前会话归属，阻止已返回但尚未采用的旧结果写回。 [正式路由](https://github.com/pyxm1618/xiaoshuyin/blob/6df6aaa0c7cf4de73a21a51e1f2fb219841d8e48/apps/server/api/src/staff-authority/routes.ts#L66-L77) · [本人投影](https://github.com/pyxm1618/xiaoshuyin/blob/6df6aaa0c7cf4de73a21a51e1f2fb219841d8e48/apps/server/api/src/staff-authority/commands.ts#L65-L84)

`/me`、目标查找、授权与撤销、业务处理后台、FE-016 Safety、家庭页面及其 Step 4 不进入本草案。读取本人分配无需 GLOBAL SERVICE_CONTROL，任何分配均不据此推导其它操作资格。

T004 继承原隔离实现与两份验证入口的计划。正式接入复用运营端现有生成合同的 typed Transport，只消费 `getStaffMe` 与 `listStaffCaseReferrals`，无写请求。根验证复用既有 `tests/fe-017/account-session-host.test.mjs`，补齐待处理转介在换号或失效后拒收旧响应、当前结果仍可采用及零写的回归。原 T001–T003 任务文本、已批准交付顺序及同候选浏览器证据要求保持。

### Paths

原 Staff 分派继续使用上述已发布快照，T005 另采用 #440 正式合同。浏览器通过同文档 Account 宿主使用当前受控会话。显示 capability、GLOBAL/CASE 与必要家庭及个案标识，assignment ID 仅作列表键，parentGrantId 不呈现。401 与运营保护层 403 分开。实际宿主、字段披露、失效及环境由运营与认证负责人确认。

[ALLOW] apps/operations/tests/account-session-host.test.ts
[ALLOW] apps/operations/tests/staff-session.test.ts
[ALLOW] apps/operations/README.md
[ALLOW] apps/operations/account-session-host.ts
[ALLOW] apps/operations/bun.lock
[ALLOW] apps/operations/index.html
[ALLOW] apps/operations/main.tsx
[ALLOW] apps/operations/operations.tsx
[ALLOW] apps/operations/package.json
[ALLOW] apps/operations/staff-session.ts
[ALLOW] apps/operations/tsconfig.json
[ALLOW] apps/operations/vite.config.mjs
[ALLOW] tests/fe-017/staff-session.test.mjs
[ALLOW] tests/fe-017/account-session-host.test.mjs
[ALLOW] tests/evidence/fe-017/staff-me-browser.json
[ALLOW] apps/operations/assigned-referrals.ts
[ALLOW] apps/operations/tests/assigned-referrals.test.ts
[ALLOW] apps/operations/assigned-data-requests.ts
[ALLOW] apps/operations/tests/assigned-data-requests.test.ts
[ALLOW] tests/fe-017/assigned-data-requests.test.mjs
[FORBID] apps/miniprogram/
[FORBID] .specify/
[FORBID] packages/generated/
[ADMISSION] {"tasks":["T001","T002","T004","T005","T006","T007","T009","T010","T008","T011","T012","T013","T014","T015","T016","T017","T018"],"paths":["apps/operations/README.md","apps/operations/account-session-host.ts","apps/operations/bun.lock","apps/operations/index.html","apps/operations/main.tsx","apps/operations/operations.tsx","apps/operations/package.json","apps/operations/staff-session.ts","apps/operations/tsconfig.json","apps/operations/vite.config.mjs","tests/fe-017/staff-session.test.mjs","tests/fe-017/account-session-host.test.mjs","apps/operations/tests/account-session-host.test.ts","apps/operations/tests/staff-session.test.ts","apps/operations/assigned-referrals.ts","apps/operations/tests/assigned-referrals.test.ts","apps/operations/assigned-data-requests.ts","apps/operations/tests/assigned-data-requests.test.ts","tests/fe-017/assigned-data-requests.test.mjs","apps/operations/service-scope.tsx","tests/fe-017/service-scope.test.mjs","apps/operations/professional-candidates.tsx","tests/fe-017/professional-candidates.test.mjs","apps/operations/staff-capability-command.tsx","apps/operations/staff-capability-target-picker.tsx","tests/fe-017/staff-capability-command.test.mjs","apps/operations/referral-outcome.ts","apps/operations/referral-outcome-panel.tsx","apps/operations/tests/referral-outcome.test.ts","tests/fe-017/referral-outcome.test.mjs"],"operations":["GET /api/v1/staff/me","GET /api/v1/staff/cases/{id}/referrals","GET /api/v1/staff/cases/{caseId}/data-requests","POST /api/v1/staff/cases/{caseId}/data-requests/{requestId}/claim","POST /api/v1/staff/cases/{caseId}/data-requests/{requestId}/verify-scope","GET /api/v1/service-entry","POST /api/v1/staff/cases/{id}/referrals/{referralId}/contacted","GET /api/v1/staff/professional-knowledge/candidates","GET /api/v1/staff/cases/{caseId}/data-requests/{requestId}/verify-scope","GET /api/v1/staff/capability-grants/targets","POST /api/v1/staff/capability-grants","POST /api/v1/staff/capability-grants/{grantId}/revoke","POST /api/v1/staff/cases/{id}/referrals/{referralId}/connected","POST /api/v1/staff/cases/{id}/referrals/{referralId}/unreachable","GET /api/v1/staff/professional-knowledge/released-versions","GET /api/v1/staff/cases/{caseId}/safety/current-hold"],"gaps":[]}
[ADMISSION] {"tasks":["T003"],"paths":["tests/evidence/fe-017/staff-me-browser.json"],"operations":["GET /api/v1/staff/me"],"gaps":[]}

T005 复用同文档 Account 宿主和现有 Staff 列表；精确复核本人分派项与父授予。打开案内列表才读申请，分页使用当次游标。明确选中后再次确认并发空 JSON 和幂等键。200 精确回执才报告接手并重读；未知保留原键并由本人主动重试。409 只提示冲突并重读；撤权和换会话清除回执与入口。现有转介保持。原独审运营应用测试经一条根用例入口复用。

### T006 本人接手后的范围核实

前端 #115 `fbb351c7bacf9b5c5253430a99aced4e59d1c90a` 已绑定后端 [#459 正式合同](https://github.com/pyxm1618/xiaoshuyin/blob/1c0c1573551ccb2b2bf59d42adb0a09df375d417/packages/generated/openapi.json)。

T006 沿 V1-C34 和 T005 原组，仅触及 `apps/operations/` 下的 `assigned-data-requests.ts`、`staff-session.ts`、`operations.tsx`、`tests/assigned-data-requests.test.ts` 及 `tests/fe-017/assigned-data-requests.test.mjs`。保留 A 版布局和焦点行为。只由当前受控工作人员同一会话、同案本人接手成功的精确回执进入。接手后不自动核实。使用已披露的申请编号、范围和时间辨认，明确说明核实会启动办理时限，另行确认或取消；不读原回答，不凭列表推断来源资格。

写前再次通过 `GET /api/v1/staff/me` 核对宿主主体、有效 GLOBAL DATA_RIGHTS 和唯一 CASE 分派，原 familyId、caseId、assignment.id、parentGrantId 均须一致。沿 typed Transport 发 `POST /api/v1/staff/cases/{caseId}/data-requests/{requestId}/verify-scope`，正文 `{}`，新建与接手不同的 Idempotency-Key。服务核对原接手、准确来源和适用范围。提交中禁止重复或串单。仅 200 且 requestId 精确、verifiedAt 与 onlineDueAt 合规才展示核实时间及在线办理期限，保留原精度，禁止自行起算。未知结果限当前授权下同一意图主动原键恢复。409 冲突停写重读，422 不报成功；401、403、404、换人或撤权清除受保护状态并拒收旧响应。

## Verification Plan

- 运营独立锁构建，根 Vitest 运行两份登记测试，验证 200 有分配／空、401、403、500、失败、迟到和切身份。原 Stage A 合成账户／Fastify／PostgreSQL 证据只作为服务端基线。
- 经批准的目标运营浏览器用两个测试 Staff、一个普通 Account、到期或失效分派与无会话复核本人隔离、空态与错误、切换／退出、受控延迟和键盘可达。T003 的脱敏证据与有实际应用变更的同一未合交付候选绑定。可先复核 T001/T002，目标环境待交时 T003 仍为未完成。目标可用后，沿该候选补 T003 的实际观察及绑定，并随适用变更重新核验。
- Stage B 另由部署方提供目标环境真实首授作业原始回执与前态，并由同环境受控会话读回该精确 assignment，仍归原 FR-04。

T006 复用应用测试并在根入口增加真实断言。覆盖独立确认、取消零写、错案或旧分派停写、两步不同键、重复点击、未知原键、错回执、期限、冲突及失权。隔离实库和 FE-015 T111 联验同一准确可核申请，运营端核对键盘焦点和失效清理，真实目标浏览器及部署权限另记。

## STOP Conditions

正式开发准入依冻结 Spec、四份配套规划、独立 Audit 1、明确的 Owner 开发范围和生效的路径登记。目标浏览器使用前，Owner、运营与认证负责人须确认浏览器受众、运营 UX、既有登录宿主、Account／Person 绑定、披露及失效方式。目标环境交接决定 T003 验收时点，隔离技术核验沿准入范围继续。

T006 仅限当次本人接手回执。该轮无已接手重登读取合同。T007 仅解除凭本人专属视图重新发现待核申请的限制，重登后不复用旧回执或未决意图，不提供手填 ID 或代办。缺实库执行权限时仅暂缓该环境联验，不改后端权限。

## T007 仅沿现有工作台与既有五个文件

- apps/operations/assigned-data-requests.ts、apps/operations/staff-session.ts 沿用 /staff/me 的当前 Account、Person、唯一 DATA_RIGHTS 个案分派、家庭、个案与 GLOBAL 父授权核对。默认 GET 不传 view，本人待核只在同一 GET 显式传 view=MY_CLAIMED_PENDING_SCOPE。翻页沿本视图当次 nextCursor，换视图从首页起读。两个列表形状相同，依据实际请求及会话区分，不能从行字段推断接手人。
- 本人视图只接受本次读取返回的 requestId、submittedAt、type=DELETE、scopeKind=OWN_DIALOGUE_MESSAGE。将有效选择绑定到当前会话、原分派及父授权和该次本人读取。不把提交时间当接手时间，不合成 ClaimReceipt、旧幂等键或本地持久记录。保留 T006 的已绑定接手回执校验，拒绝手填、复制、普通列表和失效条目。核实前重验原分派，不以同案重新分派替代。
- apps/operations/operations.tsx 复用原工作台和明确确认，保留同页接手后继续办理、键盘焦点及转介入口。区分待接手和本人待核的加载、空、失败和重读。切换时撤下旧选择、确认、游标和失效意图，隔离迟到结果。不得将未明结果换键重发。只在本人确认后沿 verify-scope 发送空对象与独立幂等键，防连点。未知结果仅当原意图、主体与授权仍有效时允许本人原键重试。409 重读不报成功，失权清屏。200 核同申请及核实时间、在线期限后重读本人待核列表，区分已核实与列表刷新失败，不因消失推断删除。
- apps/operations/tests/assigned-data-requests.test.ts 与 tests/fe-017/assigned-data-requests.test.mjs 分别覆盖会话与原宿主回归。保留原未绑定回执拒绝用例。禁止修改其他页面、共享传输层、正式合同或测试入口。

[ALLOW] apps/operations/service-scope.tsx
[ALLOW] tests/fe-017/service-scope.test.mjs

### T010 · 只读运营视图实施边界

仅四个业务/验证文件：新组件 apps/operations/service-scope.tsx、新根测试 tests/fe-017/service-scope.test.mjs，外加原 staff-session.ts（增加小型读取方法，复用现有带取消的同源 typed transport，只有 staff/me 带当前会话凭据）和 operations.tsx（单一挂载点，当前本人 ready 分派下提供入口；不改两原业务子页）。不加依赖、路由、权限种类、鉴权系统、生成件、后台或公开接口。新增组件不另启动独立全站导航；读原获准 Case/资料仍如常。分派仅由服务端决定；前端比对选中 grant.id、SESSION revision 和现行作用域，其余 ID 不展示。

打开、手动重读及页面重新获得焦点/可见时先清空旧结果，核本人 /staff/me，若仍有该 GLOBAL 授权才调用 getServiceEntry。采用结果前检查请求代、当前会话和同一 grant；必须在公开读取与展示间再核一次当前 grant，防实测的在途撤权异常。权责是“工作人员此时可看此运营入口”；公开 GET 本身对家庭公开，没有工作人员专用后端访问闸。普通用户仍可读取原家庭入口，此处不隐瞒这一事实。出错显示暂时不可读，真实就绪但失权撤入口并刷新分派；同会话换人/签出清理覆盖飞行中或回包未采用。无长轮询，不声称实时推送撤权。重新载入会话状态不得存浏览器；原已批准宿主再次交付真实合法会话后才重新读取。

按原相同业务 admission group 补 T010 的原因是两处早已归属该组的宿主文件不可在不同组重复登记；原组其余项和 T003 独立组一字不删，不将组内原写端点授权为 T010 操作。T010 自身业务请求严格两 GET；正式 freshness 验证按机制计算并集/传递 schema，不假设一定能绕开 FE001。两条新精确路径在当前 ownership **尚未登记**，正式实现 PR 前由唯一治理 writer 在独立准入中只补这两条 FE017 归属，不能由业务 PR 自授；已登记的两个宿主不新增归属，operations.tsx 的原 FE018 联合归属不变。独立候选可先基于此计划通过规划审查后准备，不必等新共用合同，正式合成时由运营长老唯一写入两处接点、避免与 T008 交叉覆盖。保留 T009 旧默认形，不触其逻辑。

真浏览器/真实 TCP/真实普通 PostgreSQL 办理验收用法及负例见 analyze；单测的拦网错误、合成特例与真服务执行分列。正式 CI / 准入 / 独审分别核当前准确候选，本轮不触发。

Unknown on final authorization reread hides result and reports unavailable; definitive lost entitlement removes entry. Match session revision, subject, exact original grant and request generation again before publication. Do not poll.

## T009 原默认转介清单的同操作多投影兼容（限量维护）

继续使用 T004 的既有语义、已有原属主及同一数据链：
本人有效 Staff 分派 → 主动打开获准 Case → 默认无 view GET → 原样呈现系统记录的时间和状态；不读取服务选择、不新增写。允许产品文件仅 apps/operations/assigned-referrals.ts；允许验证文件仅 apps/operations/tests/assigned-referrals.test.ts 与 tests/fe-017/account-session-host.test.mjs。后一文件须新增可执行的宿主断言，不能以变更注释冒作证据。不得改旧已完成任务、共享 Transport、生成件、服务端、权限、分派机制和其他应用行为。
旧 pin 按正式合同运行；新 pin 仅在独立副本精确导入 fcc8f8e5 的双生成件并以现有生成器重建索引，以旧形正常/空、错形、错案、本人会话采用以及无额外请求验收。候选新 pin 不代表已发布、整仓新 pin 已过或新服务可用。

## T008 独立规划冻结（私有净差；正式入库另核同步基线）

仅扩展原已登记的 assigned-referrals.ts、staff-session.ts、operations.tsx、apps/operations/tests/assigned-referrals.test.ts 及 tests/fe-017/account-session-host.test.mjs。共享生成件、上游锁、传输底层、根 CI、家庭前端由各自唯一 writer 管理。业务 writer 不使用 any、手抄 schema 或未注册原生 fetch 取代正式已生成合同。正式合并前必须验证来自 BE #498 的精准合同已由共享 writer 合入 FE integration 并把前端有效绑定重算至实际同源 base。

1. 默认 GET 不带 view，维持原四字段。点开当前分派的一案，显式 GET view=CONTACT_SELECTION。以请求意图和封闭响应检查选择对应解码，不以空数组猜视图。仅给出服务原名、事件时间及人可读描述；不渲染内部定位符。不默认勾选。以工作人员实际能看到的服务名称、事件日期时间（含时区）和描述判断可辨性；两项即使技术 ID 不同但展示后仍不能分清，禁止办理这两项，其他可辨选项不受影响。不增造服务名，不用顺序、缩短的 UUID 或内部引用充当差异。操作前至少复核当前本人分派、会话、同案/同 referral/status=ACCEPTED/版本及所选原事件，提交中禁止多次点选；异步结果均绑定原会话/案/代次，退出销毁。
2. 唯一写入 POST /api/v1/staff/cases/{id}/referrals/{referralId}/contacted，证据引用逐值按后端原样，正文仅 evidenceRef，If-Match 为带引号的 referral-vN，Idempotency-Key 按一次明确意图生成并仅在活会话内保留。不得自动重复写，或换键/版本把冲突按新请求处理。只有原写操作的 HTTP 200 合同回执才作写成功证据：准确 id、caseId、CONTACTED、有效 recordedAt、version 严格等于该请求的 N+1（BE 079 SQL 第1693行）；拒绝错配/迟到的成功。录入证据是“尝试联系”，不改写为“成功接通”。
3. 成功后重读同案默认 GET。回执成功、刷新失败须区分；若列表已进展/失去资格不伪造在列。提交结果未知不宣称成功；不能仅因原行消失推定成功。若允许手动确认原请求，必须仍是同一在场主体与授权、同案同原参数同键，使用后端写口重核；一旦身份/分派撤销则销毁旧意图。服务器若已提交，选择视图只列 ACCEPTED，不能以恢复路径要求必再次出现 ACCEPTED 而令重放永远不可用。401/403/404 撤权/不可见清理，409 冲突→重读后须另作明选，422 不合资格→重取证据，503→保留原只读，不自动写。
4. 真实浏览器验收只用一次性隔离同源 Staff 会话、ordinary PG 及 #498 已验证的合成真实 provider。以既有 BE tests/integration/referral.test.ts:1134–1313 和 support/referral-source.ts:577–604 为 fixture 依据；真实点击→GET→POST→重读，保存脱敏网络/状态回执，不接触实际家庭或现实资源。隔离测试宿主临时运行，不进正式构建、不伪称生产源已接。首次证据包若须新增受管测试文件，单列该文件的最小资格，不以未登记路径提交到本功能PR。

5. 取选项与首写时，沿现有受信 Account/Person 会话核对 staff/me：必须仍是当初同一个 CASE grant 的 id、caseId、familyId、EXCEPTION_SUPPORT、原 parentGrantId 与有效 GLOBAL 父授权，不能只查“现在仍对同案有权限”。意图只保存本次响应的准确同案服务、版本和本次源事件引用，在同一内存会话代次中持有；不靠 DOM 任意值或手输作为权威。换人/换案/重登、原分派或父授权改授时清除意图，旧异步结果不显示。重读成功才可提交初次意图；显示证据失效则不得办理。
6. 首次响应已丢与新提交分开。结果不明只显示“结果未确认”；重试由本人明确发起，原会话/准确分派仍有效时仅重复原 idempotency key、原 If-Match、原完整正文及原目标，交给后端依法重核，不能借新版本/新键确认。已知回执成功而重读失败只重试 GET，不重复写；独立读取出现 CONTACTED 或原行消失均不证明本人该次成功。读回乃后续状态，不推翻合法原 POST 事实；撤权则隐藏。源不可用时选择区只读/不可办理；已发请求若结果不明不把它改写为“肯定未记”。
7. 检查依赖不替代开发：先在私有独占五路径完成可单独检验的呈现、选择/确认、状态和同源调用组织；正式生成类型未同步时不得临时放宽类型、复制 DTO、编码私有网络替身冒充正式绑定。共享 writer 同源同步后进行实际类型绑定、剩余真实联验与正式准入。计划资料不授予写共享文件、关闭旧守门或触发外联的权力。
8. 隔离浏览器经实际同文档受信账户宿主，测试入口从同机启动器 stdin 只接收 loopback 基址与短时合成登录码。合法账号交换后的在内存宿主交接不同于从夹具预传账号 token、assignment、caseId、referralId 或 evidenceRef：不得预传这些答案。浏览器从真实 staff/me 定位本人的分派，再取真实选择、用清晰标签与日期选择第二条、点击确认、同源 POST 和读回。用普通角色真实 PostgreSQL 对比另一条未变、同键重放无额外发生；仅合成的 source。测试宿主不进正式构建；不把 mock 单测等同于浏览器集成，留受审脚本/环境标识、精确版本、脱敏步骤/实际结果；不得留 token、登录码、生产身份或原始事件定位符。

9. 已发生但原意图结果未明时，暂时 scope 或来源 503 不等同于终局失权：遮住敏感旧详情并停止办理，原会话与原分派复验成功后只允许本人明确按原键核对。重放 503 仍未明，不弃键或生成新键；首次明确 503 不宣称成功，真实撤权、换人、离开销毁原意图。

[ALLOW] apps/operations/professional-candidates.tsx
[ALLOW] tests/fe-017/professional-candidates.test.mjs
## T011 · 职责、接口与实际分步交付
只改四条实现路径：上述两个新增文件，以及原 staff-session.ts 的受控读取和 operations.tsx 的入口/挂载两个接点。原 017 组只是机械准入并集，T011 只许 GET /api/v1/staff/me 与候选 GET；不能调用同组写接口。两条新增路径正式落地前需原治理 owner 做唯一精确归属；已有宿主双归属保持，绝不自授、更改共享生成、家庭端或后端。
1. 私有：与 T008/T009/T010/共享源各自分支独立，先做候选组件接受最小只读端口；以真实396a后端的生成类型、对应运行时校验及 transport 离线组合（临时测试宿主/生成映射隔离在独立组合树，不写或发布共享件）。浏览器只经同源内存会话与真实本地HTTP，不给DOM或调用者 bearer。用真实隔离账号、普通库真记录和分派走通。私有测试挂载不能装入正式运营包；无 type-safe 同源组合时先验证独占组件并向 FE001 唯一 writer 索取真实 private typed pair，禁止硬编码新响应或用 any 绕过。
2. 正式：等后端本人/版本合同在 integration/dot-v1 实际受理、其合后 CI 及 FE001 对应双生成/operation descriptor/pin 合法同步；对比精确 blobs（不仅 operation 名），再正规合并最新基线。若仅其它合法差量，保旧字节有限复核；契约/授予语义变更则只重审受影响部分。生成代码/authority绝不由017写。老T008/T009/10有宿主变更时由运营唯一 writer 正规合树，在共同宿主保留旧定位和行为。独立A1+路径准入以前不进产品PR；实际实现独立A2及正式门禁以前不得勾任务、宣告受理或上线。
3. 入口判断：由受信同文档宿主给已有内存会话；取 /staff/me 严格匹配本 account/person，grant.id稳定，capability=PROFESSIONAL_REVIEW、scope=GLOBAL、familyId/caseId/parentGrantId都为null，必须唯一；为0不给入口，多条/身份形状矛盾不选择第一条，报告无法核实。服务请求 itself 为带本会话 bearer 的受保护 GET，Cache-Control private,no-store；不同于 T010 无 bearer 的家庭公开 GET。每次打开、翻页、返回首页和重获可见时按现有宿主复核授权；页数据仅当前session/snapshot与请求代内存，离开/hidden/换号/注销/失权立即撤下，迟到响应与旧cursor不得覆盖。重获焦点/新会话从首页或重新有效当前入口开始，不轮询；不声称即时推送撤权。
4. 读取成功必须精确合法页：reviewEligibility=NOT_ASSESSED，items≤20每行七字段，时间为后端UTC毫秒，nextAfter仅用本响应给的UUID|null，不拼任意URL。无效/循环游标或形状错误拒绝采用，无限页/重复点击防串；只有真实200空才显示“当前没有候选版本”（非首页则“本页没有候选版本，可返回首页”）。401清会话引导重新登录；403清数据/撤工具并刷新本人分派；暂时故障(500/网络/无效载荷)清旧结果，显示暂不可读、可重试，不假装0或失权；异常422停止沿旧cursor，重新从首页读，不将后端422本身当0。退出始终可用。采用响应时受当前授权/会话；不重复模拟业务再授权策略，不展示旧数据等待校验。

**独立复核冻结（仅 T011）**：授权绑定为“本次 session snapshot + 正在读取的请求代 + 本条现行分派 id”。打开、翻页先清旧页并核该绑定，再发受保护 GET；采用响应（含401/403/422/500）及其副作用之前再次确认仍为同一活动请求/会话/分派。新账号已就位时，旧页晚到的 401 不得登出新账号，403 不得撤下新人的入口。当前账号权限与资格是两件事，不显示审批操作。重新核查授权不确定时不展示旧页，不把暂时不可读写成撤权。
分页严格按后端真实 keyset：返回20条并不意味着有下一页；合法非空 nextAfter 必须是本页末条 versionId，且当前页恰20条，行的版本ID互不重复，后端按该版本UUID排序。nextAfter 为 null 时即使本页正好20条也不显示“下一页”。游标不持久化、不接受手填，用户无须理解内部ID。因真实列表是现时视图而非永恒快照，后续空页允许返回首页，不臆测已删或统计总量。

## T012 · 同源已受理、待独立规划签发（四原有源/测试＋一既有根验证路径）

仅 apps/operations/assigned-data-requests.ts、apps/operations/staff-session.ts、apps/operations/operations.tsx、apps/operations/tests/assigned-data-requests.test.ts；并在已归属的根测试入口 tests/fe-017/assigned-data-requests.test.mjs 增加实际可执行的同键GET而非POST、现时会话宿主替换清理断言。根验证是 T012 [VERIFY] 的真实交付路径，不能仅沿用原文件而缺少此次验证。五路径都已真实登记原017（operations.tsx 原017/018双拥有关系维持，不新登记）。T012 当前唯一查询原 GET，使用原 GET /staff/me 的现势同身份/同分派检查；现有 T006/T007 的明确 POST（原确认、原当前列表对象、原独立幂等键）按原语义保留。
1. 仅实际 dispatch 且结果未知的明确核实 POST 创建内存中的不透明只读恢复 handle；它固化本次原请求、原键、会话/原分派。授权读故障发生于尚未 dispatch 时无该 handle。原列表仍有本次当前有效行，可继续明确同原键办理；原行已移出不得再 POST。用户可主动“查询本次核实回执”，严格 GET + 原 Idempotency-Key + Bearer，无 body/query，新键、自动重放与跨登录恢复禁止。
2. 查询前后重核原 Account/Person + 同确切原 DATA_RIGHTS CASE + GLOBAL 父授权，保持同一活动 handler/session snapshot/页面；失权、401/403、退出/换人/离开、确切结算销毁；迟到响应不显示。有效同案重新分派不得采用旧意图。404 不区分未结算或该回执不可用；仅报“暂未取得本次核实回执，不能确认核实成功。查询不会重新办理”，不推断未提交也不自动写。503/500/异常、无权威确认不显示成功，只有合法严格 200 同 requestId/真实 verifiedAt 与 onlineDueAt（按原物理精度，不能自行推算）可采用；明确尚未确认删除。再次重读待核列表保持旧语义。
3. 真实私有 BE f026 已独审且普通PG/HTTP，实际 Chrome 5 场：同一原Staff由实际接手后真实重登，真 POST已结但回包丢失→列表移出→GET原回执准确时间和期限，只有一次真实核实；另真实未送达+GET404零写；真撤权、换号旧响应拒、旧正常POST保留。独立A2已PASS。该私有结果不代表前端已发布。BE #504 与 FE001 #186 的正式合后六绿、双生成和派生索引同源已核；本前端正式产品仍须本规划独立签发并合后受理，按当时真实基线正规合成、独立 Audit 2 与正式 CI/合后验收。当真实新父与已审源变化只做受影响审查，不重跑无关老用例。严禁017写共享、改归属、伪造签发、绕过门禁。四源 private candidate 与单独原真实证据留档；正式只经现时父合法准入与独立A1/A2审批，实际 CI 和合后验收。

## T013 · 私有候选正式接线准备（未签）
[ALLOW] apps/operations/staff-capability-command.tsx
[ALLOW] apps/operations/staff-capability-target-picker.tsx
[ALLOW] tests/fe-017/staff-capability-command.test.mjs

已归属 apps/operations/service-scope.tsx、apps/operations/staff-session.ts 两原路径为最小宿主接线，不动双属 operations.tsx、公共入口、生成、root配置。三个新精确路径需017新增归属。保原66b命令试验源/原数值逻辑，真实产品仅挂selector，原独立命令保留已审控制器回归，不挂第二入口。StaffSession.openCapabilityTargetPicker 同原 snapshot/session/原 GLOBAL grant shape，仅返回受限work handle，凭据留在现有Account宿主内存；实际授权仍由原控制器 /staff/me→GET→/staff/me 及确认前重读；离场/换号 retire，真实撤权不展示目标/回执；旧请求晚到不采用。ServiceScope内明确进入，独立生命周期，公共开放说明再次读取不得销毁同一合法意图。目标、身份、session真正改变清除。独立A1冻结并登记三个精确路径，产品T013仅在真实BE合后6+唯一共享FE001 S正式受理后以当前真实父等价绑定、实际root验证、宿主真实浏览器差复核与独立A2/正式CI。

## T014（拟编号，正式时先核T013之后的实际登记）· 独立两路径小修
- 两个现有独占017源：apps/operations/professional-candidates.tsx、tests/fe-017/professional-candidates.test.mjs。无新registry/接口/权限/生成文件；正式计划及真实任务证据、绑定按现行规则追加。原T011已完成行/证据不改；同admission并集仅加入新task，不增paths或operations。实际两GET（本人/候选）以及原服务响应不动。
- 落点：mountProfessionalCandidates 已就绪行表头/渲染（当前L84–89）。建议最后加“版本标识”列，原生details/summary“查看完整标识”；展开用textContent显示Meta.versionId完整原值（不截断、hash、序号、推算或URL提取），允许折行/键盘，无CSS文件或持久化。旧五列及定位保留。同一展开必须使用现有r.time明示“精确更新时间（UTC）”并显示完整原ISO毫秒串，不改人性化北京时间。knowledgeId不进入DOM。原正则/解码、请求代、失权/隐藏清理、游标、会话不动。原资格未核、无操作审批不变。
- 顺序：确认最新 integration 未另修、独立A1限审本计划（确认versionId现有字段披露例外）→私有按准确基线录RED→只做上述两路径改动→真实Chrome GREEN＋现有根定向薄测试→fresh A2。正式计划/产品由唯一writer按分支实际必要门禁、U09/T013先行统一合并窗办理。其它任务不等待本修复，禁止Main、绕CI或共享写入。

## T015（暂拟编号，私有未签）· 原独审六路径后续真实转介接线
[ALLOW] apps/operations/referral-outcome.ts
[ALLOW] apps/operations/referral-outcome-panel.tsx
[ALLOW] apps/operations/tests/referral-outcome.test.ts
[ALLOW] tests/fe-017/referral-outcome.test.mjs

现有 apps/operations/staff-session.ts 属017，operations.tsx 仍017+018双属仅改已授权流程，不改视觉归属。新增四路径逐一精确017登记。原共同准入仅扩同一ADMISSION组（保留旧任务、旧路径和 GET listStaffCaseReferrals，新增原两个POST），不造重叠组或更改共享、权限、后端、CI。根 VERIFY 真实 tests/fe-017/referral-outcome.test.mjs 直接引入实际测试并在最终实现结算文件中出现，不使用旧任务验收入口。

复用原真实 Account host、当前 /staff/me 唯一CASE及GLOBAL父、原 raw GET；只用经FE001唯一writer受审的显式新query view=OUTCOME_SELECTION 与独立第4本地 mode {outcomeSelection:true}，由同现势 typed Transport 验真实 no-store/同案/严格完整新选择，不能裸fetch、手写替代 schema、从默认/旧GET猜。C3/U03/035真实后端合成与共享正式受理后才进入正式A1，否则不签，旧两个GET分支/两POST不改变。原两命令控制器从完整可辨真实候选选择、复核、确认后写：If-Match原"referral-vN"、一次原Idempotency-Key、原精确正文；发送真实dispatch才进入未知。同真实当前权威选项可明确同键人工再送，原项移出或来源不具备不重写，只保未知，不能将移出或失败转成功。真200核准确回执和刷新；撤权、换人、退出、失效取消，拒旧迟返；当前窗口焦点重核，不自动写。

已有原私有有效六源 edbaf/039134a 在真实Chrome+普通PG三场3/3、99/99、原独立A2证明，继承不重复。最新真实c7df正式计划#194已accepted；私有共同产品eaa未正式受理，现a506组合中 staff-session 和T013三独立插入精确并存，保原逻辑与两个控制器、四退休清理；最终必须以真正已受理的最新父机械重绑，根环境仅root锁安装可执行、受影响交互与独立等价差验证，实际新合同、产品fresh A2、唯一正式CI及合后六绿。不得把本拟稿、私有样本或先行组合当签署、提交、正式资格、医疗判断或生产验收。

## T016 · 原核定后工作进度只读的最小五路径接线

仅现有 apps/operations/assigned-data-requests.ts、apps/operations/staff-session.ts、apps/operations/operations.tsx、apps/operations/tests/assigned-data-requests.test.ts、tests/fe-017/assigned-data-requests.test.mjs。既属 017；operations.tsx 原 017/018 双归属不变。使用原同一 admission group 增加 T016 一项；原已有两 GET operation 和五路径，无新 gap、ownership、operation、共享生成、根 CI 或前端外其它文件。根 [VERIFY] 测试必须真实执行且净修改，proof.files 包含该路径。

独立只读第三视图保留两个旧列表结构/原先意图和 T012。原 CASE、familyId、assignment.id、parentGrantId、当前身份/session snapshot 在读前与实际响应后核，绑定请求代，切换、失权、退出、替换账号或迟到结果拒。当前真实 STAFF GET typed StaffVerifiedProcessingResult 与本地显式 verifiedPendingProcessing mode 配合真实生成的 MY_VERIFIED_PENDING_PROCESSING 合法选择；mode 不上 wire。只向同个案当前服务发 GET，服务返回真实 five fields + nextCursor；游标不自组、不存持久、不跨视图。分页返回值严格不透明 vp1、拒重复或错投影；刷新/重新焦点撤旧行、首页重核。原正确 T006/T007 行与 T012 的独立含真实旧键命令不改，已有待确认意图或已接手未核不可转去新视图；不得用新读列表作为核实对象、替代旧回执或执行 POST。
真实物理时间和原期限保留六位 UTC，状态及真实待处理类别仅做中文呈现；故障不能伪空，401 退休当前 Staff 会话但不触后进入的新主体；403/404 清数据回原分派；合法200空独立呈现，页面说明核实不等于实际删除。

沿原私有薄 A1 与真普通 PG/TCP/Chrome 四场独立联合 A2，保全源。当前正式父中 T015 的新增转介业务宿主 methods 和独立入口/退休清理不可覆盖；五原实际插入/删除行逐一等原，staff-session/operations.tsx 正规无冲突应用于真实新父，其它三文件逐 blob 同原。待正式 P 受理后再将五源与真实该父绑定，独立有限 A2 复核真实宿主差额（包括既有 T015 及 T012 保留、双方型别、定向回归）；不为纯新父重复已经独审的真实四场，不碰 BE、共享、Main 或实际删除。

## T017 · 原四路径薄准入私有准备（未签）

未签私有准备，只在实际独审 S 811e629a9afb5de173313ce9c2cc3ce840b5e3d6/tree e3e4dd5ccdbf5b6fdcf4c25f659461c27b067128 上作结构校验。真实正式 FE integration 仍 fc9209c36b9fd4950407587ce72d6d39c719e438，尚未正式接收新 GET。BE #518 真实已合 04b4af594ba0073754edb9f2f00291a0971ffc1a/tree d79a34fe742825b2980962c5dad9a10d6f78ad11，已核 Spec 52333389652 success，own 52333389741 仍 in_progress（双 G1 尚在运行）。正式后端及 FE001 S 受理的前置均未解除。本节 CONTRACT/ADMISSION 只是私有真实生成合同上的候审范围，绝非现正式父上准入。

由原 FE017 运营专业唯一 owner 交付，同 BE 017/C3 R1.1 exact 八字段，当前两仓仅已有候选。官方 BE product 与合后全部应先受理才共享正式同步；私有后端实际候选及独A2、FE001唯一 writer 的同源真实双生成/严格typed新GET可供隔离实际联调，不得自行 shared、裸fetch/any或手写schema。实际真实正式父后再正式续签编号及配置。新接口只 GET，原候选请求/响应/默认行为/T014消歧保持。
精确计划四现有 FE owner 文件：apps/operations/professional-candidates.tsx（独立历史 decoder/reader/mount，保原候选 decoder/reader/T014；八严格字段与状态、真实 UTC 毫秒、20+游标、真实空/异常、无写操作）；apps/operations/staff-session.ts（仅接 FE001实际发布的 typed GET，复用原合法 session bearer 和安全 transport）；apps/operations/operations.tsx（ProfessionalCandidatesView 现有合法唯一 grant 下主动切换，保原T008/9/10/12–16与双owner017/018）；tests/fe-017/professional-candidates.test.mjs（新增精确真实 root VERIFY）。不增 owner、业务权限、其它文件或 app/shared；原 admission 仅新task与届时已正式GET。
当前 snapshot、原唯一有效 GLOBAL PROFESSIONAL_REVIEW 绑定，调用 /staff/me → 历史GET → /staff/me 实际核；不能把 UI 状态当权。请求代次与原grant对照；重读/翻页独立现权；切换/离开/hidden/失权清原视图并取消、迟到前后响应不污染新主体。候选历史各自 cursor；拒绝不合结构、非 UUID、循环或不合原页边界的nextAfter；网络/500/未知/shape不报空、不推断当前可用。旧合法候选页传输与原证据继承。
测试实际须在隔离普通PG18.6 + HTTP/TCP + 实际生产格式Chrome，原合成source及原合法 release/retire/successor fixture；不得直接写历史冒正式批准。先独立A1，真实可写隔离环境与BE实际候选就绪才施工、最小真实红绿和新验，独立A2，正式实际生成pin、真实父薄签、PR六绿/唯一窗口/own六绿。现 Mac unavailable、Cloud只读/无PG/Bun，只读核查及计划允许；未写源码、未运行测试、未签或发PR。

以上原五件内关于早期 Mac/Cloud 及候审 BE 状态为历史。现 Mac 已恢复；原产品已完成真实私有开发与全新独立 A2，不重做原验证。本次只在 811e 上未签准备这五规划，ADMISSION 既组仅增 T017 和精确唯一 GET，原既有四路径、旧项目、权限/owner、共享源不变。根 [VERIFY] tests/fe-017/professional-candidates.test.mjs 是实际净修改；真实正式父及 S own6 后才独立规划复签、P CI；P 自有六绿后对原四源绑定正式 Task Evidence 并做必要有限独审。禁止把本次机械私有树当正式 P、任务完成或 CI 消费。

## T018 · SH01 四路径薄准入（当前正式同源、P 未签）

当前真实 FE integration 9fbf1a27f3e5d705218a761b4f43b29c84a956b4、BE #519 fb6f8b08b6a924d1ee0dcb32dacca0d26676d9f5，FE001 #216 已合后验收。唯一新增消费原 GET /api/v1/staff/cases/{caseId}/safety/current-hold，使用唯一 FE001 的真实 typed Transport/generated oneOf、请求/状态/缓存严格解码。只在同一个 admission group 追加 T018 和一个 GET，不增 path、owner、权限、其它功能或 shared/生成件/根CI；不裸 fetch 或手写公共 schema。

四既有路径和当前精确原 blob：apps/operations/staff-session.ts（017，739fc524b1f6165b22b6eac1c0ab60449602f212）；apps/operations/operations.tsx（017/018，3692ed5319409a90fa57faa2726aec311693136f）；apps/operations/tests/staff-session.test.ts（017，2e2dd07c6045b42f9b8f5a74ae08c9fe5b563c7a）；tests/fe-017/staff-session.test.mjs（017，3957f3a8f596987377ab16c79fd63ef98ee11a2f）。双归属保持完整共享 freshness，不用 task-scoped 豁免。根 [VERIFY] 文件实际净变化且与应用测试分别执行。

staff-session：原本人 Staff/me 读取精确 Account/Person 和唯一同案原 CASE、同人原 GLOBAL 父；核原子/父ID、Family、Case、scope/capability；前核失败不发 GET，实际 GET 后同主体/原分派重核才采用。服务器最终权威，重授不能延续旧选择。已有 browserTransport 和 typed exact GET，不附伪授权。会话 snapshot、读代数、abort；离开、隐藏、换人、撤权、焦点/手动重读清旧；401 仅清当前失效会话，403 清该详情并重读分派，非2xx、未知或非法 DTO 不当空。原 UTC 六位不得截断。

operations.tsx：原 AssignmentList 主动合法入口及 SessionAssignments 独立只读 section，其他视图含 T017 候选/曾发布完整保留。只在主动打开后实际读取，重读/返回及键盘可达、当前合法页焦点/显隐刷新，禁止后台预取/定时循环。文案明确登记不等风险状态、实际故障独立。不显示额外信息、临床规则或写动作。

原独 A1 和真实独审合体四路径净差可机械沿正式父使用；既有六实际 SH01/新组合一场/原 150 回归有真证据，正式新父只作必要受影响定向验证、真实根+应用测试与独立有限 A2，不重跑旧大套。当前仅真实父五档未签 --> 原独立 A1 --> 正式 P PR/合后六绿 --> 原四源真实新父绑定和 Task Evidence/Change Binding、必要新验/独立 A2 --> 唯一产品 PR/CI/合后验收。无真实家庭/临床处置/生产。
