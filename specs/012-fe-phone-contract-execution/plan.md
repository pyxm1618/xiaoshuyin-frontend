# Plan · FE-012 双方签署、约定回读与修订

## Upstream Traceability

从 [Spec](spec.md) 和原五件的已发布范围续接。采用正式生成合同和当前前端的已审普通入口。

## Constitution Check

复用 FE-001 Transport。授权、生命周期、内容可披露和允许动作以服务端为准。应用页只显示当前受众实际获准的必要数据，主体或授权变化时清理旧投影与晚到结果。

## Scope Contract

FE-003 普通进展保留父级入口，FE-010 邀请页及孩子组件壳保留受众和参与，FE-011 保留准备页与工具。FE-012 持有家长引导外的合约职责、首稿写逻辑、孩子约定逻辑和根测试。父级先重验活动定位，再沿原有 configure/clear 或原生命名事件接线。

复用现有 phone-contract 组件、first-draft.ts、phone-agreement.ts 和两项真实根测试。沿当前本人、同家与同案，首稿来源必须是 FE-011 自己的准备产物和模板。草稿保存与可编辑项、签署和正式生效分开解释。

并列 GET 取两个真实槽位和独立执行状态。家长明确签署时重读所选版和本人一方，孩子从 FE-010 独立本人参与和 #410 当次授权版获取同案确认上下文。全部写入重核版本、角色、风险与撤权，真实回执和最终再读支撑用户反馈。角色、条款、Case、版本变化使旧企图停在如实可见状态。

FAQ 按正式当前批准文本及同一生效版读取。监督帮助先读并列版和该目标的 A4006 合法可达状态，再交 FE-011；回返精确同版。执行资格 BLOCKED 时不呈现执行已可用，适用的只读内容以服务决定。暂不签通过真实 A4010 导航或同案的已获准联盟入口返回。A4012 的 REVISE / REVIEW 仅向服务允许的当前成人与准确版开放。

T104 使用既有成人可编辑草稿入口及单条显式保存。提交前复核本人管理者、本人合约方、同一个 OPEN Case 和当前打开的未签 DRAFT，核对约定 ID、版本、草稿修订和实际所见条款。展示准确的当前条款状态，按本人选择仅替换一项。填写正文或理由分别按正式范围校验。留待商量由本人明确选择并保存，生成 `{state:'PENDING'}`。取消、未改变、已签、只读、空理由或失权都停在可核实状态。真实请求原样携带未编辑六项、依赖、版本与幂等键；准确 200 和独立读回均匹配时报告草稿已保存，冲突或未知只展示实际重读事实。

原准备页已说明保存后的首版可从「查看手机使用约定」重开。该入口和后续开放修订共用当前编辑。首稿创建 POST 继续沿准备事实与现有表单约束。签署与确认保留原独立条件，包括至少一条实质行动 `VALUE`。本项实现差异限既有 `phone-contract/{editor.ts,index.ts,index.wxml,reader.ts}` 与 `tests/phone-contract/reader.test.mjs`。

T105 仅把「我的参与」的本人唯一 ACTIVE 记录接到既有约定显示和本人签署。普通重登入口和路由保持原有，#424 的唯一 ID 来自服务，参与详情继续核本人及准确 Case。从已核本人记录明确打开约定。展示、提交前与读回均核该选择仍获准，并由原 #410 请求决定当前案版、约定版、修订和签署资格；空资格仅可读。原约定区提为共用 WXML 以避免行为分叉。原邀请及退出保持原行为，孩子可收起约定后按原手势退出。页面隐藏、离开、换人、重读不再匹配时清除旧约定；无数据、不可辨和未知沿原参与及约定反馈。保留原准确回执核对及同一意图的重试，禁止凭列表消失推定签署。成年 Case 无新增读写。普通宿主的 service-entry、微信登入与登出作为回归验证的现有传递依赖登记。

T106 复用家长手机约定的生效版区域。沿用 Step 4 已冻结的 A 版控件和交互，显式区分「记录执行情况或困难」与「查看我的记录」。差额仅限 `apps/miniprogram/pages/phone-contract/{reader.ts,index.ts,index.wxml}` 和 `tests/phone-contract/reader.test.mjs`。不增加路由、共享传输逻辑、孩子入口或视觉资产。

- 打开本人记录、写入前和普通重登后，按本次会话重验本人、家庭、当前主案与签约身份。复用 `readPhoneContractSnapshot` 和 `hasOwnSignature`，同一目标、准确 ACTIVE 版 ID 与版号、EXECUTABLE 同时成立。并列修订不替换生效版。读取与写入分别遵守各自权限，只读不提交，孩子与非本人不得读取反馈。
- 仅本人明确提交时，核对同案 A4011 当前目标、案版、节点修订、场景包及写资格。向节点 responses 传 Idempotency-Key、targetPersonId、expectedCaseVersion、expectedNodeRevision、expectedScenePackageVersion，response 仅含 action=EXECUTION_FEEDBACK、contractVersionId、contractVersion 和本人 note（1–4000 字符，拒绝空白）。同次未知结果仅在原意图与全部参数、本人及授权不变时以原键显式重试。冲突重读，不静默套用新版或另键补写。
- 200 必须核对场景回执，回执不含本人正文，不能要求案版或修订必然递增。独立读取 A4011 节点的 view=OWN_EXECUTION_FEEDBACK，携带精确 contractVersionId、contractVersion。核对私有不可缓存响应及本版身份，只显示本人 items 中的正文和服务时间。回读失败、空记录和提交未知分开处理，不能仅凭同文推定写入成功。离页、换人、换案、换版和失权清除私有内容与失效意图，阻止迟到结果。重登只从当前授权服务读取，禁止本地跨会话恢复正文或自动重发。

T107 仅修正 T106 本人执行记录表单的提示与控件。可只查看或收起，不要求记录。选择保存时说明须填写非空正文，最多 4000 字。沿用同页输入框、主按钮与禁用态，保留本人私有记录、当前授权及版本核对、原键重试和清理逻辑。仅改 apps/miniprogram/pages/phone-contract/index.wxml 与 tests/phone-contract/reader.test.mjs，核对空白禁用且无写入、有字可保存、只读不可写和未知结果原请求重试。

[ALLOW] apps/miniprogram/pages/participation/active-reentry.ts
[ALLOW] apps/miniprogram/pages/participation/active-reentry.wxml
[ALLOW] apps/miniprogram/pages/participation/index.wxml
[ALLOW] apps/miniprogram/pages/participation/screen.ts
[ALLOW] apps/miniprogram/pages/participation/phone-agreement-panel.wxml
[ALLOW] tests/family-entry/child-active-reentry.test.mjs
[ALLOW] apps/miniprogram/pages/phone-contract/editor.ts
[ALLOW] apps/miniprogram/pages/phone-contract/faq.ts
[ALLOW] apps/miniprogram/pages/phone-contract/index.json
[ALLOW] apps/miniprogram/pages/phone-contract/index.ts
[ALLOW] apps/miniprogram/pages/phone-contract/index.wxml
[ALLOW] apps/miniprogram/pages/phone-contract/index.wxss
[ALLOW] apps/miniprogram/pages/phone-contract/reader.ts
[ALLOW] apps/miniprogram/pages/phone-contract/terms.ts
[ALLOW] apps/miniprogram/pages/participation/phone-agreement.ts
[ALLOW] apps/miniprogram/pages/phone-contract-preparation/first-draft.ts
[ALLOW] tests/phone-contract/reader.test.mjs
[ALLOW] tests/participation/return.test.mjs
[FORBID] apps/miniprogram/app.ts
[FORBID] apps/miniprogram/app.json
[FORBID] apps/miniprogram/family-entry-host.ts
[FORBID] apps/miniprogram/pages/family-entry/
[FORBID] apps/miniprogram/pages/current-problem/
[FORBID] apps/miniprogram/pages/action-feedback/
[FORBID] apps/miniprogram/transport/
[FORBID] packages/generated/
[FORBID] .github/
[ADMISSION] {"tasks":["T101","T102","T103","T104","T106","T107"],"paths":["apps/miniprogram/pages/phone-contract/editor.ts","apps/miniprogram/pages/phone-contract/faq.ts","apps/miniprogram/pages/phone-contract/index.json","apps/miniprogram/pages/phone-contract/index.ts","apps/miniprogram/pages/phone-contract/index.wxml","apps/miniprogram/pages/phone-contract/index.wxss","apps/miniprogram/pages/phone-contract/reader.ts","apps/miniprogram/pages/phone-contract/terms.ts","apps/miniprogram/pages/participation/phone-agreement.ts","apps/miniprogram/pages/phone-contract-preparation/first-draft.ts","tests/phone-contract/reader.test.mjs","tests/participation/return.test.mjs"],"operations":["GET /api/v1/me","GET /api/v1/families/current","GET /api/v1/cases","GET /api/v1/cases/{id}","GET /api/v1/participations/{id}","GET /api/v1/cases/{id}/scene","GET /api/v1/cases/{id}/scene/nodes/{nodeCode}","POST /api/v1/cases/{id}/scene/nodes/{nodeCode}/responses","GET /api/v1/cases/{id}/digital-use/contract/template","GET /api/v1/cases/{id}/digital-use/contract/current/versions","POST /api/v1/cases/{id}/digital-use/contract/drafts","PATCH /api/v1/cases/{id}/digital-use/contract/drafts/{version}","POST /api/v1/cases/{id}/digital-use/contract/{version}/confirm","GET /api/v1/cases/{id}/digital-use/contract/faq","POST /api/v1/cases/{id}/digital-use/contract/{version}/review","POST /api/v1/cases/{id}/digital-use/contract/{version}/revise"],"gaps":[]}

[ADMISSION] {"tasks":["T105"],"paths":["apps/miniprogram/pages/participation/active-reentry.ts","apps/miniprogram/pages/participation/active-reentry.wxml","apps/miniprogram/pages/participation/index.wxml","apps/miniprogram/pages/participation/screen.ts","apps/miniprogram/pages/participation/phone-agreement-panel.wxml","tests/family-entry/child-active-reentry.test.mjs"],"operations":["GET /api/v1/service-entry","POST /api/v1/auth/wechat","POST /api/v1/auth/logout","GET /api/v1/me","GET /api/v1/participations/self/active","GET /api/v1/participations/{id}","POST /api/v1/participations/{id}/withdraw","GET /api/v1/cases/{id}/digital-use/contract/current/versions","POST /api/v1/cases/{id}/digital-use/contract/{version}/confirm"],"gaps":[]}

## Verification Plan

同一授权合成家庭两个独立角色运行真实原生组件及严格请求断言。两种签名先后交叉验证 v1 和 v2 的分别可见、旧键回复，当前服务决定切版，撤权后收起内容与操作。发布前另验真实 HTTPS、目标微信及已批准视觉。 根测试复用 `735b78e` 的真实断言。测试只使用既有允许的共用输入，原组合 fixture 若依赖未入基线的路由，取其最小合成输入并接到当前受审 Transport，保留原验证的所有关键断言。使用锁定 Node/Bun 运行定向测试、`verify-all` 和正式远端治理。

T104 定向复验普通入口、已保存 v1 及后续修订，核对本人保存三态、无效理由与取消零写、其余六项及依赖准确保留、读回回执、丢失资格与陈旧结果。最后一条实质行动改为留待商量后，草稿读回仍可见，签署依原条件。相邻签署和生效槽原用例继续运行。

T105 使用正常微信重登入口，在合成 HTTPS 分别验证唯一参与到可读当前约定、明确签署及准确读回、空签署上下文仅可读、重新发现时失权或出现歧义、退出及清理。原邀请签署及本人退出既有用例继续回归。

T106 从本人签署的生效版进入，定向覆盖记录、私有回读、重登、同文多条、并列草稿、易主或换版、过期、阻断、未知原键与冲突。检查无反馈时的正常空态与无权限、错误版本、错误响应和迟到结果，保证 FAQ、监督帮助、复核、签署与孩子原行为不变。沿授权隔离环境用真实服务和合成主体联验写入、读回、重登与隔离，合成测试、微信设备和部署各自留证。

## STOP Conditions

正式开发和发布沿用独立 Audit 1、有效 Ownership、Owner 和各自的真实验收。共享入口由其现有负责人接线与验证。适用的资格、批准内容或服务投影无法确认时，停在该用户动作的现行合法状态。
