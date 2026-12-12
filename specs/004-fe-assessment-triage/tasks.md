# Tasks · FE-004 同案首述与收据

- [x] T001 按本人普通会话核对成人、当前家庭管理、唯一 OPEN/INTAKE 主案、同版详情与默认回访，展示确切的首述入口；验无主案、受限、旧版、明确阻断和 Safety 下零写入 [REQ:U05] [VERIFY:test:tests/fe-004/case-statement.test.mjs]
- [x] T002 在真实原生控件以本人输入、准确定位、独立幂等键和 CASE_SCOPED 提交，校验一次 201、已记录 409、冲突与拒绝。禁止无手势和错误受众写入 [REQ:V1-C02] [VERIFY:test:tests/fe-004/case-statement.test.mjs]
- [x] T003 对当次范围内的未明结果以原键查验同案收据。验 200 收据、空收据、读取失败、换户/换家/切案及取消后的旧响应与零额外写入 [REQ:V1-C20] [VERIFY:test:tests/fe-004/case-statement.test.mjs]
- [x] T004 沿当前问题空态的实际普通入口明确 W1 建案，核同源 201 与当前主案读回、已有案与未知零写 [REQ:U05] [VERIFY:test:tests/first-problem/component.test.mjs]
- [x] T005 复用 W2 组件和既有十四项断言，按合法 W1 回执或当前案本人原话保存、用原键核收据，保留断点内的真实不确定结果 [REQ:V1-C02] [VERIFY:test:tests/initial-statement/statement.test.mjs]
- [x] T006 复用原 W3 正常页，按 #414 的本版首述可选孩子和 #407 的旧首述两次读明确启动，验证四类当前首述来源、同键、版本及停止条件 [REQ:U05] [VERIFY:test:tests/family-entry/current-assessment-choices.test.mjs]
- [x] T007 在正常当前案入口以实际已发布 Scene/Node 接 A1001 与验证到的 A2001–A2010，保全真实首答/选项与恢复的现有定向断言 [REQ:U05] [VERIFY:test:tests/family-entry/assessment-recovery.test.mjs]
- [x] T008 从正常评估入口按同案当前可披露理解直接打开既有面板，核对准确案版和理解版、无正文、切案失权与零业务写 [REQ:U06] [VERIFY:test:tests/family-entry/assessment-understanding.test.mjs]
