# Analyze — FE-005 跨工件分析

**结论**：BLOCKED。静态规划可追溯到候选需求，五份工件可供 Owner 评审。Scope、Step 4、服务端能力和开发权限尚无正式准入。基准 Spec SHA-256 为 `c743576dcdd531e6acbcbb61cf113b58853f2c5fb9bac09d61b862348ddb887a`；最终五份摘要以 [Audit 1](audit1.json) 为准。

## 发现

| ID | 类别／程度 | 证据 | 解除条件 |
| --- | --- | --- | --- |
| F01 | Authority／阻断 | 后端 main 取证快照 `4515f30b61310784d9397a30adc04f50a7a51b38` 的冻结 Step 1–3 可定位；同树 screens 下只有 Step 3 屏幕架构，未发现适用 Step 4 冻结来源。当前 HTML 为合成演示，SHA-256 `4e07c9c0bc68f8f93300e8d52af00b36edfd9bd8a96de4bb4c796100ba52d4fb`。 | Owner 取得当前范围实际批准的局部 Step 4，绑定来源 commit、blob、hash 与 selector，完成 Registry 准入、独立同步和影响收敛后重冻。 |
| F02 | 受众及合同／阻断 | 四个 operation 为 CONTRACT-LISTED。正式 main 已合入 [#179](https://github.com/pyxm1618/xiaoshuyin/pull/179)；授权后的 GET、成功写入回复和幂等重放检查当前来源与 Consent。不可披露时返回 `current:null`，和无当前版同形。生成 GET 描述仍以是否有当前版解释空值。整稿投影无法证明异议 note/actor 或逐项来源可向其他受众披露，预先显示动作可用仍须当前受众权限的正式依据。 [正式读取](https://github.com/pyxm1618/xiaoshuyin/blob/ff98983e711cf317c486c10cc388880e38e03984/apps/server/api/src/services/problem-formulations.ts#L640-L663) · [投影](https://github.com/pyxm1618/xiaoshuyin/blob/ff98983e711cf317c486c10cc388880e38e03984/apps/server/api/src/services/problem-formulations.ts#L399-L411) · [写入与重放](https://github.com/pyxm1618/xiaoshuyin/blob/ff98983e711cf317c486c10cc388880e38e03984/apps/server/api/src/services/problem-formulations.ts#L468-L508) | 先取得 #257 正式 schema 修复，重新预览、独立同步并通过远端治理，再绑定真实获准隔离部署与同案，实证四项调用的当前受众、私密来源、冲突、撤回、逐动作校验、允许的重放和 null 中性反馈。需要显示实际动作可用或归因给本手势时，各自提供足够权威证据。涉及补充正式语义或合同的批准范围另走同步。 |
| F03 | §2.5 / U06／阻断 | 生成的 corrections 需至少一个结构化 `changes` 字段；可选 note 无法提供独立证据登记。直接 operation 缺政策允许的原话/补充入口、viewer-safe 来源正文与确认出处、历史阅读、主动重判或已确认后的纠正承接。依赖失效要求只呈现真正受影响对象；direct envelope 无全部关联对象逐条投影。 | Owner 明确边界，取得正式证据更正、补充、重判与来源/逐对象投影，或批准受限可安全交付范围并登记 §2.5 尚未覆盖的义务；明确延后能力和当前候选验收。 |
| F04 | 上游联调／阻断 | FE-001 A 批合入，T021 普通 HTTP/生命周期已通过，T023 首块之后同一请求的真实微信切网待证。FE-002 T007 已取得限于本人和合成资料的普通登录与会话真机证据；受邀认证、双确认和路径隔离仍由其收口。G02/G04 为 PENDING，T008 为 BLOCKED。FE-005 当前家庭管理者、用途/受众授权、FE-003 主案和 FE-004 正式同案 PRESENT 仍待获准隔离实测。FE-004 Draft #34 `3444808d2334c0017b3ec09dd1eb1ab7690784da` 已对齐只交同案标识及有效会话，FE-005 重读真实 current。已有 W1/W2/R1 职责和合同；W3 同源/版本及 R2 待证，#97 只解决有限 INSUFFICIENT 恢复。Phase 2 确定性呈现仍待本线目标环境；§18.4 的 run、流、恢复未列于生成合同。 [T007 Owner 授权登记](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/30#issuecomment-7267878206) · [T007 证据复核](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/30#issuecomment-7268648188) | 以准确前端构建提交、实际后端部署 SHA、匹配合同与获准合成家庭为证，在正常入口验证当前 actor/manager/session、主案、合法呈现与负例。已有正式合法 PRESENT、同案获准且版本可核的样本时可独立验证 U06；当前缺有权样本及部署条件。批准范围涉及流时另取实际 U06 run/服务恢复/平台证据。 |
| F05 | 路径及开发准入／阻断 | 前端主线 `001db562402766d64e50f3e0dd97d8d3ac706c2c` 的 Ownership 无 FE-005；app.json 仍属 FE-001。主线 verify-all 受审范围为 FE-001–004。FE-004 #41 完成独立 Audit 2 后已合入，仅新增发现时执行的 FE-004 测试。FE-005 的归属及验证入口由总规划协调正式开发时的顺序。五份候选未正式冻结与合入，暂无 Owner 开发授权。 | 精确核定并登记 Ownership，协调共享路径与受审 CI 入口，确保 FE-005 测试实际发现和运行。完成最终 Scope、Step 4 和适用依赖，绑定五份摘要、通过正式 Audit 1、合入冻结规划并取得 Owner 开发许可。 |
| F06 | 出站联调／待证 | FE-006 Draft #40 `0bb48e0086701e443d50ce61a83db44c9d5f997c` 已回执职责与基线并完成同案离线合成演练，真实隔离环境及真机证据待交。技术规则允许 GOALS 与服务端准许的 A2003–A2010 并行；A2010 未完成时服务端拒绝 ConfirmGoal，完成后仍有其他条件。[#184](https://github.com/pyxm1618/xiaoshuyin/pull/184#issuecomment-7277337557) 已合入 `679fc5e9215ac07fbee71dc317dc800a2905720e`。Goal 的每项成员行动由服务端核查当前同案、本人、与行动相符且用途获准的依据，044 在数据库确认时复核。当前/历史 Goal 读取与回访仍待正式合同和隔离证据。 | T015 独立验收 U06；T020 待真实同案联调，验证接收方重读精确版本、授权与获准 Scene，分别验证 A2010 未完成、已完成但其他条件未满足、全部条件满足后的精确确认，以及更正或撤权后的交接失效。T013 的 FE-005 边界只消费服务端资格。 |
| F07 | 生成内容透明／适用范围阻断 | 当前四个直接 operation 未提供可独立证实所有内容来源与必要标识的完整证明。V1-C38、产品 §19A.4 和冻结 Step 1 §14.3 要求按适用规则标识。原型只演练获准 AI 生成内容、已证实的确定性内容与来源或标识无法核实的区别。 | T021 从获准的正式证明路径验证实际受众、当前版本、可见来源及适用标识。在可见 AI 草稿旁保留必要标识，对已证实确定性输出如实表达；待证时省略受影响片段，并保留可独立核实且获准的事实。主要理解不可读时停止该版确认，仍可重读或离开；只缺可选说明时保留其他获准动作。 |

## 来源复核

保留 `d9c8e083c0bd4443af1297a48911551756b359f6` 作为源码取证基线。后端 [#179](https://github.com/pyxm1618/xiaoshuyin/pull/179) 从最后审查提交 `57bbd8c3bc26fd0d30ab6c25036c15a38c06762a` 于 10:59:50 UTC 合入 `ff98983e711cf317c486c10cc388880e38e03984`。合并树与该候选 CI 验证树一致，七项检查通过；独立后端 Audit 2 与评论线程门禁由 Owner 记录。正式源码证明已引入披露过滤，目标部署与 FE-005 业务联调仍待证。此前 [#221](https://github.com/pyxm1618/xiaoshuyin/pull/221) migration 049 保留已确认 Goal 的原确认人与时间，同时允许独立的 `NEEDS_REVIEW`；本线仍须验证 U06 当前受众、逐动作资格及获准关联条目。 [正式提交](https://github.com/pyxm1618/xiaoshuyin/commit/ff98983e711cf317c486c10cc388880e38e03984) · [候选 CI](https://github.com/pyxm1618/xiaoshuyin/actions/runs/46403331189) · [Owner 合入回执](https://github.com/pyxm1618/xiaoshuyin/pull/179#issuecomment-7276402751)

在后端 main 取证快照 `4515f30b61310784d9397a30adc04f50a7a51b38` 上，九份导入 Authority 的新鲜度检查通过。四项 U06 operation、33 个传递组件（含 bearerAuth）及直接运行时源码 blob 沿用，规范化闭包 SHA-256 `43bde0e95f7b2fb1b2952107e04ce4508e2b91a294f64bf0b5adf237c4c4eda4`。[#257](https://github.com/pyxm1618/xiaoshuyin/pull/257) 在 `e0a25cca57bbe10f4645a69a144a7808e0f046d2` 增加下游只读 `GET /api/v1/cases/{id}/interventions`，两份生成件全局变更，官方预览为 REVIEW_REQUIRED（新增一项，无移除）。前端 #38 锁仍为 `41865a496bd2d1106392ca33d13c51880b9ff191`；远端合同检查退出 1，现行门禁对生成的 TypeScript 声明漂移无法判定相关性，须由 Owner 安排独立同步及影响核验。原话纠正/补充、逐项来源、逐动作可用性、生成与恢复仍按批准范围取合同及真实证据。 [合同门禁](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/001db562402766d64e50f3e0dd97d8d3ac706c2c/scripts/upstream.mjs#L359-L367) · [#257 合入](https://github.com/pyxm1618/xiaoshuyin/commit/e0a25cca57bbe10f4645a69a144a7808e0f046d2)

前端 main `001db562402766d64e50f3e0dd97d8d3ac706c2c` 合入 #41。相对 `58673994553734e291df5c054510aa30ce2fd6c4` 唯一变化是 `scripts/verify-all.mjs` 接入发现的 FE-004 测试；候选 `fa240682630145e34739c3394ad28d6d6bf41e` 的 CI 与独立 Audit 2 已通过。FE-005 尚需正式归属与验证入口批准。[#41](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/41) · [独立复审](codex://thread/01a22bf2-31cd-7813-b886-68dd3c5b08be)

合同同步另有生成阻断。Node v26.13.0 下，前端 main `001db562` 的 FE-001 生成器对旧合同逐字节重现索引。对 #257 生成件，干预目录 200 的 `oneOf[1]` 与 `oneOf[2]` 均将空 `options` 定义为 `{type:"array",prefixItems:[],items:false,maxItems:0}`，未改字节运行时报 `GET /api/v1/cases/{id}/interventions 200 application/json.oneOf[1].properties.options.items: unsupported response schema`。OpenAPI 3.1 默认方言沿用 JSON Schema 2020-12，`prefixItems` 在出现时必须非空。隔离对照将两支投影为 `{type:"array",maxItems:0}` 后原生成器可产出索引，且仍只接受空数组。这是兼容方向验证，正式同步只能消费后端修复后合入的原始生成件。FE-005 的四项 U06 operation 与 33 组件仍一致。 [生成器](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/001db562402766d64e50f3e0dd97d8d3ac706c2c/tests/fe-001/generate-transport-contract.mjs) · [同步校验](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/001db562402766d64e50f3e0dd97d8d3ac706c2c/scripts/governance.mjs#L300-L338) · [JSON Schema §10.3.1.1](https://json-schema.org/draft/2020-12/json-schema-core#name-prefixitems) · [OpenAPI 3.1 Schema Object](https://spec.openapis.org/oas/v3.1.0.html#schema-object)

## 候选需求与验证覆盖

| 需求 | 验收 | 任务覆盖 |
| --- | --- | --- |
| FR-001 正式入口与认知收束 | AC-01、AC-09 | T001–T004、T006、T015–T017 |
| FR-002 来源、因素、未知与冲突 | AC-01、AC-07、AC-09 | T004–T006、T011、T015–T017 |
| FR-003 Scene 依据、替代解释和重判/退出条件 | AC-01、AC-09 | T004、T006、T016 |
| FR-004 可授权纠正／补充与新旧版本 | AC-02、AC-03、AC-09 | T003、T007–T010、T012、T015–T016 |
| FR-005 正式异议与无写入的暂不确认 | AC-03、AC-09 | T003、T007–T008、T015–T016 |
| FR-006 精确确认与许可连续性 | AC-04–06、AC-09 | T003、T005、T008–T009、T013–T016、T018、T020 |
| FR-007 版本冲突、未知／恢复及权限失效 | AC-02、AC-04–05、AC-08–09 | T001–T003、T005、T009–T010、T015–T016、T018–T019 |
| FR-008 独立复核、仅实质依赖、Safety | AC-07–09 | T005–T006、T010–T016、T018、T020 |
| FR-009 可见生成或实质改写内容的来源与标识 | AC-09、AC-10 | T005–T006、T008、T021 |

9 项候选 FR、10 条候选场景均有任务映射。21 项任务未勾选，15 项需求质量检查未勾选。T019 是适用上游输出边界的集成证据，T020 是独立的跨线验收；两者都受实际范围和条件约束。各任务的 REQ 指向 Spec 精确 selector，验证引用符合仓库路径与类型格式。文件引用描述未来实际交付目标。所有 9 项均有计划覆盖，当前业务、视觉、设备与体验验收仍无通过证据。

## 适配校验和独立判断

- 宪法判断以阻断反映 F01–F05、F07。已核 BUSINESS/CHANGED 与 U06 的真实用户行为和 Phase 1–3；事务、Review、Case Phase 和真实授权仍归服务端。无条件实施将绕过 Authority、Single Truth、Evidence、Privacy、Experience 与 Change Control。
- AC-05 已覆盖同账号可能在其他设备提交。读回显示可见业务事实，只有额外可归因才报告本次手势成功，成功 HTTP 状态或同一个人均不足以推定。同版并发确认只在合法的确认路径适用；纠正、补充和异议超时按各自动作证明。服务端已异议的这一版不能直接确认。AC-08 要求统一不可显示反馈，Safety 只呈现实际获准内容。AC-09 要求负向分支无 U06 阅读入口。T001 约束同案入口，T002 约束取消与迟到隔离，T010 约束未知、Safety 和撤权清理，T015 保留正式隔离验收。进展重查的修正已落在这些既有要求内。
- 当前没有实际 FE-005 应用测试。[原型报告](prototype-review.md) 的合成 HTML SHA-256 为 `4e07c9c0bc68f8f93300e8d52af00b36edfd9bd8a96de4bb4c796100ba52d4fb`。Plan AI 1 与 Plan AI 2 分别使用 Chrome 158.0.8127.37 演练同组 23 项，均通过，HTTP 请求和页面错误均为 0。主管另执行 16 组通过。进展重查覆盖获准当前版、空或不可披露的相同反馈、读失败、Safety、取消和旧回调失效，也保留暂不确认、异议、未知与精确版本确认的演练。T001、T002、T010、T015 仍待正式测试，产品体验、Step 4、逐动作权限、正式部署和微信真机分别取证。
- F02–F04 的不确定点属于未决授权依据和合同，均有停止与重新进入条件。无额外重命名、重复业务任务或客户端补规则。解阻后逐条重新分析最终路径、范围、Gate matrix 和五份文件，审核新字节。
