# Tasks · FE-009 家庭联盟目标、行动与反馈

- [x] T001 已发布十项目录、必要项、首选/改选、冲突及版本读回。 [REQ:A3002] [VERIFY:test:tests/fe-009/alliance-targets.test.mjs]
- [x] T002 已选目标定义、可行性和进展，现有合法帮助，含 A3081/A3082 和通用/情绪两种结构。 [REQ:U10] [VERIFY:test:tests/fe-009/alliance-targets.test.mjs]
- [x] T003 同计划真实任务、本人的七天反馈与明确 Checkin，核同时属于精确计划、任务、内容与回执。 [REQ:U13] [VERIFY:test:tests/fe-009/caregiver-execution.test.mjs]
- [x] T004 从普通登录的当前进展一次性接入计划、联盟准备/目标和同版反馈。覆盖主案或授权丢失、Safety、切换和退出，不越过 FE-003/004 接缝。 [REQ:U10] [VERIFY:test:tests/fe-009/progress-entry.test.mjs]
- [x] T005 保留正式 Case 与 Scene 核验、同意范围内的已选行动、本人的已有反馈及离开取消。 [REQ:U10] [VERIFY:test:tests/action-feedback/reader.test.mjs]
- [x] T006 按正常进展实证目标选择、精确修订、显式保存和已知无回执区分；选中后的定义、可行性或进展只使用各节点正式就绪。 [REQ:A3002] [VERIFY:test:tests/action-feedback/selection.test.mjs]
- [x] T007 追加 A3112 本人第二条日志并保留获准历史，按节点和目标版本校对新回执、回读、同键重试、冲突和 64 条上限。 [REQ:V1-D12] [VERIFY:test:tests/fe-009/alliance-targets.test.mjs]
- [x] T008 家庭行动：读回同案已选目标与已获准的本人反馈；不能因服务出现新投影，把非行动数据渲染为目标或反馈，严格沿用原生成默认取值。 [REQ:U10] [VERIFY:test:tests/action-feedback/reader.test.mjs]
- [x] T009 适配已发布同案草稿定位与家长主动拟定两个明确手势；查看不可核实后不自动读目标/目录或写。同案计划、准备与联盟目标、Safety、退出登录的断言及全程零写不变。 [REQ:U10] [VERIFY:test:tests/fe-009/progress-entry.test.mjs]

- [ ] T010 返回家庭联盟菜单或转离准备面板时只取消、收起本题提示，草稿及题号保留，迟到旧结果不能重新显示。 [REQ:U10] [VERIFY:test:tests/fe-009/progress-entry.test.mjs]

- [ ] T011 A3002 同案目标清单在原选择方法之前显示经核证的服务端原作用，不改变10项、必选、选择/确认/回读及权限。 [REQ:A3002] [VERIFY:test:tests/fe-009/alliance-targets.test.mjs]
