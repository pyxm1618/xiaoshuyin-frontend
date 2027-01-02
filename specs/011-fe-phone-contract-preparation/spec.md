# FE-011 家长准备手机约定

**Slice**: FE-011
**Kind**: BUSINESS
**Business Semantics**: CHANGED

本次 Plan AI 1 冻结正常入口对应的有限范围。原五件保存在 `ee67f4c690453320520164257257d0b64b3b58c3`，原完整规格及验收仍各有其追踪记录。

## Scope

- 普通成人从当前真实进展进入服务端允许的手机约定准备。A4001 读取冻结五题，提交后展示同版本人错题解释，允许按正式节点复答。A4002 读取八槽结构模板、本人明确 ACK 和四例。专业示例仅采用实际已获准发布，示例暂不可用时保留合法模板和真实进展。
- A4003 仅在准确专业内容、模型／Prompt、已批准运行和服务端当前成人资格具备时发真实练习请求。成人扮孩子，AI 扮家长，显示 Simulation 及生成身份。使用已发布的开始、发轮次、评分、选为参考合同，两轮及获权评分沿服务端确认。HOLD 说明可继续的实际路径或等待，保持实际节点。缺正式可披露专业版本时保留读取与等待，零练习请求。已完成参考只从获准本人正式产物读回。
- 本次 M2 有限续期：普通当前主案的已授权成年家长，从原约定准备入口主动查看 A4003 时，先显示服务端当下准入，无需宿主或页面注入专业版本。有效开始、本人当前有效会话可续、只可查看本人已完成参考、等待或不能进行各有不同入口。只有本人明确动作并按当下适用身份、个案、依据和版本复核后方能发相应练习命令；单纯200、已读、历史或等待都不算开始、完成或解锁。已真实存在的本轮进度和模拟身份按原T104保留，切换人/案撤下旧私有输入和结果；对于冷重登，仅显示能重新验证的现势和获准历史，不造轮次、自动重发或把未知会话说成可续。专业缺失时保留家长合法联盟路径。
- A4004 工具目录和 A4005–A4009 按节点、Case、目标人、包和实际可达性继续。时长中的家长设想、家长转述与家长记录讨论分别保留来源。记录现有监督设置与 A4006 日志、激励、责任和自我调节，读回本人获准记录。A4006 监督记录是该工具自己的产物。已有约定打开 A4006 时先重验同一生效版本和目标。
- 首稿的入口与表单接现有 FE-012 写层。用真实本人准备记录和当前模板、明确孩子定位与无可见草稿的正式结果决定能否拟稿。草稿回执只陈述保存草稿，双方确认和生效由 FE-012。

## Non-goals

跨设备完整练习轮次历史、正式流式恢复、生成专业建议、用时义务缺失的正式运行、A4011 日常执行闭环及发布审批各按原线。专业版本未知时保留已可用的准备内容与可达的其他路径。

## Upstream Traceability

[AUTH:V1-PRODUCT] U12
[AUTH:V1-PRODUCT] U14
[AUTH:V1-PRODUCT] V1-C40
[AUTH:V1-PRODUCT] V1-D15
[AUTH:V1-PRODUCT] V1-D17
[AUTH:V1-PRODUCT] V1-D19
[AUTH:V1-PRODUCT] V1-D20
[AUTH:V1-PRODUCT] V1-D42
[AUTH:V1-TECHNICAL] Phase 2：Digital Use Scene 忠实实现
[AUTH:FE-IA] 22.4 PHONE_USE_CONTRACT
[AUTH:FE-EXPERIENCE] 13.9 A4003 Simulation 是明确允许的例外

## Business Semantics Assessment

家长能按服务端当前可达状态连续完成合约准备，得到适用的正式资料、自己的准备记录与可核实的拟稿入口。服务器拥有内容发布、用途、对象、节点、工具写入与演练资格。准备、真实共商和签署各使用对应事实。

## Backend and Contract Dependencies

正式前端以 `2707d50f386cf2869757a03cfaaf0fae5127eea4` 为父，含已审 FE-003 入口和 #370 的纯合同同步。后端源 `0feb3d9cccf6197bcc3fa90ab3e6a4ef2db91c43`，OpenAPI JSON blob `bf5dd15d3751d37910b9b2aba84e8b15c6ff4ef8`，TypeScript blob `fd2008be7e466c1b5b503e7d4f5cb9e22ae4b402`。 [生成合同](https://github.com/pyxm1618/xiaoshuyin/blob/0feb3d9cccf6197bcc3fa90ab3e6a4ef2db91c43/packages/generated/openapi.json)

[CONTRACT] GET /api/v1/me
[CONTRACT] GET /api/v1/families/current
[CONTRACT] GET /api/v1/cases
[CONTRACT] GET /api/v1/cases/{id}/scene
[CONTRACT] GET /api/v1/cases/{id}/scene/nodes/{nodeCode}
[CONTRACT] POST /api/v1/cases/{id}/scene/nodes/{nodeCode}/responses
[CONTRACT] GET /api/v1/cases/{id}/digital-use/contract/template
[CONTRACT] GET /api/v1/cases/{id}/digital-use/contract/examples
[CONTRACT] POST /api/v1/cases/{id}/digital-use/roleplays
[CONTRACT] POST /api/v1/cases/{id}/digital-use/roleplays/{sessionId}/turns
[CONTRACT] POST /api/v1/cases/{id}/digital-use/roleplays/{sessionId}/rate
[CONTRACT] POST /api/v1/cases/{id}/digital-use/roleplays/{sessionId}/select
[CONTRACT] GET /api/v1/cases/{id}/digital-use/contract/current/versions
[CONTRACT] POST /api/v1/cases/{id}/digital-use/contract/drafts

并列读与首稿 POST 属 FE-012 写层，FE-011 本人准备表单消费。共同的 Scene 和本人/家庭/Case GET 以前端真实状态为准。后端对 A4003 运行另做专业内容、模型和 Prompt、适用合规及当前 Case 验证。普通发行场景没有经批准的专业版本来源时，已发布操作不构成启动许可。

M2 本次依赖已由前端 #231 独立同步正式合入 integration/dot-v1，合后提交 79d6356815edd4ca6126e7b2b97cfaf8e46b00e5、tree aabd3d9893cf3b49e3710879cb680550f584eabf、合后 [六项检查全绿](https://github.com/pyxm1618/xiaoshuyin-frontend/actions/runs/53282041241)。正式上游为 [52048dca9ad02862c74eb9e8adcacb504b0b4930](https://github.com/pyxm1618/xiaoshuyin/commit/52048dca9ad02862c74eb9e8adcacb504b0b4930)，JSON blob b16d223ce81ec9d00a73dd36b3aacb528243eb72、TypeScript blob d3fdb1cf42c52c5fa3eeff6a8f389c6f5fb70230。新增现势读取按这一正式合同；原各调用及历史权限照旧。

[CONTRACT] GET /api/v1/cases/{id}/digital-use/roleplays/entry

真实入口返回READY/START、READY/RESUME、HOLD或HISTORY。只有前两项允许本人按具体资格进行相应动作。RESUME须与本人当前持有且已核session id/revision一致，HISTORY以获准参考artifact/revision/round回读，不凭状态码或未知开放会话推断练习历史。

## Acceptance Scenarios

| 场景 | 实际可见结果 |
| --- | --- |
| 准备、复答与模板 | 同案合法当前节点显示冻结题目。失败和复答按本人真实记录。模板结构可读时可 ACK，示例采用单独批准来源。 |
| 练习或 HOLD | 正式运行资格满足时可以逐轮模拟、评分与选择。本次授权变化或服务 HOLD 时保留已核进展，缺合法来源时不发练习写。 |
| M2 成人首次与中断 | 正常已准成年家长从原界面看到当前能开始，本人点击才写；当前本人确有可核会话时能主动续。原两轮、评分和选择参考分别以回执和本人历史判定；等待、未成年人、不适用或仅有历史不给新练习动作，实际既有合法回看及其它路径保留。 |
| 工具与交接 | 按服务实际分支在 A4005–A4009 读写本人准备，工具帮助保留同案和可达约束。可拟稿时才进入正式首稿写层。 |

## T104 · A4003 沟通模拟中断后继续本轮（Plan AI 1 冻结）

成年家长在原 A4003 沟通模拟中发送一轮表达，服务明确返回可恢复 HOLD 时，应当看清本次待重试表达与本练习已核实的模拟轮次，保留模拟身份和 AI 回复标识。只有本人点击重试，重新核对当前授权与节点后才续交这一轮。再次等待不增加轮次，不自动重发，不把练习等待当作完成或个案安全暂停。

原练习同一轮获核实成功后只展示一次，清空本次已发送的输入，下一轮从空白开始。未获核实不得显示成功，不能把网络未明当成可重发的 HOLD。退出、切换身份或个案后不得沿用旧输入、结果或迟到回执。缺少专业批准仍不发练习写请求，不变更原开场、评分、选择与家庭联盟入口，不增加存储、模型、外发或上线范围。依据为 V1-D17、V1-C40、V1 产品 §19A.3–4、V1 技术 §12.3B.7、体验 §13.9。

## Acceptance Evidence

`735b78ef3913a4beeb073b429c4b2c682bf98dd4` 含 #410、#411 的正式快照。在同一只读源归档上以 Node 26.13.0、Bun 1.4.4 调用了 typecheck 和该组合全部 11 个根测试，140/140 通过。合成断言只证明实际页面与请求组合可复用。 真实业务候选、当前部署、适用设计、微信验收和独立审核以各自证据为准。详见 [Analyze](analyze.md)。
