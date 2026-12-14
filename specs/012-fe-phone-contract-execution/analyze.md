# Analyze · FE-012 双方签署、约定回读与修订

原 Spec、Plan、Checklist、Tasks、Analyze 在 `99452404153342192b3dba758c65dee7678202b8`。原验收结果按其提交和真实适用范围引用。

- 原九场景、T001–T004 与 G01–G03 原样见历史五件。#332 已提供并列版本，#410 为孩子当次确认上下文的真实合同。正式拒签、无回应、用途合规及完整历史的原未完义务仍保留。
- 稳定切点包含原已审孩子签署与未知恢复 379f06a／32fafaf。服务端 only 在正式授权的开放版给孩子当次案版本，正式 GET 带 private no-store。授权上下文缺失时按合法读层，禁止通过家长版本、旧回执或合成参数取得写资格。 [#410 正式发布](https://github.com/pyxm1618/xiaoshuyin/pull/410) · [并列读路由](https://github.com/pyxm1618/xiaoshuyin/blob/0feb3d9cccf6197bcc3fa90ab3e6a4ef2db91c43/apps/server/api/src/routes/digital-use-phone-contract.ts#L121-L138)
- T101–T103 当时的公共合同未提供 A4011 专属日常执行日志记录及读取。`recordCaregiverPlanCheckin` 只属于另一个照护者 Plan 领域。A4006 `PHONE_USE_SUPERVISION_LOG` 为工具产物，FAQ 仅提供正式静态帮助，均不能作为 A4011 日常日志或执行证明。原缺口中本人本版执行反馈和回看由下列 T106 承接。

`735b78ef3913a4beeb073b429c4b2c682bf98dd4` 含 #410、#411 的正式快照。在同一只读源归档上以 Node 26.13.0、Bun 1.4.4 调用了 typecheck 和该组合全部 11 个根测试，140/140 通过。合成断言只证明实际页面与请求组合可复用。 本次冻结核对的受控组合父为 `2707d50f386cf2869757a03cfaaf0fae5127eea4`。真实主人路径由 FE-002、FE-003 和相应 Slice 的原所有者各自接续。

## 2026-12-12 已保存未签草稿的单条编辑

- 前端 Main `57446008089462d37746b95e794f12e628e22501` 在 `terms.ts` 已显示不适用的理由和待填写，`reader.ts` 目前给编辑的是文本，`editor.ts` 写入只构造 `VALUE`。V1 原需求确认项目可随家庭实情留空，同时条款结构和双方重新确认仍适用。 [V1 原件](https://github.com/pyxm1618/xiaoshuyin/blob/0936da22c0b6a08b42bef76d7ac9b20ae168c1b3/Docs/V1%E4%BA%A7%E5%93%81%E9%9C%80%E6%B1%82.md#L4936-L4942)
- 前端 #65 同步的后端 `0936da22` 合同三态对七项一致。原服务先核 Case、成人授权、目标和依赖，更新后案内该约定的草稿修订递增。更新 API 可接受 v1 和后续。原前端仅给 `DRAFT` 且双方均无签署的指定成人编辑，沿用该界限。实质行动 `VALUE` 为签署检查，独立于草稿编辑。 [正式 PATCH 路由](https://github.com/pyxm1618/xiaoshuyin/blob/0936da22c0b6a08b42bef76d7ac9b20ae168c1b3/apps/server/api/src/routes/digital-use-phone-contract.ts#L150-L156) · [草稿 CAS](https://github.com/pyxm1618/xiaoshuyin/blob/0936da22c0b6a08b42bef76d7ac9b20ae168c1b3/packages/domain/src/phone-use-contract-repository.ts#L121-L136)
- 五个实现和测试路径已有 FE-012 的所有权，新增 T104 与原任务共用单组范围和现有操作。原 T101–T103 和原始验收证据各自保留。

## 已绑定孩子普通微信重登接续

- 前端基线 `ba93d7e74340e40209616b0df190b0e0101a3dc3` 的 `active-reentry.wxml:13–19` 只有退出和重读。原 `screen.ts:201–202` 在普通重登时拦住本人约定。历史微信重登回放证明了本人参与的发现、退出和失权；原邀请微信回放独立证明了孩子看准确约定与显式签署。两个入口的确认版本合同已存在。
- [#424](https://github.com/pyxm1618/xiaoshuyin/pull/424) 在正式主线 `0936da22c0b6a08b42bef76d7ac9b20ae168c1b3` 提供本人 ACTIVE 参与 ID；只能用当次唯一值与本人参与详情识别同案。[#410](https://github.com/pyxm1618/xiaoshuyin/pull/410) 提供孩子本人按需的当次 Case 版本、约定版和修订。空上下文只有获准读取，现有明确签署仍走同一生成操作。
- FE-010 T105 仍记录既有普通重登发现与本人退出的已交付范围。FE-012 T105 只在该已核入口接续原约定，四个参与实现路径和一个测试与 FE-010 共同登记。原家长和原邀约条件、私下答复及既有业务操作由相邻任务继续负责。正式合规、发布和真实环境验收沿原要求。

## T106 本人执行反馈和生效版回看

- 前端 #115 Main `fbb351c7bacf9b5c5253430a99aced4e59d1c90a` 已同步包含 #458 的后端 #459 正式源 `1c0c1573551ccb2b2bf59d42adb0a09df375d417`。A4011 的执行与反馈依据 V1 产品原文 A4011 和 V1 技术设计 A4011 执行支持条目。原帮助、监督工具及照护者方案反馈均无此私有读写语义。
- 正式 [服务校验与私有读取](https://github.com/pyxm1618/xiaoshuyin/blob/1c0c1573551ccb2b2bf59d42adb0a09df375d417/apps/server/api/src/services/digital-use-phone-contract.ts#L1385-L1505) 按本人签署账号和人员、当前有效合约版本、执行资格及会话重新授权。生成合同 `A4011FeedbackRequest`、`A4011FeedbackView` 沿原节点写与专属视图读，写回场景不回正文。普通节点、草稿、旧合约或其他家庭成员不能替代该读取。仅覆盖本人当前生效版，未扩至通用历史、提醒、奖惩或自动判断执行效果。
- T106 与 T101–T104 共用原约定组件及根测试，沿同组登记，四个实际路径均在原允许范围内。T105 孩子重登组不变。既有测试只证明原能力，T106 的业务联验、独立 Audit 2、正式 CI 与适用设备结果绑定实施候选另验。
