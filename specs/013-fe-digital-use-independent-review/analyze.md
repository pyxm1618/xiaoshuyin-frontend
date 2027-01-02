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

## T112 · 当前缺口和证据边界

集成基线 `51f0f4b9b25e8143e1aa3647cbfeaa883dd01f8e`（树 `e29bb0647f51572432614bc8c6d9273cf20f7287`）。本版专题 reader 将 EMOTION_REGULATION_1 与 EMOTION_REGULATION_2 都投影为「情绪调节」；行动端 reader 早已区分技能 1 和 2。A5001 的历史快照、当前目标与未到节点时已有的行动投影复用该映射。当前模板按 target.id 绑定，宿主向原行动面板传入选中目标；该面板重读且匹配 id、code、目标修订及选择修订才呈现对应反馈。不会把历史改成导航，不增加请求/功能/权限、可见原始标识或处置建议。两文件已有且仅归本 Slice；无需新 ownership 或上游合同。

旧候选 `99636fd7894b5a1136e70b73b806b78c57362f99`（树 `e1ec2ee01f617719ade0bf5ff45fc79a1ecf4b31`）的两个改动路径在其父与本次集成基线上原始 Git blob 一致；历史旧红新绿和 164 项定向记录限原候选。本次新增测试源能证明复盘组件按所点项发出正确返回事件，但未实际渲染微信按钮，也未在同一个用例中穿透宿主并打开两个真实行动面板。实施独审应分别核原模板绑定与原宿主，另用同文件中的定向接缝验证或可定位的既有实测核到原行动处理器（包含改版不误开）；不虚报真机、线上家庭或端到端证据。若为满足原行为必须修改第三个业务文件，先停并报告实际冲突。

## T113 · 已证故障及准入边界

实际 FE integration 远端 b204d99fb995a3e6355662968408631e3238aa43；U09 私有组合 745ab77c071f5709474ee67d2f88ab36ca880cf1 / tree 0897c323972dd642aa9844d62304d9076eabc89a；真实 BE 候选 8679716ad90d4ba5aaa62b27c1545c87ed62e201；组合生成 OpenAPI blob d83101bcf602fea8f8bc29e9f229675444598c7a / types 350a2ec272da1e0d0c13c207e875214d99b6d3c0。已保全旧合成测试 blob 6695f7419f4ba7f0f6775501c58eeeb850d59de8，b204 与组合该文件完全相同。

失败报告：原 `plan-review.test.mjs:514` 等待 canReadPredecessor，得到 false。实际 `replay.request` 未转送 /plans/current-draft，场景仅 mock 普通 /plans/后继ID；新组件在暖 DRAFT 的 readDraft 后要求 `readCurrentOwnDraft` 关联原 receipt，并以真实 decoder 核 locator Case-v ETag/no-store 及CURRENT_DRAFT 严格详情读取。旧 fixture 缺项使正常 fail closed；不是证据证明原历史业务退化。最终应实际复现并补证；若合法 fixture 仍不能恢复同一原用户路径，报告缺陷，不能改生产实现或弱化断言。

`.specify/implementation-ownership.json` 明确该测试唯一 FE-013；已有 Plan ALLOW，旧 T101–112 全完成。governance.mjs 的 isTransportMaintenancePath 只允 transport/*.ts 和 FE-001 指定合同测试，原归属的本文件不在其例外；常规实现必须有本轮新增完成任务及 Change Binding / Task Evidence，不能冒挂旧任务。现有组新增真实 contract operation 并追加单任务，无需改 ownership。冻结五件独立核前不实施；待 U09 官方发布及共享/007 原责任顺序后在实际集成基线重新核定源码、合同、冻结差量、Audit 1 及交付记录，不用私有合成头冒称正式分支证据。


## T115 · M1 旧合同兼容：原整案回顾的执行程度只读标签

旧正式 FE 9653537d51b31155a21d0a1ddda4af6a7f9be855（树 980c54bbecdef0a078d84928d081b27f2a6a8b39）、正式源 fb6f8b08b6a924d1ee0dcb32dacca0d26676d9f5。生成合同 JSON b72ccf5c20fb0194fe6ef9bcf3c0135fc8af602e、d.ts e3d5d2e2bd4ea13fdb6bff9640b14e907f59f841。Plan AI 1 明确范围的原件 SHA-256 4d325d2115f4c9ed9a7895a3be3170b5b8b98066bad28ce0f3fdddce81cae556。原产品、适用 Phase 与既有业务语义评估不改。此项不提前切换新合同，旧 pin 真实可接受数据与所有写入资格完全不变。

独立核原产品和测试 blob 86e41758d916ba62dd6ae475b13c61be07ca5996 / 8e006aebacaa8f20d8ab7269d4cd0ed83824c176；参照 T111 原组，范围严格是上述两条路径，保持既有分组操作和 gaps。未合 #529 精确候选 5a230fa62e04678bfcc50056637c0ab009b0dc1d 的私有前向试编原始诊断共18条（004 reader 10、其原 command 消费者 4，013 读回顾 3、014 读反馈 1）；这是类型冲突定位而非旧正式产品出错或未来合同已准入。

对照：用真原 transport/复盘组件覆盖旧五态，至少一组汇总与反馈用不同状态；断言原五个中文字面和各自来源。静态准确定址 executionLabels 的 DECLINED 单键精确字面（不得误验相邻 effect/protection 表）。旧 pin 的未准响应只做真实 decoder 拒绝、无显示观测；不把模拟新值注入读函数当作原 wire 成功。

不改共享 transport、生成件、根 binding/evidence、权威文件或其他已完成任务；开发须等正式规划准入，单独保留真实旧合同测试和独立实施 A2。三 scope 同一非同步交付时，各自仅一个新自动化任务、两条路径精确分区、对应测试证据，按真实基线重新核全范围 freshness，不用共享路径重叠授予写入。

## M1 / T116 · 独立差异核查

保留原暂停复盘、已确认目标与当前发布形成后继方案的原仿真断言，不扩展任何复盘/后继创建。真实固定前后端及 T025 的前像、被动诊断：本域 1 条原测试、1 次准确成功读完整 schema/案/分支成立但头数为零。后端原路径 apps/server/api/src/routes/goals.ts 实际先设 no-store 再回 200。这里是夹具与已批准合同不一致，不是为让失败消失而改业务期望。本域 1 路径现有唯一所有权；原组仅追加任务，原任务 、原 operations / paths / gaps 及冻结实现边界不变。原新增本身未实施或测试，历史验收不充当新通过。

## T117 · M2 正式合同续期分析

冻结 51761fa230861f42cd22b2f5fb358285dff48c75/tree a291d100de004ec360f1793d4fb32ae569a31416，spec SHA256 e14776b32877c9f410ed52e4d2ca246b9a0bb1a5c977677918f90dde227b21b3。当前 FE 79d6356815edd4ca6126e7b2b97cfaf8e46b00e5/BE 52048dca9ad02862c74eb9e8adcacb504b0b4930；四权威未改，真实 [新现势读](https://github.com/pyxm1618/xiaoshuyin/blob/52048dca9ad02862c74eb9e8adcacb504b0b4930/apps/server/api/src/services/digital-use-node-response.ts#L2194-L2247) 与 [既有严格写合同](https://github.com/pyxm1618/xiaoshuyin/blob/52048dca9ad02862c74eb9e8adcacb504b0b4930/packages/contracts/src/digital-use-review-schemas.ts#L61-L106) 对照，实际 A5001 选择修订等值校验 digital-use-family-alliance-review.ts:232–241，A5002 禁携带 digital-use-phone-contract-review.ts:498，已发布合同不等于真实专业包获批。无必要新专业素材、改公共 API 或扩权限。

- family-entry/index.wxml:237/289 是正常首页和原真实两卡挂载；family-review/index.ts:25–39 单一 loadHistory、reader.ts:101 旧历史读取，模板:3–10/28–57 有历史和回返但无题/填答。R1 缺的是首次当前资格。reader.ts:47 revision>0 只过滤已形成历史；新当前 DTO expectedNodeRevision>=0，后端无节点行 current?.revision??0，必须分开。原历史 projectArtifact 限 Account/Person/subject/版本，仅投必要元数据，新增表单不扩大他人私答披露。
- 原 history.test.mjs:55 双路径独立读与历史只读、76 私答过滤、109 权限/Safety、122 200错配拒绝、135 两技能精确回返、255 切页取消、280 当前目标与未发布区分、298 生效合同非待签稿，全部保全。仅增加实际普通用户现势入口/提交的合法合成 HTTP，原零写反例仍不得写；新增原字/顺序/必填、本人明确动作、两专题反向组合及真实原页/同案业务历史验收。不因旧合法历史或缺史推现势适用，不接受其它专题及他人记录代本次。
- 原 T103/T112 专题组仅增加 T117、两个真实 operation，历史其它任务及 CASE_OVERALL 组逐字保留，T114 空号不回填。各自既有 UI 与 FE018 共属，前端两域业务路径不重叠，正式业务分别交付，共同根 binding/evidence 按实际新基线重绑，不为省 CI 扩为不可分离批次。原 M2 同案复核 R1/R2/R3，Case F 现已有 Owner 明确规则，但是否符合仍须核实际家庭数据及真正动作，旧合成页证据与真库/设备各分层。规划不声称用户页已实现或正式专业内容/真人试点。

## T118 · 原宿主退章独立有限续期分析

AI1 冻结 531e6d06a3ffc17bfac84422280c42c65022401c / tree b4313b32ff44e0f5e59ab78bb6c81efe0fc02faa，Spec SHA256 ded581641fa544fdfa4959515cb14963fdfa36b0dcbb62d9202c7aeac3f3c828；GitHub 实核 #232 merge d3682cf67e30867ecbc4beb4ed4f50214bb3914c、tree 4b9f61b2e9a3418eeae7b6f27e3f0fffa1037027 及 push run 53284492342 6/6 SUCCESS。上游仍正式 52048dca9ad02862c74eb9e8adcacb504b0b4930，权威、冻结设计和 API 无差量。原 T117 已准规划并不准它改宿主。
- 真缺陷证据：原 T117 开发独立诊断 T117-ordinary-top-back.log SHA256 0ac6a6a7e9b3937b3f53aa4e2c7bd30f2c47634a4d91d6bdcb387147e76498ec（18:38:31，1 FAIL/45 skipped，不是全部测试失败）；原测 tests/family-review/history.test.mjs:583–586 通过真实 registered Page.showChapter 触发顶部退章，暂停当前资格 GET、确认章变为''后释放回包，预期 POST=0 实际=1。原测试片段 SHA256 33c4c51d472ba59c3a68087f41cd74120b257b10d15dee382deb562a60e6205a。这是隔离合成路由＋真实前端 Transport 和 Page/Component 的请求级证据，不是真实库或微信实体设备。
- 真根因：保护基线 family-entry/index.wxml:288 的 hidden 只隐藏已挂载组件，不 detach/pagehide，原 family-review 无 chapter 变更输入。family-entry/index.ts:315–339 showChapter 在验证合法章后只有原 goal 离章通知，有合法目标可能提前走 focusedStory；因此仅补一个早于实际导航的精确 review 离章通知，复用原 family-review/index.ts:56 的 returnToReviewChoices。原 T117 组合中该动作用 owner.cancel、删除草答并还原两卡，preflight 后会核 owner.active；保该机制、晚到不写或画。实际已派发服务事实不从 UI 退出推导取消，按现势重入回读。
- 测试归属：原 tests/action-feedback/plan-review.test.mjs:1054/1140 已注册真实 Page；当前通知增量在原组的宿主＋该测试两路径，其他 T117 组合红例保存在原专题组，后续正式整体复测，不能为过红修改原测试期望或额外宿主文件。原组只追加 T118，另组不动；shared family-entry/index.ts 涉 FE006/002/014/004/010/015/018/013，全体既有职责不授写，按实际合树影响复核。唯一通知本身无新网络合同，不与 FE001 private,no-store 独立工作绑审批。没有本次业务代码或测试修改、实际测试运行、新的专业/真实家庭批准；仅此规划核验签发，开发及整体独审另行。
