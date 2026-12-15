# FE-012 双方签署、约定回读与修订

**Slice**: FE-012
**Kind**: BUSINESS
**Business Semantics**: CHANGED

本次 Plan AI 1 冻结正常入口对应的有限范围。原五件保存在 `99452404153342192b3dba758c65dee7678202b8`，原完整规格及验收仍各有其追踪记录。

## Scope

- 同案普通家长在真实 FE-011 本人准备、当前模板和可达前置满足后可以拟首稿，用正式 POST 与并列读核对未签草稿。由当前有权限的该成人一方更正可编辑草稿。条款、版本和修订刷新后请本人重新阅读和确认。两方各自选择暂不签或明确同意自己所见的条款。
- 从「查看手机使用约定」打开已保存的未签首版或后续开放草稿。获准成人一方可对当前可编辑的一条明确选择填写内容、填写不适用的理由，或留待商量。其余条款沿精确草稿原样保留。保存后按当次回执和独立读回展示该条状态及准确修订；由原签署和生效流程各自决定下一步。
- 孩子从 FE-010 活跃的本人参与和独立会话查看获准的本案两槽。签署必须来自 #410 `include=CHILD_CONFIRMATION_CONTEXT` 返回当次可用 `expectedCaseVersion`，并对应本案、当前本人/参与、开放稿 ID、草稿、修订和所读条款。本人明示同意后再以同一准确事实提交，复读确认本次本人签署。旧服务或无该实际版本时仅可读获准条款。未知网络结果先读，未核实签署结果时在明确重试且同一意图仍合法的条件下用原键原体。
- 服务端判断并列生效版和开放修订、当前执行资格及同修订两方。两方未共同完成前，按生效槽的实际状态呈现旧版。A4011 的本人反馈与原 FAQ、同版监督帮助分别处理。A4012 以准确版执行复核、周期结束／新问题的正式修订，回读同案版本及是否生效。Safety HOLD、参与退出、失权、依赖变化及 WAITING 按服务投影处理。
- 暂不签只离开当前签署，家长可回到服务端显示可达的家庭联盟动作。参与拒绝、无回应、本人暂不签、未有签名与正式拒签分别依据自己的事实。

- T106 签署家长在当前可执行约定里主动记录执行情况或困难，明确提交后独立查看本人本版记录。重新登录时重新核实账号、签署人、家庭、个案及当前有效参与。只展示获准的内容和记录时间，不向孩子或其他家人披露。

## Non-goals

T106 不提供跨版、跨人历史，不设置强制每日打卡。通用照护者 Checkin、A4006 工具日志和 FAQ 阅读各有自己的含义。公开正式拒签、用途 Consent 撤回与重授、通用历史、真实提醒与复发是原线各自义务。

## Upstream Traceability

[AUTH:V1-PRODUCT] U12
[AUTH:V1-PRODUCT] A4010
[AUTH:V1-PRODUCT] A4011
[AUTH:V1-PRODUCT] A4012
[AUTH:V1-PRODUCT] V1-D24
[AUTH:V1-PRODUCT] V1-D25
[AUTH:V1-PRODUCT] V1-D26
[AUTH:V1-PRODUCT] V1-D36
[AUTH:V1-PRODUCT] V1-D39
[AUTH:V1-PRODUCT] V1-D40
[AUTH:V1-PRODUCT] V1-D41
[AUTH:V1-TECHNICAL] Phase 2：Digital Use Scene 忠实实现
[AUTH:V1-TECHNICAL] 12.6 手机合约详细子规格
[AUTH:FE-IA] 9.2 PHONE_USE_CONTRACT

## Business Semantics Assessment

普通家长和受邀孩子用各自获准身份读同案版本并独立签署，用户能准确看到待对方、已生效和当前是否执行。服务端拥有签署、发布、执行、授权、内容及修订权威。显示旧版及可选帮助均按其自身的当前服务状态。

V1 产品需求《手机合约里所有的项目都要填写吗？》允许家庭按实际情况保留未填写项目。草稿中的一条按本人当次决定记录正文、不适用理由或留待商量。已生效约定和两方的独立确认继续按实际服务结果呈现。

## Backend and Contract Dependencies

正式前端以 `2707d50f386cf2869757a03cfaaf0fae5127eea4` 为父，含已审 FE-003 入口和 #370 的纯合同同步。后端源 `0feb3d9cccf6197bcc3fa90ab3e6a4ef2db91c43`，OpenAPI JSON blob `bf5dd15d3751d37910b9b2aba84e8b15c6ff4ef8`，TypeScript blob `fd2008be7e466c1b5b503e7d4f5cb9e22ae4b402`。 [生成合同](https://github.com/pyxm1618/xiaoshuyin/blob/0feb3d9cccf6197bcc3fa90ab3e6a4ef2db91c43/packages/generated/openapi.json)

[CONTRACT] GET /api/v1/me
[CONTRACT] GET /api/v1/families/current
[CONTRACT] GET /api/v1/cases
[CONTRACT] GET /api/v1/cases/{id}
[CONTRACT] GET /api/v1/service-entry
[CONTRACT] POST /api/v1/auth/wechat
[CONTRACT] POST /api/v1/auth/logout
[CONTRACT] GET /api/v1/participations/self/active
[CONTRACT] GET /api/v1/participations/{id}
[CONTRACT] POST /api/v1/participations/{id}/withdraw
[CONTRACT] GET /api/v1/cases/{id}/scene
[CONTRACT] GET /api/v1/cases/{id}/scene/nodes/{nodeCode}
[CONTRACT] POST /api/v1/cases/{id}/scene/nodes/{nodeCode}/responses
[CONTRACT] GET /api/v1/cases/{id}/digital-use/contract/template
[CONTRACT] GET /api/v1/cases/{id}/digital-use/contract/current/versions
[CONTRACT] POST /api/v1/cases/{id}/digital-use/contract/drafts
[CONTRACT] PATCH /api/v1/cases/{id}/digital-use/contract/drafts/{version}
[CONTRACT] POST /api/v1/cases/{id}/digital-use/contract/{version}/confirm
[CONTRACT] GET /api/v1/cases/{id}/digital-use/contract/faq
[CONTRACT] POST /api/v1/cases/{id}/digital-use/contract/{version}/review
[CONTRACT] POST /api/v1/cases/{id}/digital-use/contract/{version}/revise

首稿消费 FE-011 当前准备节点、模板与受众读层，其真实命令由本线负责。家长暂不签且 A4010 未给出可达的联盟导航时，FE-009 的 `readAllianceActions` 通过现有同案读取复核 Case 详情，再以 Scene GET 确认可用行动。FE-010 的具体参与 GET 是孩子签署前共同前提；A4006 POST 保持 FE-011，属于同版监督工具的传递依赖。

T104 使用前端 `57446008089462d37746b95e794f12e628e22501` 锁定的正式后端 `0936da22c0b6a08b42bef76d7ac9b20ae168c1b3`。原草稿 PATCH 使用同案 `expectedCaseVersion`、准确 `expectedDraftRevision`、幂等键、七条完整条款和原依赖。合同接收 `VALUE` 的本人正文（1–8000 字符）、`NOT_APPLICABLE` 的本人理由（1–2000 字符）或无附加字段的 `PENDING`。版本 1 经 A4010，后续经 A4012。仍使用原并列 GET 读取和核对。 [条款合同](https://github.com/pyxm1618/xiaoshuyin/blob/0936da22c0b6a08b42bef76d7ac9b20ae168c1b3/packages/contracts/src/digital-use-phone-use-contract-schemas.ts#L5-L15) · [保存和签署条件](https://github.com/pyxm1618/xiaoshuyin/blob/0936da22c0b6a08b42bef76d7ac9b20ae168c1b3/apps/server/api/src/services/digital-use-phone-contract.ts#L748-L823)

T106 使用正式后端 `1c0c1573551ccb2b2bf59d42adb0a09df375d417`。

复核 current/versions 的 ACTIVE、EXECUTABLE、生效版本 ID 与版本号以及本人签署。开放修订不替换生效版。读取 A4011 节点后按同案目标、当前个案版本、节点修订和场景包版本提交 EXECUTION_FEEDBACK（note 1–4000 字符及精确约定版本双字段）。200 是场景回执，不以修订递增或文本匹配证明成功。另以 OWN_EXECUTION_FEEDBACK 和同一版本双字段按需读取本人记录。

## Acceptance Scenarios

| 场景 | 实际可见结果 |
| --- | --- |
| 准确首稿和双签 | 当前有准备证据时可保存可读首稿。成人和孩子各用实际会话看同一版和修订后签署。旧版、空 child context、退出或异议不转成签名或生效。 |
| 并列查看及真实帮助 | 独立投影目前生效版、开放修订和是否可执行。FAQ 按真实批准和同版。监督工具按正式 A4006 可达，帮助或查看没有执行记录副作用。 |
| 复核、修订和恢复 | 符合条件可提交精确版复核或创建新草稿，切换执行版由服务决定。暂不签无签署写，只有服务允许的另一路径可达。对旧键、迟到、失权和网络未知按真实回读取证。 |
| 未签草稿中的三态编辑 | 打开已保存首版或后续未签草稿，一次编辑一条并明确保存。理由和留待商量可准确读回，其余条款与任何原生效版仍按原读回。只读、已有一方签署、空理由、取消或版本不再匹配时无该项编辑写入。 |
| 已绑定孩子普通微信重登接续约定 | 「我的参与」以本人仍可核实的唯一 ACTIVE 记录打开本人约定。可核对实际版和修订；获准时由本人独立确认签署，读回所签准确版本。只读时可看已获准条款。参与不再唯一、已退出或会话失权时，收起约定与签署动作。 |

T106 验收。未确认、重登或读历史不写入。未知结果仅在同一会话、同一参数下原键重试。区分空记录、未确认及读取失败。换版、退出、切人、失权或离页清除私有内容并丢弃迟到响应。

## Acceptance Evidence

`735b78ef3913a4beeb073b429c4b2c682bf98dd4` 含 #410、#411 的正式快照。在同一只读源归档上以 Node 26.13.0、Bun 1.4.4 调用了 typecheck 和该组合全部 11 个根测试，140/140 通过。合成断言只证明实际页面与请求组合可复用。 真实业务候选、当前部署、适用设计、微信验收和独立审核以各自证据为准。详见 [Analyze](analyze.md)。
