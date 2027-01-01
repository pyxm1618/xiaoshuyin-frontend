# Tasks · FE-006 已有目标

- [x] T101 复用真实请求层核对当前已获准成人管理者及同案已有目标，区分当前理解、原绑定、空、掩蔽、需复核、失败和迟到 [REQ:U07] [VERIFY:test:tests/fe-006/existing-goal.test.mjs]
- [x] T102 只在已保存目标、确切版本及可用原基线下处理本人修订。提交前重读 SAVE basis，核对 201 与独立新版回读，仍保留待确认 [REQ:U07] [VERIFY:test:tests/fe-006/existing-goal.test.mjs]
- [x] T103 在正式 CONFIRM 允许及用户明确同意时提交同案精确已保存 Goal 版本。验证拒绝、过期、超时、安全停步和读取事实与请求归因的区别 [REQ:V1-C20] [VERIFY:test:tests/fe-006/existing-goal.test.mjs]
- [x] T104 复用原生目标组合和旧基线修订。验本地草案、旧依据不变、首个草案零写，以及明确保存后独立读回待确认。 [REQ:U07] [VERIFY:test:tests/understanding-goal/draft.test.mjs]
- [x] T105 核当前同案目标、重读与明确确认。失权、遮蔽、竞争和晚到仍停用写入，区分已观察到确认与本次本人成功。 [REQ:V1-C20] [VERIFY:test:tests/understanding-goal/goal.test.mjs]
- [x] T106 家长从现有目标入口先记录并明确采用本人同案现况，再以当前理解及正式 SAVE 依据保存并读回待确认的第一版。核两次写、各自真实回执、取消冲突和失权清理。 [REQ:U07] [VERIFY:test:tests/fe-006/first-goal.test.mjs]
- [x] T107 本人目标确认经独立读回后，点返回全部进展时重读同案新版，再由本人查看照护计划。验证首页重进、无发布、未核实、失权与变化时的停止及零新增写入 [REQ:U07] [VERIFY:test:tests/fe-006/first-goal.test.mjs]

T101–T105 的完成证据保留在原交付。原十一项任务仍保留在 `de558a77da43d35ef1a704e4ecf38df3874d1c15` 的完整审计范围。
- [x] T108 家长核对理解后重复进入本页目标区，保留草案、已录基线和写入进度，重入零请求，未知结果可用原键原请求核对。验证首次进入、主动重读与失效清理 [REQ:U07] [VERIFY:test:tests/fe-006/first-goal.test.mjs]
- [x] T109 适配已发布同案草稿定位与家长主动拟定两个明确手势；查看不可核实后不自动读目标/目录或写。确认后的目标 ID/版本、实际三写、发布与未发布两种目录、同案重进均保留。 [REQ:U07] [VERIFY:test:tests/fe-006/first-goal.test.mjs]

- [x] T110 本人明确记录本版目标起点，冷登同案合法查找并显式采用本人唯一经证原话和原时间；重填原六项、独立SAVE、确认独立；旧generic、歧义、失权、源变化/迟到不披露或越权写，暖态旧职责保存。 [REQ:U07] [VERIFY:test:tests/fe-006/first-goal.test.mjs]

## M1 · T112：家长核对来源、保存和确认当版目标

- [x] T112 两个真实入口按本人现权区分首次基线及已有未确认稿的观察、核对并选用同源原句，保 V3 完整或待澄清草稿与原保护行；分别实际 SAVE 和当版本人 CONFIRM 后回读同案同版及 PLANNING，验证旧版、遮蔽、重试与冷回访。 [REQ:U07] [VERIFY:test:tests/fe-006/existing-goal.test.mjs]

- [x] T113 M1独立产品复审R2有限返修：冷回首份目标空白草案已选同版本人原记录即可核权圈选原句、明确修改或采用，无需先重复填目标；分别验暂缓取消、权限变化、晚到、本人手填与正式保存确认分离。 [REQ:U07] [VERIFY:test:tests/fe-006/first-goal.test.mjs]
