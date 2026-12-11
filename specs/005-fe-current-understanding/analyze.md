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
