# Tasks · 本人资料与获准的监护同意撤回

- [x] T101 接本人资料现有读取、己方获准称呼更正和读回，覆盖换人、歧义、旧版本、错误回执和清理 [REQ:U03] [VERIFY:test:tests/parent-data-rights/panel.test.mjs]
- [x] T102 接普通监护人对可辨当前有效记录的看声明、确认撤回和同一链回读，覆盖只读、多对象、撤权或晚到 [REQ:U02] [VERIFY:test:tests/guardian-consent/consent.test.mjs]
- [x] T103 同一已建档孩子可辨撤回后只以 Mode B 正式确认。验接受所见当前告知及原撤回链准确匹配、取消和失权零写、原键恢复、请求与 GRANTED successor 对应及投影不明。 [REQ:U02] [VERIFY:test:tests/guardian-consent/consent.test.mjs]

- [x] T104 从同一在场普通成人的 A2001 真实持久首答回执进入单条明确删除申请。共用请求确认、原键恢复及资格失效清屏。运行失败但已持久仍可用，原答和申请结果分别表达。 [REQ:U18] [VERIFY:test:tests/a2001-first-answer/answer.test.mjs]
- [x] T105 普通成年本人重登后主动找回已提交申请，从有家庭、无家庭或家庭读取被拒的当次入口核本人索引和精确详情。核默认身份形状不变、真空、游标、相近时间不串详情、原时间、无旧键、退出及撤权清屏。 [REQ:U18] [VERIFY:test:tests/parent-data-rights/receipts.test.mjs]
- [x] T106 从本案本人首述的当次 201 或同一提交原键授权读回进入单条申请。核无回执、旧主体、撤权和晚到。原首述及起评延续原动作。 [REQ:U18] [VERIFY:test:tests/initial-statement/statement.test.mjs]
- [x] T107 从首版目标仍可辨的已保存现况回执进入单条申请。核原消息精确 ID、原键、撤权清屏、首版保存或放弃后的入口撤下。目标 SAVE／CONFIRM 的独立资格及原回执保持。 [REQ:U18] [VERIFY:test:tests/fe-006/first-goal.test.mjs]

- [x] T108 从原本人回执准确读取该条范围核对接手状态及原时间，核对空接手、会话变化和读失败，保留真实 PENDING [REQ:U18] [VERIFY:test:tests/parent-data-rights/receipts.test.mjs]

- [x] T109 已绑定普通成年家长重登后从获准原案主动辨认本人已保存的 A2001 首答，明确选择并确认原单条申请。验同秒不可辨、跨页准确重读、原键、失权、清理和零读取写入。 [REQ:U18] [VERIFY:test:tests/case-history/history.test.mjs]

- [x] T110 本人已确认回访安排明确选择与确认，原精确版本及原键恢复、就绪到期、鉴权附件交付和失权清理。 [REQ:U18] [VERIFY:test:tests/parent-data-rights/return-export.test.mjs]

本冻结范围的任务按各自实现候选及当前有效证据登记。

- [x] T111 本人重登后从已选回执读取单条删除申请的办理进度。核接手、准确核实时间和期限、剩余类别、状态分离、错配与失权清屏。 [REQ:U18] [VERIFY:test:tests/parent-data-rights/receipts.test.mjs]

- [ ] T112 使普通成人冷重登后不持旧ID也可从本人资料权利读回原回访导出申请，核四字段及原期限，下载原附件字节；区分不可取、失权、失败，清理失效文件，零重新签发。 [REQ:U18] [VERIFY:test:tests/parent-data-rights/cold-return-history.test.mjs]
