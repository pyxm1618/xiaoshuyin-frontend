# Analyze — FE-017 FR-01 规划预审

## Coverage and consistency

| 原规格 | 规划覆盖 | 尚待 |
| --- | --- | --- |
| FR-01 当前会话、有效 assignment、空／未知／错误 | T001、CHK001–002 | 受众、浏览器会话及披露获准，生成契约与正式验证接入 |
| FR-01 切主体、失效、退出及迟到结果 | T002、CHK003 | 在准入应用验证两种迟到顺序及当前主体隔离 |
| FR-01 受控真实浏览器 | T003、CHK004–005 | 两 Staff／普通 Account／到期或失效／无会话及键盘证据 |
| 后续 FR-02–04 | 原规格保留 | 管理与读回的真实资格和见证，Stage B 首授与同环境本人读回 |

## 本轮重放

以 `e8bd03b10d23ce2306ac42a291bf90efc1917466` 工程准入候选为父，合同已锁定后端正式 `6df6aaa0c7cf4de73a21a51e1f2fb219841d8e48`。本轮 Plan AI 1 冻结 FR-01 本人 GET，其他三项原需求继续在后续范围。路径登记为逐文件，根测试沿现有发现机制，运营端独立冻结锁构建。独立 Audit 1、Owner 开发范围和正式入册仍待。

T003 依据批准的目标运营浏览器及会话，随实际应用变更候选绑定脱敏证据。环境暂缺时可先核对技术实现及自动测试，同一未合候选的 T003 维持待验。下节留存早期历史记录。

## 历史发现

- **阻断正式准入**：运营应用路径类别及 Ownership 未登记，根类型检查和 `verify-all` 未纳入运营应用／FE-017 套件。测试路径能写入规划格式并不表示已执行或已获准。
- **阻断真实受众验收**：Owner 和认证负责人须确认现有运营会话、Account/Person 绑定、完整响应披露、变更与失效方式及运营 UX。该历史轮的共享合同仍陈旧，候选 #50 的 operation 等值仅支持当时预审。
- **证据边界**：已存 Stage A 证明本人范围、普通会话空投影和失效后读回；实际运营应用、浏览器受控会话和 Stage B 仍未验。沿用原 [Spec](spec.md) 的四项及 0/4。本次没有 Audit 1、正式实施或验收结论。 [正式本人投影实现](https://github.com/pyxm1618/xiaoshuyin/blob/25d7c753933861bf37f06c15ace2fea7d3a43aee/apps/server/api/src/staff-authority/commands.ts#L65-L84)
- **FR-01／T002 隔离复跑（07:08:29 CST）**：Program 在正式 FE `b72fc69e79b7cf47b033f5299291a40766eacec0` 基线上，以候选 FE #50 `20061bb568eda89c677ae262ab2ff291923dad91` 和正式 BE `9aa91fc00c3949d6874cdcbf607221c78363b4bc` 独立验证。A 获权的 200 已完整抵达，测试平台暂存回调。操作员实际撤掉 A 的准确授权，B 的独立会话读回本人权限后显式取消 A 的旧请求。释放旧回调后仍只有一次 `cancelled` 结算和一次 `abort`，旧响应未交付。A 原有效会话新读为 200，`staffPrincipal=null` 且 `assignments=[]`，匿名为 401，读取和取消零业务写。7 次真实 TCP、严格 TypeScript、PostgreSQL 67 项迁移，定向 1 通过、0 失败、4 未选，退出 0。实际运营浏览器仍须验证批准会话与权限状态、换人／退出／失效时的页面清理，以及旧请求飞行中和已结算尚未采用两种时序。运营工程验证入口和 Stage B 首授及同身读回仍待。 （Program 独立复跑，`Goal-运营权限隔离验证.log` 第 160 行）

### 2026-12-11 集中交付路径补录

保留原候选运营应用包自身的两份测试，与根目录正式验证覆盖同一 T001/T002 读取和换人边界；不新增业务或验收义务。

## #419 已发布合同与 T004 前置准入

既有冻结审查 `5b13331` 与隔离实现 `b9b8373` 的本地/合成验证沿用其原有范围。后端 #419 已合入，前端当前基线 `50414a2` 通过 #55/#57 已纳入实际同源合同和 Transport 索引。现计划登记 T004 及两个精确应用路径，共享组增加已发布的转介读取 operation，不更改 T001–T003 和原 FR-01 义务。真实目标环境继续共享 #60 的 T003，会话、披露与失效待运营和认证负责人批准。实施须以后续 Main 上既有 #60 应用为父，保留 #60 同一未合候选的 T003 取证条件。

## #440 已发布的范围核对接手

隔离审核头 `3d537eb9123ce7fae3a22769275fd9ae339ecf1e` 的运营配套四文件及原根覆盖继续复用。后端正式版本与已核隔离在范围、列表、接手、授权及生成类型闭包一致；路由、服务、Schema 和迁移 092 源文件也一致。保留原 Chrome 合成及独审证据，新增根用例入口执行相同的应用测试，目标浏览器/部署仍按实证。FE-001 独立同步正式生成和 Transport，本任务只交运营。 [正式服务](https://github.com/pyxm1618/xiaoshuyin/blob/3b4564373447c38409d2451cf836546695d4d99c/apps/server/api/src/services/data-requests.ts)

## T006 本人接手后的范围核实

前端 #115 `fbb351c7bacf9b5c5253430a99aced4e59d1c90a` 已绑定后端 [#459 正式合同](https://github.com/pyxm1618/xiaoshuyin/blob/1c0c1573551ccb2b2bf59d42adb0a09df375d417/packages/generated/openapi.json)。

T005 只提供待接手列表与本人接手回执。列表消失不能证明核实或删除。#115 已生成 verifyStaffDataRequestScope，客户端复用现有宿主、精确分派、当次接手回执及请求层，追加与接手相互独立的核实动作。T006 在 T005 组增加此操作，无新增工程路径。未获服务正式回执不宣告可办或已办。T006 交付时无独立已接手索引，故该轮不承诺跨会话找回。申请人进度由 FE-015 负责。受控合成联验不授予生产执行权。

## T007 依赖与交付边界

前端 44efd7c6 原 T006 依赖当前会话内的本人接手回执。现有默认列表仅含未接手项，不能恢复。后端 [#476 正式合同](https://github.com/pyxm1618/xiaoshuyin/blob/db4c6570f97744f6470b7c321443456fa28fd14e/packages/generated/openapi.json) 仅在原 GET 增加可选查询 view=MY_CLAIMED_PENDING_SCOPE，200 沿用原最小列表。前端 FE-001 独立同步候选 6b3d6a0164d331c8acae72914ea072ddfddbe9c7 已核对同源 OpenAPI JSON 和类型的 Git blob，分别为 d44bc95ca3901f076becc5e023d8d2f577fbbe03、3fac59d521fd86148bbba83702c0a304f1aa4821。

五路径已在原任务组和归属内，无新增路径或操作。沿用 FE-001 的生成合同、派生索引和影响记录。正式准入待独立同步合入后复核基线并独审。隔离验证不代替获准运营环境、真实核定依据或删除执行证据。

### T010 对照与证据计划（尚未实施）

- 依据：总产品 § Staff Authority（1976）、总体架构 L639、V1 产品 §22.2 L5894–5929、V1技术 §28.10 L3929–3954。V1-C34，沿已批准 Staff 操作入口/Phase 5。FE AGENTS L5–9,28–34；旧合同与新集成的两个 operation 及其传递 JSON schemas 见证据索引。公开入口 scope 与授权都依当前服务端，不创造新开放决定，不自设专业审核。
- 确有同源宿主 FE apps/operations/account-session-host.ts:11–25（只在内存）、staff-session.ts:94–119,138–155（typed fetch带 no-store；本人主体复核）、operations.tsx:328–385,388–424（退出/revision/pagehide）。现家庭 readPublicEntry 会裁掉版本/原因，不挪用这个裁剪结果；直接复用同一公开 getServiceEntry typed transport。FE编译契约 packages/generated/openapi.d.ts:2488–2502、transport/contract-statuses.ts:13。BE routes/service-entry.ts:9–19 是真实注册、公开无Staff gate、no-store。staff-authority/routes.ts:66–77 和 commands.ts:65–91 由服务端返回当前本人投影；schemas.ts:60–69 描述字段，而不是浏览器权源。
- 可复用的真夹具：BE tests/integration/staff-authority-routes.test.ts:58–88 和 tests/integration/staff-authority-control-plane.test.ts:31–50,70–85 确有受控 synthetic bootstrap 与不同操作员撤 ROOT SERVICE_CONTROL 的例子。tests/setup/safety.ts:47–80 接入应用真实登录；其 login(name) 每次拼随机 code，**不是同一身份重登**。复用 035 私有 loopback kit 的单独 PG/普通应用角色/同源代理/脱敏 browser 宿主方式，不原样跑 035 CONTACTED 脚本：它断言必须写，恰好不是此工作包。独立新夹具需用可重复映射同一合成账户的测试登录 code、退出并获取新 session，由真实 /auth/wechat 回包交给同文档 approved host；确认同 account/person、新 session、无浏览器持久 token。后台 seed/迁移和**另一合成操作员**真实 revoke 作为独立环境设置，绝不算 UI 发出的写；不把它们编进生产包。
- 验收：① 同一应用浏览器真实登录 A 后从“我的当前分派”进入；真实 HTTP 顺序核 A 的授权及公开 GET，实际 DOM 对照同一回包五项，不允许仅写死当前常量的页面；公开请求无凭据。② 重载时未接宿主先不显示，用同 A 新会话再读取；换真实有分派但非 SERVICE_CONTROL 的 B，不给工作入口；可再设 C 只有合法一般 CASE 能力。③ 独立测试操作者从另一合法同库会话调用已有 revoke 原 A 的准确 assignment（测试准备专用，必要时独立 HTTP）；A 的原会话重新读取/重获焦点立即失去入口，之后不请求公开投影；未改原家庭公开路由。④ 确定性组件测试补已取消/滞后、错scope、200 未决 vs 500/网络/无效响应、同一UI连续加载两套合同允许的不同 scope/version文案（避免静态硬编），不伪造两种有效状态之外的 OPEN。正常/负例媒体或计数脱敏。上线前没有凭证或真实开放审批时保持原状。
- 交付分层：五件仅为 AI1 规划候选；待独立 PlanAI2 审、准确基线准入、有限实现/合成验证、独立 Audit2 与准确 CI。无证据不签发。目前不能影响计分/发版。

### T009 独立准入范围
V1-C34 / T004 原语义已涵盖；原 spec 与全部已勾选任务不变，不增加主体、服务、权限或运营行为。唯一变化是辨认后端同一 GET 的响应投影；原默认流程对两套合法合同保持一致。测试参照宿主测试与运营测试，不新增路径归属。本轮 Plan AI 2 对本次真实规划头独立冻结，不得沿用旧 T004 准入。T008 的新写能力和开放范围入口均不在本任务内。
本维护沿现行 spec 的 T004 / V1-C34 范围；归属、主体与授权不变。保留 T010 已合入的只读开放范围、全部原任务状态和既有验证。新 pin 只是隔离兼容探针，不是正式合同同步。单独核对 ME 与原 Case 分派；服务/事件选择投影不得冒充旧列表；空列表合法，故障、错案、撤权均不声称“清单为空”。

## T008 依赖差量与审核判断点
- FE adca8a4c04e157b50644f8d21f508e5a5d75ca35：T001–007 已结，T004 原工作项只读；旧 Audit 1 未冻结 T008。此前运营计划有提案回执，但未在可查工件中找到可消费的已冻结计划或业务代码，故不冒称已有交付。
- BE fcc8f8e5e47a67437080a692db35b3464b492705：packages/contracts/src/referral-schemas.ts、apps/server/api/src/services/referrals.ts:679–792、tests/integration/referral.test.ts:1134–1313。选择视图服务和事件来自准入 provider，空数组合法；POST 回执带 caseId/id/status/version/recordedAt；缺源并非可自报联系人。测试 provider 非现实数据源。
- 共享前端生成合同依赖独立 writer；不在新 GET 已经上游存在时另造本地 DTO。独审必须核 root 六检查及已有归属纪律：只在原组扩展 T008 和一条写 operation，不重新登记重复路径。基线推进时既有实现继承，仅复核此净差。合成真 HTTP/PG 和真实浏览器是验收目标，本包本身只有规划，未运行、未签 Audit1、未提交任何 PR。

- 独立复读：四份上位 Docs 中，V1产品 §22.2 只要实际存在的人工事项；V1技术 §28.10 是显式可撤回且有 scope 的工作人员授权。035 spec FR-005 区别实际联系尝试与点击/排队/计划。BE 079 SQL:1693 单步 version + 1，referral.test.ts:1256–1313 真实隔离 2→3、同键重放/同案错版本/撤权；staff-session.ts:94–154 与 assigned-referrals.ts 现成的受信宿主、GET 与账号核对可复用，但只复查同 case 不够授权原意图。FE 根已有 mock 的单测仅作回归，非真实浏览器办理的证据。
- 私有审计通过只绑定本次五件精确字节和指定分支基线；不是已提交的审计登记或开发验收。正式 planning admission 仍须在适用集成基线中确认真实共享同步、这五件与独立审核记录/仓内 planDigest 相符（tasks.md 归一化历史完成勾选），无影响变化只复核差量；正式准确 Head 独审、CI 及生产来源各自另证。

- 实际预备重绑定：FE exact base 78edc1d8d88fe90cc3039805ea12ba2a4c113fbf；当前 T009 完成记录为 True，T010 已完成，两者原文、组与归属照保。当前前端 contract source dbf9521d3c77b53421ef1c9cf74f50f5ef2ae553；与原 ffb2 已独审私有 S 的转介合同 closure 等值=True，显式选择参数=True。后端真实 dbf9521d3c77b53421ef1c9cf74f50f5ef2ae553 的转介 fixture、source 与正式路由保持原合同。T008 组合候选 213ba9bbe428361d7325bf35e10f473d8e73806c 与已审 da636bb 产品和测试全字节一致，不因正式规划登记变更重跑全部证据。T009 实施及共享以真实远端合并与合后 CI 为准；本地检查不确认远端资格。独立审核者须依据实际 accepted 共享后的最新基线重生成、核五件净差并真实签发 Audit1，原历史引用不当作本轮签发，无正式 PR、不勾完成。
