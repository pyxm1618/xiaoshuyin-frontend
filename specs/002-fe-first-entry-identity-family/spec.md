# FE-002 获准成人登录、当前家庭和退出

**Slice**: FE-002
**Kind**: BUSINESS
**Business Semantics**: CHANGED
**Phase**: Phase 1：Common Core 地基

本轮 Plan AI 1 冻结原 FE-002 的 FR-01～04、AC-01～06 中普通成人登录技术范围。冻结范围覆盖服务说明、明确换票、本人家庭状态和退出。

## Scope

- 打开小程序先显示发布的服务范围、AI 身份与当下开放/一般授权状态。匿名或尚未获准时可以重读和离开。
- 目标 App 内受信的 Account 交接提供者已确认本次可创建或复用普通账号，并提供同一获准 HTTPS 来源时，展示成人主动登录入口。一次点击只取一个新鲜微信 code 并兑换一次。核对服务器签发会话与 `/me` 的当前 Account、Person。专项限权会话只沿其原受众读取，受邀入口沿孩子自己的路径。
- 显示当前获准家庭、明确无当前家庭、暂不能确认。身份、成年状态或家庭变化时依适用结果停在相应状态。可从现有 App 的受信交接恢复已签发普通会话，再复核本人及实际家庭。用户可退出，立即清理本地数据，并逐项呈现服务器确认或暂不能确认的结果。

- 获准的普通成人明确选择建家。核对活跃本人、普通获准来源及服务端明确无当前家庭后，才显示建家入口。已有合规资料须为成人且当前未进入未成年人模式。服务未返回合规资料时，由本人明确声明成年并随首建请求交服务核准。家长明确提交，可选填家庭名称，复核 201 与同账号同家庭的当前读取。在同一已核会话可到「我的」建孩子资料，也可回首页明确开始问题。已存在、读不明、失权、取消及迟到响应保持实际状态。
- 普通当前家庭管理者可以主动新增两种年龄段的孩子。14–17 岁按发布成员请求建最小资料，并可在同一获准流程为刚建档的同一孩子补本人可辨称呼。不满 14 周岁的首次建档先取得准确告知及当前已批准的 Mode A 来源，核对本人、家庭、必要信息和监护声明。家长勾选并明确作出同意后，用服务端返回有效且未绑定孩子的 v1 同意继续明确提交成员。每步重新核对归属、目前要办的事及返回事实。首次同意服务于对应资料处理。
- 沿现有 App、家庭页和真实组件承接首页、进展与我的。使用当前会话、本家和本案的已核状态，清除退出、切换或撤权后的旧内容。保留独立可知的支持事实及 Safety 优先。进入、刷新和返回只读；各业务组件拥有其明确用户操作。 由已获准首页、进展和我的传递到现有子件的读包括本人执行计划和任务、同版自行回访、Scene 和节点、当前问题理解及同案约定版本。

## Non-goals

公开开通、受邀绑定、监护撤回和已有孩子的 Mode B、Case/评估业务、目标微信发行及适用正式视觉分别循各自范围。

## Upstream Traceability

[AUTH:V1-PRODUCT] U01
[AUTH:V1-PRODUCT] V1-C20
[AUTH:V1-PRODUCT] U02
[AUTH:V1-PRODUCT] U03
[AUTH:V1-PRODUCT] V1-C39
[AUTH:V1-PRODUCT] U19
[AUTH:V1-TECHNICAL] Phase 1：Common Core 地基

V1 技术 §28.11 U01、冻结前端信息架构 Pre-Case Entry 及旧 FE-002 `8c6fbc8afbecca7c3802a584ebd8a581bbdf39c3` 的普通登录、回访与失效范围。

## Business Semantics Assessment

入口向家长提供当前开放事实、获准开户或复用、本人家庭状态和退出。正式授权、Account/Person 关联、账户禁用、家庭访问和会话退出由服务器决定。

## Backend and Contract Dependencies

[CONTRACT] POST /api/v1/families
[CONTRACT] GET /api/v1/compliance/notices
[CONTRACT] GET /api/v1/consents
[CONTRACT] POST /api/v1/compliance/guardian-consents/requests
[CONTRACT] POST /api/v1/compliance/guardian-consents
[CONTRACT] POST /api/v1/families/{id}/members
[CONTRACT] PATCH /api/v1/families/{id}/members/{personId}
[CONTRACT] GET /api/v1/compliance/profile
[CONTRACT] GET /api/v1/cases
[CONTRACT] GET /api/v1/cases/{id}
[CONTRACT] GET /api/v1/cases/{id}/return-summary
[CONTRACT] GET /api/v1/cases/{id}/referrals
[CONTRACT] GET /api/v1/plans/{id}
[CONTRACT] GET /api/v1/cases/{id}/tasks
[CONTRACT] GET /api/v1/cases/{id}/followups
[CONTRACT] GET /api/v1/cases/{id}/scene
[CONTRACT] GET /api/v1/cases/{id}/scene/nodes/{nodeCode}
[CONTRACT] GET /api/v1/cases/{id}/problem-formulations/current
[CONTRACT] GET /api/v1/cases/{id}/digital-use/contract/current/versions
[CONTRACT] GET /api/v1/service-entry
[CONTRACT] POST /api/v1/auth/wechat
[CONTRACT] GET /api/v1/me
[CONTRACT] GET /api/v1/families/current
[CONTRACT] POST /api/v1/auth/logout

前端受控父 `f6500cc9489229e0eb95fbdc21cee6f03e9e9c2c`，后端发布源 `6df6aaa0c7cf4de73a21a51e1f2fb219841d8e48`。JSON blob `06d2a48c39c52d7c5363448a4d5b54d8cc565e7f`，TypeScript blob `b10c697392dc6d4bf236b9feba00c28765b4a9e6`。匿名服务合同的开放和一般授权均为 `UNAVAILABLE`。实际普通登录许可来自目标 App 的批准交接。选择服务源、页面参数、邀请材料和公开回包均不给普通开户许可。 [发布合同](https://github.com/pyxm1618/xiaoshuyin/blob/6df6aaa0c7cf4de73a21a51e1f2fb219841d8e48/packages/generated/openapi.json)

公共技术父为 `362a42de4eda2fc16d920c867b27ad75c0332f04`，生成合同锁定已发布 #414。JSON blob `799f8bf9a63a3556fc2cc3bcf08d76845afb344b`，类型 blob `f35813e7a50fc61d78254dec87754a625f2f36c1`。 [正式生成合同](https://github.com/pyxm1618/xiaoshuyin/blob/af60173aefcf3540dc4f3cf3181c141ac80b74c9/packages/generated/openapi.json)

[CONTRACT] GET /api/v1/families/{id}/own-observed-member-names

## Acceptance Scenarios

| 范围 | 实际可观察结果 |
| --- | --- |
| 普通进入 | 匿名能辨认服务范围与 AI 身份，获准来源才出现普通登录。专项、受邀或不匹配源不调用 `wx.login` 或普通兑换。获准点击一次只兑换一个新鲜 code，重复点击无第二次请求。 |
| 家庭状态 | 签发有效、本人一致、当前成年态与 200 家庭吻合后显示已找到。明确 `CURRENT_FAMILY_NOT_FOUND` 可说明目前没有可确认的当前家庭。401／403 或身份失效清屏，歧义、网络与异常体保留未知。身份成功本身不产生建家或建案。 |
| 恢复与退出 | 同源有效会话仅在复核后恢复。换人、会话过期、撤回或退出时清除旧状态。明确退出的 204、401 和结果未知分别呈现。采用响应前校验请求仍有效。 |
| 普通建家 | 普通获准活跃本人、合规成人或首次明确成年自报以及服务端明确无家才可提交。家长明确提交一次，同源读回验证本人、家与创建结果。已存在或状态不明、退出与失败不创建第二家。 |
| 两种年龄段 | 14–17 岁按本人明确输入新增并在适用时为刚建立的同一孩子补称呼。低龄首次建档按准确告知、有效未绑定同意、显式建档依次进行；失效、重复、作用域失配与专项只读沿各自实际状态。 |
| 普通 App 接线 | 已准入组沿现有家庭区显示各自真实入口。支持读取和普通操作分别使用各自结果，切换、撤权、取消与迟到响应时收回相应旧投影。 |

## Acceptance Evidence

技术验证绑定本轮候选和五项操作。原 T007 真机获准范围限原测试者、既有小程序和原隔离部署，后续目标宿主、HTTPS 及微信实际会话按当前范围交接。 [原有限真机记录](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/30#issuecomment-7268599331)

## T107 · U19 转介当前会话失效的 FE002 原宿主接线

仅承接本轮 Owner 已授权的正常 U19 家长支持/转介恢复旅程与已发布合同。父层原真实缺口：正常家长在同一主案合法查看转介，服务端真实注销且本地尚未达到到期时间，组件当前请求实际401后已隐藏旧转介，但普通宿主没有回到原获准重新登录手势。FE016/T103负责原转介实际请求、会话401识别/组件清理与停止意图；FE002/T107只负责已存在的宿主回调接线，不修改 FE016 业务和接口、权限或专业决定。

保留原 family-referrals.configure(transport, context, locator) 三参，现有被授权组件可通过显式独立 bindSessionExpiry 通知原宿主。有效报告必须对应仍在当前视图/Case 代、仍是同一 context 与 runtime handoff 的原组件活动请求；旧 Case、离开当前面板、切换账号/家庭、迟到的旧请求回调不清新会话。宿主复用现有 expireClosureSession 的真实当前 context/entry/host持有项一致性校验与原退出内存行为。仅原已批准普通 session 且有旧 reentryApproval 才恢复原明确登录入口；restricted 或无此批准不可自行创造登录许可；不直接登录，不新增真实请求、权限、缓存或微信接入。403、404、503、网络、取消、UNKNOWN、无资源和 Safety 等非401不得被宿主误当已过期。本地原到期定时器/主动退出完全保持。

重新登录是家长以后明确点击既有登录按钮，经原已获准机制重新定位实际当前本人家庭/主案、手动查看原实际合法转介；不自动恢复旧 Case/referral/联系人/决定/令牌或写操作，不扩普通/受限访问或真实支持资格。不承诺所有转介状态可见或真实联系已发生；以当前授权为准。实际完整用户路径须 FE016 原T103 与本T107 在真实组合后实证；仅宿主配套测试通过不宣称整条U19完成。

## T006 · U03 冷登录本人原观察称呼找回与修改

Owner 2026-12-27 09:50 批准找回并修改自己录入的称呼（Sentinel_a99920c387848191a1a615535d3362b1，原问 Sentinel_54a7daa0d8c4819184975435684129f2）。只在普通成年家庭创建者现仍合法管理原当前家庭时，使用后端证实的同家庭、双本人来源、现仍有效的原 14–17 岁未绑定账号成员 DISPLAY_NAME/GUARDIAN_OBSERVATION。只表示「你记下的称呼」，不是孩子自述或法定姓名；GUARDIAN_OBSERVATION 和家庭管理资格都不证明监护。年龄/来源生效、未绑账号及适用处理权由后端现时核实；UNDER_14 与其他年龄不同门禁不属本批。旧刚建档后原同屏补名独立，不扩或废原路径。

从「我的→家庭资料」独立显式打开「查看我记下的称呼」；原「建立孩子档案」保留为另一个明确动作，从不可核实、当前无可披露结果或错误不自动切换建档/写入/遍历。按服务端真实条目显示称呼与原录入时间，内部 personId/valueId 和游标只作归属/条件引用，不作人名、不暴露家庭名单/总数/绑号/监护/其他资料。多个可披露称呼及时刻相同无法区分，不能自动选择或邀用户按UUID猜；分页尚未核实完整时不提供会误选的编辑。只有返回的合法后继游标才可由本人主动请求下一页；同一轮同账号、人、家、页面请求世代，重复/错游标或异常页面整体失证停，不把 UNAVAILABLE 或没有可见结果当成没有成员。失权、未知、过期、换人或离开时既有显示/选择必须清除。

R2 已审核私有合同（尚未发布）：GET /api/v1/families/{id}/own-observed-member-names，仅 Bearer、当前 familyId、可选 after 为前页 nextAfter（previously returned personId）；不得使用成员ID搜索、扫描、旧键、/consents 或其他读入口。严格 200/no-store AVAILABLE = {state,items:[{personId,valueId,displayName,source:"GUARDIAN_OBSERVATION",recordedAt}],nextAfter:UUID|null}（最多20，原时间），或仅 {state:"UNAVAILABLE"}。不携计数或未授权身份；401 按本次真实会话消失处理，403/422/503 等及结构、有效性、来源、网络异常停止并清旧；不借失败探询他人。

显式编辑仅选本人可辨、当前页面真实 GET 的原条目。使用已有 120 字符原称呼输入规则、现有 CSPRNG 原幂等键，一个强 If-Match: "ppv-<valueId>"（canonical UUID），原 PATCH /api/v1/families/{id}/members/{personId} + 原单元素 values=[{attribute:"DISPLAY_NAME",value:用户明确输入,source:"GUARDIAN_OBSERVATION"}]；不得提交 provider、observedAt、其他字段、通配/弱/多validator，不降回无条件暖态PATCH。服务端原事务再验原权、当前唯一原值/原作者及精确条件；仅严格本分支真实 204/no-store 空body（同键证实的成功也为204）才可认成功，以真实新 GET 刷新，而不是本地替换值或沿用旧valueId。409 清选择/旧投影，真实重新读；不自动再提交或更换键。不确定响应保留本次已明确提交的完整请求（包括原key、expected、原输入、family/target）仅内存，显式同动作原样重试；禁止利用新读自动转换成另一次写。不确定期间禁止发另一提交；若本人离开/换会话则取消本地上下文，不跨会话自动恢复未验写，本人新会话仅真实读当前事实。请求发出后不能谎称已撤回/未发生。冷写不接受历史暖态广200回包，暖态不接受冷204；不从任何广回包读取其他来源。

实际当前 401（GET/条件写与新读回）必须在组件所有者仍活跃、当前绑定仍精确相同及请求世代匹配时通知真实宿主原失效路径，撤回当前 bearer，保留原 ordinary reentry 明确登录；旧401/异家异人/迟到不会注销新会话。403、404、409、422、503、网络暂态、未核实结果不推断身份过期。安全/专业、普通建家的资格、已有孩子监护、身份绑定、邀请、旧数据权利和其它资料保持原样。

## M1 · T108：冷登录后由原创建家长认回未填称呼的青少年资料

在原 U03、U01/U02、V1-C20/V1-C39、Phase 1 与已准入的普通家庭资料入口内，补足 M1.1 的本人找回。这里的“未填”仅指原创建家长还没给这份资料记下自己的称呼，不声称其他人从未命名。原 T004 暖态建档、原 T006 已记称呼的条件修改、原 T107 会话失效与合法返回、历史真机核验及历史未放行的开放/资料范围均不变。

1. **主动进入，不另建档。** 原普通成人明确重新登录，进入有权的原家庭资料后可主动选择“找回我创建但还没填称呼的资料”。原已记称呼、建档和返回入口仍各自独立；无资料、暂缓、用途不足或失权都不代建孩子、案或授权，不代选身份。只采用服务端本次对本人创建回执、本人当前账号/Person 与同家、未绑定 14–17 岁和当前使用权限核准的结果。不凭缓存、年龄字符串、家庭人数或案的存在自行判权。这是家庭范围的本人查询；不往现有接口添加案号、身份字段或查询他人，也不恢复儿童实名、邀请或新增任何授权。
2. **有界读，本人能辨认才选择。** 仅在主动操作后以当前凭据和真实 familyId 调用原 GET /api/v1/families/{id}/own-observed-member-names?view=OWN_CREATED_UNNAMED，无 body。可用页为 state=OWN_CREATED_UNNAMED、1–20 项（personId、creationRef、createdAt、ageBand=MINOR_14_17）与 nextAfter；按本人继续操作、同一选择及服务端原创建回执游标读到合法终页。默认有名查询及其游标不混用。实质不可用只说“现在无法核对”，不宣称家里无人。画面仅展示有助本人辨认的真实创建时间与这类资料的说明，不显示内部 ID、另一人的称呼或内部状态码。即使只有一份也不预选；列表不完整、错/重复游标、重复人/回执、显示后原记录不可分辨（包括跨页同一显示时间）均不得写。不得以顺序、最新一项、未展示的毫秒或一份旧表单静默替家长辨认。
3. **只改本人明确选中的那份。** 记录可辨、家长亲手选定且确认，明确输入原规则所允许的称呼后，还须当前会话/家/人、所选原记录和请求世代都有效。原 PATCH /api/v1/families/{id}/members/{personId} 仅发所选 personId、一个强 If-Match: "created-<所选creationRef>"、本次独立幂等键和单一 values=[{attribute:"DISPLAY_NAME",value:家长输入,source:"GUARDIAN_OBSERVATION"}]；按原条件写本地选项 ownObservedMemberName:true，不写入 HTTP 正文。已有名编辑继续按 "ppv-<valueId>"；不可换成普通无条件 PATCH、换人重试或虚构 valueId。不输入、不选、返回及不再同一上下文均零写。
4. **204 不是名字，另读同一人。** 真实空 204/private, no-store 后另行发起原无 view 本人已记称呼 GET，沿该查询自身的合法分页找所选同一 personId、本人来源、本次提交的称呼以及真实新 valueId/recordedAt。在仍有效的原上下文内匹配才显示已核对；列表第一项、另一个同名的人、本地输入或历史名都不算。回读证据不足只说“已提交，暂未核对到结果”，可由本人再查，不把未知说成成功/未发生或自动重新提交。
5. **拒绝、竞态和再登录。** 当前真实 401 走原宿主失效流程；旧世代 401 不可注销新会话。403/409/422/503、暂时不可用或网络未知不推断登录失效。409 清旧选择后由本人重新读，不自动改键覆盖；发出后结果未知仅在原支持的有效上下文按本人明确动作原键、原完整请求复试，禁止重复点击并发写或换键再写。离页、换家/切人/失权清条目、选择、输入和敏感临态，迟回不得复活。与原案的关系通过普通入口回访证明；不在家庭 API 中发明“同案”条件。
6. **验证。** 真实小程序控件应能从普通入口触发。隔离同一家长/家庭/原案，用两份原创建记录验证不自动选、本人能辨认后选定非默认项、独立 204→默认 GET 命中所选记录（含后页及同名他人的反例）、真实退出重登仍见同一案/同一人；核案件/资料数、另一份资料、既有同意无额外变更。另核低龄或用途不足、非原创建人、名单不可辨、双窗、409、旧 401 与迟回均守原边界。组件定向测试、隔离真链与真正微信/真实家庭证据分别记载，互不替代。
