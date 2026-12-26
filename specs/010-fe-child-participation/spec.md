# FE-010 家长邀请与孩子自主参与

**Slice**: FE-010
**Kind**: BUSINESS
**Business Semantics**: CHANGED

本次 Plan AI 1 冻结正常入口对应的有限范围。原五件保存在 `c12c14835f12e2123088d104d08bcf45175abe59`，原完整规格及验收仍各有其追踪记录。

## Scope

- 获准的普通家长用当前本人、家庭和同案的真实定位，在已明确且可辨的 14–17 岁既有 Person 上主动生成邀请并分享。当前普通来源是现有孩子建档的正式成功回执及当事人明确识别。分享前重读实际当前案及邀请状态，卡片正文保持中性，只有当前有效邀请才携带短期链接。
- 孩子从真实邀请入口查看公开说明，使用本人微信进行既有 Person 身份绑定或账户复用。需要第二方时，由当前在场成人和该孩子完成明确现场核对。孩子独立查看授权结果并自主接受、拒绝、暂离、返回或退出。本人处于 ACTIVE 时才可打开和提交独立的受众限定私下答复。暂离、读和略过不写。
- 现场核对先重验成人本人、当前同家及明确选中的对象，以正式 pending 的授权和仍有效项进入扫码。核对人与被核对儿童各使用自己的会话；家长实际扫孩子当面出示的材料或按既有手输退路，确认对象与核对事实后才提交。提交状态和孩子端实际已绑定及会话发放分别如实展示。
- 孩子已授权参与后，经相同会话与同案定位打开 FE-012 本人手机约定。邀请、身份核对、参与选择和签约各有独立的服务结果。Case、参与、会话、受众或安全发生变化时即撤下旧投影并丢弃未采用结果。
- 已绑定的 14–17 岁孩子从获准的普通微信登录入口重新进入。在本人会话内读取获准的当前参与标识。服务端只返回本人可读的一条时，重核这条记录的本人和 ACTIVE 状态后，孩子可以明确确认退出。没有记录时无退出操作，多条无法辨认时保留各记录及原邀请入口。退出后的展示依据准确回执或当前可核实状态。登录到本人视图的过程中不读取成人家庭或 Case。

- T106 延续同一普通微信重登入口。本人会话下仅一条仍可读的 ACTIVE 参与，且准确匹配当前本人、参与标识和本次所选 Case 时，可打开原用途与受众说明，主动新写一条私下答复或略过。重查发现为空、多项不可辨、身份/案/状态不符或当前访问失效时收起答复入口。略过与暂离保留原参与且零业务写。返回只接续当前允许的操作，历史答复正文、草稿和会话不恢复。

## Non-goals

通用跨设备恢复、更多年龄和角色、非当前受众原文、Goal／Plan 责任、Consent 管理及正式合约分别沿用原规划或各自 Slice。重登退出沿 T105，本次增量只接续孩子本人新写私下答复。原邀请的参与决定、私答和签署保持原入口；普通重登的签约由 FE-012 T105 交付。

## Upstream Traceability

[AUTH:V1-PRODUCT] U11
[AUTH:V1-PRODUCT] V1-C20
[AUTH:V1-PRODUCT] V1-C21
[AUTH:V1-PRODUCT] V1-C39
[AUTH:V1-TECHNICAL] Phase 1：Common Core 地基
[AUTH:V1-TECHNICAL] 10. V1 的孩子参与
[AUTH:FE-IA] 8.5 Case Participation / Invitation
[AUTH:FE-INTERACTION] 19. Child Limited Participation Experience

## Business Semantics Assessment

家长能在合法对象上发邀请，孩子自己决定是否参与及是否回复。服务端分别负责当前家庭/Case、目标身份、两方核对、参与和内容访问。成人只看到该角色获准的事实。真实受邀进入后仍由孩子本人手势作出所有本人决定。

V1 技术设计 §28.8 的本人参与标识读取为已绑定孩子恢复现有退出权提供来源。当前身份绑定、参与访问和退出结果分别由真实会话和各自的服务端判定。

## Backend and Contract Dependencies

正式前端以 `2707d50f386cf2869757a03cfaaf0fae5127eea4` 为父，含已审 FE-003 入口和 #370 的纯合同同步。后端源 `0feb3d9cccf6197bcc3fa90ab3e6a4ef2db91c43`，OpenAPI JSON blob `bf5dd15d3751d37910b9b2aba84e8b15c6ff4ef8`，TypeScript blob `fd2008be7e466c1b5b503e7d4f5cb9e22ae4b402`。 [生成合同](https://github.com/pyxm1618/xiaoshuyin/blob/0feb3d9cccf6197bcc3fa90ab3e6a4ef2db91c43/packages/generated/openapi.json)

[CONTRACT] GET /api/v1/me
[CONTRACT] GET /api/v1/service-entry
[CONTRACT] POST /api/v1/auth/wechat
[CONTRACT] POST /api/v1/auth/logout
[CONTRACT] GET /api/v1/families/current
[CONTRACT] GET /api/v1/cases
[CONTRACT] POST /api/v1/families/{id}/members
[CONTRACT] POST /api/v1/cases/{id}/participation-invites
[CONTRACT] GET /api/v1/participation-invites/{token}
[CONTRACT] POST /api/v1/participation-invites/{token}/accept
[CONTRACT] GET /api/v1/participations/self/active
[CONTRACT] GET /api/v1/participations/{id}
[CONTRACT] POST /api/v1/participations/{id}/decline
[CONTRACT] POST /api/v1/participations/{id}/withdraw
[CONTRACT] POST /api/v1/participations/{id}/responses
[CONTRACT] POST /api/v1/identity-bindings/bootstrap
[CONTRACT] POST /api/v1/identity-bindings/candidate-decision
[CONTRACT] GET /api/v1/identity-bindings/status
[CONTRACT] POST /api/v1/identity-bindings/session
[CONTRACT] GET /api/v1/identity-bindings/pending
[CONTRACT] POST /api/v1/identity-bindings/pairing-decision
[CONTRACT] GET /api/v1/cases/{id}/digital-use/contract/current/versions
[CONTRACT] POST /api/v1/cases/{id}/digital-use/contract/{version}/confirm

本人、当前家庭和当前案 GET 属共同会话核对；建档 POST 是既有目标定位生产者，FE-010 消费其已发生真实结果。约定并列读及确认是 FE-012 所有的孩子子组件传递依赖。本角色面板不生成成员、监护关系、Consent 或签名。

T105 采用前端 Main `57446008089462d37746b95e794f12e628e22501` 已同步的后端 Main `0936da22c0b6a08b42bef76d7ac9b20ae168c1b3`。本人发现 GET 无请求选择器，200 仅含 `participationIds`，标有 `Cache-Control: private, no-store`。原参与 GET 可校验本人、当前 ACTIVE 与准确记录，原退出 POST 继续在服务端执行本人、状态及幂等判定。 [正式生成合同](https://github.com/pyxm1618/xiaoshuyin/blob/0936da22c0b6a08b42bef76d7ac9b20ae168c1b3/packages/generated/openapi.json) · [后端 #424](https://github.com/pyxm1618/xiaoshuyin/pull/424)

T106 采用基线 `ade45aa03ecb7ec86e6344696e27866f6550b403` 的正式生成合同。后端源 `91202bc0bd8fff45e9068d6598c7df53d3f4254b`，JSON blob `86e028810319e0635b991f2dd7b2e93e39929e2c`，TypeScript blob `7cc715f02824121405d1347e4f01b32e80346091`。沿用 `GET /me`、本人发现、参与详情与原 responses POST 的私答分支。发现和详情只供定位及重核，实际提交的处理与披露边界仍由服务端判定。 [生成合同](https://github.com/pyxm1618/xiaoshuyin/blob/91202bc0bd8fff45e9068d6598c7df53d3f4254b/packages/generated/openapi.json)

## Acceptance Scenarios

| 场景 | 实际可见结果 |
| --- | --- |
| 成人邀请 | 用已知和可辨的 Person 生成同案待处理邀请后才分享。错案、旧受众、过期或未知只返回当前可证结果。 |
| 现场核对 | 不同微信、真实本人、同家目标和有效待核对状态。现场扫码或手输，确认为本人明确手势。空、统一拒绝、扫错、过期、身份未建立保持各自实际状态。 |
| 自主参与与私答 | 孩子本人才可接受、拒绝或退出。ACTIVE 和用途获准后可写一笔私答并核对自己的收据。暂停、拒绝、失权以及延迟回包没有额外写，成人端不出现私答正文。 |
| 已绑定孩子重登后退出 | 重新进入无需原邀请令牌。唯一且仍为本人 ACTIVE 的记录可在核对后明确退出，取消零写入。空项、多项不可辨或核对失败时无退出动作。会话或授权变化撤下旧内容与操作。仅据准确退出回执或本人当前读回显示已知事实。 |

| 已绑定孩子重登后私下答复 | 从「我的参与」先看用途和受众，再由本人决定提交或略过。准确的 201 私答回执才显示本次已记录，未知结果可由仍有资格的本人以同一内容、同一键明确重试。取消、身份或参与变化撤下旧输入和待确认内容。 |

## Acceptance Evidence

`735b78ef3913a4beeb073b429c4b2c682bf98dd4` 含 #410、#411 的正式快照。在同一只读源归档上以 Node 26.13.0、Bun 1.4.4 调用了 typecheck 和该组合全部 11 个根测试，140/140 通过。合成断言只证明实际页面与请求组合可复用。 真实业务候选、当前部署、适用设计、微信验收和独立审核以各自证据为准。详见 [Analyze](analyze.md)。

已发布后端覆盖绑定会话退出、同一微信重新登录、本人标识发现、其他账号隔离与原退出操作。小程序入口及其失权、空项和多项须用当前候选验证。 [正式后端用例](https://github.com/pyxm1618/xiaoshuyin/blob/0936da22c0b6a08b42bef76d7ac9b20ae168c1b3/tests/integration/identity-binding-slice4-e2e.test.ts#L419-L476)

## T107 · 家长原本已经生成邀请，旧链接现不可用

前端依据是 integration/dot-v1 `40dd4da01f0fee7b0bc62d1bdf03017ac03fe371`（Tree `7331a39e8c6b1554ecf00c56370c9191c5a6062d`）；后端是已验收的 integration/dot-v1 `e607b1d259a80bbd137f83a850db492b5645016a`。这是 U11「必要时邀请孩子轻量参与」的同会话差量，非通用邀请中心、跨会话恢复或替孩子决定。

在同一获准普通成人家长会话，当前家庭、当前主案和本次明确新建的 14–17 岁孩子未变，且服务曾准确返回该孩子、该案的 PENDING 创建回执，家长再分享旧邀请时：本机时间过了只能先停发旧卡，不等于知道孩子的决定。给家长一个明确的「核对原邀请」动作，不自动提交或重新邀请。只在服务按原令牌返回规范的不可用结果后，提示「原邀请现在不能分享」，让他可以不再邀请，按原权限回到原问题的评估。不给孩子的决定贴标签。

家长只有在现有获准管理详情与原参与 ID、同案、同孩子严格相符，且 **服务确认原记录 EXPIRED** 时，才可另作选择「重新生成邀请」。确认后是一次新的明确创建意图；同一未知结果不是新意图。未核实、拒绝、撤回、已参与或仍待决定均不能借此发新邀请。真实 201 之前不显示生成成功，也不把“生成”写成“已送到”。不持久化或跨重登找回原令牌、不新增 API，不改原先未知创建请求的回退。
