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
