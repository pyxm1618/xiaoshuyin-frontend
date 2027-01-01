# Tasks · 个案历史与已结案后的关联新一轮

- [x] T001 复用 FE-001 请求层实现成人当前会话的历史摘要。核对当前账号、Person 和已知家庭后读取服务端授权列表，保留返回顺序、关闭与其他非主案分类、真实空集合和各阶段与状态。验四个 GET 入口的授权与失权，摘要读取零写入 [REQ:U16] [VERIFY:test:tests/fe-014/history-read.test.mjs]
- [x] T002 依据同次会话读取的最新获权列表选择并读回准确详情，包括关闭案、目标成为主案、新版本、家庭或主体不匹配、越权及重复 ID。验证已知换家、撤权、退出或取消会清屏并阻止采用旧结果，覆盖仍在途与已回包未采用两种顺序。不得从历史读回推断写入资格或披露越权记录 [REQ:V1-C20] [VERIFY:test:tests/fe-014/history-read.test.mjs]
- [x] T103 接家长从已结案详情明确创建关联新一轮，按当前读回分已为主案和待选，并核取消、原键重试、失权与原案保全 [REQ:U20] [VERIFY:test:tests/case-history/recurrence.test.mjs]
- [x] T104 读同案同版合法自行回访安排并主动返回实际到期版。验已取消、空表、错版、权限不明、退出清理和零写。 [REQ:U17] [VERIFY:test:tests/plan-followups/reader.test.mjs]
- [x] T105 从可辨且确切 OPEN 主案发 USER_WITHDREW；先核对再明确确认、Safety 及版变拦截、读回关闭与当次写入归因独立。 [REQ:U16] [VERIFY:test:tests/case-closure/component.test.mjs]
- [x] T106 普通家长重新登录后在「我的」主动读同一获准当前案的已约自行回访。验最小投影、准确时区、取消、不可核实及账号或 Case 变化后拒收。原同版回访路继续依实际回执。 [REQ:U17] [VERIFY:test:tests/plan-followups/reader.test.mjs]

本冻结范围的任务按各自实现候选及当前有效证据登记。

- [x] T107 从本人已约回访核同版预约与复盘定位，验 091 旧占位、取消、失权、换版、同版不可用、失败重读和零写。 [REQ:U17] [VERIFY:test:tests/plan-followups/reader.test.mjs]

- [x] T108 普通成人重新登录，明确选择获准原已结束案，按需读取本人 USER_WITHDREW 和原毫秒时间。验 404 保留详情、401 清会话、故障重试、晚到错案拒收和零写。 [REQ:U16] [VERIFY:test:tests/case-history/withdrawal.test.mjs]

- [x] T109 重登后从过往问题按案查看本人 A2001 模型用途决定，核唯一开放主案独立入口、历史原案、明选精读撤回与原历史操作隔离 [REQ:V1-C21] [VERIFY:test:tests/case-history/history.test.mjs]
- [x] T110 正常版本暂停过往问题中的唯一开放主案、其他案和已结案详情的本人模型用途入口、显示和请求，保留原业务与隔离精读撤回验证 [REQ:V1-C21] [VERIFY:test:tests/case-history/history.test.mjs]

- [x] T111 普通家长重登后按当前案首读回访技术失败，仅在 caseOnly 的 failed 原页绑定 openFollowups 重试，核本人、当前案/版本、失效清理及未知不留旧时间或回顾入口；SCHEDULED 说明按约自行返回且本页不能确认提醒，CANCELLED 不催返或作提醒结论。保留 reviewCheckFailed、!caseOnly、原导出和写入保护，仅改原 WXML 与根测试，验真实按钮接线、合成失败恢复与零新增业务写，不申请提醒权限或发送通知 [REQ:U17] [VERIFY:test:tests/plan-followups/reader.test.mjs]

- [x] T112 普通家长冷登录从过往问题明选旧 CLOSED 案，只在原案详情按 HISTORICAL_PRIMARY 显示获准 DIRECT 原文；核新主案干扰、HIDDEN/失证撤文、401与会话变更、零业务写及真实同案隔离联验。 [REQ:U16] [VERIFY:test:tests/case-history/history.test.mjs]

- [x] T113 普通成人冷登录从本人当前问题找回恢复计划约定的自行回访，按准确时点和原时区显示。核 CONTINUE 与 RESUME 隔离、无可披露/换案/撤权/失效清屏、零业务写、真实同案联验。 [REQ:U17] [VERIFY:test:tests/plan-followups/reader.test.mjs]

- [x] T114 普通发起家长冷登录后从当前或明选问题查直接上一轮，真实授权关系匹配本人的可见旧记录才能进入详情；核404/失败/迟到/换人清屏、不猜关系、同案真实联验与零新增业务写。 [REQ:U20] [VERIFY:test:tests/case-history/recurrence.test.mjs]

- [x] T115 普通家长冷登录从已结束的原案主动找回当前可获准、真实暂停史 locator 精确绑定的本人执行反馈；验证同案同版原记录、无 locator 不猜、现势权限/退出/清屏、真页面同案联验以及零新增业务写。 [REQ:U16] [VERIFY:test:tests/case-history/history.test.mjs]

- [x] T116 普通成人未暂停已结束原案中找回本人唯一已确认原执行反馈，复用T115原主动只读入口；采用独立真授权 locator+exact，复核同案与来源，真普通同案冷登录、撤权/非本人、未知、旧成功隔离及无新增业务写；严格依赖真实共享selector。 [REQ:U16] [VERIFY:test:tests/case-history/history.test.mjs]

- [x] T117 普通成年家长冷登录后明确选择本人原已结束问题，沿已准唯一原确认版 locator 与现 exact FULL_HISTORY 查看本人获准 CONTINUE 完成的原回顾时点、动作及允许的原理由；核原版、同案本人、现权与null、退出/迟到/失权，实际同案冷登录、撤权、零业务写并保原反馈。 [REQ:U16] [VERIFY:test:tests/case-history/history.test.mjs]

- [x] T118 普通成年有权家长在既有切换主要问题确认页、明确确认前看到已证通用旧任务状态保留、停止沿原普通主线、普通回访安排取消且切回不自动恢复说明；保原操作、零新增请求、无逐项查询或后续资格/外部通知推断，原真实A→B→A证据与定向验收。 [REQ:V1-C01] [VERIFY:test:tests/case-history/history.test.mjs]


## T120 · M1 旧合同兼容：原闭案本人执行历史的只读标签

- [x] T120 核已结束原案两类合法定位与原五态，对正确只读字典复核休眠键；保持重检、失权清屏及零业务写。 [REQ:U16] [VERIFY:test:tests/case-history/history.test.mjs]
