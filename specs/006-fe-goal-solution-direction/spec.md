# FE-006 目标的读取、首次保存、修订和确认

**Slice**: FE-006
**Kind**: BUSINESS
**Business Semantics**: CHANGED
**Phase**: Phase 4：执行闭环

既有目标范围按原冻结交付。T106 补本人明确提供基线后的首次保存。原完整 FE-006 Audit 1 在 `de558a77da43d35ef1a704e4ecf38df3874d1c15` 为 BLOCKED，历史结论及未覆盖的原义务继续保留。

## Scope

- 从当前理解确认接进现有原生组合控件，按服务端查看已有目标与失败后重读。对于已确认理解且无目标的普通家长，可保留未提交的本地想法。服务端已有同一精确目标且真实返回 SAVE basis 时，保留不变字段和获准旧基线，只编辑允许的部分，另一次确认才提交该版 CONFIRM。

- 当前合法家庭管理者从同案进展查看已保存且获准展示的目标。区分当前理解、目标所绑定的理解、当前有效或需复核、待确认或已确认。无目标、内容被掩蔽、不可读取和服务失败各按明确的服务端事实处理。
- 当前为该案获权、回读对应同一份已确认有效理解和精确未确认目标时，按服务端 `save` 判定提供修改。以原目标陈述、观察方法、观察窗和已有可用基线为基础，允许家长调整自己能做的事、保护条件和回顾节点。提交一次 SAVE 后核对新版，仍保留待确认。
- 服务端 `confirm` 对该精确目标版本明确 ALLOWED 且正文和本次依据完整可读时，提供用户主动确认。核对同案、版本与实际回读。A2010 由服务端复验，读到 A2010 完成、GOALS、某个可达节点或旧确认均不足以开放动作。
- 有效的进展交接只提供当前会话和 Case 定位。本组重读服务器事实。具有可辨来源的 FE-005 同案确认可随后交接，已有已确认理解和已保存目标的同案可以独立进入本组。
- 当前获准家长在同案 `OPEN/GOALS`、当前理解已确认且有效、Goal `ABSENT` 并有明确 SAVE 依据时，可为第一版目标主动记录一条本人对现况的陈述。获准 201 收据与本次可辨正文可以由本人明确选作当前基线。再次核对当前 Case、准确理解及它的全部获准依赖后，由本人另行确认首次 SAVE。保存核实后处于待确认；目标 CONFIRM 继续沿既有精确操作。

- T107 家长在普通进展的「理解与目标」确认目标后，仍可看完确认结果。本人点「返回全部进展」后，按这次确认核实的案版重读原案。本人再选择「照护计划与反馈」并查看计划时，沿用当前服务给出的可选内容或不可用原因。

- T108 家长核对理解并首次点「查看当前目标」后，再点同一入口仍留在本页已有目标区。保留已填内容、稍后再看的草案、已记录的基线和提交进度。结果未知时仍能主动核对原请求。重复进入不触发新读取或写入。明确放弃、获准重新读取、换案、失权与页面隐藏沿原规则处理。

## Non-goals

首次目标采用当前会话中本人才记录且可辨的实际陈述。跨会话的基线发现、其他来源、替他人承担责任、A2003–A2010 采集和专业内容、历史版本明细、方案/两条主线的资格、除 T107 同页返回外的家庭进展接线与 Step 4 验收留在各自范围。

## Upstream Traceability

[AUTH:V1-PRODUCT] U07
[AUTH:V1-PRODUCT] V1-C20
[AUTH:V1-TECHNICAL] Phase 4：执行闭环
[AUTH:FE-IA] 8.3 Goal
[AUTH:FE-INTERACTION] 22.2 Goal

V1 产品 §2.6 的完整目标要求及 V1 技术 §28.3 的当前 Goal 有限投影继续适用。

## Business Semantics Assessment

本地首份想法保持未提交。本人明确记录的当前现况和目标首次 SAVE 是两项独立且各由本人授权的操作。当前基线来自该次获准记录的 ID 与本人辨认的原话。家长在保存目标前仍可暂缓，已记录的本人陈述保留其实际状态。

家长查看并主动修订或确认准确已保存目标。服务端拥有同案身份及当前理解、基线、适用责任和两种独立资格，确认事实和复核状态各有来源。前端明确呈现本次真实读取或写入的结果。

## Backend and Contract Dependencies

当前公共技术父 `362a42de4eda2fc16d920c867b27ad75c0332f04` 已同步后端 `af60173aefcf3540dc4f3cf3181c141ac80b74c9`。历史版本保留原证据。 [当前正式生成合同](https://github.com/pyxm1618/xiaoshuyin/blob/af60173aefcf3540dc4f3cf3181c141ac80b74c9/packages/generated/openapi.json)

[CONTRACT] GET /api/v1/me
[CONTRACT] GET /api/v1/families/current
[CONTRACT] GET /api/v1/cases
[CONTRACT] GET /api/v1/cases/{id}/goals/current
[CONTRACT] POST /api/v1/cases/{id}/goals
[CONTRACT] POST /api/v1/cases/{id}/messages
[CONTRACT] GET /api/v1/cases/{id}/problem-formulations/current
[CONTRACT] POST /api/v1/cases/{id}/problem-formulations/{version}/corrections
[CONTRACT] POST /api/v1/cases/{id}/problem-formulations/{version}/dispute
[CONTRACT] POST /api/v1/cases/{id}/problem-formulations/{version}/confirm

受控前端父 `5e365745d67bb8ebc4ec5cfec70fda16ab7baee8`，后端正式来源 `5eb7c00eacd5a48bea148bab38d31c4025956317`，OpenAPI JSON blob `71b9a0ea7bb31abff3d4f45c3ca3a0c61b16f54d`，类型 blob `ca11eb736da5c750aa53029e855253aa522bb7b2`。GET 当前 Goal 为当前受众独立投影。写入仅按各自指令、当前 Case If-Match 和幂等键执行。 [已发布合同](https://github.com/pyxm1618/xiaoshuyin/blob/5eb7c00eacd5a48bea148bab38d31c4025956317/packages/generated/openapi.json)

T106 使用前端 `57446008089462d37746b95e794f12e628e22501` 已同步的正式后端 `0936da22c0b6a08b42bef76d7ac9b20ae168c1b3`。原 `createCaseMessage` 的 `{content}` 分支以当前家长身份记录同案正文，201 返回 `id`、`caseId`、`recordedAt`，消息用 `Idempotency-Key`。本人所选的这一笔作为 `DIALOGUE_MESSAGE` 基线。原 Goal SAVE 用另一个键及当下 `If-Match`，服务端校验当前理解、证据、依赖及资格。 [消息分支](https://github.com/pyxm1618/xiaoshuyin/blob/0936da22c0b6a08b42bef76d7ac9b20ae168c1b3/apps/server/api/src/routes/messages.ts#L476-L528) · [首次 SAVE](https://github.com/pyxm1618/xiaoshuyin/blob/0936da22c0b6a08b42bef76d7ac9b20ae168c1b3/apps/server/api/src/services/goals.ts#L653-L742)

T107 以正式前端 `b79683601912f60338aa3fc4cd7cc5d77f83d73e` 的 `.specify/contract-source.json` 所锁后端 `efdc35f6349d211284f43ac6e944a398b9e61b7b` 为准。原主案核验及回访摘要负责重读。复盘暂停投影及干预目录只由原 FE-007 查看计划流程消费。沿用 U07、V1-C20、信息架构 §8.3 和交互 §22.2 的确认边界。

[CONTRACT] GET /api/v1/cases/{id}
[CONTRACT] GET /api/v1/cases/{id}/return-summary
[CONTRACT] GET /api/v1/cases/{id}/reviews
[CONTRACT] GET /api/v1/cases/{id}/interventions
[CONTRACT] GET /api/v1/cases/{id}/plans/current-draft

[CONTRACT] GET /api/v1/cases/{id}/messages/first-goal-baseline-receipt

T110 原局部合同缺口已随 BE #515 正式接纳（636bcb9b77d3ca456306216786f37c0911845359）及 FE001 #208 正式同步（18a7ba540209505f7f3b1cade9495f24378307f5，自有52180746861六项SUCCESS）解除。本人明确用途消息仍使用原已登记的 POST /api/v1/cases/{id}/messages；仅使用真实同步原合同，不开放旧通用消息查询或采用。

## Acceptance Scenarios

| 范围 | 可观察结果 |
| --- | --- |
| 查看已有目标 | 核对同账号、成人 Person、家庭管理与唯一当前案。按真实 PRESENT、ABSENT、MASKED、失权及失败呈现。需复核仍区别于历史确认。丢弃换人、换家、切案或取消后的旧结果。 |
| 修订后再看 | 当前 F 仍同版有效、获准正文和旧基线/依赖可用，且 SAVE 允许时才提交本人编辑。版本或来源变化须重读。以 201 和同案独立读回核对保存的新版本。 |
| 确认保存的版本 | CONFIRM 精确许可、用户手势与当前版本均具备时才发送所选 Goal ID 与 version。超时或冲突时重读，只报告能观察到的持久状态，有匹配的命令回执才归因到本次操作。 |
| 本地首次草案 | 当下无目标且已有确认理解时保留为未提交。切案、撤权及取消清除。当已有可核基线时走原版修订，读回仍须独立确认。 |
| 以本人现况保存第一版 | 本人先明确记录同案现况，见准确收据及当次可辨原话后选作基线。另行确认首次保存，读回同案 Goal v1 待确认。近同时出现目标或原状态、版次改变时阻断创建。未知保留未知，独立确认继续读实际资格。 |
| 确认后同页返回 | 本次确认回执和独立读回一致时，点返回后仍在原案进展。查看计划可达该案新版目录。无发布时如实提示，不会自动选方案或建计划。仅观察到确认、切案、失权、版本不符或迟到均不能借本次交接打开计划。原来返回首页再进入的路径保留。 |

## Acceptance Evidence

复用原生源码与测试来源 `53d76f2a3cb0bc5acb9a6b737d19325f45de0af7`。按原路径重跑，并核对合法普通入口与有意动作、版本变化、拒绝及撤场。待独立 Audit 1 与候选交付核验。

现成原生组件和定向合成测试作为实现来源。正式开发由独立 Audit 1、精确 Ownership 与实际授权准入。目标环境、真实微信、正式接线和视觉单独留证。

## T109 · 区分查看已存计划与主动拟定（相邻宿主夹具）

确认首个目标后从同案进展返回计划，以及从首页重新进入同案计划。查看当前草稿只读原案。有效的 UNAVAILABLE 只表示本次不能核实，不是不存在，也不授予拟定或新建。退回计划入口，经原资格核实后由本人另行选择「主动拟定」才读取目标、目录；不触发写入。原有 released=true 与 false 两个分支均保留：父用同版目标及真实首次三写回执；目录已发布才可进入后续拟定，未发布如实停止。首页重进仍须再次主动拟定。此为已批准 FE007/T006 行为在本组既有测试中的衔接，不更动产品功能。

## T110 · 跨会话找回本人明确记录的第一版目标起点

本项仅补前面 Non-goals 留待后续的跨会话基线发现，不改变 T101–109。当前合法普通成年本人、同家庭唯一主案 OPEN/PRIMARY/GOALS、当前理解 CONFIRMED/CURRENT、Goal ABSENT 且精确 SAVE ALLOWED 的原首次目标入口，可明确为本版目标记录本人原话。记录前透明提示：「这段话将作为当前问题此版理解的目标起点。只有你本人在仍获授权时可回看原话，并自行决定是否用于目标。」不新增角色、Consent 或专业内容，不自动记录/同意。

重登真实读取本人及当前 Case/F/Goal 原资格，用户另行点查找。仅后端专用收据确证本人今后明确记录的唯一原来源、原话/实际时间与当前 Case/F 版完全相符且现权时，显示纯文本原话、原时间、理解版次；明确点「继续用原记录」后才供原草案使用。未持久六项重新由本人填写核对；不恢复旧键或旧201，不把查找或采用当记录成功，不写 Goal，不自动保存或确认。

UNAVAILABLE 不披露正文/引用/时间/计数，未知/来源停止/歧义/失权/旧F等不能推为没有记录或创建资格。不得从旧 generic、首述、A2001、最近记录、日志、缓存、枚举或手输ID猜目的。任何非现时授权、错误、迟到或换会话、切案、F变化、遮蔽时清来源及选择，不准旧结果覆盖新状态。原主动首次记录、暖态原键重试仍独立取原 SAVE basis，不从查询失败放行或自动补记。已SAVE的目标、原修订/确认及现有删除办理不变。本人明确点原SAVE，独立现时重验准确案版/F/完整源与依赖、真实另键及独立读回，原CONFIRM须另手势。

依据：原 U07/产品§2.6、§17/17.1/17.3、C02/C05，技术§9/§28.11及原 Goal/F 规则。按已审 BE003 窄专用合同及实际 BE #515 / FE #208 正式同步源。原一般Goal GET/POST、消息及历史披露不变，不把原作者或家庭身份当通用正文阅读许可。

### T110 R2：同页离开目标章节也是冷来源退出
原T110“离开/隐蔽撤下”包括实际普通宿主切章「返回全部进展」。仅新冷态查找候选、已明确采用的原话与时间、该读取在途结果须在切离时撤下；回到同页不自动读取或显示，用户可明确重新查找。原六项未提交草案、当前暖态真实201/原键、未知真实SAVE原键及相同会话重复进入等T108原行为保留；不能为了冷来源清空整个理解/目标组件、结束其他流程或重发命令。

## M1 · T112｜原始诉求、本人现实观察及精确版目标的保存与确认

仅复验 Phase 4 目标，承接 M1.4 及原 T101–110。这是原 Non-goals 内「已有未确认稿的本人原始基线和本次实际观察」的有界增量，不增加普通聊天检索、他人资料、代为承担责任或后续方案开发。原 T110 的首次/跨会话专用收据、原 T108/T110 冷暖态边界和 FE015 资料权利保持。

Owner 2027-01-01 11:11:31 原文：

**同意，作为 M1 的正式产品裁决。**

1. 完整保留家长的原始诉求，允许家长自由表达，不评判其措辞。
2. 正式确认目标前，必须由家长本人明确一项具体、可观察、可复盘的现实生活变化。
3. 如果家长已经在此前的交流中表达清楚，允许系统忠实整理并由家长核对确认，无需重复填写。AI 不得擅自决定目标或代替家长确认。
4. 如果家长尚未明确希望发生什么现实变化，应自然引导其澄清，允许暂缓、保留草稿，不得自动通过。
5. 不建立关键词或同义词黑名单，不误伤包含“听话”“两小时”等词语的合法目标。
6. 继续保留原有基线、观察方式、保护条件、家长自身行动、复盘节点等全部正式目标要求。

[AUTH:V1-PRODUCT] V1-C05
[AUTH:V1-PRODUCT] V1-D04
[AUTH:V1-PRODUCT] V1-D05
[AUTH:V1-PRODUCT] V1-D06
[AUTH:V1-PRODUCT] V1-D07

1. **首次和已有目标分别查。** 无当前 Goal，且同一案 OPEN/GOALS、当前 F 已确认有效、真实 SAVE basis 时，可按 T110 主动查本人 FIRST_GOAL_BASELINE 收据，或经明确授权另行记录。先看获准原话和真实时间，由本人核对后主动选作基线，另行 SAVE。已有未确认稿不得走首次记录；普通 GET goals/current 不带任何来源查询，另查旧原始基线时用 baselineForGoalId+baselineForGoalVersion，查待核/已采用观察用 observationForGoalId+observationForGoalVersion+observationKind=PENDING 或 ADOPTED。三种读法互斥、精确 current 版、遵守 no-store；未查/不可用/失权不表示从未记录。两处原生用户入口（合体章节及独立 goal-panel）保各自权限、共享同一准入和无损编辑；不为只有既有目标的组件复制首次建稿。
2. **真实观察，先记后选。** 只在当前已保存未确认目标下，由本人明确记录 CURRENT_GOAL_OBSERVATION，绑定授权的 Case 版本、当前 F/Goal 的 id/version、真实原话、Case If-Match、独立键。首次记录按 RECORD_IF_NONE；本人看清当前待核原话和更换后果后，才可 REPLACE_PENDING 加精确令牌。201 只证已记录；再以当版专用 PENDING GET 读回获准原话/真实时间。SAVE 是否采用另由本人选。按当前 DIRECT 证据使用 ADOPT_PENDING、CARRY_PENDING（只留待核稿）、CARRY_ADOPTED（原采用内容及实质依据不变）、DISCARD_PENDING（主动舍弃待核，不删除原消息），带该 Goal/id、version、expectedSelectionToken。仅查看、暂缓、返回、重复原选择不提交。RESPONSIBILITY_SUCCESSOR 是有限只读来源证明，不能制成可写 DIRECT 令牌。超时核原操作及现权，不能暗中换键或把别版当作本次成功。
3. **原话不改，由本人选现实变化。** 将原始诉求和「希望生活中哪件事发生什么变化」分开；清楚说过的仅忠实整理，给本人核对原文、来源时间和真实语境。说明谁、何种情境、什么可观察事件、怎样辨认，既往观察期间及实际值、未来预测与核对方式、保护、家长自身行动和复盘点；记录时间不是观察窗口。允许未确定、暂缓。保留 V3 草稿可表达的未知/空项及原字段/保护每一物理行的稳定身份、多行和顺序，不用空串替换未知，不把“无”当实际措施。两入口不得把未提交本地草稿说成已保存。只有当前服务能保存且满足原最低必需 refs/字段，才可保存为 UNCONFIRMED。保 V2 已确认历史及旧键可核范围，旧未确认稿可依据新合同升级，不能拿旧资格直接确认。
4. **能核实的资料才作依据。** 由本人选次数（次/天/项及起止）、是否发生（含否）、当地时刻（说明一天界点）、持续时间（秒/分钟及起止）中的适用量法、目标方向/所需同量纲阈值；0 或 false 不等于空。上下文/事件/辨认线索等逐项分清 PRIOR_OWN_SOURCE+原语位置 和 THIS_SAVE。以获许可的同一原始文本按 Unicode 码点半开区间选定报告整句及其期间、情境、事件、实际值四个互不重叠片段。界面显示原句上下文、保留换行/组合字符，重复处由本人点准确一次，不以字符数、首个同词、错数量单位、过去/假设或否定片段拼出基线，不要求家长填写偏移、证据 ID 或编码。无法忠实对应可另选本人真实观察或保留待核，不自建另一个语义裁决器。保 059：哪怕后端 confirm 为 ALLOWED 或可回读某一已采用来源，若该版正文/本次依据含他人责任而 MASKED，仍不开放前端正式确认、不提示他人隐情、不强迫再存一版绕开；该特例不能替代正常四案可达。
5. **保存不是确认。** A2010 完成只证总结；先真实 SAVE 并独立读回同案新版 UNCONFIRMED。另行检查同案、当前有效已确认 F、待确认 Goal、完整可读正文与依据、现时服务 confirm=ALLOWED 的 caseVersion/goalId/goalVersion 完全对应，家长明确选择「确认这一版目标」后才用独立键和精确 Case If-Match 发送原 CONFIRM；以回执、同版 Goal CONFIRMED 和案 PLANNING 独立回读证明。失权、旧版、不同会话、只看到材料类型、依据缺失、仅 DRAFT/ADOPTED、服务 BLOCKED/UNKNOWN 不代确认。切章、换人、撤权、迟到不展示旧私文；保 T108 暖态未提交及原键规则，不为清冷来源销毁整个工作流。
6. **验收。** 对照“让孩子听话”“让孩子更听话”“我希望孩子能听话”、只有减少两小时而没有实际保护，与具体减少睡前争执/按时入睡及包含“听话”“两小时”的合法目标。检验基线及现实变化等具体事实，不根据词判定。四个独立合成家庭，各组不换案、人或目标，沿真实 A2003→适用意愿分支→A2007→A2010→实际 SAVE→本人确认同版→真实退出、旧会话失效、再登录找回同案同版和合法下一步。另案核拒绝/暂停/风险/不需干预真实停点。留真实原生控件、网络和普通 PG 同案版本证据，不用代码/统计量/技术票代替。A3000/A4001 保各自原条件，不添里程碑运行门。

仅复用已登记 getCurrentGoal、mutateGoal、createCaseMessage、getFirstGoalBaselineReceipt 及准确当前家庭/Case/F 等原有读写；不新增 operation。本组独写 understanding-goal/goal、goal-panel、first-goal 和共享宿主 index.ts/.wxml 拥有的必要接点；不得改 family-entry 或 formulation。目标区失败不能盖住同案可合法核对的理解；章节切换与隐藏要让专用来源、旧理解敏感片段及迟到响应失效。
