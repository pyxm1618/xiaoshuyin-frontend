# FE-014 个案历史与已结案后的关联新一轮

**Slice**: FE-014
**Kind**: BUSINESS
**Business Semantics**: CHANGED

历史读层两项原工件及独立 A1 `a349a7c`、技术独审 `e4c90a6` 保留各自原提交。沿用 T001/T002 历史和 T103 关联新一轮。现补 T104 自行回访读和 T105 本人结案。

## Scope

- 普通登录会话可在「我的」主动查看已约自行回访。在没有本地计划回执时，按服务端本案最小投影显示已约时间、取消或当前无法核实。采用结果前再核本人、当前家庭、唯一当前案及准确版本。换人、换案、HOLD、结案和迟到时清除已失效内容。原准确版回返仍凭当前可用回执。

- 从本人计划查服务端已有的自行回访安排，准确到 Case、PlanVersion 与内容哈希。按事实分未到、已到、取消与空。到时用户可以主动回到准确仍可读的 Plan，失权和版变回到原进展。
- 当前普通家长能辨认同家唯一 OPEN 主案时，先读案作核对，另一步明确结束本案，经已发布 `USER_WITHDREW` 写并独立复核关闭历史。无成功回执而独立回读已关闭时，只报告读到的关闭事实。

- 获准成人从「我的 → 过往问题」读取本次会话获准的关闭案及其他非主案，选择记录后读当前准确详情。保留原状态、阶段、建立时间、更新时间及版本，空结果与失权或失败各有真实结果。变更家庭、主体或会话后撤下旧结果。
- 普通家长从可辨的已结束案件明确打开「开新一轮」，核实同一家庭的本人授权、源案关闭状态及准确版本，再提交 createCaseRecurrence。取消不写。再次确认后可用同一意图、请求体和键核对尚未知的提交。已取得 201 时重查新案当前状态。收到 409 或源案不符时重新核对并等待明确操作。
- 新案若当前为主案，可回原「进展」写本轮首述。当前为候选时可进入该新案历史详情，仍由既有两案准确版本、同家管理权限及本人显式切主判断是否可进入主案。新案状态以重新读取为准，已有旧案和既有活动主案保留服务端事实。

- 同一成人以有效普通会话重新登录后，从「我的 → 过往问题」明确选择仍可读的原已关闭案，按需取得本人主动结束的正式记录，只显示原案的退出事实及原 UTC 毫秒时间。

## Non-goals

#414 起评选人、维持方案、独立修改回访安排、提醒许可与发送或送达、跨周期历史明细继续沿各自批准范围。新一轮按自己的首述、用途及评估前提办理。

## Upstream Traceability

[AUTH:V1-PRODUCT] U17
[AUTH:V1-PRODUCT] V1-C15
[AUTH:V1-TECHNICAL] 28.11 U01—U20 页面 / 任务验收合同

[AUTH:V1-PRODUCT] U16
[AUTH:V1-PRODUCT] U20
[AUTH:V1-PRODUCT] V1-C14
[AUTH:V1-PRODUCT] V1-C20
[AUTH:V1-PRODUCT] V1-C21
[AUTH:V1-PRODUCT] V1-C28
[AUTH:V1-TECHNICAL] Phase 5：长期资料、安全运营与权利
[AUTH:FE-IA] 13. Historical Case / Recurrence

## Business Semantics Assessment

本人主动结束使用 Closure 的 USER_WITHDREW，保全历史，复发依自己已有路径。自行回访记录、时间与点击回到同版计划来自服务的授权读。提醒提供方与投递事实独立。

历史读取和从已结束记录发起新一轮是不同用户操作。服务端负责受众、源案及新案、同家并发下的唯一主线、写入和历史保全。已经复用的切主组件仍使用自己已发布命令和明确确认，不从创建回执推断当前主案。

## Backend and Contract Dependencies

后端 [#418](https://github.com/pyxm1618/xiaoshuyin/pull/418) 已正式合入 `9c467d68a0ae41eaa5b804b4af7e8b54624c9666`。按后端 Main `0936da22c0b6a08b42bef76d7ac9b20ae168c1b3` 的 `GET /api/v1/cases/{id}/followups?view=CURRENT_CONFIRMED_RETURN` 正式合同实施。用准确 PlanVersion 回访历史的既有读取继续适用。

当前公共技术父 `362a42de4eda2fc16d920c867b27ad75c0332f04` 已同步后端 `af60173aefcf3540dc4f3cf3181c141ac80b74c9`。历史版本保留原证据。 [当前正式生成合同](https://github.com/pyxm1618/xiaoshuyin/blob/af60173aefcf3540dc4f3cf3181c141ac80b74c9/packages/generated/openapi.json)

前端正式同步父 `01989610893a953884bb112c9c6f8300b4a92119` 对应后端主线 `af60173aefcf3540dc4f3cf3181c141ac80b74c9`。OpenAPI JSON 与生成声明 blob 分别为 `799f8bf9a63a3556fc2cc3bcf08d76845afb344b`、`f35813e7a50fc61d78254dec87754a625f2f36c1`。 [生成合同](https://github.com/pyxm1618/xiaoshuyin/blob/af60173aefcf3540dc4f3cf3181c141ac80b74c9/packages/generated/openapi.json)

[CONTRACT] GET /api/v1/me
[CONTRACT] GET /api/v1/families/current
[CONTRACT] GET /api/v1/cases
[CONTRACT] GET /api/v1/cases/{id}
[CONTRACT] POST /api/v1/cases/{id}/recurrences
[CONTRACT] POST /api/v1/cases/{id}/switch-primary
[CONTRACT] GET /api/v1/plans/{id}
[CONTRACT] GET /api/v1/cases/{id}/followups
[CONTRACT] GET /api/v1/cases/{id}/reviews
[CONTRACT] GET /api/v1/cases/{id}/return-summary
[CONTRACT] POST /api/v1/cases/{id}/close

#411 的 [复发合同](https://github.com/pyxm1618/xiaoshuyin/blob/5eb7c00eacd5a48bea148bab38d31c4025956317/specs/037-case-recurrence/contracts/case-recurrence-api.openapi.yaml) 在当前同步源仍可用。普通列表、详情分别授权，Case DTO 无家属身份。切主是历史组件既有运行依赖，保留其独立手势和鉴权，使用现有共享的原进展回返。

已有自行回访由服务端 `listCaregiverPlanFollowups` 提供。本人主动结案沿发布的 #406 命令。 [回访读取](https://github.com/pyxm1618/xiaoshuyin/blob/af60173aefcf3540dc4f3cf3181c141ac80b74c9/apps/server/api/src/routes/caregiver-action-plan.ts#L198-L215) · [正式 #406](https://github.com/pyxm1618/xiaoshuyin/pull/406)


## #435 本人结案历史

后端 [#435](https://github.com/pyxm1618/xiaoshuyin/pull/435) 正式 Main `9cd65106f125e95b081b9b862bfda322554d9b25` 发布 [冻结规格](https://github.com/pyxm1618/xiaoshuyin/blob/9cd65106f125e95b081b9b862bfda322554d9b25/specs/036-caregiver-case-closure/spec-withdrawal-history.md)；规格 Git blob `b4063701a56b73bad7bda4f60050f3ffcc745108`，规划经 [#431](https://github.com/pyxm1618/xiaoshuyin/pull/431) 生效。服务核实当下成人管理资格、精确 Account／Person、原案及同一关闭版本的真实本人 USER_WITHDREW。仅对获准详情叠加已披露的本人退出和原时间，不依据案更新时间、普通 CLOSED 状态、历史本机回执或新案推断。404 仅隐藏退出投影，401 清失效会话及旧数据，故障可主动只读重试；换主体、换案、取消及晚到作废。旧案历史与关联新一轮各沿原权限与事实。

[CONTRACT] GET /api/v1/cases/{id}/closure
[CONTRACT] GET /api/v1/consents
[CONTRACT] POST /api/v1/consents/{id}/revoke

## Acceptance Scenarios

| 场景 | 可观察结果 |
| --- | --- |
| 已有 R1/R2 | 支持已关闭与其他非主案的真实列表和准确详情。错案、失权、换家、空集合、迟到响应分别验收，读取零写。 |
| 本人另开一轮 | 打开真实关闭案、明确确认才写。分别读回主案与待选新案，两种情况保留源案。取消、错版、失权、只读和无法辨认不提交。 |
| 未知与回返 | 不明结果只允许原意图显式同键查回。已持合格 201 时继续只读，读取当下状态后返本案或新案。历史切主按独立确认和真实版本。 |
| 自行回访安排 | 读准确 Plan 版本上已安排、到期或取消记录。明确点击回当版，版变或失权清理。 |
| 主动结束当前问题 | 按真实同案可辨资料先核对，再确认。Safety 或版本变化时停步。历史读回与当次写入归因独立。 |
| 重新登录后看回访 | 指定当前案的本人明确点击后只读。按服务时区显示时间，运行端不支持时标 UTC。取消与不可核实分别说明。仅有最小投影时不呈现计划链接。 |

| 重登核本人主动结案 | 普通获准本人选择原已结束案，精确核 Case ID、USER_WITHDREW 与原 UTC 毫秒时间；无披露时保留独立获准原详情，已失效会话清屏；读失败可重试；切换后拒收晚到，整个核对零业务写入。 |

## Acceptance Evidence

复用原生源码与测试来源 `53d76f2a3cb0bc5acb9a6b737d19325f45de0af7`。按原路径重跑，并核对合法普通入口与有意动作、版本变化、拒绝及撤场。待独立 Audit 1 与候选交付核验。

原生和应用证据按各自真实候选与开发环境使用。现冻结提交不包含业务实现。详见 [Analyze](analyze.md)。

## #425

「我的 → 回访与提醒」保留原已约回访。仅当正式按需响应给同版 SCHEDULED、同一精确时点和时区、Plan ID 与同次 ETag 时提供回原复盘。091 旧未结算占位无开启目标，仍显示获准原约期；UNAVAILABLE 不披露具体原因。取消沿原时间，确认失权或换版时清旧显示，仅资格核实失败且原时间仍合法时给重试。 [正式规格](https://github.com/pyxm1618/xiaoshuyin/blob/f0b21072a33db21baa50d35cdd034a1c9d20dd04/specs/phase4-caregiver-action-plan/spec-confirmed-return-review-entry.md)

## T109 重登后查看本案本人首答的模型用途决定

从「我的 → 过往问题」可单独查看当前问题的本人模型用途决定，历史为空也能进入。仅当前唯一可见且开放的主案提供此按钮，不开放当前案的历史详情、切换、复发或其他操作。非主案与已结束案仍从原问题记录进入。同一入口不要求重答、仍处于评估、持有消息或旧决定回执。

家长主动查看后，按原题意、决定时间、决定事实、版本与告知版本逐条辨认，可查看每条对应的原告知、返回比较或退出，不默认选最新项。本人明选并精读后，仅在服务确认可撤回时另行明确确认。许可记录不证明曾调用模型、已处理或当前有效。历史查看不改变首答或其他用途，不授予新许可。

## T110 正常版本暂停本人模型用途

过往问题中的唯一开放主案、其他案和已结案详情均不提供 A2001 本人模型用途入口，不读写该用途，不显示已授权。此限制优先于 T109 的正常页面挂载要求。未开放不表示本人拒绝、已撤回或记录被删除。保留原决定及隔离演练中的本人查询、精读和明确撤回。不得自动转授、启动模型或外发。普通答题、监护、补评及其他资料权利保持原状。

## T111 自行回访的原页重试与提醒说明

普通家长重新登录后，若「我的 → 回访与提醒」按当前问题读取回访安排遇到技术失败，可在原页明确重试。只重读当前获准安排，继续按本人、当前案和版本核对，结果未知时不显示旧时间或旧回顾入口。安排仍有效时说明需要自行返回，当前页面无法确认是否有提醒；取消时不再提示按原时间返回。保留原有回顾资格重读、计划版本记录及导出。此项不申请提醒权限，不发送通知，不增加业务写入。

## T112 · 重登后查看所选已结束案的主要问题（U16）
普通成人家长从「我的 → 过往问题」选择一条已结束记录，在原详情内读到经服务端核准的本案主要问题。另有在办新案时仍取所选原案，不按列表位置或缓存猜测，不创建新案/表述/申请，也不把主动退出说成已改善。复用原 Page、Reader 和会话，不另设历史渲染器。历史列表不批量调此接口，不将另一家庭、当前新案、名单以外的案或只读专项当本次入口。
[CONTRACT] GET /api/v1/cases/{id}/problem-formulations/current

唯一读取为所选已核 CLOSED 案的上述 GET，显式 view=HISTORICAL_PRIMARY。当前获准 DIRECT 仅指有精确证据的原版确定性文字，保持原字符串，在既有原案详情内用「这份记录中的主要问题」显示；不标“家长写”“AI写”或临床结论，不显示其他表述或版本。HIDDEN 只是一种不披露的投影：不出现原文、原因、占位或可推断有记录的提示。服务没有提供可展示的 AI 来源，故未知、未证明或形状不合的回应不能被补标签后展示。默认 current 接口及 FE-005 当前理解确认保持原行为。

每次重新进入、换选或重读都撤掉旧文字，重新按现有读层核同一会话/家庭/选中原案和 Case 版本。本人会话失效 401 沿已有退出回调清空；过时 401 不得退出新的会话。404、权限变化和 409 不显示此投影；失败不伪装“没有问题”，可重新进入或主动重查已选记录，无自动重试。换人、换案、取消、页面隐藏及迟到响应不能恢复旧文。不给页面加跨会话缓存、正文日志或写入。

## T113 · 重登后找回恢复计划时约定的自行回访（U17）
普通成人家长从「我的 → 回访与提醒」打开本人当前问题，不掌握旧 Plan ID、时间或上次的回执，也能看见暂停后明确恢复同一照护计划时约好的时间和原时区。仅用现势的恢复投影 SCHEDULED；在原时区显示日期时刻并保留已有 UTC 显示回退。明确这是自行回访，不推断通知已开、已送达或回访已完成。
已有 CONTINUE 行为优先；已有 SCHEDULED 或 CANCELLED 直接按原合同显示。只有此视图合法 UNAVAILABLE，再查询同案 CURRENT_RESUMED_RETURN，不把失败、拒绝或结构异常当无安排。两者都不可披露就不显示时间，不说已经取消。恢复安排不是 CONTINUE 复盘入口或可导出资格；不产生任何写入。

[CONTRACT] GET /api/v1/cases/{id}/recurrences

## T114 · 冷登录后在当前或已选问题中找回直接上一轮（U20）
发起新一轮的成年家长在「我的 → 过往问题」无需旧 ID 或上次开案收据，可为唯一当前问题（由真实可见列表确定）或明选的一条既有其他/已结束记录查找直接上一轮。查找是一次只读操作，不预告一定有关系；只有服务端返回获准的真实关联，才显示可点击的上一轮记录。点击沿原独立授权详情进入旧案，不展示 UUID 或用时间猜关系。没有可披露的记录不提供详情入口、不推断原因；真正读取失败可以重试。既有开新一轮操作、原案不可变、独立权限全部保留。

## T115 · 已结束原案中可核对的本人执行反馈

依据 V1 产品 §17/§17.1、U16、V1-C14，普通已登录成年家长从「我的 → 过往问题」明确打开当前授权的 CLOSED 原案，再主动点「查看本人曾记录的执行反馈」。不对列表批量查询，不以旧案本身推定可读反馈，不依赖旧会话 Plan ID。仅覆盖服务端当前确证本人、原案、精确计划且有真实暂停历史这一已发布可定位子集；一般无暂停定位的历史仍缺合同，此增量不表示一般历史已完。

[CONTRACT] GET /api/v1/cases/{id}/reviews
[CONTRACT] GET /api/v1/cases/{id}/tasks

显式 GET VOLUNTARY_PAUSE 无 planVersionId 查可定位之同案本人真实暂停记录；AVAILABLE、target=null、非空本人同案同一精确 plan 的真实历史，才取得该 plan ID 再精确 GET tasks?planVersionId=该ID（不取 current view、不猜、不搜索）。采用反馈前重新核本人、家庭、所选原案 CLOSED 与版本/源、实际授权读结果，检查响应 plan、所有记录 Case/Plan/本人和 task linkage。只显示本人原始执行状态、记录时间（明确 UTC）、原 barriers/observedChanges/newConcerns 内容；状态是本人当时记录，不是今日效果或临床结论。仅展示必要文本，不展示内部 IDs、sourceRefs、任务动作或方案正文。不采用其他人、其他案、其他版或有目标可执行的回包、不提供写入、恢复或确认页面。无 locator、去授权、不符或未确证原记录时通用「暂时无法核对此案的本人执行反馈」，不是“没有反馈”。服务暂态可主动重新读取；明确当前401走已有宿主失效出口，旧请求401不能清新会话。切案/换人/退出/晚到清空。原 U16/T108/T112/T114 独立路径不变。

## T116 · 未暂停已结束原案的本人唯一已确认历史执行

V1 产品 §17/§17.1、U16、V1-X07 明确多年历史的本人按权找回；原 T007 精确历史不等于知道旧 PlanID。沿原 T115 的普通「我的 → 过往问题 → 明选已结束原案 → 查看本人曾记录的执行反馈」，现在只补未取得真实暂停史 locator 的正常同一原家长自行退出的闭案，且服务端可确认原案恰有一份本人的真实已确认方案。原有暂停史真实可读、当前 active、其它家庭/人/案、所有旧历史操作与显示语义不变。此不是所有闭案/历版方案列表，不能从时间、当前案、旧缓存或本机手头 Plan ID 推断版本。归档历史不是今天的效果、不是写入或恢复许可。

[CONTRACT] GET /api/v1/cases/{id}/tasks

只有原 T115 明确成功返回 200、view=VOLUNTARY_PAUSE、state=UNAVAILABLE（不是错误、拒绝、错形或失效），才能调用新的明示只读 selector OWN_CLOSED_EXECUTION_REFERENCE。其 AVAILABLE 仅给合法原 PlanID；UNAVAILABLE 无识别字段，不能等同没有反馈。随后实际独立 existing exact GET tasks?planVersionId=该ID，校验本人、原案、版与任务/反馈身份。采用文本前再独立核 scope/CLOSED/version/新 locator 同 ID；换人/案/过期/撤权/冲突/失败/迟到不留原文。新 selector 独立服务端查本人原退出、唯一客观真实确认和现势权限，不借旧 receipt。原状态/UTC原记录/反馈正文沿已验证 T115 UI，不引入方案明细、内部ID、他人信息、写入或恢复/临床判断。与后端已狭义补齐 CLOSED exact 撤权防漏共同验收。当前401用既有宿主出口一次，旧401不能清新会话。全程只读，未批准真实设备/生产。

## T117 · 已结束原案的本人已完成回顾记录

依据 V1 产品 §17、§17.1、U16 与 V1-X07（原 Review 而非摘要），普通成年家长重新登录后，从「我的 → 过往问题 → 明选已结束原案」主动查看本人已完成的原回顾。只覆盖已发布原权限明确定位、本人原主动退出的唯一原确认计划、正常 CONTINUE 回顾完成的历史子集（不宣称全部历版、其他回顾动作或维护已可找回）。同一原案中多次可靠的已完成 CONTINUE 可各自只读显示；未完成 OPEN 不称已经完成。已有 T115/T116 执行反馈及所有 current review 保留。

[CONTRACT] GET /api/v1/cases/{id}/reviews
[CONTRACT] GET /api/v1/cases/{id}/tasks

只在原 VOLUNTARY_PAUSE 得到合法 200 UNAVAILABLE 时，使用已发布 OWN_CLOSED_EXECUTION_REFERENCE 的明确 AVAILABLE 获取唯一原 Plan ID，现有 exact FULL_HISTORY 显式同一 Plan；不猜版、不得使用未定位的 FULL_HISTORY、不沿他人或当前新案。服务端原方案/来源授权独立有效。仅在同案、原本人、确切版、合法 OPEN 与 COMPLETED version-2 对应且当时动作 CONTINUE 时显示原完成时点（UTC）、当时记录的“继续这版计划”、当前仍获披露的原 completionBasis.rationale 原文；若合法投影 reason 为 null 则不显示原理由、不复原。标明是当时完成的回顾，不是当前状态、今天效果或临床判断。不得显示内部标识、完整快照、其他家庭、其他人的正文、可执行操作、恢复入口、自动化建议或发送提醒。

无合格 locator、无法核实、合法拒绝、来源变化或歧义时不披露，不声称没有历史。当前401沿原宿主失效出口，旧请求401不清除新会话。主动开/重读需先清旧值且核当前成年本人/家庭/授权选中 CLOSED 版本，换页/切案/换人/取消/隐藏时立即清除并拒迟到。整个普通查看是只读，不改任何历史/专业内容。

## T118 · 切换主要问题确认前说明旧待办和普通回访安排

[AUTH:V1-PRODUCT] V1-C01

依据 V1 产品 §2.1 第3条，一家庭只推进一条普通主线。原成年有权家长在「我的 → 过往问题 → 既有可辨待选案 → 设为主要问题」确认前，除原两案辨认、理由与确认外，须明确说明切换成功后的已证通用处理。不是逐项读取待办列表或许诺任一具体任务资格。旧 Phase4 P4-SW-03 已正式明确原 Plan/Intervention/Task lifecycle 和 review_state 不因切换改变；原记录保留，旧案不再作为普通执行主线，不能把它说成逐条暂停、完成、删除或自动复活。已核普通未结回访安排及其仍可取消的对应系统任务取消，切回不自动恢复原安排；之后能否继续仍按届时实际资格，不推断所有外部提醒已停止或发送。所选案保持原状态、阶段。仅前置知情说明，不变更原权限、安全阻断、原因字段、提交、读回、失败或后续业务操作。不请求逐项或第三人数据，不加接口、提醒发送等能力。

原真普通切换确认页现有「逐项待办会怎样处理，目前还无法确认」是缺已获准的通用规则，不是需要虚构逐项状态。替换该笼统未知并明确原回访安排不会因切回复活；一旦未知具体个人实际待办，不列清单或声称每项当时资格。
