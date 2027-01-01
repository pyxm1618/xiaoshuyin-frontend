# Analyze · FE-005 同案理解复审输入

原 BLOCKED 结论位于 `a83fc5a26601b5cb1afd78578904ddcf626874e5`，Audit 1 blob `07218654d550034e7aaabfeb761a6519457af7f6`。原二十一项任务与七项发现保留。

| 原发现 | 本轮限域和实际结论 |
| --- | --- |
| F01、F05 视觉、路径、正式审核 | 现行正式 Step 4 及正式准入待各自取得。新增五项排他路径提案，独立 Audit 1 待审。 |
| F02、F03 当前合同与更正 | 现行四条 U06 操作已发布。当前读取的空/掩蔽同形，按中性状态处理。原窄线先交一项结构化更正与精确确认。本次加入稳定原生版的显式异议和正式字段，独立自由补充仍沿原范围。 |
| F04、F06 入口和后续 | 已发布的确定性收尾可供精确版归因，普通回访以同案 GET 授权投影继续。实际入口由共享线接线。核实 GOALS 后交接 Goal GET，已有目标按读回结果决定。 |
| F07 当前版本与来源 | V1 产品 §2.5 要求用户能核对正文和信息来源，§19A.4 与 V1-C38 对实际 AI 生成或实质改写的可见内容适用。旧 F07 明确按对应片段处理，核心不可读才暂停确认。获准的当版正文可中性读；对需标识但缺依据的片段按原规则停显，保留其他可读事实。 |

## 实际来源和代码边界

- `digital-use-node-response.ts` 的正式收尾在同案事务报告 Case/version。正常流转到 PROBLEM_FORMULATION 调用确定性 `digital-use-problem-formulation.ts` 和 Common Core PRESENT。同一版的获准读取保持其服务器来源。 [正式收尾](https://github.com/pyxm1618/xiaoshuyin/blob/5eb7c00eacd5a48bea148bab38d31c4025956317/apps/server/api/src/services/digital-use-node-response.ts) · [正式 builder](https://github.com/pyxm1618/xiaoshuyin/blob/5eb7c00eacd5a48bea148bab38d31c4025956317/apps/server/api/src/services/digital-use-problem-formulation.ts)
- `problem-formulations.ts` 对源不可访问或同意无效的当前投影返回空，并以独立事务重验更正及确认。生成 DTO 提供正文结构、证据引用、版本和响应作者等字段，未提供逐段 AI 生成类别。需标识的实际生成片段须有可用来源和相应标识。 [正式投影与写入](https://github.com/pyxm1618/xiaoshuyin/blob/5eb7c00eacd5a48bea148bab38d31c4025956317/apps/server/api/src/services/problem-formulations.ts)
- 精确本地实现 `b09d84deaaf4e6358b1e237c0002e39a725c85c9` 的 typecheck 与理解/目标原套件 36/36 通过，其中理解 23 项。现成面板正常使用中性标题及材料类型，`formulation.ts:65–95` 直接映射全部非空正文并按当前阶段给回应选项，缺少适用片段的实际生成标识处理。保留已获准的正文，按实际类别处理标识，并在本人手势后走准确版重读与服务端重验。旧结果归合成验证，目标环境仍需当轮验收。
- 共享稳定线待回收的一项用户可见改动落在 FE-005 面板。现有 `formulation-panel.wxml:23` 在确认前写“下一步是查看目标”。修订为提交后重新核对进展；服务端确认及同案 GOALS 回读成立后才开放目标读取，正式 Goal GET 决定显示已有目标、暂无可显示目标或重试状态。

## 稳定整合差额

`tests/understanding-goal/formulation.test.mjs` 实跑 23 项。保留 `31bd000` 的独立定向文件。两个来源的覆盖不能互换，候选须将中性披露、原有来源守门与当版异议一同通过实际组件验证。

规划父 `362a42de4eda2fc16d920c867b27ad75c0332f04`，实现证据源 `53d76f2a3cb0bc5acb9a6b737d19325f45de0af7`。源测试结果只用于已覆盖行为。各原任务及独立审查保留在 `31bd000`，新提交按共同技术父上的真实差异登记。

## T105 · Plan AI 2 增量分析

以 da5a5236361b43b293fabe94689bfe73767030b8 核实。宿主 understanding-goal/index.ts 的 loadPresentedUnderstanding 将呈现引用交给面板，普通 loadGoal 同时读取目标。面板 load 清空后调用 readProblemFormulation，formulation.ts 的 readExact 将失败与不可展示合并，面板模板没有单独恢复手势。重用宿主重载会多读目标，丢失原 presented 则可能展示其他版本。故仅在原面板处理恢复，手势本身不触发宿主加载。普通入口原有并行读取不计入该手势。

依据《V1产品需求》§2.5、《V1技术设计》§28.11、冻结 M2、信息架构及屏幕 U06、工程技术设计的失败与恢复约束。生成件的当前理解 GET 仅声明 200、401、404、409、500，不能将未解码的其他 HTTP 结果推断为 5xx。family-entry/journey.ts 将不同原因合并为 unknown，需有原请求的直接证据才可重读。原四条只读操作足够，未新增业务判断或接口。

| T105 验证情形 | 预期可观察结果 |
| --- | --- |
| 普通与确切呈现两入口，首次网络失败、超时或合法 500，连点后成功 | 不自动发请求。一次有效手势仅一轮鉴权和当前理解 GET，无目标、生成或写请求。核对 AI 标识、未知、异议与确认权限沿用原投影 |
| 再次瞬时失败，或无当前版、拒绝、撤权、冲突、身份或案版改变、理解 ID 或版本改变 | 仅确证瞬时失败可再手动读取。其余清旧停显，不把失败解释为资料不足，不降级为另一入口 |
| 隐藏、卸载、会话切换后旧响应返回，或提交后回读失败 | 旧内容与操作不复现，命令核对不进入首次读取恢复 |

CHK105–107 对应 U06 的一项新增任务。四个涉及文件均在原允许范围并已登记，T101–104 定义与状态保留。历史二十一项及已有外部依赖沿原结论。规划无阻断发现，实施与实测待本次规划准入后独立执行。

## M1 · T107：重新核对已受影响的当前理解 · 规划分析

原 formulation.ts:readExact 实际委托 createJourney().readAuthorisedCurrent（GET me、families/current、cases）后再取同案 current；当版已确认/需重核不满足 mayReview，不能靠松动旧判断开放。专用场景三读形状中，旧 ordinary/after-advice 仅消费旧语义，PROBLEM_FORMULATION_RECHECK 单独解码：当前材料与历史原语、无权和网络未知分别呈现。真实重核后读回新呈现，不将旧确认移交。原同案更正、确认、异议及目标交接的组内操作保留。新登记 GET scene（查询）、POST scene/nodes/{nodeCode}/responses（本人重核）、POST messages（仅本人主动补写事实），覆盖实际已知调用，不把整个共享文件的其他导出误报成本任务所需。若实现引入额外请求，先核真实传递依赖再准入。目前宿主 index.wxml 将读理解面板包在目标状态之外层条件中，目标未知不能吞掉合法理解；FE006 唯一写宿主，005 单写面板。原 RR9 私有 T106 不复用编号、结论或旧父。

四份上位文档、冻结 IA §8 与交互 §22、FE 工程三规范、各自 Spec 和受保护源优先。2027-01-01 10:46 的 M1 总授权不代 Owner 合并。按产品第 5321–5327 行保中央 Case 回退阀，A3000/A4001 两线原有条件并行，不以里程碑制造运行时门禁。

## M1 / T109 · 独立差异核查

原明确确认替代理解后，由独立目标读交接 ABSENT，不把合法响应当作协议失败。真实固定前后端及 T025 的前像、被动诊断：本域 1 条原测试、1 次准确成功读完整 schema/案/分支成立但头数为零。后端原路径 apps/server/api/src/routes/goals.ts 实际先设 no-store 再回 200。这里是夹具与已批准合同不一致，不是为让失败消失而改业务期望。本域 1 路径现有唯一所有权；原组仅追加任务，原任务 T107 保持未勾选，、原 operations / paths / gaps 及冻结实现边界不变。原新增本身未实施或测试，历史验收不充当新通过。
