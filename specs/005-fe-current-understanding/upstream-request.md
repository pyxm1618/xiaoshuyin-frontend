# FE-005 上游变更请求

状态 **候选 / BLOCKED**。Owner 决定可披露当前稿的交付范围和上游补齐方式。四项公开接口可供静态规划。实际部署、合成数据联调、微信真机、Step 4 正式设计、独立审计均待验证。

引用入口为 [产品 §2.5][product]、[Digital Use 生命周期与回退条款][lifecycle-product]、[技术 §28.3][tech-routes]、[§28.11][tech-states]、[§29.1][tech-confirm]、[前端 Step 3 M2][m2] 和 [工程合同 U06 缺口][frontend-gap]。冻结设计要求查看当前可纠正理解、依据、未知与冲突，允许纠正/补充/不同意/暂不确认，再由显式确认写回。呈现范围沿用 Progress / Focus Flow 与现实后续，视觉与新增交互需 Owner 批准并同步 Step 4 具体适用工件。

## 最小上游 Owner 请求

1. 决定是否合入 #179 或等效授权修复。将最终 SHA 和目标环境版本交给前端，核现有四项及传递依赖，按实际变化完成独立影响评估和同步。特别复核授权、撤回、争议、已有对象、旧缓存和幂等重放；仅把可披露的来源摘要作为候选最小补足。如批准把统一 null 安全落为不可用，明确更新其正式契约语义并保留可恢复路径。若产品要求区分等待、未形成和不可披露，返回最小、viewer-scoped、不会泄露对象存在的安全状态和可执行恢复信号。
2. 决定本 Slice 是否限于 FE-004 交接的可披露当前稿、受支持的结构化更正、不同意、暂停和确认。单独一条原话或 `note` 无法成为 `corrections` 的新证据，前端也无权把原话改写成专业结论。若 Owner 要求用户原话补正或新增情况，先指定经授权的正式 Evidence 采集和复核入口、来源用途及可回到当前稿的交接。若要求可读来源、隐藏版恢复、已确认后复核或精确请求回执，再分别批准最小 viewer-safe 字段、受权入口或 receipt。若要求独立生成和流恢复，正式交付 §18.4 所需的 actor、Case、版本、run、结果保护及恢复合同。
3. 向前端交付本 Slice 经批准的 Step 4 局部选择器/版本，明确正式交付的视觉、状态与质量验收；同时确认 FE-004 真实来源和 FE-006 消费边界。合并、同步及独立审计前，相关范围保持 BLOCKED。候选四项静态验收边界见「四项操作与真实验收范围」。

## 正式与候选版本

| 对象 | 已核证据 |
| --- | --- |
| 前端 main | [74c62e217420464d76284f121744236a712fb18c][fe]。[#28][fe28] 已合并于 `c707f952ed8d4a5bfcec562d414c23145ec66bdd`，同步的是后端 #180 entry/consent 契约，来源 `cb77a57b5cba035db5706621d10f1ab8da88d766`。见 [contract-source][fe-source] 和 [sync-impact][fe-impact]。在途 #33、#32、#30、#29、#26 逐份核过文件，生成合同、合同 manifest 和同步影响均无改动。#30/#33 是 FE-002/003 候选。 |
| 后端 main | 调查起点 [e6c24f6776b41f201a83e03c047bf88e8c5da8c5][be]。08:10 UTC 最新复核为 [dd1e3b8203903f485f7c6362e59d9736026d1f91][be-latest]。七个提交仅改变后端 Slice 025 四份规划工件，生成合同、Authority 与 U06 运行/契约源码的 117 个核对 blob 一致。四项仍以正式 [OpenAPI][api] 为准。见 [两版差异][be-delta]。 |
| 后端 [#179][pr179] | `merged=false`，无 mergeCommit。精确候选 [46f8a68e7985e9a4bdcd48370f68c4286418d548][candidate]，取证时 GitHub PR API 的 `base.sha` 仍报告 `e6c24f6776b41f201a83e03c047bf88e8c5da8c5`，与后端 main 的最新 SHA 分开记录。问题理解相关的候选提交有 [77d971c3][privacy-commit]、[96d9b377][guard-commit]、[44bf18c9][conflict-commit]。候选同字节生成合同，归属绑定见 [#179 change binding][binding]。等实际合并并核正式运行版本及语义影响，当前无 #179 前端同步落点。 |
| 逐字节比对 | 三个头的 `openapi.json` 同 blob `be6a5f072de17c863b387e7364c31eb9f09a1ec5`，SHA-256 `d834b9ca188a58e2dcf6d1fd95ae5ab8eb99a8bda1349311f2a7f6d66c023d7d`。`openapi.d.ts` 同 blob `e626152321affc9ad012540af342ddb1fcfed9cc`，SHA-256 `f51fc114aa04f7b039dcea3a38da1a08c438719f02c5ab2017805e477658ff25`。JSON 共 55 路径、56 操作。 |

## 共同的请求和响应边界

- Bearer opaque session。Fastify 要求会话有 Account 和 Person，服务端解析唯一当前 Family，并在 `FAMILY_MANAGEMENT` purpose 下验证当前成员、创建该 Family 的管理者、目标与授权 Case 一致。角色称谓、参与、监护、Staff 和缓存事实本身都不提供普通 Case 权限。已知拒绝与跨 Case 在此接口族折叠为 404，页面不尝试探测原因。见 [route][route]、[policy][case-policy]。
- 三次 POST 均有 `id` Case UUID、`version` 为实际 Formulation version（1–2147483647）、`If-Match: "case-v<N>"` 绑定当前 `caseVersion`（同一数值区间）、`Idempotency-Key` 8–128 字符。同键绑定 Account、命令类型，hash 含 Family、Case、Formulation version、Case version 和原请求体。服务端按 Case guard、实际当前 Formulation 和具体命令再校验。没有 `expectedSourceVersions` 参数或提交内容。Evidence/Consent 等依赖由服务端重查，`dependencyRefs` 不是让客户端重算授权或随请求给第二套并发令牌。见 [parameters][params]、[guard][guards]、[idempotency][idem]、[confirm runtime][confirm]。
- 成功体均为严格 `{caseVersion,current}`，`current` 可空。DTO 含实体 id、Case、formulation version、status、reviewState、关键问题及来源引用、影响因素、未知、冲突、sceneFit、替代解释、复评/退出条件、依赖、`userResponse`、确认主体/时间、`supersedesVersion`、创建更新时间。可见的 `userResponse` 有 kind、actorPersonId、respondedAt 和可选 note。来源引用是类型/ID，缺少 viewer-safe 来源正文、人工可读来源标签/摘要、独立可见性/缺失原因/操作资格、请求 receipt 或幂等键。不要按 ID 补拉、拼接原文、解析错误的人类消息或把依赖和技术标识直接呈现。运行路由写出 ETag，生成合同的响应未声明 ETag header，消费已声明的 `caseVersion`。见 [schema][schema]、[source types][source-types]、[GET runtime][get-route]。
- 动作错误：401 登录/会话恢复后保护旧上下文；404 `CURRENT_FAMILY_NOT_FOUND` / `CASE_NOT_FOUND` 清除旧可见投影，不向用户确认实体存在；409 `CURRENT_FAMILY_AMBIGUOUS`、`CASE_NOT_PRIMARY`、`CASE_PHASE_CONFLICT`、`STALE_CASE_VERSION`、`CASE_CLOSED`、`SAFETY_HOLD_BLOCKED`、`PROBLEM_FORMULATION_VERSION_CONFLICT`、`PROBLEM_FORMULATION_STATE_CONFLICT`、`PROBLEM_FORMULATION_DEPENDENCY_INVALID`、`IDEMPOTENCY_PAYLOAD_MISMATCH`。其中版本冲突重读并再次由用户确认，primary/phase、安全或依赖按真实阻断承接，Family ambiguity 停止；键冲突停止旧 key 重放。422 `VALIDATION_ERROR`、`PROBLEM_FORMULATION_EVIDENCE_INVALID`，保留授权内的待修草稿并处理真实错误，不能前端强行改依赖。500、取消、超时、网络中断后的写入结果属于未知。GET 仅列 401/404/409 family ambiguity/500；404、空、网络故障独立处理。见 [generated errors][errors]。

## 四项操作与真实验收范围

| Operation / Method | 用户输入与返回 | 运行态及验收 |
| --- | --- | --- |
| **getCurrentProblemFormulation** · `GET /api/v1/cases/{id}/problem-formulations/current` | Case UUID；`200 ProblemFormulationCurrentResponse`。 | `CASE_READ`；授权后取实际当前行或空。公开历史版本读取、逐争议/资料项独立 audience 判定、原文接口及空态原因均缺失。只在当前身份和当前请求上下文用结果。后端正式 main 的路由鉴权后直接 DTO 映射，#179 另加证据/同意的披露过滤。必须用合成跨家庭、非授权管理者和撤回样例测试。 [OpenAPI][get] [后端正式读取][current] [候选读取][candidate-current] |
| **correctProblemFormulation** · `POST /api/v1/cases/{id}/problem-formulations/{version}/corrections` | 严格 `{changes,note?}`；`changes` 至少一个受合同支持的内容字段，`note` 单独不能构成补充。可改字段即生成 schema 的十项内容（主要问题、影响因素、证据、未知、冲突、sceneFit、替代解释、重新评估及退出条件、依赖）。`201` 返回持久化新版本。 | `CASE_CORRECT_PROBLEM_FORMULATION`；Case 普通推进、primary、phase=PROBLEM_FORMULATION、双版本匹配；当前可为 PRESENTED/DISPUTED。服务端合并全量验证，拒空/无实际变化，旧版 SUPERSEDED，新版 PRESENTED，确认清空，Case 版本递增而 phase 保留。受限来源或争议不丢失；#179 同时检查旧对象及合并后对象，无法用用户删除 refs 来修复隐藏旧对象。只规划经授权的局部更正/补充意图，独立证据记录、自由编辑所有技术字段、已确认后订正/复核另需能力。 [OpenAPI][correct-api] [正式 correction][correct] [候选 correction][candidate-correct] |
| **disputeProblemFormulation** · `POST /api/v1/cases/{id}/problem-formulations/{version}/dispute` | 必需 JSON 对象 `{}` 或 `{note}`，note 非空。`200`。 | `CASE_DISPUTE_PROBLEM_FORMULATION`，共同 Case/双版本 guard，PRESENTED → DISPUTED；Case 版本递增，仍处于 PROBLEM_FORMULATION。复核依据和合规；用户不同意与 `conflicts[]` 所表达的证据来源争议是两层事实。DISPUTED 可建纠正后继，不能直接 Confirm。暂不确认可退出/稍后重进，无 mutation。 [OpenAPI][dispute-api] [正式 dispute][dispute] [候选 dispute][candidate-dispute] |
| **confirmProblemFormulation** · `POST /api/v1/cases/{id}/problem-formulations/{version}/confirm` | 必需 JSON 对象 `{}` 或 `{note}`，note 非空。`200`。 | `CASE_CONFIRM_PROBLEM_FORMULATION`，共同 guard 和 PRESENTED/CURRENT、当前证据及同意依赖重校。记录真实确认人/时间，服务端原子推进 GOALS。FE-006 仍需实际 current Case、`CONFIRMED/CURRENT` 与 A2010/支路真实前提，不从点击、旧响应或 phase 单独推断可执行。 [OpenAPI][confirm-api] [正式 confirm][confirm] [候选 confirm][candidate-confirm] |

## 形成、恢复与边界

1. **已存在的有限生产入口**。主线 `startDigitalUseAssessment` + `getDigitalUseScene` / `getDigitalUseSceneNode` + `completeDigitalUseSceneNode`。正常已授权 Assessment 节点响应在满足后端 manifest 路由到 PROBLEM_FORMULATION 和证据前提时，同事务通过 Common Core 形成并 PRESENT 一份确定性候选。A1001 的合法不足信息纠正也有这条同源 handoff。提交响应承接 Scene，后续读 GET current 获取精确快照；服务端可持久化阻断/不足，HTTP 200 不等于生成成功。发起手势、node/Case/package revision、所需内容和表单输入由 FE-004 的真实合同承接；FE-005 不自造候选、围绕余缺作诊断或硬编码 A2003 路由。参见 [assessment contract][assessment]、[node response contract][node-api]、[正式 handoff][handoff]、[不足恢复][insufficient]、[确定性构建][builder]。
2. **没有独立 U06 生成或流恢复**。全量 56 操作只有上述四项 formulation 操作，未见 public Present / Reassess / Resolve Review，亦无 app 侧 AI-run id、run state/cursor、stream、查询/重试/取消；技术 §18.4 的两个 GET 和 §28.7 的相关变更未生成公开合同。恢复限定为重读当前或同一合法动作重放。不能电话/私密直接生成、还原历史快照，或建假进度。现有服务有独立复核入口，绑定已确认且 NEEDS_REVIEW 的版本、审查请求证据与 material/no-material 决策，但无路由。已确认后复评应继续 BLOCKED。参见 [route surface][route-surface]、[internal review][review]、[AI streaming][ai]。
3. **#179 行为**。候选按 actor/account、Case、用途证明输入来源可访问，包括基本及嵌套引用、显式冲突与组内各侧、证据依赖和有效同意；转述缺少原始来源或审计、其他成员私密材料、不可证明范围的整组冲突排除。确认下游也重查有效性，Phone Use Contract 的内部分支仅可按受控的原确认者查依据，不增加孩子读权限。保留真实结构化争议、未知、来源、替代解释、重新评估和退出条件，冲突两侧不成为正向支持。GET、成功 envelope 和历史幂等 replay 重投影；无法保证可披露时整份 `current:null`，连自由文本也不返回。该空值与正式生成合同“true empty state”文义共用一个 shape。应展示“当前无法显示问题理解”的中性结果，并由 Owner 决定能否与应如何安全区别未形成、等待和不可披露。候选的测试源码涵盖旧私密、未经证明转述、私密冲突两侧、已有 presented replay、冲突与独立支持。参见 [source predicate][candidate-source]、[view and consent][candidate-access]、[replay][candidate-replay]、[candidate tests][candidate-tests]。
4. **未知写入后果**。授权内先重取 Current（必要时经 FE-003 承接重读 Case），能看到当下版本和可见业务结果。相同对象/版本加 `userResponse.kind`、`actorPersonId`，以及确认主体/时间或纠正后继 `supersedesVersion`，可以确认“当前对象记录了这个 Person 的这类响应”；它没有 Account、idempotency key、请求 receipt，不能确认刚那次 HTTP 或用户手势是唯一提交来源。另一个写入或新版本可替换最近响应，null、404、无响应字段不能证明没提交。若最新身份、权限和范围仍有效且无版本变化，只允许主动选择原 command、原 Case/版本、原 body、原 key 作有界重放，再读当前。幂等执行可先回放已提交成功/持久化业务错误，旧状态/旧 ETag 或 2xx/null 仍可能返回。禁止重试时自动换新 key、更新 If-Match、改 payload、迁移草稿或据此继续下一阶段。真实冲突重新读取，让用户审视新版再创建新的意图。见 [formulation lock and guards][guards]、[idempotent execution][idem]、[candidate reprojection][candidate-replay]。
5. **局部视觉/内容 Authority**。正式后端 main 的 `Docs/frontend/` 树仅有 README、Step 1 体验、Step 2 IA、Step 3 交互和 screens；当前未找到适用的 Step 4 已批准冻结来源。后端 [#159][pr159] 候选是儿童响应及 INSUFFICIENT 回真实取证/纠正（OPEN `445590c8…`），[#164][pr164] 是节点内容/目标目录合同（OPEN `36cc8ccd…`），其早期分诊题即使按候选也为 UNAVAILABLE；[#185][pr185] 是 01004/签约前引导候选且依赖 #164。三者无新增 Step 4 设计文件，对 FE-005 不能作为正式视觉/动效、内容或能力来源。

[fe]: https://github.com/pyxm1618/xiaoshuyin-frontend/commit/74c62e217420464d76284f121744236a712fb18c
[fe28]: https://github.com/pyxm1618/xiaoshuyin-frontend/pull/28
[fe-source]: https://github.com/pyxm1618/xiaoshuyin-frontend/blob/74c62e217420464d76284f121744236a712fb18c/.specify/contract-source.json#L1-L21
[fe-impact]: https://github.com/pyxm1618/xiaoshuyin-frontend/blob/74c62e217420464d76284f121744236a712fb18c/.specify/sync-impact.json#L1-L20
[be]: https://github.com/pyxm1618/xiaoshuyin/commit/e6c24f6776b41f201a83e03c047bf88e8c5da8c5
[be-latest]: https://github.com/pyxm1618/xiaoshuyin/commit/dd1e3b8203903f485f7c6362e59d9736026d1f91
[be-delta]: https://github.com/pyxm1618/xiaoshuyin/compare/e6c24f6776b41f201a83e03c047bf88e8c5da8c5...dd1e3b8203903f485f7c6362e59d9736026d1f91
[candidate]: https://github.com/pyxm1618/xiaoshuyin/commit/46f8a68e7985e9a4bdcd48370f68c4286418d548
[pr179]: https://github.com/pyxm1618/xiaoshuyin/pull/179
[pr159]: https://github.com/pyxm1618/xiaoshuyin/pull/159
[pr164]: https://github.com/pyxm1618/xiaoshuyin/pull/164
[pr185]: https://github.com/pyxm1618/xiaoshuyin/pull/185
[binding]: https://github.com/pyxm1618/xiaoshuyin/blob/46f8a68e7985e9a4bdcd48370f68c4286418d548/.specify/change-bindings/backend-product-audit-remediation.json#L13-L19
[privacy-commit]: https://github.com/pyxm1618/xiaoshuyin/commit/77d971c3d3ba491e6d27f7483ba80b19371a6c90
[guard-commit]: https://github.com/pyxm1618/xiaoshuyin/commit/96d9b3771af34fe5d8cbc6710aab4f17c6be2338
[conflict-commit]: https://github.com/pyxm1618/xiaoshuyin/commit/44bf18c9bafaf2e8586757aca2c646a2a58df7ac
[product]: https://github.com/pyxm1618/xiaoshuyin/blob/e6c24f6776b41f201a83e03c047bf88e8c5da8c5/Docs/V1产品需求.md#L433-L463
[lifecycle-product]: https://github.com/pyxm1618/xiaoshuyin/blob/e6c24f6776b41f201a83e03c047bf88e8c5da8c5/Docs/V1产品需求.md#L5319-L5329
[tech-routes]: https://github.com/pyxm1618/xiaoshuyin/blob/e6c24f6776b41f201a83e03c047bf88e8c5da8c5/Docs/V1技术设计.md#L3789-L3816
[tech-states]: https://github.com/pyxm1618/xiaoshuyin/blob/e6c24f6776b41f201a83e03c047bf88e8c5da8c5/Docs/V1技术设计.md#L3950-L3975
[tech-confirm]: https://github.com/pyxm1618/xiaoshuyin/blob/e6c24f6776b41f201a83e03c047bf88e8c5da8c5/Docs/V1技术设计.md#L4028-L4042
[m2]: https://github.com/pyxm1618/xiaoshuyin-frontend/blob/74c62e217420464d76284f121744236a712fb18c/Docs/frontend/interaction/V1关键状态与体验模型.md#L421-L425
[frontend-gap]: https://github.com/pyxm1618/xiaoshuyin-frontend/blob/74c62e217420464d76284f121744236a712fb18c/Docs/frontend/engineering/前后端合同与集成规范.md#L41-L69
[api]: https://github.com/pyxm1618/xiaoshuyin/blob/e6c24f6776b41f201a83e03c047bf88e8c5da8c5/packages/generated/openapi.json#L24145-L24540
[get]: https://github.com/pyxm1618/xiaoshuyin/blob/e6c24f6776b41f201a83e03c047bf88e8c5da8c5/packages/generated/openapi.json#L24145-L24221
[confirm-api]: https://github.com/pyxm1618/xiaoshuyin/blob/e6c24f6776b41f201a83e03c047bf88e8c5da8c5/packages/generated/openapi.json#L24222-L24327
[dispute-api]: https://github.com/pyxm1618/xiaoshuyin/blob/e6c24f6776b41f201a83e03c047bf88e8c5da8c5/packages/generated/openapi.json#L24328-L24433
[correct-api]: https://github.com/pyxm1618/xiaoshuyin/blob/e6c24f6776b41f201a83e03c047bf88e8c5da8c5/packages/generated/openapi.json#L24434-L24540
[params]: https://github.com/pyxm1618/xiaoshuyin/blob/e6c24f6776b41f201a83e03c047bf88e8c5da8c5/packages/generated/openapi.json#L24579-L24702
[schema]: https://github.com/pyxm1618/xiaoshuyin/blob/e6c24f6776b41f201a83e03c047bf88e8c5da8c5/packages/generated/openapi.json#L31307-L31554
[source-types]: https://github.com/pyxm1618/xiaoshuyin/blob/e6c24f6776b41f201a83e03c047bf88e8c5da8c5/packages/generated/openapi.json#L30941-L31108
[errors]: https://github.com/pyxm1618/xiaoshuyin/blob/e6c24f6776b41f201a83e03c047bf88e8c5da8c5/packages/generated/openapi.json#L31555-L31602
[route]: https://github.com/pyxm1618/xiaoshuyin/blob/e6c24f6776b41f201a83e03c047bf88e8c5da8c5/apps/server/api/src/routes/problem-formulations.ts#L68-L103
[get-route]: https://github.com/pyxm1618/xiaoshuyin/blob/e6c24f6776b41f201a83e03c047bf88e8c5da8c5/apps/server/api/src/routes/problem-formulations.ts#L140-L160
[route-surface]: https://github.com/pyxm1618/xiaoshuyin/blob/e6c24f6776b41f201a83e03c047bf88e8c5da8c5/apps/server/api/src/routes/problem-formulations.ts#L1-L12
[case-policy]: https://github.com/pyxm1618/xiaoshuyin/blob/e6c24f6776b41f201a83e03c047bf88e8c5da8c5/packages/authorization/src/authorize.ts#L512-L541
[guards]: https://github.com/pyxm1618/xiaoshuyin/blob/e6c24f6776b41f201a83e03c047bf88e8c5da8c5/packages/domain/src/problem-formulations.ts#L263-L383
[idem]: https://github.com/pyxm1618/xiaoshuyin/blob/e6c24f6776b41f201a83e03c047bf88e8c5da8c5/apps/server/api/src/services/problem-formulations.ts#L317-L419
[current]: https://github.com/pyxm1618/xiaoshuyin/blob/e6c24f6776b41f201a83e03c047bf88e8c5da8c5/apps/server/api/src/services/problem-formulations.ts#L524-L549
[confirm]: https://github.com/pyxm1618/xiaoshuyin/blob/e6c24f6776b41f201a83e03c047bf88e8c5da8c5/apps/server/api/src/services/problem-formulations.ts#L932-L1022
[dispute]: https://github.com/pyxm1618/xiaoshuyin/blob/e6c24f6776b41f201a83e03c047bf88e8c5da8c5/apps/server/api/src/services/problem-formulations.ts#L1109-L1149
[correct]: https://github.com/pyxm1618/xiaoshuyin/blob/e6c24f6776b41f201a83e03c047bf88e8c5da8c5/apps/server/api/src/services/problem-formulations.ts#L1238-L1318
[review]: https://github.com/pyxm1618/xiaoshuyin/blob/e6c24f6776b41f201a83e03c047bf88e8c5da8c5/apps/server/api/src/services/problem-formulations.ts#L1420-L1446
[candidate-current]: https://github.com/pyxm1618/xiaoshuyin/blob/46f8a68e7985e9a4bdcd48370f68c4286418d548/apps/server/api/src/services/problem-formulations.ts#L640-L663
[candidate-source]: https://github.com/pyxm1618/xiaoshuyin/blob/46f8a68e7985e9a4bdcd48370f68c4286418d548/packages/domain/src/problem-formulations.ts#L450-L505
[candidate-access]: https://github.com/pyxm1618/xiaoshuyin/blob/46f8a68e7985e9a4bdcd48370f68c4286418d548/apps/server/api/src/services/problem-formulations.ts#L308-L411
[candidate-replay]: https://github.com/pyxm1618/xiaoshuyin/blob/46f8a68e7985e9a4bdcd48370f68c4286418d548/apps/server/api/src/services/problem-formulations.ts#L468-L508
[candidate-confirm]: https://github.com/pyxm1618/xiaoshuyin/blob/46f8a68e7985e9a4bdcd48370f68c4286418d548/apps/server/api/src/services/problem-formulations.ts#L1083-L1110
[candidate-dispute]: https://github.com/pyxm1618/xiaoshuyin/blob/46f8a68e7985e9a4bdcd48370f68c4286418d548/apps/server/api/src/services/problem-formulations.ts#L1229-L1254
[candidate-correct]: https://github.com/pyxm1618/xiaoshuyin/blob/46f8a68e7985e9a4bdcd48370f68c4286418d548/apps/server/api/src/services/problem-formulations.ts#L1360-L1391
[candidate-tests]: https://github.com/pyxm1618/xiaoshuyin/blob/46f8a68e7985e9a4bdcd48370f68c4286418d548/tests/integration/problem-formulations-lifecycle.test.ts#L167-L478
[assessment]: https://github.com/pyxm1618/xiaoshuyin/blob/e6c24f6776b41f201a83e03c047bf88e8c5da8c5/packages/generated/openapi.json#L3091-L3135
[node-api]: https://github.com/pyxm1618/xiaoshuyin/blob/e6c24f6776b41f201a83e03c047bf88e8c5da8c5/packages/generated/openapi.json#L17324-L17382
[handoff]: https://github.com/pyxm1618/xiaoshuyin/blob/e6c24f6776b41f201a83e03c047bf88e8c5da8c5/apps/server/api/src/services/digital-use-node-response.ts#L575-L645
[insufficient]: https://github.com/pyxm1618/xiaoshuyin/blob/e6c24f6776b41f201a83e03c047bf88e8c5da8c5/apps/server/api/src/services/digital-use-node-response.ts#L758-L846
[builder]: https://github.com/pyxm1618/xiaoshuyin/blob/e6c24f6776b41f201a83e03c047bf88e8c5da8c5/apps/server/api/src/services/digital-use-problem-formulation.ts#L135-L276
[ai]: https://github.com/pyxm1618/xiaoshuyin/blob/e6c24f6776b41f201a83e03c047bf88e8c5da8c5/Docs/V1技术设计.md#L3054-L3080
