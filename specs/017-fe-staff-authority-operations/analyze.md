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

## T011 · 审核前证据与验收配方（不是验收回执）
- 最高四源：总产品L1974–1977、V1产品§22.2 L5894–5929、总体技术L634–640、V1技术§28.10 L3929–3954。最小运营知识审核与版本 ≠ 造整套专家/审批台；这里只补一个真实读动作。
- 后端私有396a routes.ts:71–83（no-store受保护HTTP），staff-authority/commands.ts:74–93（唯一真实GLOBAL grant）、schemas.ts:72–82（精确字段）、services/professional-knowledge.ts:2244–2280（事务中及到期复核）、packages/domain/src/professional-knowledge-repository.ts:1118–1155（按真实version UUID键序，取21返回20；同version修订不大于当前修订的最新有效来源snapshot计数。空摘要与计数矛盾时抛错，不返0）。独立真实业务测试tests/integration/staff-professional-knowledge-candidate-list.test.ts:120–334覆盖同名版本/20+1、来源2→2→1、失权、过期、争用、坏数据与零写；不要把这些算作前端测试。不复制专业原稿。
- 现有 FE257e：apps/operations/staff-session.ts:30–37,148–195 的现行会话/投影和 T010，operations.tsx:43–75,342–402 的分派与会话，service-scope.tsx 是独立入口示例但公共GET与此处私有GET不能混。源与脚本摘要见 source-lock.json。
- 浏览器验收必须点真实 React UI：独立一次性PG18.6+pgvector/普通应用role，396a真实API监听loopback，浏览器同源反代；合成新登录→获准宿主→/staff/me→点“查看专业知识候选版本”→GET200→以DOM核语义版本、修订、状态、明示时区、来源2及未核资格，原合法refresh；HTTP/DB核零业务写。当前017 bridge只跑过参考child（含真观察/假child拒），未跑浏览器；原assertion要求child返回真实七字段整页，同时不能为测试把不该上屏的两个内部ID放入DOM。浏览器driver从同源真实响应取得完整页给原断言，另强制DOM真实断言可见业务字段/无受限内容；绝不让单独fetch成功代替点击。必要扩展一次性测试宿主断言允许预期 GET staff/me，分页/401/403另场观察，不能把 setup 的 grant/revoke、合成试验适配或调试路由打进正式包。
- 可复用同一后端测试(140–167)的真实种子和下一页操作：21个真实合成候选中含相同语义版本，按实际returned cursor发第2页，行显示真实1且独立，不自行枚举UUID。真实换不同普通Staff、另一操作员撤回或到期后，重新核查不可见/不继续请求；实际授权端点可合法返回403，失效401；用延迟同源响应切换身份点验不闪旧数据。HTTP500/解析故障另用可控组件测试，不要为了前端演练破坏数据。真零+坏数据后端测试可继承；未做真实前端故障/全流程的部分须如实注明。
- 此规划只证明“有真实可测的契约与可落地的办法”；独立A1→隔离实现+Chrome/PG→独立A2→同源正式FE001+两项唯一规划归属→正常官方准确PR及合后CI。未触正式环境、未占用共享文件写权、未完成整体专业审核运营。证据以实际阶段为准。

A1 对新 f288391a 基线已重新对照：017五件、4份Authority、2个宿主、T010组件、两个正式生成blob与原提案257e完全相同。396a实际返回的nextAfter是后端取21后给前20第20条的versionId；恰20没有下一页。隔离参考kit断言严格限制单业务GET、一条记录；保留该基准，不把其1/1当作新验收。扩展仅在独立临时测试环境：以新建后端合成数据集总数21（注意原种子本身已有一条）→真实页面first20、点下一页1、服务端核真实查询cursor、前后只读快照不变。不在正式入口中插桩、暴露ID或增加调试接口；过期/换号/晚响应对当前状态无副作用，DOM与网络断言都必需。后续真实来源未受理或缺共享生成的，库内业务入口不得启用。

### T011 当前真实合同衔接准备（待独立签发）
后端实际受理 #502 e607b1d259a80bbd137f83a850db492b5645016a / tree321d4e6ae9e892c1adeeb8ff62d9bfab0eab79ea；396a私有已审核的7条业务、合同和测试blob全同，实际发布的双生成字节 FE/BE 同源，经#173同步：99853d5d9f58079e86fcf8a6265e79ddb088a443 / 76c57f58a7afcbaa9fc459034d7f3455398f13cd。当前前端正式 #174 完成 3fb4510d4cabd0d5e775ab66f91a8f667ddb7dd6/tree8ae4cf6f0204a48161d865ac20d22f9a1b442fc6；自己的正式 CI 51956386750。T008、T009、T010 保留已完成状态与原权限、旧任务组；T011仍未勾选。
原私有独立 A2 98209742/treec6728e19 真PG、HTTP、Chrome8/8、164/164；以两个原字节完成当时隔离 host。此轮只把原候选元信息视图接入现行真正 React Operations 宿主、合法生成的 typed GET、同一个内存 StaffSession，候选本体保持原字节，不能把原独审签名直接转用新组合树。首次 401 清当前会话而旧401/403不得影响新账号；失权清原视图并重读分派；入口只认可唯一当前 GLOBAL PROFESSIONAL_REVIEW，不冒资格。实际合法T008使用精确授权、原意图/幂等，不被本次入口覆盖或绕过。7新 transport 定向测试与真实新增宿主用例供 fresh limited 复审。严禁改变已批准旧流程、正式双生成、授权或作任何真实审批。此文件为最薄准备稿，待实际唯一提交窗口及正式新基线，独立A1与确切两新路径归属签发；随后按新组合的实际差额独立A2与正式CI验收。

已形成受控私有组合候选 441c998836fce2211e6cb8e099812dcdd0aefbd4 / tree 3c27c37aa064579cfd296262acfc59a83691362c。相对3fb只有2新文件及2受控宿主，原候选组件精确blob不变，T008/T009/T010实际源仍在。开发新正式typed GET 红7→绿7，现根/运营tsc、运营正式构建、203/203；以同已受理 e607 的精确 tree 真实普通PG18.6、原正式本地打包React及原账户宿主/HTTP/Chrome，新增3/3（⑥与①原工作台来回、真实旧账号迟到401/403不影响新账号）及另2/2真实当前401/403清屏/保合法⑥（这次仅选择新二例，其余3例未重跑）。旧真8场未重复，真实新产品宿主差待独立A2签发；非正式工作账户环境、非上线。

## T012（待独立签发）依赖与有限继承
原父40dd→5d8d 的十二净差仅 U11 与规划/绑定/evidence，四运营原路径、017归属、旧冻结均相同。原 #185 post51978172665 六绿；原产品 c7126889acaa29c7296e4a95e6fd537dfb2104e9/treead18a336da8bb8cdcd27f3ae2c8680c07e9bfb21 私有机械到0670bc09009cbaa952a48ae2d2a9f2d496b14832/tree0db61b5bf930dbc8c3d63a891c7c2064ac9e5f1f，原 Library 源 libfile_81be6b8bf2548191b29c88bb117b190e SHA256 4be55f73c43fab3cd2b4f3c97ba80ef290298fb5daa2b9523e58c38cd77936f1；原独立私有A2 libfile_fe75dd40cba0819196f6d53e2f753fe2（SHA256 88db4aebaba34610c9d3d6e94a0482e4ebfb90e7c5b39631eeca92f39f8697be），原开发普通PG+Chrome 5、原BE 8、FE017 123、独立5/40、双TS/build均是真实旧证据。原5d8d薄规划fb36e98e5ef78c0103c932d360ea18b17cab020f/tree40b05b762b9fd3afa38e7e851c5622e4d65ac4aa由实际旧pin缺GET明确阻断；其同源私有validateSpecs18仅为候审结构。两原精确私有物料 libfile_bd2e403930b0819184e32a4ff6a36896 SHA256 4306b3dbd30172476183c952668995e3f0189c2f4928237fbd9702e8964ba1fb。
现时正式 FE integration 53d3ca6363a13c8872975be07e7c6397ecda53e7/treebcb0cc1b479289e098d292fb3ddb6f6a453d1e66，#186 own52006886247 六检查实际SUCCESS，main未动。5d8d→53d3 的六净差仅正式 contract-source、sync-impact、共享索引、双生成与旧operationCount测试；四运营原源、旧017五件/审核、路径归属、U11成果全部未动。实际机械产品 cc3e5c0f2f15bca13f1c97d3081f13cbe2b41a7e/tree58008a2c3bcade5a30f384d69ca1db240968cc5f sole53d3，原四源码逐blob等旧独审c712，不重跑未影响五真场。实际 BE #504 accepted efa8b919bace1b7b29ad84076d561218b0b19ed8，own CI51998927406 / Spec51998927308均绿。实际官方 f026→efa8 的 route/service/migration118/domain/双生成及原真测试七路径blob全同；FE accepted 双生成精确 6ede7d52c26b64721f62ac0ce75022fc76d3b06c/214d6911ee5aa34a1166913b085dae79cc48ea7f，GET/POST共存、原共享95/566定向正式同步已受理，先前唯一旧计数障碍消除。T012沿已明确读回的 GET getStaffDataRequestScopeVerificationReceipt，bearer/原Idempotency-Key，无body/query。当前两个正式受理门禁已经满足；本规划仍仅在此前真实基线等待独立签发，一切旧审核保持。本任务独立A1、产品最终父复核/A2、实际PR CI及合后签发依序执行。未授予本017改变任何共享、后端、家庭、Main、生产权限。

正式产品交付补正（仅根验证）：governance.mjs:112–123 规定自动验证引用必须为 tests/**/*.test.mjs；1135–1136 规定完成任务的 verify 必须同时在本次实现净路径和 Task Evidence。原 T012 已明确引用既有 tests/fe-017/assigned-data-requests.test.mjs，其 owner 原017、原Plan/ADMISSION已许可，属于此次必须有实际断言的验证路径，不加新归属，不改门禁。故根入口增加真正可执行的回执恢复和原宿主会话替换清理断言：原已审四路径以及原真五场联验证据保持，根测试在缺恢复实现的原父对目标断言真实RED、原已审源＋该验证GREEN。本补正不改T012业务、原GET、旧POST、权限、任务编号/旧任务、其它家庭或共享。原四业务/专题测试逐blob等c712。

## T013（拟稿，禁止当正式签发）
实际FE远端integration b204d99fb995a3e6355662968408631e3238aa43，main7ecd8c72；现有正式OpenAPI没有 /api/v1/staff/capability-grants/targets。后端实际integration 6b809a76127e654f7ba21cb7c04f135f661f058c，main f3a01fd4；不得推断 C3 已正式合后受理。当前用原真私有417a合同和派生索引仅在私有工作树overlay；原66b2105f/treec4745035独立A2 FINAL PASS，原真完整journey、微秒、重供目标、未知与告知继承，原源libfile_485c884652e08191928139dc14cd9128，前一完整journey证据libfile_75f495387e208191bff792b2eb76c72c。原正式T012已完成，现唯一新任务T013未勾。新宿主五产品/测试路径相对正式父为三个新准确归属+两个原017独占：service-scope.tsx与staff-session.ts；不触双属operations.tsx。根VERIFY必须在实际implementation差内含实际可运行新宿主断言，不能只声明老测试。等待真实BE C3/U09接受和共享FE001 exact S，届时原签独立新父重绑、再正式规划/归属PR和产品PR，正式治理不允许目前未有合同的GET，不能绕过。现有audit1留作原历史，不被提前更写。

## S506 实际受理后的私人准备记录（非未来父正式签发）
2026-12-27 当前实际 FE integration 961cab5bacd909b842686b942fe671918a35b68d/tree c5e29537d4fbd7aafc25600bd0c1646eb005176d，main7ecd8c72；实际 BE integration 6aee1a938cde794a29f2da99aae928113524e94b/tree404f5e051e1eabde424df9ded721514da8f0f6fc，main f3a01fd4。实际双生成 blob 78b5f5be5ef312dec93df3204b69a33edc53fe9c／d87a93adb4c29132c57689ae9cf4a6ce17dee788。S506 #189 自身正式后验52084549640，是此轮合法私有结构验证的实际父；不提前签未来U09/013正式产品父。原产品私有00445481/treeb32ea，原共享guard私有组合cf438ed5/tree6e8f14d及真实1/1证据保持。d570→实际961只有两契约绑定metadata，guard/生成与原真实组合字节一致；五原运营文件机械恢复不掺新逻辑。R2批准的机器组 plan blob5bfb085bcbb4d281fa5f42b41e49413e37621266 保持原件。仅此次实际父依赖状态记录变化。三新路径所有权尚未正式登记，现阶段不签A1、不PR、不改shared/owner。等家庭U09+013真实合后六绿、掌门唯一窗，再真实当前父有限A1，正式规划/登记、产品A2和正式CI。

## T014 可核真实来源与最短新增验收
- BE冻结6aee1a93 L9与现integratation 17b42d7 同blob08da48cb8c77baa7c2bf0bb3e382684a3ecdce82；#502已合e607b1d2。现已有实际合格普通PG/HTTP端点。V1产品§22.2、技术§28.10最小权限不动。BE测试 L102–112真实创建/账号，140–167真实同版本多候选与分页。HTTP不缺字段。
- #178实际合e379d97e（2d5e0b39 A2 37/37、真实挂载5/5并继承8/8），现4a355834 L32–34保有已校验versionId，但L85–89仅5列，无可读全ID；宿主L77–78,585–586只挂该组件，无另一视图。原test L4–5同号异ID仅decoder/reader断言，非DOM可辨。旧A2 verdict的“不泄露内部ID”沿FE本地spec L135过度限定了BE已允许显示的versionId。故更正映射不是新功能；knowledgeId不得展示。时间精度也是原BE L9，现r.time已保留原ISO但可视北京时间秒，可在同一展开必须可见原UTC ISO毫秒时间，而不重写时间逻辑。
- 真新夹具：使用现已接受且匹配该接口真实BE exact，复用原独立普通PG18.6/vector+真实loopback Fastify与工作人员fixture。用createKnowledgeCandidate真实创建两条不同knowledge/versionId，semanticVersion都1.0.1、revision1、PENDING、相同有效来源条数（优先均合法0/真实空hash，或复用相同2条）。若两次create实际到达略异，在一次性合成库由fixture setup单独将这两条真记录updated_at置同一个确定UTC毫秒，再通过原真实GET验证两条原可读字段同且versionId distinct、仍eligible；不把夹具写入生产，不能编造返回。真实网页登录当前获准合成账户；Mac同源私有真实产品构建，headless Chrome从已受控真实认证登录→本人分派→点击候选。child只接loopback baseURL和loginCode，不能提前注入expectedId或用mock替换接口；从其实际GET取得expected IDs，按实际UI行顺序分别展开，断言可见完整UUID文本精确值（不是隐藏DOM/网络文本/attr）。还必须在两个展开中分别断言可见UTC完整ISO毫秒文本与各自真实GET.updatedAt精确相等（严禁仅从time.dateTime属性读取）。旧正式树明确包含合格两行后，分别记录缺可辨完整ID、缺可见精确UTC毫秒这两项RED，不能因其中一项失败而跳过另一项断言；同一夹具新树两项均须GREEN。新定向root测试使用现有路径补最薄实际呈现或原值保持；若根环境无DOM则明确以真实Chrome作为render红绿证据，不拿grep/decoder冒充UI。
- 新同一浏览器多一步实际撤权→原scope复核/重读→已展开完整标识不可见；授权/撤权为合成环境setup，目标业务无写；真实API观测业务仅现有GET，认证例外，业务版本/来源快照真正前后不变。原8/5不重新跑；新UI保持原五列避免破坏旧定位。原分页测试及游标机制继承，非必要不额外造21数据。原A2确证归档和同机 fixture 可用见source-lock。计划AI1非A1签出/施工/新CI。下一真实动作：独立限量A1核两路径、兼容冻结及真实同号同秒夹具，通过即由原writer私有开发。

## T013/T014 共同纯P私人准备（未签，旧记录为历史）
实际官方FE48192ed38ec90db3107c156e535d21525bc90afc/tree9afb358beb0c4c22bd3f44c630180dc8999e651b。#192实际尚未合入；本私有草稿使用已独审候选796d62f57d27dc34791de27d5f18e4091cdece3d/tree6679a38f2b2cbc4768d3ee6da829f7f775067fb5，仅预计该范围图用于结构检验，非实际正式父。T013原真实产品68b44239/tree2bf581cb、T014原真实产品25b0e726/treea513e0cd各自保持真实独立证据，前者5运营源/根测、后者2原017路径零交集，旧T011仅可辨性原句授权范围修正，不新增权限。两个未勾任务并列原任务组，T013原三个精确新owner拟登记；T014原路径和候选GET已入组，不另登记。共同5件必须在实际#192合后六绿的新父由两个原独立签者分别确认其适用性，再形成一份真正共同Audit1，不拼历史签名、不替代过去证据。此稿无产品/完成标记、binding/evidence或正式签署；等待掌门真实窗口。在T013产品优先、T014随后不互相阻碍的前提下准备。

## 实际正式父重绑（未签）
#192 已正式合入 b393912447e56b7cf1af58a4c8cc0dc34b332d0b/tree6679a38f2b2cbc4768d3ee6da829f7f775067fb5，own post52093771406 六项 SUCCESS；实读当前GitHub integration 与该父一致，tree与原796d62f候选逐对象相同。保留原T013/T014范围、旧任务、三个精确拟归属及原独立审核材料，未执行产品或签发。

## T015（未签私有薄准备，不占正式窗）

实际官方 FE c7df264005427256d20fdce72ab8f26c504d7ccd/tree5ec3f4838cf93278d4aa114fc2505df6e8694b39、#194 own52096798840 六项成功。保持T013/T014当前未勾及原共同A1，此次不签旧或未来父。真实共同产品eaa029827dce49190f5744c993e9d3d9d178c024/c337c5a42b6990fb9e2964abcd7f0db6d2e18450仍private（两个权限controller归StaffSession、旧缺React根红已在其原包120/120验证）；原⑤ edbaf90/a85dc2d2、组合039134a/56fcf938、真实BE9f2a，真3Chrome/PG、99定向、原A2 libfile_77c79f5aa6548191bc40c59acf74a290。原六源机械私有新父3f7965d9f61924954ce514e2e37d362caabb7d85/d0a3dd5bdff6ed54cde4cdeb5305dbea363bcb42 solec7df。最新私有组合a506210fb2717e0bdfa90386e874b976b0f489ea/tree4539ee99bb02dc2468a53ef9daf8a9d5381ed558 soleeaa，其他五个⑤文件逐blob等原，staff-session只添加原46行于三个实际冲突同点（import/interface/work变量），两个权限controller及四退休清理保持；共同实际根only新交叉probe1/1，两个work换号取消、迟到清除、零POST，此为独立合成验证，不是正式联调。原真实3/99不重复。
后端合成 e3d63a 系列仍private，当前正式生成仍没有 OUTCOME_SELECTION；两原POST operation已存在但不能冒称第三视图正式。等待真实BE及FE001唯一writer正式受理、共同T013/T014/U19产品真实最新父，不继承旧产品metadata；届时用同组实际最新T号、仅四新ownership和原真实六源、当前精确共享/版本进行独立签与后续A2。当前结构验证即使能识别已有GET/POST路径，不代表新增view已受理或准入。原独立A1/A2按原组合有效，不伪造新的正式签。


## 四 Slice／五任务共同私有采用预检（未签）

实际已受理 FE b7530c7b0c7db5fed356eafdba7b724c16b3af67/tree c337c5a42b6990fb9e2964abcd7f0db6d2e18450（#195 own52099574814 六项真绿）；本机共同私有父为独审真实 FE001 9209d39976b13abdb5ede4e02d4cffa03f197c84/tree caf76150381bba9c77dc91f54a1d9c44be5fcda9，与 BE 私有3ff5bd00095e0f09e43c02851b364991a1dc24c9两生成 9d7b7252/18e8d8f9 原字节一致；均非正式当前pin。原5私有计划4fee36fe和四路径登记原字节保留，实际 #195 已核 T013、T014 [x] 两条，合体仅追加 T015 [ ]。原d867e6f2 六源真实组合 libfile_351a000566308191ac691196f3a14d93，旧真Chrome/PG和独立A2繼承；待正式独立新签，未写共享、未新增授权。
正式准备仍须实际BE新源合后六绿、唯一FE001 S正式受理、真实当前父的原各owner独立A1/五规范签发、纯P正式受理。仅机械预检，不标任务完成、不更新正式pin、旧audit1原样保留，不提前伪签或写正式绑定。


## 实际 #196 同源正式父重绑（新增本次事实，待独立签）

实际 GitHub FE integration/dot-v1 569f106cad942dff56df1bfc3092f86af42579dc/tree ff78862976012678ae8cdc5a4806ab01ea631024，#196 普通合并 ordered[b7530c7b0c7db5fed356eafdba7b724c16b3af67,60e60f2e1a8d4e29c330dc771b65832db348bfe3]，自身实际 push 52122928056 attempt1，App15368 六检查均 SUCCESS，Main 7ecd8c725b4b8d50ab09e8225343107567d91828 未改。真实 BE 现势 b5a21d669208e7367303701595fbdfc0ad91a6cd/tree e026e3c0651b26235877ca92e68b6425726540df，正式#510同审完整树，own CI 52117122292 + Spec 52117122318 均 SUCCESS、双G1/Full Integration 真绿。FE #196实际两生成 JSON9d7b7252e87989b034d2935d8d091021babde36c/d.ts18e8d8f9c64c630397cca37b49874576bd34f1ff 与原受审私有9209d精确相等，整树相较9209d仅正式 .specify/contract-source.json 与 .specify/sync-impact.json 两记录不同，原既属源码、治理、测试、原Docs、任务、归属、共享实现无变化。本次复用原四feature五task 21 原审产品字节及原共同规划，原全部已完成项与旧审记录保留；未发布/未替签，实际 P 应独立 A1 绑定当前真实父及五份规范，后正式六门禁与合后六绿，方采用原产品与此真实产品父的新绑定/A2。上方此前历史时间的私有或未受理状态由此真实受理事实更新，不冒签、不重做已验PG、无生产/真机。

## T016 · 原经办人已核定后仍待处理的最小只读续签（未签）

原真缺口 libfile_60952410c4388191aeec3f948508c862：实际 FE b7530c7b/BE b5a21d66 已核物理提交后冷登，旧两列表真空且不能查原范围；本人家庭详情有真实状态/期限/待处理类别；Staff 家庭详情不可用、现有仅原键回执不适合新登录，原业务快照不变。原私有独立 A1 libfile_b0c9df3c67f08191adbe0e5646bc379a。原 BE 77d9a7e9452dc59f95f2ac8887d2c9fc9dc3373a/tree31356b1475063071f1f6cfee9af62d6aee982c81 fresh A2，原 FE001 0caf11cf56aa57835d5dac15b188fa805cc9070a/tree3fe7fc832fd2430353fd3d7e398548e5ef4b98c6 fresh A2，实际联合候选 6f20d25cb8acfe8b59bd6a91d920f5548f4af7c1/tree068e57764889b33a44ae7cdd8d4a7a6695541756 原五路径 c4653d630935f48c6800a443ca9518a3ffa5daff，durable libfile_753f8caf9be48191b8710cf2a8a91e89 SHA256 819607b1416c1a33c7c4852dec76586922797d7af4733ec20fdaf928d8193f07。真实普通 PG18.6、pgvector0.8.7、ordinary-role TCP 与生产格式 Chrome 四场：冷登真实同原经办返回200五字段与九类别，真503故障/实际404撤权均清结果，同人新授及另一合法 Staff 仅真实空；原 request/slot/audit/manifest/stop 完全不变，浏览器业务写0。双 TS/build、目标68/68、FE017+共享transport236/236、运营118/118（计数重叠），独立联合 A2 PASS libfile_6c433d2726cc81919948266c1b66b47a SHA256 966c8a5da1246e58b13c2fd0d42457d7df834dbb037365d1669445a889d90717。无生产开启或实际删除；未造 PARTIAL/FAILED 的实库状态，定向契约覆盖两枚举。

实际 BE #513 integration/dot-v1 f8e830b0a089cede767b232676ff7243ba67948f/tree712be902989f34cfebbe3f42e38a9dac67caaf05，CI52147928874、Spec52147928807 SUCCESS。实际 FE #201 正常合并父 e051a1d060a97b8298b8fd4f7428334405bf33cd/tree014312e4e8a704bdd47b2c805e52662227b7a1b4，own run52153648954 实际六项 SUCCESS（同精确 head、conclusion success）；本草稿仍待独立规划签发。当前真实源 FE/BE 两生成 JSONd27736e818c9f3f5f8c1b5b569cc39641b67cf45/d.ts f13e42d362b81b3c5acce284290aadc7402244ba 完全一致，FE001 七实际源码/测试路径与原0caf逐 blob 相等。当前新父 T015 已完成，原 T001–015 全部保留。原五源无冲突实际私有机械应用于 e051，候选1ac0c37b7beaeb4924055801ca44a54701d4532f/tree966bc9ca070ea5e773f9725b13c0ec0b96a59707，逐行比较五源的实际插入/删除完全相等；新父 operations.tsx 与 staff-session.ts 已有 T015 真实独立宿主/方法，原新增差额及退休行为均保留，其它三个原文件完全相等。所有五路径当前已有合法017 ownership（operations.tsx 017/018），无需登记。无共享修改或其它任务变化。

只在真实 #201 own6 后、当前父及 BE/FE 合同仍真实相符、独立 A1 精确签后才提交纯 P（不夹产品或 metadata），原 T016 未勾；真实 P own6 后按届时实际父重新核精准五原源/Task Evidence/Binding、独立有限 A2 后才提交精确产品 PR。后端无关纯登记仍须按真实完整契约/Docs freshness 检查；源不漂时不得重跑不受影响的原四场。仅 integration；Main、生产保持。

## T017 · 原冻结五件与私有产品证明继承（未签）

未签私有准备，只在实际独审 S 811e629a9afb5de173313ce9c2cc3ce840b5e3d6/tree e3e4dd5ccdbf5b6fdcf4c25f659461c27b067128 上作结构校验。真实正式 FE integration 仍 fc9209c36b9fd4950407587ce72d6d39c719e438，尚未正式接收新 GET。BE #518 真实已合 04b4af594ba0073754edb9f2f00291a0971ffc1a/tree d79a34fe742825b2980962c5dad9a10d6f78ad11，已核 Spec 52333389652 success，own 52333389741 仍 in_progress（双 G1 尚在运行）。正式后端及 FE001 S 受理的前置均未解除。本节 CONTRACT/ADMISSION 只是私有真实生成合同上的候审范围，绝非现正式父上准入。

前端实际 fc9209c36b9fd4950407587ce72d6d39c719e438；后端 a4a0b8400a163063e24a10793edc3f75b5785425。最高 V1 产品 §22.2 L5894–5928、技术 §28.10 L3929–3963；正式 017 spec L36–50 三独立状态/全生命周期、L109–115 专业行政权限；025 SQL L26–50/64–96、L224–276 当前有效GLOBAL Account/Person、L483–493 ADMIN 行读；后续迁移授权边界由 BE R1.1 原证。原 candidate-list/spec.md blob08da48cb8c77baa7c2bf0bb3e382684a3ecdce82 明确候选独立且排非候选，本项不更改。服务 readProfessionalCandidateMetadata L2247–2279 的真实session锁/epoch和末授权，C3 commands L74–91，repo candidate L1118…；当前正式GET无 released-versions，不能按已有操作宣称可用。原真实发布fixture tests/professional-knowledge-consumption.integration.test.ts L300–378，已存在原合法退役 service L1406–1444/repo L919–945，不准强写历史。
FC 原产品路径 blob：professional-candidates.tsx 71ded280f089472558f149f3b22d152189daba5b；staff-session.ts 82eb37fa8f70159d72dddb3afeaf4e010ffd10e7；operations.tsx 525b50000eac166b134704c6c96acb72f2e818a9；registry 2c770cce50aab3f3c5689a1d416e7523b3cb5859；FE017 spec d94274fbae8a447598fcead6ec1781cb48e52f62，tasks 85aeb82c8d5baef2c11ddee064396c96b404d490，原旧T001–016。FE正式pin 636bcb9b77d3ca456306216786f37c0911845359；BE与FE真实相同 d.ts e5d584508b0638af7b14187ab806cf02d0272b9b，原L279–286只有candidate；新真实GET待后端正式接受与FE001同步，当前不得新正式PR。BE R1.1 候审原件 /agent_notes/xiaoshuyin-017-ops-released-version-list-r1-1-20261228.json，SHA256 1fc09110546443fa8285294684553232db3c14013a96aece725a8cc2326ab249。仅候审五件，非当前仓中实际改动，不冒签或测试。

原五规划 SHA256 a778ecd006ec3b537e6386cb982d1685c7e7519b9070ab13ef1296c11487b595，原独立A1报告 SHA256 1b47caeb55c6877054595293fc8ac014763245dec44838f9354f9a5929db83ed。原 BE R2 私有 c6603e2ca0005b64e53a45c1cbb735b19c036554/tree d79a34fe742825b2980962c5dad9a10d6f78ad11，实际 #518 合并树一致；FE 原独审 S 601fdaba 与新私人 811e629 只两 .specify 元数据变化，六个其它源码/生成件/测试字节完全相等。双生成 JSON 3f45e443b840d75b0b1a58fe49c3b2cd1e2f0cda、d.ts 488fdf470688956675da0cc5f62c439ad09461d3；精确实际 GET listStaffProfessionalKnowledgeReleasedVersions，五状态 200/401/403/422/500，八字段、NOT_ASSESSED 及20条可选UUID after 合同核实。新私有 S libfile_7f21a844a9ac8191a231078048259bc6 SHA ce75527553c753f524ce7e063ee6b44df483f25290b41e2d9ff877281cf80baf。原独审产品 9814eb8e10f4ebb7b7c7f273b538bd28f62b6750/tree d7e84e4923cbb5c113b90f670597f13bf5840048 sole601fdaba，原源包 libfile_2c23493654608191b8c05a8eaa0677ef SHA210795d0bc292ef99596b4e86616709350565114446fb3f5deb7a37645fa5274，实际普通PG18.6/vector0.8.7/真实TCP+Chrome9/9，346/346、双TS0及实际Vite正式格式构建。全新独立产品A2真实PASS，独审包 SHA256 5db4293a314a62db65377ed200c2d8fdbe1e72c1c0caa0a02c324bff6b354774，定向185/185及三场独立实际PG/Chrome；所有浏览器零业务写，无真实业务/专业批准及生产。EXPIRED 只是合法登记枚举，不称实际 producer 已证。原旧任务 T001–T016、原 audit1.json 字节及原权限归属（operations.tsx 017/018，其余017）保留，不开新路径。上述原分析是历史，现势以上方和本段为准。待真实 BE #518 自有6、FE001 正式 S 合后6、当前正式父无漂，才原五件及唯一任务编号正式独立签发、P 自有6、产品真实绑定/有限A2及正式PR；不在私人S或未签稿提前解除正式依赖。

## T017 · #518/#211 实际正式父已受理（本五件仍待独立 A1）

本段更新上方及五件中的旧私人状态、GAP叙述，只证明真实上游同源和实际正式父已受理，并非 T017 规划已签、产品已完成或生产开放。实际 BE integration/dot-v1 04b4af594ba0073754edb9f2f00291a0971ffc1a，tree d79a34fe742825b2980962c5dad9a10d6f78ad11，正常合并 ordered[a4a0b8400a163063e24a10793edc3f75b5785425,c6603e2ca0005b64e53a45c1cbb735b19c036554]。#518 自有 push run 52333389741 exact 04b4、completed SUCCESS，Contract/Static Checks/DB Migration/Unit Tests/Integration Tests、Full Integration Tests 以及双 G1 均实际 SUCCESS；Spec run 52333389652 exact 04b4 SUCCESS。BE Main f3a01fd45771c0a72da63b43fdcf9cae303670be 未动。独立实际 GitHub tree 非截断，所有10份 Authority 与两生成件 blob 与 FE 已接收 pin 完全一致。

实际 FE integration/dot-v1 a0111473ad2871455de1029543f501775b83ff93/tree e3e4dd5ccdbf5b6fdcf4c25f659461c27b067128，#211 正常合并 ordered[fc9209c36b9fd4950407587ce72d6d39c719e438,811e629a9afb5de173313ce9c2cc3ce840b5e3d6]，合后 own push 52341483245 exact a0111473、completed SUCCESS，Governance Self-tests、Authority Integrity、Static Checks、Contract Check、Bootstrap Verification、Spec Governance 六个真实 check run 各为 App15368 SUCCESS。FE Main 7ecd8c725b4b8d50ab09e8225343107567d91828 未动。实际新 S 整树和已独审 811e629 完全相同，生成 JSON 3f45e443b840d75b0b1a58fe49c3b2cd1e2f0cda/d.ts 488fdf470688956675da0cc5f62c439ad09461d3；准确 GET listStaffProfessionalKnowledgeReleasedVersions 已在正式同源 pin，五状态、8字段、NOT_ASSESSED、20+1及真实来源约束不变。原私人 S 相对 601fdaba 只两份同源 metadata 更新，功能源码/生成/测试不变，继承原已独A2。

本未签 P 在真实 a0111473 只应用原 ac159b 五文件净差，此外仅 analyze.md 新增此精确正式父事实；其余四规划逐 blob 保留，旧 audit1.json 569ebbeea3c0d0736ef8c78198be336c5033bff3、ownership 2c770cce50aab3f3c5689a1d416e7523b3cb5859、旧 T001–T016 全部保持，T017 未勾，无新路径、无共享写。原9814eb8四源随后仅机械预接且逐Git blob/SHA256一致，原 9/9、346/346及独审3/3、185/185不重复。正式上游依赖已经真实收口，但本规划仍需独立原 A1 基于真实父和五件摘要签发；获得掌门唯一正式窗、P CI/合后6后，再真实产品绑定与必要有限A2。此时无 PR、无正式签名、无 Task Evidence、未提交未合并、无生产/真实专业批准。若正式 refs 或合同变化须先复核实际差量。

## T018 · BE #519 / FE #216 正式父事实与原冻结证据继承（本五档仍待独立 A1）

前述 T017 私有状态为历史，现 T017 已正式完成，U05 T022 完成。实际 FE integration/dot-v1 9fbf1a27f3e5d705218a761b4f43b29c84a956b4 / tree 92cbd58767a68641eb84996c95586d970bed8fd4，#216 ordered[709f597e7c2800afadc3d1f07ee3112c9fe11da2,64e77bfd79abe0b989705287bfba5257828e9392]；真实 own push 52363342184 attempt1 exact 9fbf completed SUCCESS，6 个 Governance Self-tests/Spec Governance/Bootstrap Verification/Contract Check/Static Checks/Authority Integrity 逐项成功。BE integration/dot-v1 fb6f8b08b6a924d1ee0dcb32dacca0d26676d9f5 / tree 46906becf368dcad591ca930abc9ad3f6e21e2a9，#519 ordered[04b4af594ba0073754edb9f2f00291a0971ffc1a,1688cc25bef6f12be7084285555431a03a6ff891]，真实 own push CI52357357091/Spec52357357181 attempt1 exact fb6f SUCCESS，六必需及双 G1 / Full Integration 逐项成功；Draft feedback 非 merge check SKIPPED。双方 Main FE7ecd8c725b4b8d50ab09e8225343107567d91828、BEf3a01fd45771c0a72da63b43fdcf9cae303670be 未动。本 BE 对原私有 a95f8ad5 真实 net 仅 scripts/g1-case-inventory.json 及原 safety-enter-hold/safety-integration-matrix/safety-resolve-risk 三 integration tests，不改业务/生成件。

FE contract-source exact fb6f8b08；BE/FE 两 raw 逐字 cmp：JSON b72ccf5c20fb0194fe6ef9bcf3c0135fc8af602e SHA256 e79229f03281d8cc14c81672f0f2e969a231962d66b7186aa7daf30fa3dbe0ec；d.ts e3d5d2e2bd4ea13fdb6bff9640b14e907f59f841 SHA256 2be6e671c06e1bdb08bf9e03e2f2211b41abc0ba553930289aca9bbe506a0a46。Authority pin d6081325376e1abfb9f5348ca63e5c30a58dbe21 的十原件与实际 BE raw/SHA256 完全同；V1 产品 blob41a04a12db3d3a6ce59141e136de968f8a4944ee L5894–5930，技术 blob27a5960fc9b2a8adeb4ce9b44082d0af627ce05e L3575–3603/3929–3943/4031–4039，原 021 blob2b089c888c71a4b149aa54456e1f9a7cab0bb8d1 L250–299/489–506。已读正式 BE openapi-spec.ts:743、staff-authority/routes.ts:115–150，真实唯一 GET、当前认证、实际授权读取、送达前重核、无 ETag，真实 OpenAPI 七状态/全部 private,no-store/严格三态UTC6。正式共享六文件（两 generated、transport index/statuses/response-contract、contract-test）与独审私有3721024e069a68ab96d09a9c74a61b572e9fde99/tree32572e2178fd0c47dfc9183962538eff39f11b72 完全同 blob，独 A2 libfile_68541efac53481919dbf0e0bb08306f0 SHA7dc3679eb750a5ba86e1b44fcbea7472fd822e6c6c37219ef00a4305e801e204。009/C2 SH01 R1 四件摘要 d63a7f128ef16f47230af05d83cfa99dbdd80b201cfe3d28e1fa6cceabc66e95；原守卫附件 SHA3a12c19b9dabceb1568542db4aa4154fe47106f94837dfcc3038a48365972b9f，独立 BE A1 SHAa8f16a5c41f0a8ab37e3c9bb11e6e023c0f33a55d9a7eedb4595f68269274651；原实际 BE 私有 A2 及正式合同已接收，不新增专业决定或解除。

原 FE T018 五档预规划 manifest 22f304e7ea13ec578be7074aa2cd7cfa967ff3ec08f1e2ea6ea4cb2f98cb3b8b、独立 A1 SHA7fd2d4fa3264528d192c48ee7092c9972dd1005eb693fa1ee125eb4e083ca08e。实际私有独立 6836d2523c2d1ea5c4bdbb5e7a0ffc6ad624dbd5/tree2a22dc0a81fded1dcf5a1ae993750dacdbd7f203，合体1d9443558f11ca6f8de6045c6f204582863a3b72/tree4cbd8588fe3efdd05b24f3f4667efb5ed04017d8，耐久源 libfile_d5ce5e753ec88191ac029e67943aceca 156234 B SHA49184fb6a4494128327caa1bd9c9ec71050f7cac0b6d7191fe3a94dad2cb7f71、原另下载 cmp 与35清单通过。原 6/6 真普通 PG18.6/115迁移/PGvector0.8.7、真实 TCP/Chrome（登记原时刻、确证未登记、矛盾不可确认、真503、父授撤回、换号旧回），Hold GET7、合成登录POST6、其它业务写0；46/46双TS/Vite，合体150/150双TS/Vite。独立产品A2 PASS 正本 libfile_824f209281788191a3940f7bbc698cee 10270 B，今已独立下载 SHA256 c3325dc901c78e93c39376bcec70f0d4b64ec1c2ed77683466ca79954dca7754、5清单 OK 并实读报告。独审新一场真实普通PG/TCP+Chrome 同宿主双合法分派、暂停登记→返回→候选→曾发布→返回→暂停登记，Hold GET2/候选GET1/曾发布GET1/staff-me GET11/合成认证POST1/其它业务写0，两个视图不串、原时间不泄；真实构建逐文件相等。查询历史内容证据继承此前原专业产品独审，不冒称新临床或生产。真新父适用的原证据无需重跑。

原① 9814eb8e10f4ebb7b7c7f273b538bd28f62b6750 的六相关业务/测试锚点与正式 709f/9fbf 实际逐 blob 一致。已审 9814→1d944 四路径净差 SHA256 41e5e75cef4446983539506a3700d5c50f776b41479c4af8d2b4a4684afa3ccb，原实际临时 index apply 通过，原合体四 blob f0f03699e743d6e61c4e498575f221d15811f5b4/84deb241dd75fe0d56a51e6027ef9b43185bf644/f1cad01e1172e879389c5b0ca524f95197476f7c/77c8930f68d6212612448b8c28e3d82a1107c2a6；不用旧独片已解决的 import 邻接冲突，不覆盖正式 T017 和 T022。原 ownership blob2c770cce50aab3f3c5689a1d416e7523b3cb5859，双归属 017/018 完整。本纯 P 只新五档、原 audit1 保留待独立复签；原全部已完成任务不动，T018 未勾、原 ADMISSION 仅增加本 task 与 GET。先实际 A1 续签并 P 正式受理、后原四源绑定正式现父及独立有限产品 A2/CI/合后验收。不混产品/raw、不发 PR、不自签、不测试、不生产。
