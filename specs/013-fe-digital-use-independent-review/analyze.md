# Analyze · 家庭整案回顾

- 原 `ca74f60` 只有双专题 Spec。当时整体回顾为明确缺口，尚无其有效的五件或路径登记。原冻结已交付发布后独立复演的家庭整体回顾。本次接入两个既有专题历史。
- `8f81a05` 的独立本地复核覆盖继续、调整及从新草稿查准确原版再返回，以及重评。现有稳定代码和定向验证都可复用。后端 370 的 TC-AS03 在正式测试中实际验证调整后后继草稿、再次可行性及本人确认。 [后端 TC-AS03](https://github.com/pyxm1618/xiaoshuyin/blob/0feb3d9cccf6197bcc3fa90ab3e6a4ef2db91c43/tests/integration/phase4-caregiver-review-complete.test.ts#L562-L599)
- 当前部分的普通家长 Case G 首次可行性调整由 FE-007 跟进，暂停写仍属 #413。真实专业题面与两套专题专业来源仍沿原 FE-013 证据。正式全门和目标设备按实际候选另验。

## 稳定整合差额

专题历史 12 项和整体回顾 18 项在稳定头实跑。原整体 `61b4948` 和 `8f81a05` 的精确版续接证据保存。当前专题只读；真实批准的 A5001/A5002 题面、专业结论和提交仍待服务交接。

规划父 `362a42de4eda2fc16d920c867b27ad75c0332f04`，实现证据源 `53d76f2a3cb0bc5acb9a6b737d19325f45de0af7`。源测试结果只用于已覆盖行为。各原任务及独立审查保留在 `61b4948`，新提交按共同技术父上的真实差异登记。

## 正式 087 暂停与恢复的准入

后端 [#420 正式合入](https://github.com/pyxm1618/xiaoshuyin/pull/420) 固定于 `d216e1274f7db7a58cced6a927a46360928c6ae6`，前端 #57 已同步。FE Main `50414a2d0fd1ae2b5ac27bb8289ed1f71b0833c5` 的生成件已经包含 reviews 两项正式读写合同。继承 [087 最新独立审核](https://github.com/pyxm1618/xiaoshuyin/pull/420#issuecomment-7615613873) 的后端真实 HTTP、PostgreSQL、正式版本及排期证据。

原前端实施 `290adfa` 和收尾 `94f8781` 的 13 个应用及测试路径按当前 Main 重放。仅 `plan-review.ts` 有三个重叠区，保留 Main 对正式响应形状的原处理。已在隔离拟交付树通过 TypeScript 和四套定向应用测试 66/66（整案回顾、计划、FE-007 和随访）。这次准入只更新五份工件、独立签审和精确归属；既有完成任务保持。真实目标部署和专业保护另按正式流程验证。

## 2026-12-12 重登后回原方案的增量

- 前端 Main `57446008089462d37746b95e794f12e628e22501` 已有 #63 本人暂停和恢复。现有 `loadPlan` 在旧会话 Plan 定位缺失时走原规划读取。它目前只用当次恢复的准确写入回执挂原版。重登后的纯读取可提供已记录状态，与当次恢复结果分别呈现。
- 正式后端 `0936da22c0b6a08b42bef76d7ac9b20ae168c1b3` 的 `VOLUNTARY_PAUSE` 省略 Plan ID 时仅查当前案本人最新版本。可交付范围包括有真实同版恢复历史且 ACTIVE，以及无历史但当前案为 OPEN/REVIEW 并有获准暂停目标的 ACTIVE。缺少两者时不补 Plan ID。#418 的回访时间保持独立。 [后端定位、权限和投影](https://github.com/pyxm1618/xiaoshuyin/blob/0936da22c0b6a08b42bef76d7ac9b20ae168c1b3/apps/server/api/src/services/caregiver-action-plan.ts#L2426-L2464)
- 三个实现路径已有相应所有权。T104 及其证据维持原 #63，独立审核只核 T105 和直接影响。候选验证和实际部署证据沿现有入口。

## #425

Backend Main `f0b21072a33db21baa50d35cdd034a1c9d20dd04` / frontend contract candidate `7ced9e3bc5175d5982c56e7b955b3cb31b535a76`.

沿用 e5858378ca69154de9e1be42e7d2c16592130313 正常开启、最后读取失败及重新两步确认的隔离证据。实际实施仅本组原复盘和测试，FE-007/014 按共同宿主及回访范围精确分区。

## #436

上游冻结规格 `9a758172e8410adb732f85be07b1c95e7a8a848f`，规格 blob `cf33b6b321e3c699acc47025aeb0a58497ac961f`。正式后端 Main `ed7ab380d0c7c250c74fe91fa1daca3f93aceee8` 已提供原 reviews 两个方法的新增分支。继承 [正式发布](https://github.com/pyxm1618/xiaoshuyin/pull/436) 和 [上游冻结规格](https://github.com/pyxm1618/xiaoshuyin/blob/9a758172e8410adb732f85be07b1c95e7a8a848f/specs/phase4-caregiver-action-plan/spec-review-wait-for-own-observation.md)；前端实现只消费真实投影、版本及回执。

原隔离实现 `c2b38c23f0b1c1ba89767257d259e535d3a2fce8` 对其独立技术父 `3fcd8e6` 的十二条应用及测试路径继续继承。隔离夹具合同、传输层及派生索引由独立正式同步处理。五条新增精准归属，既有七条保持原归属。#85 触达相同宿主、复盘组件及测试，需合并重叠后只测实际接缝。正常首次使用工作包在本项范围外。正式实施差额独审绑定当时实际 Main 和候选。

## T108 现有交付与依赖

后端正式提交 `efdc35f6349d211284f43ac6e944a398b9e61b7b` 的生成 JSON 与类型分别为 Git blob `96022ea563a17529d73ff81d19b86fb819dcdd46`、`d14d2855c68626612302623e17242b0f70a249d1`，与隔离预核源 796a6589 一致。原 GET reviews 覆盖两次查询。前端 #121 已在 `b79683601912f60338aa3fc4cd7cc5d77f83d73e` 同步，FE-001 区分查询视图并向无计划参数的 FULL_HISTORY 和精确 MAINTENANCE 提供 Case ETag。该组 13 项操作与传递引用仅 GET、POST reviews 变化。沿用 #121 已交付的原三结果兼容，不重复建设；T108 不提交新命令。

继承隔离提交 `c90acfe5ee68b9d4888b243a858c99dc3a4a7969` 相对 f5e2bdb 的五条业务路径。合成验证与隔离独审仅供迁移核对。既有 FE-013 复盘读取和测试沿原归属，新增一个读取文件和两个共享首页文件。FE-006 T107 的目标确认返回及其归属完整保留，FE-014 仅回归共用读取。原专题历史 T103 不变。正式候选须复核实际宿主合流差异和独立审核，部署、专业规则和微信真机另验。

## T109 合同与分工

前端 44efd7c6 的 readHomePlan 在没有本机回执时返回。沿首页同案回顾另读，无需先取得计划版号。仅新增 protection-observations.ts 的 FE-013 归属，家庭入口两文件与原复盘测试沿既有归属。共享路径沿 T108 原任务组，不变更历史任务或 T103。原组 13 项操作已含 GET 和 POST reviews，无需增加操作或更改其他组。

[后端 #475 正式来源](https://github.com/pyxm1618/xiaoshuyin/commit/0869172b13823ac530f998cdf92041bc6a820442) 的生成 JSON 与类型 Git blob 分别为 0897aca981d21f0875fae243abac1bdcb8d5b8d4、476be1227a7ceaf4b87b4513860120f433801622，与隔离候选 06845c3b 相同。前端 FE-001 独立同步负责按视图、强 ETag、原条件和复盘版本校验响应。T109 沿该同步后的正式基线实施，T108 的两读、依据到期完成历史及原三类结果保持不变。隔离验证不代替正式服务与微信验收。

真实家庭仍依赖服务核验可信监护关系、双方处理和披露许可、逐条件定义及有效专业规则。前端不补授权、有效期或规则，不假定所有条件均可披露。

## T110 差额分析

3d181038 的 readMaintenance 将精读失败统一归为不可查。首页已有加载前清空和迟到保护。沿本仓 db4c6570 同源合同与原任务组，无新增操作、路径或所有权。原 denied 和 withdrawn 用例只拒绝精读，历史始终成功。保留撤下建议断言，令拒绝场景明确拒绝追加历史并核次数，另验重读获准、明确到期和复核期间撤权。仅服务明确返回到期行才解释为自然到期。A3000 更正后服务是否实际拒绝旧建议、真实微信路径另验。

## T111 分析

前端基线为 `56033a2c27566e375f9b743a84b29bbfec9b7f73`，同期后端 `d41e0791b0d98332dd7d6e7d7416379a3b49aafe`，同源生成合同 `openapi.json` blob `d44bc95ca3901f076becc5e023d8d2f577fbbe03`、`openapi.d.ts` blob `3fac59d521fd86148bbba83702c0a304f1aa4821`。T101–T110 既有实现与审核结论原样继承，T111 复用原 T101/T102 `ADMISSION` 组，无新权限、新接口或新路径所有权；`plan-review-panel.wxml` 保持 FE-018 既有视觉边界。主要风险在于：须将内部绑定键保留与可见文案去标识分开断言；`sourceIndex` 须按具体依据类型与 ID 精确匹配避免串贴无关来源；`goalParentActions` 缺项时留空不借用任务表；`conflicts` 含 `unknown` 分支须运行时窄化。本计划仅交付规划正文，正式登记、准入、独立 Audit 1/2、微信原生渲染与真机联调由内部按既定流程办理。
