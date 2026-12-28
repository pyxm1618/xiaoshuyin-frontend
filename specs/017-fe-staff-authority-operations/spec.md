# FE-017 运营端工作人员本人分派

**Slice**: FE-017
**Kind**: BUSINESS
**Business Semantics**: CHANGED
**Phase**: Phase 5：长期资料、安全运营与权利
**状态**：FR-01 本人只读沿用原冻结。沿用本人有效 DATA_RIGHTS 个案分派内的 T005 接手登记，保留 T006 同页范围核实。T007 本人重登继续核实待独立审核。

## Scope

- 工作人员通过现有 Account 会话宿主进入独立运营端，查看服务端返回的本人当前有效分派。沿用 capability、GLOBAL／CASE 作用域及获准的家庭与个案标识。分派 ID 用于列表识别，`parentGrantId` 仅属于批准接收的原始响应。
- 核对当前宿主绑定的 Account／Person。登录、切换账号及失效由现有宿主承接。只在内存保有当前会话数据。换人、会话失效或退出时清屏并取消旧读取。采用响应前再次核对会话，丢弃在途或已回包尚未采用的旧结果。
- 原 FR-01 覆盖运营端本人读取和恢复状态、独立浏览器应用与适用验证。目标运营流程、会话来源、接收字段和展示范围按 Owner、运营及认证负责人的批准执行。

- T004 从本人当前分派主动打开获准个案，仅显示服务端返回的待处理转介状态、版本与记录时间。按当前会话和个案采用结果，换号、失效或返回后清除。

- T005 当前工作人员从本人有效 DATA_RIGHTS 精确个案分派打开待核对申请，由本人明确选中并接手一条。接手只登记范围核对，现有转介沿原入口。

- T006 同页路径仅从本人当次获准的准确接手回执进入范围核实。说明核实会启动处理并停止已核实范围的使用，另行明确确认才提交。服务核实来源与适用范围，不展示原文，不允许手填申请编号。

- T007 仅为重登后新增独立的服务端本人待核来源。当前重新获准的本人查询结果可单独发起核实，无需旧接手回执。原 T006 同页路径仍须有效回执。

## Non-goals

FR-02 权限授予与撤销、FR-03 重放及审计、FR-04 首授与同环境准确读回各保留原责任及验收。Safety、资料核对后续处置、专业审发、质量抽查、开放管理及其他业务处理各依原批准。家庭侧 Journey 和 Step 4 归其原工作线。

## Upstream Traceability

[AUTH:V1-PRODUCT] V1-C34
[AUTH:V1-TECHNICAL] Phase 5：长期资料、安全运营与权利

V1 产品 §22.2；V1 技术 §§4、28.10 D8、28A；C3-01–07、C3-09 及其已合入的 Staff API 合同。Actor 身份、专业资格与业务权限各自独立。Family Manager / Guardian、普通 Staff 或已认证 Account 均须由服务端依据当前 capability、scope 和 assignment 裁定每次操作。 [C3 Spec](https://github.com/pyxm1618/xiaoshuyin/blob/118504d15a19b181ad4d8952e4ee76c62569fa13/specs/phase5-c3-staff-assignment-control-plane/spec.md) · [C3 API](https://github.com/pyxm1618/xiaoshuyin/blob/118504d15a19b181ad4d8952e4ee76c62569fa13/specs/phase5-c3-staff-assignment-control-plane/contracts/staff-authority-api.openapi.yaml)

## Business Semantics Assessment

运营端展示工作人员本人当前有效分派，属于用户可观察业务投影。服务端裁定身份、权限、作用域、有效期和失效。只读分派不会授予其它操作。T005 的接手登记由服务核验，申请仍为 PENDING。独立运营端沿既有工程设计前进，实际目标会话、受众和披露由对应负责人批准。 [前端工程技术设计](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/94d10eaadeb5971fb192f16a64641dd8c70666c1/Docs/frontend/engineering/V1%E5%89%8D%E7%AB%AF%E5%B7%A5%E7%A8%8B%E6%8A%80%E6%9C%AF%E8%AE%BE%E8%AE%A1.md#v1-最小运营端工程归属)

## Backend and Contract Dependencies

[CONTRACT] GET /api/v1/staff/me

FR-01 的本人分派操作是 `getStaffMe`。前端以工程准入候选 `e8bd03b10d23ce2306ac42a291bf90efc1917466` 为基础，合同父为 `f6500cc9489229e0eb95fbdc21cee6f03e9e9c2c`。合同锁定后端已发布的 `6df6aaa0c7cf4de73a21a51e1f2fb219841d8e48`，OpenAPI JSON blob 为 `06d2a48c39c52d7c5363448a4d5b54d8cc565e7f`，TypeScript blob 为 `b10c697392dc6d4bf236b9feba00c28765b4a9e6`。正式响应为 200、401、500。运营入口保护层的 403 作为拒绝处理。 [正式 JSON](https://github.com/pyxm1618/xiaoshuyin/blob/6df6aaa0c7cf4de73a21a51e1f2fb219841d8e48/packages/generated/openapi.json) · [正式类型](https://github.com/pyxm1618/xiaoshuyin/blob/6df6aaa0c7cf4de73a21a51e1f2fb219841d8e48/packages/generated/openapi.d.ts)

[CONTRACT] GET /api/v1/staff/cases/{id}/referrals
[CONTRACT] POST /api/v1/staff/cases/{id}/referrals/{referralId}/contacted

后端 #419 已合入 `fedff1331474ec97f30926ec8cdaed0761c5e0c5`，本仓 Main 的正式生成合同已有 `listStaffCaseReferrals`。按当前认证的同案本人分派读取，只返回可披露的 ACCEPTED、CONTACTED 项及服务端记录时间。401 表示会话失效，404 为统一不可见，授权空、错误与失效分别处理。

[CONTRACT] GET /api/v1/staff/cases/{caseId}/data-requests
[CONTRACT] POST /api/v1/staff/cases/{caseId}/data-requests/{requestId}/claim

#440 已发布于 `3b4564373447c38409d2451cf836546695d4d99c`。工作人员必须持有对应的当前全局 DATA_RIGHTS 授予和本人唯一精确 CASE 分派，最终由服务判断。列表只返回待接手的申请编号、类型、范围和提交时间及不透明游标。接手 POST 发送严格空对象和该次独立幂等键，成功仅以 200 回执中准确申请编号和服务时间为准。申请仍待范围核对。 [正式路由](https://github.com/pyxm1618/xiaoshuyin/blob/3b4564373447c38409d2451cf836546695d4d99c/apps/server/api/src/routes/data-requests.ts)

T006 使用正式后端 `1c0c1573551ccb2b2bf59d42adb0a09df375d417`。

[CONTRACT] POST /api/v1/staff/cases/{caseId}/data-requests/{requestId}/verify-scope

复核同一工作人员当前 GLOBAL DATA_RIGHTS 和唯一精确 CASE 分派。核实发送空对象及独立幂等键，核准确 200 的 requestId、verifiedAt 和 onlineDueAt。服务负责来源证明、期限和实际处置。

## Acceptance Scenarios

| ID | 需求与最小验收 |
| --- | --- |
| FR-01 | 有效 200 仅展示当前主体的获准分派，非空主体必须匹配宿主绑定。200 的 `staffPrincipal: null, assignments: []` 表示当前无有效分派，身份仍以宿主为准。未读取、请求中、401 会话失效、运营入口的 403、服务或网络失败按实际结果处理。验换人、失效、退出及迟到响应。正式目标浏览器使用两个测试 Staff、一个普通 Account、到期或失效分派及无会话，核对本人隔离、页面状态和键盘可达。 |

| T004 本人按案转介只读 | 当前获准分派后读回，空态、拒绝、失效、错案及异常分别核对。切换账户后旧响应不可采用。真实目标环境沿用 T003 确立的会话和批准，有效分派与空态分别取证。 |
| T005 本人分派内接手 | 明确选择和确认，核准确 200、同案列表重读和未决结果原键恢复。冲突重读，条目消失不表示本人成功；撤权和换人收起。 |

T006 同页回执路径验收。取消、换人、撤权、错案及无接手回执不提交。未知结果仅原操作原键恢复。冲突或条目消失不视为成功。失效清屏并拒收迟到结果，不从重登或列表推断旧接手权限。

## Acceptance Evidence

T001／T002 由当前候选的根测试和构建取证。T003 在同一仍有实际应用变更的交付候选使用获准的目标浏览器和会话取证，并绑定实际基线及候选文件。目标环境未齐时维持 T003 待验。在同一未合候选可先完成技术核验与独立复查。完整 FE-017 的原四项正式验收仍为 0/4。

## 后续阶段保留的原需求

以下 FR-02–04 延续原规格的资格、证据和验收义务，作为后续范围。

| ID | 需求与最小验收 |
| --- | --- |
| FR-02 | 当前有效 GLOBAL `SERVICE_CONTROL` 操作员在提交前核对合法来源的目标 Account/Person、capability、scope 和有效期。CASE 提供 familyId、caseId 与同目标、同 capability 的当前有效 GLOBAL parentGrantId。撤销使用权威回执的精确 grantId，提交无 body 的 POST。隔离演练允许的 GLOBAL/CASE 命令及普通会话、越范围、错误 parent、冲突、自授予的拒绝。所有资格以服务端为准。 |
| FR-03 | 结果未明时，按原授权意图及原 `Idempotency-Key` 重试，收到实际响应才记录回执。分别验证 401、403、撤销目标不存在、409、422、500 及无响应。用已验明的同环境目标 Account/Person 读回精确 grantId，确认出现或消失。撤销由返回的精确 grantId 和后端审计共同确认，过期、尚未生效、父授权无效同样可能令该 grantId 不可见。空投影无法单独验明身份或撤销原因。 |
| FR-04 | 首次权限验收配对部署记录与本人读回。记录环境、批准出处、执行主体/时间、授权对象 Account/Person、GLOBAL SERVICE_CONTROL、有效窗口及 assignment ID；同环境本人 200 需匹配该主体验证及指定 assignment（家庭、Case、parent 均为空），保留脱敏外部引用。校验拒绝错误身份、错误分配或空值；只读界面和日志排除 token、原始权限请求正文与私密生产资料。 |

## 历史阻断与恢复顺序

下列记录保留当时的基线、限制和后续承接。当前范围与路径见上文及对应 Plan。

1. **Owner / 运营负责人**确认本人只读范围和运营 UX。认证负责人提供真实运营浏览器获取既有会话与证明当前 Account/Person 的受控方式、部署边界和失效证据。管理范围另须确认当前运营者、合法目标 Account/Person、Case 及父授权、待撤销精确 grantId 的来源。若采用 `GET /api/v1/me` 绑定目标会话，先核对运营受众和字段披露，再登记为实际依赖。
2. **前端工程 Owner / Plan AI 2**负责应用及验证准入。当时 `pathClass('apps/operations/...')` 为 unknown，Ownership 仅 FE-001；根 tsconfig 不覆盖运营 app，受控 React + Vite + Refine 依赖未入库；`verify-all` 拒绝 FE-017 测试目录，只允许 FE-001 和可选 FE-002–004。先审定最小 app 路径/归属、类型和构建配置，接入实际执行且有失败自测的测试入口；配置变更先按现有治理合入。该历史基线没有可填的 `admittedApps` 或 `admittedOperations` 键。再以冻结 Spec、计划、五工件摘要和 Audit 1 准入实现。 [路径门禁](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/61818365/scripts/governance-policy.mjs#L108) · [测试门禁](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/61818365/scripts/verify-all.mjs#L70)
3. **部署 / 安全运营负责人**提供试点实际首授审计及同环境目标本人读回。#297 的部署验收手册已随 BE `a62ab316715b6e2cd60330fe2c07252d225f4ae8` 合入正式主线。按手册对照实际原始作业和授权前态，再用目标人员在同一环境的现有会话读取 `getStaffMe`，核验 Account/Person 和准确 GLOBAL assignment。真实 Stage B 首授、操作者浏览器和目标环境证据仍待交付，实际生产启用由 Owner 另行批准。 [#297](https://github.com/pyxm1618/xiaoshuyin/pull/297) · [正式手册](https://github.com/pyxm1618/xiaoshuyin/blob/a62ab316715b6e2cd60330fe2c07252d225f4ae8/specs/phase5-c3-staff-assignment-control-plane/contracts/deployment-bootstrap-acceptance.md)
4. **后端各业务 Owner / 运营 Owner**另行提供 Safety、Data Rights、专业、质量及其他业务的正式权限/操作、审计与目标环境证据。它们不阻止权限基础先受审，但仍决定完整 FE-017 与 Phase 6 准入。

## 历史验证证据

- **已有证据**。BE `dd24716` 的隔离日志含 Staff routes 4/4。Goal 续推从 BE `118504d15a19b181ad4d8952e4ee76c62569fa13` 的正式源码重新建立独占 PostgreSQL 并应用 59 项迁移。建立测试夹具前两个计数均为 0，覆盖 staff assignments 与 GLOBAL SERVICE_CONTROL。随后三个现有套件共 19 项通过，0 跳过，覆盖权限、精确 scope、CASE 父授权、命令重放和审计、当前本人投影。该证据使用测试身份和隔离权限，记录见 Program《Goal-运营权限隔离验证.log》。Stage B 目标浏览器、部署首授回执和正式前端 0/4 仍待验证。
- **Stage A 同会话本人投影**。按当轮正式 FE `7827efb0a0e0b35248002e170aeee4ae4d97afa4` 和 BE `802191f13046a9c25f8c19afac15946207cb5ab5` 进行隔离联验，前端 FE-001 只读 `getStaffMe`，真实后端执行合成账户授权及父授权撤销。同一目标会话先读空，授予后读回本人 GLOBAL 及关联 CASE 的准确记录，撤销后再次读空。另一个真实测试会话只读到自身分配，匿名 401。空投影仅证明当时没有有效分配，授权身份和具体撤销依准确回执与审计对照。严格类型、60 项迁移和 1 项定向测试通过，3 项未选。真实运营浏览器、Stage B 及正式 0/4 保持待验，证据追加在同一日志。
- **Stage A 身份来源候选**。正式 FE `7827efb0a0e0b35248002e170aeee4ae4d97afa4` 和 BE `f4b498f282d4083e3c4bafe182357efa9b8ea965` 隔离实测 8 次 typed GET。无家庭 Staff 的同一有效会话在 `/me` 和 `/staff/me` 返回一致 Account/Person。有效普通账号可在 `/me` 读到身份，Staff 分配为空。禁用后原会话及匿名在两路均为 401。严格类型和 1 项定向测试通过，3 项未选。`/me` 合同允许随响应传输年龄、监护及其他本人资料，运营端仅使用两个 ID 也会收到这些允许字段。实际运营受众、完整传输范围、浏览器会话及失效流程需确认后才可登记依赖，资格继续依据 StaffMe。Stage B 首授及正式验收维持 0/4。
- **Stage A 前端 GLOBAL 授权、撤销与重放**。使用实际 FE `08ec33c040dcdcb9d7240d1a77056a26e870fe2a` 和 BE `597d7408c9f7863f277c1d4d39611efd6e05a089`，对照 FE-017 `91cf283fb43ced3055af0b7e6c28b16cec9e86c7` 的 FR-02 / FR-03。以合成操作员的预置 GLOBAL `SERVICE_CONTROL` 和另一目标会话，使用 FE-001 强类型请求层连接测试平台中的 Fastify 与独占 PostgreSQL。八次实际业务调用均为 200。目标本人先读空，获得 GLOBAL `SAFETY_RESOLVE` 后，同一会话读回准确 Account/Person 和唯一 assignment。操作员的独立会话只见自己的 GLOBAL `SERVICE_CONTROL`。按授权回执的 grantId 发出无正文撤销，目标本人随后读空，撤销由准确回执和审计共同确认。首次请求及各自以原幂等键和原请求重放的回执一致。数据库保留一条目标 assignment、授予和撤销各一条业务审计及各一条幂等结算，重放前后记录不变。严格类型检查通过，65 项迁移完成，1 项定向测试通过，其余 4 项未选。依据为 Program《Goal-运营权限隔离验证.log》第 96–111 行。该结果仅覆盖隔离环境的 GLOBAL 链，正式 FR-02 / FR-03 仍待指定环境验收。真实运营浏览器与会话来源、合法目标来源、Stage B 首授及适用工程准入继续待证，正式 0/4。
- **Stage A 前端 CASE 授权、父授权撤销与本人读回**。按 FR-02 / FR-03，实跑 FE `08ec33c040dcdcb9d7240d1a77056a26e870fe2a` 与 BE `44e1cbe2a2430b4220080c37e325eba697077b7b`，复用正式 Staff 路由夹具，在独占 Fastify/PostgreSQL 中使用合成操作员、目标账号与 Case。八次 FE-001 强类型请求涵盖目标首读、错误父授权、正确按案授权及重放、目标与操作员各自读回、无正文撤父及目标复读。借用另一合成账号真实有效的同能力 GLOBAL 父授权返回 422 `VALIDATION_ERROR / Invalid parent grant`，授权、审计和幂等快照一致。按准确家庭、Case 和该目标本人父授权提交的 CASE 授权与原键原体重放各为 200，完整回执相同，只增加一条子授权、一条授予审计和一次成功结算。目标本人读回自己的 GLOBAL 和精确 CASE 授权，操作员只见自己的 GLOBAL `SERVICE_CONTROL`。按精确父授权 ID 撤销返回 200，只新增一次撤销审计和一次结算；目标再次读回空投影，原 CASE 授权行和原授予审计保留。
- **CASE 独立复跑与正式验收范围**。依据 Program《Goal-运营权限隔离验证.log》第 114–123 行。Program 独立复跑入口为 `Goal-隔离合同联验复跑/run-fe017-case-grant.py`，SHA-256 `df459115ee9d095e080c53d8b7b5ade660d5498055e3ab6aef9d267a9d889d93`。锁定工具链下严格类型检查、66 项迁移通过，定向测试 1 通过、0 失败、4 未选。真实 Stage B 首授与同环境本人读回、合法目标来源、独立运营浏览器及会话、适用工程路径准入仍待完成，正式验收 0/4。 [正式测试夹具](https://github.com/pyxm1618/xiaoshuyin/blob/44e1cbe2a2430b4220080c37e325eba697077b7b/tests/integration/staff-authority-routes.test.ts#L145)
- **FR-02／FR-03 有限期授权自然到期 Stage A**。Program 23:20 用 FE #50 `ef0bad0a5c7e325975f4c522b6c4f348163847db` 和正式 BE `dc955ee9ebed771ff0a3701e43b1c82697360aa9` 独立复跑，生成件逐字节一致。获权合成操作员授予另一目标 3.5 秒的 GLOBAL `SAFETY_RESOLVE`。同一目标会话三次 StaffMe 均为 200，分配数按实际数据库时间为 0 → 1 → 0。有效时明确回读准确 grant、Account 与 Person，到期后 `staffPrincipal=null`。期间未撤销或更换会话。历史授权、授予审计与成功结算各保留一条，撤销字段为空，读取无新增。4 次强类型请求、严格类型、67 项迁移，定向 1 通过、0 失败、4 未选。见 Program《Goal-运营权限隔离验证.log》「FE-017 FR-02/03 有限期授权自然到期」。批准的运营浏览器、目标环境和实际 Stage B 首授仍待，正式验收 0/4。
- **FR-02／FR-03 撤销后保留独立授权 Stage A**。Program 01:28 用 FE #50 `ef0bad0a5c7e325975f4c522b6c4f348163847db` 与正式 BE `dc955ee9ebed771ff0a3701e43b1c82697360aa9` 独立复跑。目标本人在同一会话读到 0 → 4 → 3 → 1 项有效授权。四项为两条 GLOBAL 授权 `SAFETY_RESOLVE`、`QUALITY_REVIEW` 和同一 `SAFETY_RESOLVE` 父授权下的 CASE A、CASE B。撤销 CASE A 保留两项 GLOBAL 和 CASE B；撤销 `SAFETY_RESOLVE` 父授权后，CASE B 退出当前投影，历史行未被直接撤销，独立 `QUALITY_REVIEW` 及同一 Account／Person 保留。两次无正文原键重放均返回各自原回执。四授两撤各只记一次审计和成功结算。12 次强类型请求均 200，严格类型、67 项迁移，定向 1 通过、0 失败、4 未选。见 Program `run-fe017-revocation-preserves-independent-grants.py`（SHA-256 `53c7de5802a8a39d073bfc9d2f4e2e8aae364ae81155b8d73b690b615826a17c`）。Stage B 试点及真实运营页面仍待，正式 0/4。
- **FR-02／FR-03 操作员授权到期后的重放与新意图 Stage A**。Program 01:41 使用 FE #50 `ef0bad0a5c7e325975f4c522b6c4f348163847db` 和正式 BE `dc955ee9ebed771ff0a3701e43b1c82697360aa9` 独立复跑。合成操作员的 `SERVICE_CONTROL` 按真实数据库时间在 4 秒后到期。到期前授予和原键原体重放均返回原 200 回执；到期后同一会话的 StaffMe 仍返回 200，Account／Person 相同，仅余独立 `QUALITY_REVIEW`。原键原体与使用新键的另一项授予均返回 `403 FORBIDDEN`，响应只有 `code`、`message`，未返回旧回执或新增写入。目标当前授权为 0 → 1 → 1，原授权、唯一授予审计与成功结算保留。9 次强类型请求（7 次 200、2 次 403）、严格类型、67 项迁移，定向 1 通过、0 失败、4 未选。见 Program `run-fe017-operator-loss-old-receipt.py`（SHA-256 `598b66175d5fd0ce85db451e0dda0aade27f76d4e7aee92ea4aba47af3db7b5d`）。Stage B、实际运营页面及目标环境仍待，正式 0/4。
- **FR-02／FR-03 公开撤销按案权限的下游效力（Stage A）。** Program 2026-12-03 03:57:01（上海时间）独立复跑。合成操作员按准确 ID 公开撤销 CASE `SAFETY_RESOLVE`，仅新增一次撤销审计和成功结算，目标本人原会话仍显示 GLOBAL。正式 Safety 内部解除立即按当前权限拒绝，零写。增授不同 ID 的同案 CASE 权限后，同一职员会话投影新分配，内部解除成功。原撤销请求在增授前后按原键各重放一次，均获等值 200，无新增结算。真实 Stage B 首授、目标本人同环境读回、人员与运营浏览器体验仍待，正式 0/4。 正式 FE main `3094666b02e867ab5fd4c5b454e73e2c947ac903`，实跑待合 FE #50 `ef0bad0a5c7e325975f4c522b6c4f348163847db`，正式 BE `dc955ee9ebed771ff0a3701e43b1c82697360aa9`。15 次强类型请求、4 次准备 HTTP、3 次正式内部命令，严格类型、67 项迁移，定向 1 通过、0 失败、0 未选，退出 0。见 Program《Goal-安全状态联验.md》第 191 行（`run-fe016-resolve-after-public-case-grant-revoke.py`，SHA-256 `3454c1666d6ea50ec1007da5a731ee9e5c62a55f69ea030a037e155e28fe6a5f`）。
- **最早独立验证**。在隔离 PostgreSQL 上按 BE 精确候选运行 `bun run vitest run tests/db/staff-authority-foundation.test.ts tests/integration/staff-authority-control-plane.test.ts tests/integration/staff-authority-routes.test.ts`。记录基线、初始空权限、测试角色、事务及结果，权限写入只对合成数据。正式前端入口准入后，以指定后端完成 FR-01–04 的合同、投影及浏览器同环境用例，保留真实候选的执行日志和脱敏证据。正式目标环境验收另核对 #297 所述回执，交独立 Audit 2 与 Owner。

## T007 本人重登继续核实范围

工作人员从本人仍有效的资料权利个案分派进入原工作台，默认查看待接手申请。可另选「我已接手，待核实范围」，逐页找回本人在原个案分派和原父授权下仍待核实的一条申请。只展示申请编号、提交时间和删除本人一条回答的范围，不显示原文或推测接手时间。

仅当次本人专属查询的有效条目可以另行选择并明确确认核实。查看、切换、分页、返回或取消都不发起接手或核实。原同页接手回执仍按 T006 办理。成功后重读本人待核列表，核实只表示进入办理，未确认删除。空列表、条目消失或冲突不能证明本人核实成功。撤权、失效、换人或换案时清除旧项与操作。

## T010 · 工作人员核对家庭入口的实际开放说明（有限只读）

一位获派开放范围管理的工作人员想确认：家庭现在看到什么服务、AI 告知怎么写、是否已经开放、必要授权范围是否已获批。本人在“我的当前分派”下打开“查看家庭入口的开放说明”。本轮只看家庭入口正在用的公开版本，不是发布、审批、变更线上配置或对所有服务的开放结论。本节仅细化旧 Non-goals 中开放管理的此一只读子项，其余不变。

[CONTRACT] GET /api/v1/service-entry

- 当前会话由原宿主交付。原 getStaffMe 是服务端现势分派；只认可当前本人有效 SERVICE_CONTROL + GLOBAL（familyId、caseId、parentGrantId 均 null）。普通 Account、普通 Staff、只有 CASE 或能力不符均无此工作入口。不可写字段或在 URL 中输入 grant/subject。
- 点开后真实读取公开入口。不带 bearer、cookie、账号或个案参数；用当次返回的 contentVersion、serviceScope、aiDisclosure，逐项区分“服务是否开放：尚未核实”与“必要授权范围：尚未获批”。它们是成功读取的当前事实，不是网络故障，更不是“已关闭服务/已拒绝授权”。不根据日期/能力/登录/HTTP 200 推断开放。
- 换会话、退出、收到失权、重载回到未登录、不能核实授权时清掉旧画面；本人返回、重新查看或重新进入且当前有权时可再次读取。请求失败显示“暂时无法读取”，不回填缓存。无按钮可改变状态、无假数据、无家庭记录，原分派/转介/资料办理与家庭端仍保留。

## T008：本人原分派中登记一次已有凭据的联系尝试

追溯：V1-C34（最低运营）、V1-C26（真实转介分层）。工作人员先从当前受信身份的真实分派进入案件，能分辨同一案件中不同的已接受服务，选一条已经发生且有凭据的联系尝试；明确确认后记录该次尝试，并能查看原待办已更新。此动作不拨号、不发消息，不代表已成功联系、完成交接或对方已接受服务。禁止录入内部 ID、填写自述冒充凭据、从序号猜测服务或用单一默认项代选。

仅本人有效 GLOBAL→CASE EXCEPTION_SUPPORT 的当前同案访问。缺可信资源/事件源时业务不开放；普通只读清单不丢。服务、资格、发生及授权由既有后端判定，不在浏览器发明。其他两种运营办理 CONNECTED/UNREACHABLE、资料权利、正式生产源与外部联系本轮不做。

这不是新增现实联系业务。原 T004 的只读约束继续对普通列表生效；只有本 T008 的本人独立选定、确认且后端已授权的真实联系尝试可以登记。同案有多项但凭实际显示仍无法区分的不允许误选；不能借同案新分派继续旧操作。

## T011 · 查看专业知识候选版本（只看元信息）
在“我的当前分派”里，只有本人唯一有效的全局专业审核分派提供“查看专业知识候选版本”。明确说明“这里仅列候选版本，未核实你的专业审核资格，不能在此审批。”列表不是个人待办，不显示代办量、标题、正文、来源原文、联系人或可点击审批。
[CONTRACT] GET /api/v1/staff/professional-knowledge/candidates
沿用 getStaffMe 发现合法入口，业务 GET 自行鉴权。成功页逐条显示语义版本、修订号、待审核(PENDING)/需复审(NEEDS_REVIEW)、最近更新（含明确时区）、当前有效来源数；0 是已证零，不是查询失败。knowledgeId 仍只作内部正确分组，不展示；versionId 用作行标识，并允许在该真实已授权行展开查看完整原值，以区分同号同秒候选，不供填写或当资料标题；版本号相同也不得合并两条。明确这是版本清单，不显示虚构名称或全库总数。
打开先读首页；有下一页才显示“下一页”，只传服务器这一页返回的 nextAfter；使用替换式分页，不显示伪造总页数。返回首页/重新读取即可，不做搜索筛选、编辑、审阅、写回或开放发布。合法成功空页、暂时无法读取、登录失效和不再获准是不同情况。
仅限已有内部最小运营能力①的“可查候选版本”一项，不更动其余非目标。Backend 私有候选和真实合成授权并不能让这一入口正式开放。

## T012（待独立规划签发）· 找回本人当前未明的已核实范围原回执

已冻结 T007 要求工作人员仅凭本人现时独立查到的原分派待核申请明确核实；核实后脱离待核清单，不能用清单消失证明成功。V1-C34 / V1产品 §22.2、V1技术 §28.10；此增量只让同一在场办理人手动查询本次已明确确认、实际送出核实命令但结果未明的原结算回执。该查询绝不首次办理，不新增角色、权限、办理历史或删除执行，不跨会话恢复失去的键。勿把查询结果当作删除完成。

[CONTRACT] GET /api/v1/staff/cases/{caseId}/data-requests/{requestId}/verify-scope

上述 GET 是**唯一新增 operation**，正式 BE #504 与 FE001 #186 已同源受理；本稿仍待独立 Audit 1，原冻结均有效。实际查询只有原同一 session 上的不明核实 POST、同一原 CASE / parent GLOBAL DATA_RIGHTS 分派及原 request/键可用。操作前后真实重核，不准以同案新授予代替旧授予。原尚在有效列表的明确同键 POST 重试仍保留，不准用已消失条目再次发起 POST。严格 200 同申请的真实核实时间、在线办理期限才显示成功；404 无法证明成功与未提交，不首次办理；401/403/确知失权退回清除；5xx/未知保持未确认。换人、退出、离开或终局结果销毁本地意图，迟到结果不采用。不保存键/凭据，不显示其他申请人的数据。

## T013 · 已部署确认的授权选择与既有命令（拟冻结）
仅当前本人有效 GLOBAL SERVICE_CONTROL 分派进入服务状态区域，明确打开管理工作人员授权，读真实可管理选项，明确确认原授予/撤销。复用 C3-TGT-01–06 和原两POST权限/审计，FR-02/03 这段人工交互不是完整FR-04首授、人员名册或新增角色。合法200空、503缺源、401/403失权分别呈现；不显示真实个人资料、内部ID或假资质。前后及确认前核现Staff/原精确 grant 与当前选项；未知回包时仅原同键且精确项仍在才可人为再次确认，告知可能实际首次办理，不是查询；缺源/已移出禁用，既有成功回执不是现势权限。源只读不改变旧POST服务端最终判定。真实部署来源、首授、上线不在本任务。
[CONTRACT] GET /api/v1/staff/capability-grants/targets
[CONTRACT] POST /api/v1/staff/capability-grants
[CONTRACT] POST /api/v1/staff/capability-grants/{grantId}/revoke

## T014（拟编号）· T011 可辨性有限返修
不是新增业务。正式BE冻结候选元信息要求同秒同号可用完整真实版本标识区分，旧FE把已下发的两个ID都笼统限定内部，导致页面不能完成该正常任务。展开只允许原GET已授权、严格解码、当前页该行完整versionId；不披露knowledgeId、分派ID、真实人员、正文/来源内容，不能推断题目名称或资格。原北京时间保留；同一展开必须同时可见原GET已授权同一行的updatedAt原始精确UTC ISO毫秒时间，符合既有冻结精度。无新输入、路由、外传、审批/发布/写动作。其它T011验收及历史记录不变。

## T015（暂拟编号，私有未签）· 同案当前真实转介结果登记

延续 V1-C34、V1-C26、V1产品 §22.2、技术 §28.10 与 035 FR-OS-01–04，不新增现实联系、专业判断、授权或后台。原 T004 普通清单及 T008 既有 CONTACT_SELECTION/ATTEMPTED 记录不变；当前本人精确 CASE EXCEPTION_SUPPORT 和匹配现势 GLOBAL 父分派下，可明确打开已发生后续转介结果，必须来自独立真实、当前获准处理及披露的 OUTCOME_SELECTION。此 GET 是已有 listStaffCaseReferrals 的第三个显式 view，不新增 endpoint；正式合同当前尚未接受，只有实际后端、共享、独立 A1 正式受理后才实施发布。
[CONTRACT] POST /api/v1/staff/cases/{id}/referrals/{referralId}/connected
[CONTRACT] POST /api/v1/staff/cases/{id}/referrals/{referralId}/unreachable

CONNECTED 仅明确已实际服务衔接（不等于电话接通）；UNREACHABLE 仅权威真实失败证据组，不把沉默、猜测、规定次数冒充事实；完整有序组不可拆选、拼接、排序或缩减。服务、已获准描述和原有发生时间应可辨；如实际可见事实无区别，相关组均不可选，不靠机器标识或隐藏毫秒消歧。显式选择及确认，写前重读同主体原分派、当前 raw 和真实 selector 中相同 CONTACTED 版本、完整原证据及其现势权限，现有命令由后端最终判定。合法真空200与缺依赖503、拒权和普通错误分开，不猜测事实，不从列表消失推断成功。

只采用原两个POST的准确当前版本与原证据（CONNECTED handoffEvidenceRef 或 UNREACHABLE evidenceRefs 全组原序）。合法200同案同对象、目标状态、版本+1及真实服务时间才确认，重新读取原待处理列表；刷新失败与真实回执分开。已发送且响应丢失，只有同一当前受信会话、原分派、当前原 CONTACTED 版、真实完整依据仍可辨且有权时本人明确原键原正文重试，并提示不是查询、可能首次真实登记；终态退出/缺源/失权/变更不能据陈旧选择重发或伪成功。本人返回、退出、换号、撤权或迟到清除旧状态，焦点重新核对，无新键自动写、不泄露证据ID或凭据。无真实生产来源不办理；隔离真实测试不构成现实联系或正式部署。

## T016 · 本人已核实且仍待处理的真实办理进度（增量冻结候审）

依据 V1 产品 §22.2、技术 §34.2（待处理范围与实际期限）、V1-C34、原 FE017 T005–T007/T012 与后端 038 #513。原经办人在真实范围核实后重新登录，现有待接手或本人待核列表都会移除此项，且 T012 同会话原键回执不适用；这不是已完成删除。当前本人精确同案 DATA_RIGHTS 分派和原 GLOBAL 父授权下，可从既有资料申请工作台主动读取本人已核实、仍需办理的事项。只显示服务端给出的 requestId、持久 status（IN_PROGRESS/PARTIAL/FAILED）、原核实时间和在线办理期限（精确 UTC 六位）、真实非空待处理类别。原经办 Account/Person、原 Family/CASE/assignment/parent GLOBAL 链及现势权限和真实原已核范围由服务端逐次核，当前同人换链或其他工作人员不能看到原经办事项。合法空不等于所有历史或删除完成；不得凭期限、类别、消失或前端计算推定完成、当前状态、来源正文或百分比。

原已存在 listStaffCaseDataRequests GET 按显式 view=MY_VERIFIED_PENDING_PROCESSING 开独立第三只读投影，服务端发放不透明 vp1 游标；响应严格五字段及 nextCursor，由唯一 FE001 已有生成类型及实际请求意图区分。原两个列表、原接手与核实确认、原 T012 已发送未知结果回执/原键绑定与写权限均保持。新页不参与旧 claims、不发写、不要求填 ID 或旧键、不代替核实回执。重新读取、换视图、离场、401、403/404、原分派失效或换人清除旧结果；真实 422 页游标可回首页，500/503/网络/不合契约明确不可读取，不伪作空；不新增角色、专业内容、真实数据处理、历史列表或业务操作。

## T017（拟编号）· 曾发布专业知识版本行政元信息（私有未签）

未签私有准备，只在实际独审 S 811e629a9afb5de173313ce9c2cc3ce840b5e3d6/tree e3e4dd5ccdbf5b6fdcf4c25f659461c27b067128 上作结构校验。真实正式 FE integration 仍 fc9209c36b9fd4950407587ce72d6d39c719e438，尚未正式接收新 GET。BE #518 真实已合 04b4af594ba0073754edb9f2f00291a0971ffc1a/tree d79a34fe742825b2980962c5dad9a10d6f78ad11，已核 Spec 52333389652 success，own 52333389741 仍 in_progress（双 G1 尚在运行）。正式后端及 FE001 S 受理的前置均未解除。本节 CONTRACT/ADMISSION 只是私有真实生成合同上的候审范围，绝非现正式父上准入。

[CONTRACT] GET /api/v1/staff/professional-knowledge/released-versions

上位 V1 产品 §22.2 L5894–5928、技术 §28.10 L3929–3963、原 017 spec L36–50/109–115。掌门已裁决限于已有 GLOBAL PROFESSIONAL_REVIEW 职员的同一原专业行政权链；专业资格、批准、当前能否供家庭使用均独立。仅在原“我的当前分派→查看专业知识候选版本”同一获准工作区提供主动“查看曾发布版本 / 返回候选版本”。默认仅旧候选查询。旧 T011/T014 与原候选 GET 不变。非新权能，不新增授权、审批、发布/撤销、编辑、临床判断、真实源或历史正文。
拟新增 GET /api/v1/staff/professional-knowledge/released-versions?after=<version UUID>（BE R1.1 计划候审，现正式接口不存在）。严格 200 {reviewEligibility:"NOT_ASSESSED",items:[{versionId,semanticVersion,revision,lifecycleStatus,reviewState,validityState,releasedAt,updatedAt}],nextAfter}。只真实曾发布 released_at 非空且 V1/DIGITAL_USE、原记录 lifecycle PUBLISHED/SUPERSEDED/RETIRED/EXPIRED；排 CANDIDATE、未发布即退役、其它场景。归属/状态源不可判或故障不伪空。独立 reviewState PENDING/CURRENT/NEEDS_REVIEW 及 validityState UNKNOWN/VALID/INVALID，逐值展示实际记录，绝不合并成“当前有效”“可使用”“已审核资格/已批准”；时间为真实 UTC ISO 毫秒，完整真实 versionId 与原时间可展开消歧。明确“此处只显示曾发布记录，不代表仍可用或审核资格，不能审批”。只八字段；无 knowledgeId、正文、标题、hash、来源、人员/审批/资格凭证、家庭/Case/有效窗口等，零写。无手填 ID、无跳转到专业操作。真实隔离合成验证绝不当真实生产批准。
固定20条、服务端 UUID ASC 严格 > after；真实 nextAfter 仅页末实际 ID 或 null，浏览器不猜（20条且null可结束）；无伪总数/快照；不自行过滤错误页。合法200空才“当前没有曾发布版本”。401失效、403当前无权、422游标无效回首页、500/网络/契约异常清旧并不可读；严 private,no-store，错误不载数据。逐页与前后核同一当前会话/原唯一grant；切换角色/失权/离开/hidden 丢弃旧结果和游标；迟到响应不得影响新主体或另一视图。原候选视图与历史分别独立读，不从一个推另一个。不准产品提前使用未经正式真实生成合同。

R2 唯一真实历史只列原同版已消费发布证据和正式 RELEASED 审计匹配的真实曾发布记录；无法证明任一待证行（包括前瞻）整页通用 500，不回数据/游标，FE 不把故障作空。不读取内部证据、不扩大权限或资格，不修改专业判断。

## T018 · 本人当前个案的安全暂停登记（正式同源，规划待独立 A1）

[CONTRACT] GET /api/v1/staff/cases/{caseId}/safety/current-hold

沿 V1 产品 §22.2、V1-C34/35，技术 §27.3、§28.10、§28A、原 021 及 009/C2 精确只读守卫决定。仅实际获准运营 Account 宿主“我的当前分派”中，当本人当前具有精确 CASE SAFETY_RESOLVE 与同人的现势 GLOBAL SAFETY_RESOLVE 父分派，主动查看一案安全暂停登记。核同一 Account/Person、原子/父 ID、Family、Case、scope/capability；不能凭单独 GLOBAL、SAFETY_REVIEW、其它能力、普通账户、手填案号进入。前端局部核对不授权限，后端为最终权威。

真实 getStaffCaseCurrentHold 由 BE #519、FE001 #216 正式接收：唯一 caseId UUID 的 GET，不发 query/body 或其它方法。200 三种严格形：REGISTERED + recordedAt（实际 HOLD 且唯一同案同家已提交未解除 HOLD_ENTERED 登记，原 UTC 六位数据库时间）；NOT_REGISTERED（确证非 HOLD 且无未结）；UNAVAILABLE（矛盾或不能确认）。401 未认证，403 当前双权不足通用拒绝（不泄存在），400/422 无效请求，503 依赖不可用，500 故障。全部声明状态 Cache-Control private, no-store，无 ETag/304。拒绝非法 shape/时间/额外字段，不截原时间，不作临床意义推测。

登记只显示状态和原时刻；未登记明确“仅反映系统登记，不代表没有风险或安全处置已完成”；不可确认、非2xx、网络或契约异常分开。主动重读、返回；失权、重授、换人、隐藏、离场、迟到不保旧详情。无风险值/原因/触发证据/正文/其它案/家庭关系或专业身份，无专业判断、审核、解除、写入、联系、新权或规则。保持既有 T001–017 所有流程；本纯 P 尚未获独立签发或产品合并。
