# Tasks · FE-007 照护者干预与行动计划

- [x] T001 最近已确认 Goal 与发布目录、理由和保护条件。覆盖无发布/无适用、依据缺失、安全/错案、会话和晚响应清理、纯读取零写。 [REQ:U08] [VERIFY:test:tests/fe-007/caregiver-plan.test.mjs]
- [x] T002 主动选择、草稿、两命令幂等与准确版本读回。覆盖部分成功、重试、冲突与已知旧版读取，默认未知时无额外写入。 [REQ:U09] [VERIFY:test:tests/fe-007/caregiver-plan.test.mjs]
- [x] T003 按准确版本记录可行性、单独确认、读回实际状态。保留原版、调整本地草稿和给执行侧的真实交接，覆盖换人撤权、竞争写与结果未知。 [REQ:U09] [VERIFY:test:tests/fe-007/caregiver-plan.test.mjs]
- [x] T004 以已发布计划命令对原版可行性不足的本人计划提交较轻后继草稿。验原版受阻、同键重试、准确前任及后继复核，后继确认须另有本次资格。 [REQ:Case G：Plan 现实上做不到] [VERIFY:test:tests/action-feedback/plan.test.mjs]

- [x] T005 本人重登原案后核实当前 ACTIVE 方案并接回同版任务、反馈和复盘。验正常空集合、版本失配、故障、失权、换案和零写。 [REQ:U09] [VERIFY:test:tests/action-feedback/plan.test.mjs]

- [x] T006 本人当前主案重新登录时以正式只读定位接回原未确认草稿，按原版可行性反馈显示当时的说明及有据原因；无授权、竞争或故障不猜，原确认和首次合法创建保持。 [REQ:U09] [VERIFY:test:tests/action-feedback/plan.test.mjs]

- [x] T007 本人真实重登后独立找回仍待确认且已有可执行反馈的同版原方案与反馈，另行明确确认；拒绝未知、失权、错案、错版、撤回、迟到及重登错误，不自动启用、补报或新建，保留原DRAFT/ACTIVE及确认门槛。 [REQ:U09] [VERIFY:test:tests/action-feedback/plan.test.mjs]

## M1 / T008 · 既有目标读取合成响应兼容

- [x] T008 只校正原模拟服务当前目标 GET 成功 200 单一 no-store，原业务身份、断言、真实反例与顺序不变。两原测试文件都须实际执行与逐文件绑定；不得更改运行时代码或扩建后续功能。 [REQ:U08] [VERIFY:test:tests/fe-007/caregiver-plan.test.mjs]
