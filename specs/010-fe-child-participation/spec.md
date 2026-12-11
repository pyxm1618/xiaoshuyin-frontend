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

## Non-goals

普遍的已存在孩子发现和跨设备恢复、更多年龄和角色、非当前受众原文、Goal／Plan 责任、Consent 管理及正式合约分别沿用原规划或各自 Slice。参与退出仍按 U11，签署和执行状态交 FE-012。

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

## Backend and Contract Dependencies

正式前端以 `2707d50f386cf2869757a03cfaaf0fae5127eea4` 为父，含已审 FE-003 入口和 #370 的纯合同同步。后端源 `0feb3d9cccf6197bcc3fa90ab3e6a4ef2db91c43`，OpenAPI JSON blob `bf5dd15d3751d37910b9b2aba84e8b15c6ff4ef8`，TypeScript blob `fd2008be7e466c1b5b503e7d4f5cb9e22ae4b402`。 [生成合同](https://github.com/pyxm1618/xiaoshuyin/blob/0feb3d9cccf6197bcc3fa90ab3e6a4ef2db91c43/packages/generated/openapi.json)

[CONTRACT] GET /api/v1/me
[CONTRACT] GET /api/v1/families/current
[CONTRACT] GET /api/v1/cases
[CONTRACT] POST /api/v1/families/{id}/members
[CONTRACT] POST /api/v1/cases/{id}/participation-invites
[CONTRACT] GET /api/v1/participation-invites/{token}
[CONTRACT] POST /api/v1/participation-invites/{token}/accept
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

## Acceptance Scenarios

| 场景 | 实际可见结果 |
| --- | --- |
| 成人邀请 | 用已知和可辨的 Person 生成同案待处理邀请后才分享。错案、旧受众、过期或未知只返回当前可证结果。 |
| 现场核对 | 不同微信、真实本人、同家目标和有效待核对状态。现场扫码或手输，确认为本人明确手势。空、统一拒绝、扫错、过期、身份未建立保持各自实际状态。 |
| 自主参与与私答 | 孩子本人才可接受、拒绝或退出。ACTIVE 和用途获准后可写一笔私答并核对自己的收据。暂停、拒绝、失权以及延迟回包没有额外写，成人端不出现私答正文。 |

## Acceptance Evidence

`735b78ef3913a4beeb073b429c4b2c682bf98dd4` 含 #410、#411 的正式快照。在同一只读源归档上以 Node 26.13.0、Bun 1.4.4 调用了 typecheck 和该组合全部 11 个根测试，140/140 通过。合成断言只证明实际页面与请求组合可复用。 真实业务候选、当前部署、适用设计、微信验收和独立审核以各自证据为准。详见 [Analyze](analyze.md)。
