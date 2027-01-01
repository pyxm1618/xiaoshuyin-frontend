# Plan · 个案历史与已结案后的关联新一轮

## Upstream Traceability

见 [Spec](spec.md) 及既有正式源。

## Constitution Check

复用 FE-001 Transport。当前受众、角色和每次业务职责以正式服务为准。路径仅登记本组实际组件和验证。

## Scope Contract

T106 与 T104 共用原 plan-followups 组件、读层和定向根测试。两条实际 family-entry 宿主接线按精确文件纳入共用归属，继续由公共家庭入口负责人复核接线。T104 本身的任务、验证与证据仍绑定历史正式候选。新增请求已正式发布。前端正式准入须在受控同步生效后绑定实际 Main，并经定向独立 Audit 1。

仅登记 `plan-followups` 和 `case-closure` 两组既有原生组件及其根测试，沿用 `case-history` 的本人与精确记录读。普通入口由 FE002–004 的同一个公共宿主提供，FE-007 的计划面板提供准确版本回执，FE-013 可链接回同版计划。关案仍走一次判断和第二次明确确认。

复用稳定 `5af1d83` 的 case-history 组件及 `d08da4c` 的关联开轮操作。保持 `e4c90a6` 已验证读层的原事实和清理顺序，增加复发所需的准确读回时复用原有 reader。为沿原正常入口返回，沿现有接线回到「进展」；如果交付树尚未合入宿主接线，由共享接线人添加。保留已有切主动作的权限和版本检查，独立于建轮 201。Task Evidence 依据实际提交，应覆盖所采用的原读层和历史已通过用例。

共用 App、父级 ordinary 宿主和进展路由由现有接线人维护。共享 command-key 继续消费 FE-007，使用已准入的根测试断言。历史测试 fixture 如只存在于稳定整合，复用其适用的合成输入后放入本组测试。

### T107

T107 沿 T106 另查 CURRENT_CONFIRMED_RETURN_REVIEW_ENTRY，核同案 ETag、六位 UTC 瞬时、时区和精确 Plan ID。合法同版 UNAVAILABLE 保留原时间且无返路，091 不借当前计划替补。取消不查开启参数，失权或可信换版清旧期，普通协议或服务故障保留获准日期并可重读。明确点返路才交 FE-007/013，本组零写。

### T108

沿普通历史详情的 Case、Account／Person 和当下授权，仅在本人明确选中仍获准的关闭案时按需 GET closure。使用服务披露的本案 USER_WITHDREW 与原毫秒时间；404 隐去投影而保留独立获准详情，401 清会话，错误明确重试，迟到、取消、换人或换案丢弃。无旧键、跨会话回执或案更新时间推断，历史读取零写。

继承 `4ac3885573db00223a8b0932188a1234bc45b7fb` 的三条历史产品路径、三条历史测试路径和一条 Family 宿主路径。宿主接线只复用普通历史面板的现有失效会话清理，原共同所有权保留并由触点共有人复核。因历史详情和同一 family-entry/index.ts 分属原两组且本任务横跨两组，准入并入两组的既有路径和 operation 并集，仅增 closure GET 和两个新的精确路径；不扩大原任务或证据。T105 主动结束命令继续独立。

[ALLOW] apps/miniprogram/pages/case-history/withdrawal.ts
[ALLOW] tests/case-history/withdrawal.test.mjs
[ALLOW] apps/miniprogram/pages/case-history/reader.ts
[ALLOW] apps/miniprogram/pages/case-history/recurrence.ts
[ALLOW] apps/miniprogram/pages/case-history/primary-switch.ts
[ALLOW] apps/miniprogram/pages/case-history/index.json
[ALLOW] apps/miniprogram/pages/case-history/index.ts
[ALLOW] apps/miniprogram/pages/case-history/index.wxml
[ALLOW] apps/miniprogram/pages/case-history/index.wxss
[ALLOW] tests/fe-014/history-read.test.mjs
[ALLOW] tests/case-history/history.test.mjs
[ALLOW] tests/case-history/recurrence.test.mjs
[ALLOW] apps/miniprogram/pages/plan-followups/index.json
[ALLOW] apps/miniprogram/pages/plan-followups/index.ts
[ALLOW] apps/miniprogram/pages/plan-followups/index.wxml
[ALLOW] apps/miniprogram/pages/plan-followups/reader.ts
[ALLOW] tests/plan-followups/reader.test.mjs
[ALLOW] apps/miniprogram/pages/case-closure/index.json
[ALLOW] apps/miniprogram/pages/case-closure/index.ts
[ALLOW] apps/miniprogram/pages/case-closure/index.wxml
[ALLOW] apps/miniprogram/pages/case-closure/reader.ts
[ALLOW] tests/case-closure/component.test.mjs
[ALLOW] apps/miniprogram/pages/family-entry/index.ts
[ALLOW] apps/miniprogram/pages/family-entry/index.wxml
[FORBID] apps/miniprogram/app.ts
[FORBID] apps/miniprogram/app.json
[FORBID] apps/miniprogram/family-entry-host.ts
[FORBID] apps/miniprogram/pages/current-problem/
[FORBID] apps/miniprogram/pages/action-feedback/
[FORBID] apps/miniprogram/transport/
[FORBID] packages/generated/
[FORBID] .github/
[FORBID] apps/miniprogram/pages/initial-assessment-start/

[ADMISSION] {"tasks":["T001","T002","T103","T104","T106","T107","T108","T109","T110","T111","T112","T113","T114","T115","T116","T117","T118","T120"],"paths":["apps/miniprogram/pages/case-history/reader.ts","apps/miniprogram/pages/case-history/recurrence.ts","apps/miniprogram/pages/case-history/primary-switch.ts","apps/miniprogram/pages/case-history/index.json","apps/miniprogram/pages/case-history/index.ts","apps/miniprogram/pages/case-history/index.wxml","apps/miniprogram/pages/case-history/index.wxss","tests/fe-014/history-read.test.mjs","tests/case-history/history.test.mjs","tests/case-history/recurrence.test.mjs","apps/miniprogram/pages/plan-followups/index.json","apps/miniprogram/pages/plan-followups/index.ts","apps/miniprogram/pages/plan-followups/index.wxml","apps/miniprogram/pages/plan-followups/reader.ts","tests/plan-followups/reader.test.mjs","apps/miniprogram/pages/family-entry/index.ts","apps/miniprogram/pages/family-entry/index.wxml","apps/miniprogram/pages/case-history/withdrawal.ts","tests/case-history/withdrawal.test.mjs"],"operations":["GET /api/v1/me","GET /api/v1/families/current","GET /api/v1/cases","GET /api/v1/cases/{id}","POST /api/v1/cases/{id}/recurrences","GET /api/v1/cases/{id}/recurrences","POST /api/v1/cases/{id}/switch-primary","GET /api/v1/plans/{id}","GET /api/v1/cases/{id}/followups","GET /api/v1/cases/{id}/reviews","GET /api/v1/cases/{id}/return-summary","GET /api/v1/cases/{id}/closure","GET /api/v1/consents","POST /api/v1/consents/{id}/revoke","GET /api/v1/cases/{id}/problem-formulations/current","GET /api/v1/cases/{id}/tasks"],"gaps":[]}
[ADMISSION] {"tasks":["T105"],"paths":["apps/miniprogram/pages/case-closure/index.json","apps/miniprogram/pages/case-closure/index.ts","apps/miniprogram/pages/case-closure/index.wxml","apps/miniprogram/pages/case-closure/reader.ts","tests/case-closure/component.test.mjs"],"operations":["GET /api/v1/me","GET /api/v1/families/current","GET /api/v1/cases","GET /api/v1/cases/{id}","POST /api/v1/cases/{id}/close"],"gaps":[]}

## Verification Plan

沿同一已注册入口复验取消、201 后读回、无在办主案和有在办主案、未知先重读再同键、所选案变化和旧案保全。按两个历史原任务及新建轮任务选择真实根测试。

使用锁定 Node/Bun 运行本组定向、verify-all 和认证远端治理。独立 Audit 2 与目标渠道验收绑定最终实施候选。

T108 沿原 withdrawal 和 history 定向测试及 recurrence 回归，覆盖同案原时间、缺披露、失效、可重读、错案或晚到、只读与零写。正式同源合同及最新 Main 上，仅复核实际接缝和受影响的既有入口；微信开发者工具的合成 HTTPS 观察按原候选事实继承，目标部署验收另行依实际环境。

## STOP Conditions

实际受众、具体业务权限或精确数据不足时只停对应动作，保留其他可用读取。正式实现按冻结复核、已有 Owner 开发授权和生效 Ownership。获准部署、微信与视觉按各自验收。

## T109 沿历史宿主接本人决定

- 仅改 apps/miniprogram/pages/case-history/ 下的 reader.ts、index.ts、index.wxml 及 tests/case-history/history.test.mjs。沿 readCaseHistory 同一次 readScopedCaseAudience 的已核可见记录，只在唯一主案且 OPEN 时投影独立 current，供当前问题的模型用途按钮使用。无主案、多个主案或身份不可核时不猜。保留 closed、other、原详情过滤和 openRecord 限制，不把 current 合入历史，不重复请求列表。按钮独立于历史是否为空、复发、首答删除及当前题面。其他获准原案仅用详情 record.id。
- 两处共用一个本人决定面板，调用 FE-004 T014 的 model-purpose.ts。打开所选案才读 OWN_A2001_DECISIONS。区分成功空列表、拒绝与失败，拒收错案和重复决定标识。按原节点、访次、题版和场景包区分每条链，保留每版与决定时间六位 UTC 精度。标识仅用于配对。isChainHead 和 revokedBySuccessor 只分别表示链头与直接后继撤回，不能推断有效性。仅本人明选后精读，不自动代选，不按时间合并。
- 核对本人、家庭、原案、原案版、nodeId、visitId、questionVersion、scenePackageVersion、record.decisionId、version、decision、noticeVersion、policyVersion 与决定时间。发现项保留六位，精读按服务的毫秒精度核对，拒绝仅按时间匹配。原案版不强求等于当前案版。披露原告知及当前状态，缺失不补造。原决定失效或题位已离开时仍按 canRevoke 处理，受限只读不写；本人确认后仅按原授予 ID 与准确版本撤回，沿 T014 核原决定及重读列表。冲突、失权、切案、换人、关闭或迟到时清除失效内容与意图，禁止串案与自动重试。

## T110 正常挂载与隔离验证

仅限 apps/miniprogram/pages/case-history/ 的 index.ts、index.wxml 和 tests/case-history/history.test.mjs。正常挂载沿 readCaseHistory 默认省略 includeCurrentPurposeCase，移除当前问题及详情的本人用途入口、面板和操作绑定。保留 reader.ts 与 FE-004 的 model-purpose.ts，隔离测试显式使用原投影和决定读取能力。沿原断言验证，不引入通用开关、生产模拟数据、额外请求或新合同。正常页面即使收到具备许可能力的测试服务响应也不能开放该用途。

原历史过滤、详情、切换、复发、关案读回及删除申请不变。隔离验证历史为空的唯一主案、其他原案、非最新决定明选、精读、本人撤回、失权清理和其他链不变。恢复须先核验已批准的 D5 增补正式合入并同步，核准 D4 服务端年龄资料来源、适用依据、服务及实际启用，再经影响审查重新准入。

## T111 原页重试与提醒说明

依据冻结 Spec 的 T111、V1 产品 §2.9 / U17 / V1-C16 / V1-C17 及技术 §28.11，沿 T106/T107 的普通「我的 → 回访与提醒」入口。实施仅改 `apps/miniprogram/pages/plan-followups/index.wxml` 与 `tests/plan-followups/reader.test.mjs`；两路径已有允许与 Ownership 登记，保留共管职责。仅向 T106 所在 ADMISSION 的 tasks 追加 T111，原路径、权限、operation、gaps、T105 单组及所有旧任务保持。

只在 `caseOnly && view.kind === 'failed'` 时提供原页重试按钮，绑定既有 `openFollowups` 并复用原按钮样式，保持 WXML 条件链及 `reviewCheckFailed`、`!caseOnly` 分支。重试仍先清旧回顾目标并进入 loading，再读 CURRENT_CONFIRMED_RETURN，按原读层核本人 Account/Person、家庭、唯一当前案和版本；结果未知不留旧时间或旧入口。请求在途不重复发起，撤场、换人、换案及迟到沿原请求所有权拒收，不自动重试、导航或提交。

仅对当前获准的 SCHEDULED 安排说明按约自行返回、当前页面无法确认是否有提醒，不推断提醒已开、已关、发送或送达。CANCELLED 保留取消事实与原时间的历史含义，不提示按原时间回来，不制造催办或提醒结论。失权、版本变化、冲突和 UNAVAILABLE 继续用原真实状态，不改成网络失败。回顾资格仍按 T107 同版、精确时点、时区、Plan ID 与 ETag 复核；原计划版本记录及明确操作的导出不变。

## T112 · 既有历史详情的最小只读增量

直接复用 FE-014 历史宿主和 FE-001 已生成精确 selector，不改 FE-005 普通 current、共享 transport、生成合同、运营或后端。实施限定三条已归属路径：apps/miniprogram/pages/case-history/index.ts、同目录 index.wxml，以及 tests/case-history/history.test.mjs；无需新所有权。现有历史任务组仅增加 T112 及已发布的一个 GET，核心用例不授予任何新的业务写权限；历史归属、其他组及旧任务不变。允许通过当前真实普通家庭宿主、请求传输和原后端隔离夹具执行外部只读验收驱动，证据独立耐久，不将 fixture 当产品代码。

家庭入口沿既有 signInToFamily、本人/家庭有效性及旧案清单/原案明选；readCaseHistory 核 detail 的 ID/版本。仅普通成人选定 CLOSED 后显示详情、读取 HISTORICAL_PRIMARY（无后台列表预取），保留已有退出事实及复发生命周期。以原请求 owner、当前绑定/受众、所选详情 ID+version 核晚到；两次读取投影互不覆盖，以有效投影更新当前视图。明确为当前会话的 401 才调用已绑的真实宿主失效出口，保留旧 401 对新会话无效。HIDDEN/缺源/未授权只撤正文，服务暂态不伪造成业务不可见；无需为失败增加独立页面。

验证：真实普通组件与传输，选原 CLOSED（另有 OPEN）；只取原案该 query。按实际 JSON 投影和原字符串展示，UI 未渲染的网络响应不得拿来算用户通过；HIDDEN/未知来源不泄漏，不回退原 current。换案/换会话及返回后旧结果作废。使用既有真 HTTP/普通角色 PG18.6 U16 同案桥，冷登录只给合成 loginCode 与 loopback baseUrl，两次新进程从自身可见历史列表选原案，分别用实际组件显示的原文字节核摘要及真实失证后的无正文；由服务端独立核请求顺序、同一旧案和零业务写。其他家庭404按原夹具单列，不能宣称实机、真实数据或生产。

## T113 · 只扩展旧回执缺席时的既有本人阅读入口
沿原 FE014 归属，只允许本次差量涉及 apps/miniprogram/pages/plan-followups/{reader.ts,index.ts,index.wxml}、apps/miniprogram/pages/family-entry/index.ts、tests/plan-followups/reader.test.mjs；其他已准入文件不因本任务取得修改权。保留共管归属和原 ADMISSION 路径、操作；不改共享生成件、后端、权限或预约写端。
本次只在 caseOnly 且 CONTINUE 合法 UNAVAILABLE 时查同 case 的 CURRENT_RESUMED_RETURN；匹配响应 view、精确状态，并经已有读取链确认仍是本人、家庭、唯一主案及同版本，不得返回 CLOSED/HOLD 或另一个案。无披露、故障、拒绝和变化分开；在途撤场、换人/案、晚到作废。对新增 selector 的真实当前 401 复用现有宿主失效出口，过时 401 不清新会话，403/404/冲突/503 不登出。保留确切计划历史及原 CONTINUE 复盘、导出与取消语义。恢复采用独立视图，只读呈现实际 dueAt、timezone 和 USER_INITIATED_RETURN；界面不提供复盘、导出或“已提醒”操作。UTC 仅作本机不能格式化原 IANA 时区时的有标识回退。
使用同一既有普通入口和真实组件/Transport，定向单测并接后端隔离桥：新进程只获合成 loginCode 与 loopback，实际 POST 登录→真实 /cases 选 primary→页面读取当前安排，第二次实际撤去授权再重登无旧时点。由服务端独立核 HTTP 顺序、同案、原微秒值和原 IANA、零业务写；按组件已经采用的数据回传，不使用手写 API 参考客户端冒充 UI，不宣称真机或通知。

## T114 · 复用「过往问题」与已签发的 037 直接上一轮读取
仅允许原归属 apps/miniprogram/pages/case-history/{reader.ts,recurrence.ts,index.ts,index.wxml} 及 tests/case-history/recurrence.test.mjs；不改共享生成件、授权、后端、旧写流程或新建页面。普通成年家长在原入口按本人/家庭 read scope 取真实 /cases，唯一实际当前问题单独可查，不能把新主案塞进历史列表或复活已暂停的模型用途入口；其他或已结束的 B 只对用户明选的 B 查，不枚举每个记录的来源。
仅向本次选定 B 发 GET /api/v1/cases/{id}/recurrences?view=SOURCE；成功的 A 必须与 B 不同，并匹配实际可读的已结束原记录，不按列表位置、日期、UUID 或旧 POST 回执猜。显示该记录的既有日期/时刻与清楚的动作，不披露正文。进入详情前重核同一 B→A、原可见集与详情；变化、失权、404、切人/家庭、返回、重新进入、晚到均不保留旧关联。401 只清当前仍绑定的会话；拒绝/冲突/服务故障不误登出，保持基础设施错误与统一无可披露区别。不缓存关系、重发 POST、改主案或沿关系链批量请求。
验收使用真实 family-entry 宿主、case-history 组件与实际 Transport 消费正式 e607 严格同案桥：仅给全新子进程合成 baseUrl/loginCode，它自己重新登录，真实页面从列表认出 B、查找、实际呈现所查 A 的可操作关联；返回该组件实际呈现/可选值而非直接截获响应。服务端核实际请求/身份/同案及零写，另验证个人即便同家双案可读但非原发起人仍不可得。单测验证选错、late、故障、权限及详情再核。仅隔离，不是真机。

## T115 · 原历史详情主动读取已核证本人执行反馈

本次只允许原 FE014 既属 apps/miniprogram/pages/case-history/{index.ts,index.wxml,reader.ts} 与 tests/case-history/history.test.mjs；保留 015/018 共同归属、不申请新 owner、不动共享 transport 或生成、后端、当前 active feedback 页、权限、专业决策、其它历史读取或其它 PR。原历史 ADMISSION 单组追加 T115 及已有 GET /api/v1/cases/{id}/tasks，GET /api/v1/cases/{id}/reviews 已在组内；原路径和其它 operation 不改。真实旧案明确点读才执行，以独立 request owner 生命周期保护原 detail/同一会话；立即清前一结果，退出/换页/换案/重新配置/隐藏/涉及原详情的其它操作均取消或清读结果。

readScopedCases 与 readExactCase 复用真实 Account/成年 Person/Family/Case 授权，核当前所选 CLOSED 版本，不把新当前案作为替代。只从无 plan id 的 VOLUNTARY_PAUSE AVAILABLE（实际 target=null, history 非空）取得 locator。逐 pause/resume 验实际 actor、caseId、plan.id/version/contentHash、已知版本不可超过闭案版本、同组 review 及顺序；再真 GET tasks 显式 exact plan id 不加 view；响应 exact plan、所有 items owner 当前 Person、所有 checkins 同案/plan/本人/真实关联 task（合法 null 可记录，非空关联必须来自实际返回 items），拒重复记录 ID 与不符。只投影执行状态标签、原 UTC 时间和原反馈数组，无内部 IDs 或额外资料。读取后按原读层重新核本人/家庭/可见列表/所选原案版本，并按同一 locator 重查当前 VOLUNTARY_PAUSE 授权及精确 plan 与历史事实，避免 locator 变化采用旧文本。空数据不称全部未记录。任一步明确当前401经原宿主失效回调一次、不让晚到影响新会话；404/403/409/未知或不匹配非退出，网络/服务故障可重新读取。WXML 只原 CLOSED 原detail提供只读点开与收起、当前 scope 不明及 readOnly 不自动提升。真实旧红→新绿：实际普通 family-entry 组件登录后只从授权列表找 CLOSED，主动选案、点开本人反馈；实际隔离 PG fixture 的外部 consumer 不注入 Case/Plan ID/旧 token，用原暂停/本人退出/新登录脚本运行成品 native 组件真实传输，服务端独立确认原反馈、GET 顺序、零业务写与权限变化/no locator无披露；不重跑已有后端2/2作新前端证据。独立 A1 签发后实施，独立 A2 通过再正式 PR；按实际正确 GOV_BASE 和 planDigest 绑定、生成 CI 不绕行。

## T116 · 私有可组合的新窄 locator 消费

本任务独立从已实际跨端审过的 T115 私有 4e513dba32e52b3c2b248135b0102214204133eb/tree9923767c9c23cd501fc717e7b8b8fd3ea1d112ed 保全并承接，不重做原成功的暂停历史路径或文案。当前正式 FE b393912447e56b7cf1af58a4c8cc0dc34b332d0b 不含该私有 T115，本规划仅为独立私有冻结；T115 正式验收和共享新 pin 合后按真实新父等价重签，不冒正式。实施限 2 个既属路径 apps/miniprogram/pages/case-history/reader.ts 与 tests/case-history/history.test.mjs，不改 index.ts/WXML（原动作已足以显示同一种旧反馈），不改现有归属、共享、当前计划、生成、后端任何代码。已有 ADMISSION 的 GET tasks / reviews / scoped identity 等操作保持，仅原 FE014 同组追加 T116。

FE001 唯一共享 writer 必须先提供可独立复验的合法私有 overlay，源为 BE reviewed d36a02dc92020cbe5f3f16bd70da6c7982616bd4/treee6f03cb3bdfcb95bd5951eeff85e28fba2832495 实际生成 JSON/d.ts 及严格选择器传输/类型：只在新 selector 明示时识别新响应，既有精确/Current 两种返回形状和类型不被新 union 污染；严禁 PlanID+view/错selector/额外字段，不把引用响应转成 collection，不补 ETag。消费者不得手刻生成类型、裸 fetch、改变 decoder 或偷偷用 cast 绕权。独立 A1 前不得改业务；无真实合法 overlay 只准备计划/外部 fixture。正式同步依 BE 实际 accepted 和最新真实源，不将私有文件当已发布。

真实家端调用路径沿 T115 readOwnHistoricalFeedback；保留原回调、生命周期和原匹配 CLOSED pause 的正向/拒绝逻辑。在 first 已成功且明确 VOLUNTARY_PAUSE UNAVAILABLE 时进入新逻辑，不在404/401/未知 response/异常 AVAILABLE/当前可动作时兜底。新 GET tasks query 只有 OWN_CLOSED_EXECUTION_REFERENCE；真正 200 AVAILABLE 才采用其唯一 PlanID。继承 exact collection 判别后精确核所选Case、PlanID、所有 items/record owner、真实 task linkage、时间与不重复 IDs。后续重核成年人/账号/Person/家庭/可见原 CLOSED 同版本、再次调用完全同 query 的新 locator，只有同一 ID 仍 AVAILABLE 才把原 feedback 状态/UTC/原文投影到原 read-only UI。UNAVAILABLE、源变化、当前未知与授权拒绝都不披露、不查其它 plan、不称无历史；服务失败可主动重新核对。401由现有 owner/signal/binding guard 负责，旧请求不能影响新会话。保持所有原业务无新增写入。

证据：复用已审真 BE 普通角色 PG18.6/TCP 9/9 和窄权限修的联合 A2（不重跑原暂停的全部证据）。独立实际同案无暂停正常家长关闭真实已确认原 Plan、POST logout 后旧token401，新原本人 login child仅 baseUrl/code，从正常原历史页自己发现 CLOSED；原 T115旧UI对确无暂停的真任务只UNAVAILABLE，绝不能冒当前无资料。将该已存在真实用户路径以新已审 selector 恢复原真实反馈/UTC，并在真实撤权后二次冷登与同家庭非本人被拒绝时不露。追加旧红→新绿，以及最小三 selector 隔离、错误/迟到/locator变化/失权，真实服务器独立记录 actual API 只读、真实静态页面可见文本、原关系、零业务写，不将回包或参考脚本当实际页面。新独审A2先精确源，正式组合以真实新父重绑；原 T115 source bytes/true evidences完整保全，无广泛复测。

## T115/T116 · 同属 FE014 的已审差量共同采用（本稿未签）

该阶段只将已经分别独立 A1 和真产品 A2 的两项实际差量合并为一次 FE014 五件计划、新正式父一次独立 A1 和一次独立有限最终 delta A2。两任务在此五件中均为未完成，只有正式共同计划受理、真实可用共享 pin 且按实际当前父的已审源采用后才允许同时打勾。保留原 T115/T116 独立签审真实原件和原 T001–T114 正式工件，不把私有获准等同正式完成。本次五件没有产品源、共享源、生成或新 owner。

产品采用仅四个既有实际字节：T115 的 index.ts/index.wxml/reader.ts 与 history.test.mjs；T116 叠加的 reader.ts/history.test.mjs 是同一两个路径的已独审有限增量，不重写原 T115 成功逻辑或另外复制页面。两任务 VERIFY 保持现有共享根测试，正式 task evidence 分别映射 T115 四路径、T116 两路径，原共属 015/018 与所有其他 owner/operation 不动；联合路径集合实际只有四条，原 ADMISSION 同组保留 T115/T116、GET tasks/reviews 与既有精确 read scopes，无新权限或共享写。原主持家端入口/生命周期、安全和其它任务原合同保持。正式证据 base 仅为实际共同 A1 计划已合且自身六CI通过的当前父，不能提前用私有 eaa 或 c7df 代替未来父；原两个私有签审与真联验持续保留且可独立复原，不能由本稿冒签。先确认实际最末 BE 正式 accepted 的对应新 reference/exact scope 和实际最新 FE001 同源新 pin/strict三选择器 accepted，再对真实最新父复核实际差量、签其共同五件，非受影响原真实验证不重复。若新实际父出现同源 hunk、权限/wire/fixture行为或所有权变化，STOP 明确差量并只补必要受影响核验，不能沿用未知事实。

## T117 · 原历史详情内按权查看本人已完成 CONTINUE 回顾

本次严格四个既有 FE014 文件 apps/miniprogram/pages/case-history/{index.ts,index.wxml,reader.ts}、tests/case-history/history.test.mjs（保留 015/018 共同归属与全部旧用例），同一原历史 ADMISSION 仅新增 T117；现有六种所需 GET 已登记，无新 operation/owner/权限、无共享 transport、生成、后端、当前计划、临床或新增页面修改。T115/T116 已正式交付，其旧真实原反馈不能消失；本动作独立 owner 与原同行为隔离，打开另一操作、切案、退出、重新配置和清理时撤销旧读。

复用原 readScopedCases/readExactCase/captureAudience，严格核本人有效 Account、成年非minorMode Person、同家庭、明选同一 CLOSED/phase/version。复用已存在的 strict 三参 transport；无 plan ID 的 VOLUNTARY_PAUSE 仅真实合法200 UNAVAILABLE 走 OWN_CLOSED_EXECUTION_REFERENCE，真 AVAILABLE 方得到唯一 plan ID；拒绝、故障、错形、暂停可定位等都不能改走未批准范围。不向未定位的 FULL_HISTORY 发请求，不信旧缓存或 Case 详情外 ID。定位后发 case exact GET /reviews?planVersionId=<same>&view=FULL_HISTORY；外层 plan 必须匹配。依据当前生成判别 full rows 与 thin 过期特殊行，任何需要采用的 CONTINUE v2 必须有且仅有匹配的原 OPEN v1，核两版 id、同原 Case/Plan/owner/reviewerSource、planSnapshot确认属本人、原 Goal/Formulation 绑定一致、原 Case 版不超已选原案，时间为原 UTC 且顺序合理；仅采用明确真实完成版、不把开放、其他动作或状态薄行当 CONTINUE，不对未展示记录作否定结论。保守不披露不一致或歧义。完成理由来自本次合法 exact 200 的非空 completionBasis，仅显示 rationale，合法 null 不自行补原因；绝不保存原 collection 或展示来源内部标识/Plan内容。采用前重新核本人/家庭/选案与同一 locator，必要以再次 exact 成功的现披露值为准，最终采用仍须同一组件 owner/context/case。任何步骤明确本次401按已用宿主回调一次、不把旧会话401当新会话；其他拒绝和暂态保中性可重读、不泄露旧结果。

真实旧红对照已完成：在实际 accepted FE484a8e 与 BE345ffd 的普通 PG18.6/pgvector/TCP 隔离环境，由原业务 fixture 真实完成 CONTINUE、本人 USER_WITHDREW、logout/旧401、从真实原生宿主重新登录只给 loopback+合成code，旧已结束原案详情可达但无 Review 入口；同一新本人服务端真实窄 locator AVAILABLE、exact FULL_HISTORY 200 原 OPEN+v2 和原理由/UTC全等，业务快照不变。新实施须以实际组件主动查看按钮与真同案子进程（不注入 Case/Plan/Review ID）恢复同一真实当前仍可见历史，并在真实原依赖 Consent 撤回后的新登录无旧文字；父服务独立核真实 GET 和实际源记录、流程序列与零业务写。另有限定向覆盖 null reason、歧义、wrong actor/case/plan/pair、401与晚到、退出/切案、新路不改旧反馈。不重跑原两整套 FE 014/其他 PG；只在本次实际定向和正式门禁内验收，不宣称真机/生产/其他回顾。独立 A1 before product，独立 A2 与真实当前父绑定后再按唯一正式窗口/合前合后6。

## T118 · 唯一普通切主前置知情说明

实施限原既属 apps/miniprogram/pages/case-history/index.wxml 与 tests/case-history/history.test.mjs 两文件，保015/018共属、原页面层级、两案版本与现有原 reason/explicit confirm/授权、安全、幂等、正常或失败回执、返回链。原同组 ADMISSION 仅新增 T118，不增加路径/操作/所有权。无新增读取、写入、权限、提醒发送、数据/后端/共享修改。原T117独立已审源不混，本轮仅私有未签；待其正式及当前实际共用pin接受后才按真实同源父续签。

原确认区（view.kind=confirm-switch、显式按钮之前）用简短通用文字告知：切换成功，原问题待办及原有状态、已经记录的执行保留，但不再沿原主线继续普通执行，不等于逐项改成暂停/完成/删除；原尚未结算的普通回访安排取消（仅既有合同的系统内普通调度，不声明所有外部提醒已停）；切回不会自动恢复旧安排，后续继续按届时实际资格。原所选问题状态阶段不变。不给逐项清单、时间、未知资格或新候选猜测，不把取消当外部消息收回，不在其他页冒充任务处理。文字可结合原页简化而上述事实不可缺。只修冻结要求的已证说明，不是视觉改造。

实际原接口前后行为由既有 Phase4 P4-SW-01/03、007 FR-019和原真证继承。本次已经完成一次真实原产品普通路径对照：accepted BE345ffd真实普通PG18.6/TCP，从已确认合成主线、真实执行记录、另案、新登录原 native 家庭宿主选择候选，实际原确认页原文及缺回切说明；既有原按钮两次切主真实200 A→B→A，原任务/计划/干预/记录完全相同，原普通Schedule/job取消且回切保持取消。故真实规则已具备，不再跑原BE全部测试。独立 A1 后产品实施时，仅原 WXML 文案定向真实同一前置区域与既有 history 正常切换测试核：确认前可见准确新说明且原未知句不再遮蔽通用规则，零新增 GET/POST，原显式确认、同案两版本、安全不绕、同一原行为保持。已有后端真实联验与本次原正常实际流程证据保全，因纯文字不重做已证后端全套。实施后独立 A2，正式当前父/当前共享真实pin、六CI及唯一窗均另证。


## T120 · M1 旧合同兼容：原闭案本人执行历史的只读标签

只在 ownFeedbackLabels 精确键域 OwnFeedbackReport['executionState'] | 'DECLINED' 的有限 Record 预留中文标签。维持原两条已授权定位路径、采用前资格复读、同案/本人/版本与迟到清旧。共属 history.test.mjs 本次限原本人反馈，保留015全部测试及断言。禁止新增查询、外露内部字段、推断身份、输入、提交或改变来源关系。

实施唯一路径：`apps/miniprogram/pages/case-history/reader.ts`、`tests/case-history/history.test.mjs`；旧 ADMISSION 路径集合、operations 和 gaps 不变，不因此授予其他路径或操作。用真实原 transport/原历史宿主维持两路合法定位，核本人旧五态正确只读，失权或无 locator 无旧文字、GET-only。仅对 ownFeedbackLabels 中第六键精确中文字面作静态断言；当前 pin 未准数据必须由原严格 decoder 拒绝、不可见，不当成已获得拒答记录或未来行为承诺。

验收环境为原锁定依赖 Node 26.13.0 / Bun 1.4.4、合成数据与真实小程序宿主/transport；按原路径先核旧行为，针对新增条件作红绿或保留旧行为证据（不伪造旧失败），运行全仓 typecheck 与目标 Vitest 文件。私有前向试编仅诊断，独立于正式旧 pin 的测试。上游引用、基线、权属、生成差异或需扩大路径时停；不改权限、同步或治理，不在本项实现时改规划。无需另行视觉改版；真机、生产和新接口端到端不在本项验收。

旧 pin 第六值的拒绝仅在准确旧 pin 上留独立观测证据；勿写成不分合同版本的永久测试，或假称未来正式同步后仍应被拒。产品审批不等于原服务已可返回该值。
