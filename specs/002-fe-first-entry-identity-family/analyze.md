# Analyze · FE-002 普通登录与当前家庭

- 原 #30 `8c6fbc8afbecca7c3802a584ebd8a581bbdf39c3`，Spec blob `56d2944d15e0b234302a83d16f1f83b46d5492c8`。保留原 G02 公众服务开放、G04 儿童资料受众及完整 T007 的范围。本组以实际已获准主体及现行已发布操作验证普通技术路径。 [原规格](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/30)
- 原 T007 已在更早批准的 `62f74170` 隔离环境证实两次真实新票、同 Account/Person 复用及真机本人会话。原批准限定原测试者、设备与合成资料，保留其准确用途，不扩至当前目标或受邀行为。 [原批准](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/30#issuecomment-7267878206)
- 本地整合 `41faf11` 的 `tests/family-entry/lifecycle.test.mjs` 已复跑真实注册页、一次普通换票与退出、同进程宿主重入、拒绝无标签限权来源。邻近四套测试 29/29、独立 14 套件 168 项和原生回环各有记录。当前新候选仍须在冻结范围重验。整合树的普通入口首次发行由目标 App 宿主提供。
- 规格已由本轮 Plan AI 1 按 `f6500cc` 真实合同父冻结。两项任务待验。同步基线、共享根路径和五条操作交独立 Audit 1，正式开发授权、真机与环境按实际时点。
- 普通宿主、建家和生命周期已有工作。本轮截止 `53d76f2a3cb0bc5acb9a6b737d19325f45de0af7`，Mode A 实作从本地既有 `8238081` 沿用。依据 V1 产品 U02/U03、V1-C39、前端信息架构 Pre-Case 和发布的监护同意 Mode A。实际验收沿三份新增登记的既有根测试。目标微信会话与正式公开服务按各自证据验收。
- 已核后继 `2d8214a` 只改普通家庭页 TS/WXML 和既有生命周期测试。T005 接收同一获准会话建成家庭后直接进「我的」新增孩子，或留在首页开始问题；保留同家读回与退出约束。

### 2026-12-11 集中交付路径补录

保留既有工程探针，仅允许原交付候选的家长入口事件和按钮接线；不改探针行为。

### 2026-12-27 U19 原 FE002 家庭宿主最薄接缝（独立 A1 前）
真实 integration/dot-v1 当前 4a355834a2335637bca51510948da641ed29914f/tree81e41e9090b9565644e0ff9f3c37f18ed18ecc96，正式旧pin6aee1a938cde794a29f2da99aae928113524e94b。原用户批准由root和掌门传达本窄普通家庭U19恢复功能，FE016 T103实际原五件及旧真断点从 libfile_3324e55b22348191beb928a03c1075fe SHA2793292cf50d2fd1d5bd27f3169d8894f66dd2de3138e79105db76896caf60fd 实际另取，六清单SHA同，原真实Git 6f3b1aabe137488d90d322958c67ad98690d2304/tree4b4b4875ca8d3f4eb53cfc5d4a063d10c70c2383/sole4a355。其测试旧现象 ordinary PG18.6/vector0.8.7 app nonsuper/NOBYPASSRLS/TCP；真实同一普通家长的获准转介原记录可见，服务端logout后本地时间尚未到期，当前刷新2次真实401、原条已隐藏，但是宿主仍无原重登录手势，普通登录次数1、转介写0。此1/1是真缺口，不重复旧联调。不扩真实支持/临床授权。

原代码权源 V1产品 U19与V1-C20、Phase 1 Common Core、原U19发布合同 GET return-summary/GET referrals及已有明确决定的原路径由 FE016 保持。前端 :98既有FamilyReviewComponent interface, :783原只三参configure；:620+真实render每代 ++viewSequence，:1269页面隐藏也++，:532–541既有 expireClosureSession 只有精确current context/runtime entry与真实host持有项一致才撤旧并恢复已批准普通登录，原restricted/无准入不产生许可。原普通家庭 host 及 lifecycle 测试实际注册为 FE002（分别兼其他旧owner及视觉），FE016明确禁止跨写 host、共享/生成。故无需新owner、无新临床或外部权利，FE002只这两路径、T107新任务绑原admission group；不重构/加入其他回调。原 U03 c2d7c4私有独立成品已保全，在 /family-entry/index.ts 仅 mine child-profile 回调 hunk，与此详情转介hunk互不重合；共同 owner lifecycle 只是各自独立追加块，不删、不改 U03 审过的内容。正式实际新父若两计划都需，则以真实前一已接受父等价核签、保护原唯一写窗口，不把未来父/私有源当正式。此阶段只有5规划，不自己签 audit1，不写产品。
