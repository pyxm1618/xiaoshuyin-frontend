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
