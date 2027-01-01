# Analyze · FE-006 已有目标复审输入

## 历史 BLOCKED 的现行适用性

| 原发现 | 当前证据及边界 |
| --- | --- |
| 正式视觉未闭合 | 本轮做已有目标独立面板和业务定向验证。正式家庭入口、Step 4、目标微信仍各自验收。 |
| 缺当前 Goal、复核和逐动作依据 | 现行正式 `getCurrentGoal` 已返回精确 Goal、当前/绑定理解、生命周期、复核、独立 SAVE/CONFIRM 决定。原闭合是有限的当前读取。完整历史、原命令归因和首次基线仍按原义务。 |
| 全链、批准材料及现场未证明 | 仅已有获准正文和来源、本人责任的已保存目标。A2003–A2010 专业节点、首次基线与真实试点范围另按现行资料和批准核验。 |

历史范围依据原 `de558a77da43d35ef1a704e4ecf38df3874d1c15` 的 Audit 1，blob `51b83ecd3aa8eac09384aa1e340eaa140d228a27`。旧 BLOCKED、十一项任务及未验证证据保留，当前阶段待独立 Audit 1。

## 实际证据

- 以更新后的发布合同父 `5e365745d67bb8ebc4ec5cfec70fda16ab7baee8` 重放。后端 #411 的复发操作增量与本组五项依赖无交集。实际 `goals.ts` 在当前同案证据及受众边界内投影 ABSENT、MASKED 或 PRESENT 和两个独立动作决定。SAVE 保持 GOALS，CONFIRM 是准确版进入 PLANNING 的既有服务端命令。 [正式实现](https://github.com/pyxm1618/xiaoshuyin/blob/5eb7c00eacd5a48bea148bab38d31c4025956317/apps/server/api/src/services/goals.ts)
- 锁定 Node 26.13.0、Bun 1.4.4 的归档 `b09d84deaaf4e6358b1e237c0002e39a725c85c9` typecheck 通过。原 `tests/understanding-goal` 3 文件 36/36，通过的目标和草稿套件共 13 项。这是已有代码和合成测试的来源。
- 原窄线的正式写入限已有准确版本。本轮纳入原生纯本地草案，正式写仍按现行投影守门。新目标、原评估内容、正式接线和生产验收均有独立前置。

## 稳定整合差额

现有 `tests/understanding-goal/{draft,goal}.test.mjs` 合计实跑 14 项。独立旧 `f53e06e` 保留强读回与本次写归因，需与普通原生控件核对。首次正式基线仍等待已批准材料及服务端正式可提交依据。

规划父 `362a42de4eda2fc16d920c867b27ad75c0332f04`，实现证据源 `53d76f2a3cb0bc5acb9a6b737d19325f45de0af7`。源测试结果只用于已覆盖行为。各原任务及独立审查保留在 `f53e06e`，新提交按共同技术父上的真实差异登记。

## 2026-12-12 第一次服务器保存的有限增量

- 前端 Main `57446008089462d37746b95e794f12e628e22501` 的既有新目标草案无真实基线。现行 `getCurrentGoal.save.basis` 只有 Case 版和理解 ID/版。旧 `evidenceRefs` 说明理解的材料来源，缺少供当前目标辨认和选择基线的依据。历史分支未发现实际已交付的本人基线保存。
- 正式后端 `0936da22` 的消息 raw 分支可由当前授权本人把这次明确输入保存在所选案，返回消息 ID、Case ID 和时间。Goal 服务以真实证据解析验证同案与当时可用性，以确切理解验证依赖覆盖，并在首次使用 201 发行 v1。V1 产品 §2.6 要求当前基线和本人行动。用本人明确采用的当前消息补足该范围。 [消息落库和幂等](https://github.com/pyxm1618/xiaoshuyin/blob/0936da22c0b6a08b42bef76d7ac9b20ae168c1b3/apps/server/api/src/routes/messages.ts#L476-L528) · [依据与引用约束](https://github.com/pyxm1618/xiaoshuyin/blob/0936da22c0b6a08b42bef76d7ac9b20ae168c1b3/packages/domain/src/goal-runtime.ts#L164-L219) · [对外理解披露](https://github.com/pyxm1618/xiaoshuyin/blob/0936da22c0b6a08b42bef76d7ac9b20ae168c1b3/apps/server/api/src/services/problem-formulations.ts#L598-L618)
- 实现范围为已有 `understanding-goal` 的 `goal.ts`、`index.ts`、`index.wxml`，以及该组件的 `first-goal.ts` 和一套定向测试。已有 `goal.test.mjs` 的组件清理断言覆盖新增数据。既有修订、确认、理解展示和 A2010 证据按其旧范围使用。前端合成候选及目标实际环境验收分别取证。

## T107 同页返回的案版

在前端 `840de959` 用 Node 驱动原生 Page 和组件，按 WXML 事件顺序使用 T106 合成家庭及 FE-007 未发布目录响应。首次 SAVE 使用 v2，独立 CONFIRM 使用 v3，确认读回 v4。「返回全部进展」仅切换章节，原计划组件仍绑定 v2，查看及重新查看均停在 `current-plan-unknown`，目录请求为零。再经底部返回首页并打开当前问题，目录读取一次，得到 `NO_RELEASED_INTERVENTION`。原重进路径有效。此次复现不代表微信真机、实际干预发布或真实环境通过。

修复点是确认后普通进展的定位交接。沿用服务端确认结果与现成主案、详情和摘要复核，不能放宽 FE-007 的案版检查。原组增列一个精确共享路径和四项已发布读取，原 T106 回归文件扩测，无新增接口、持久化、计划写入或视觉改动。

## T108 重复进入目标区

静态核对前端 `da5a5236`。理解确认读回后，`formulation-panel.ts` 的 openGoal 可再次发出 opengoal。组合页 `index.wxml` 第 2 行直接绑定 loadGoalOnly，绕开页尾重新读取对未知结果的限制。`index.ts` 第 106–120 行取消原读取、清除草案、基线及两种待核对请求，导致家长点查看时失去本页内容和原键恢复路径。

普通组合入口在确认理解前也会读目标。仅凭已有目标视图跳过首次交接会沿用旧状态。按同次交接区分重入，保持 U07、信息架构 §8.3、交互 §22.2 的 SAVE 和 CONFIRM 边界。原 T106、T107 和共享资料权利行为保留。无新增路径或合同。组件行为及请求次数待实施验收。

## T109 · 区分查看已存计划与主动拟定（相邻宿主夹具）

规划基线 FE `4a355834a2335637bca51510948da641ed29914f`，已受理 FE007 的 `spec.md:91–93` / `plan.md:56–60` 区分两种手势。FE 固定合同源 6aee1a93；后端 `apps/server/api/src/routes/caregiver-action-plan.ts:172–180` 和同名 service 的现行草稿读取控制定位响应。原测试未提供新 GET，且仍把查看当作主动拟定。#192 的 74f4dbc6 正式 run 52089381842：Bootstrap 失败，其余五项通过，不能重试当作通过。

原联合作者在准确产品 `74f4dbc60f60b62f889c700a096ca6e2ac25322d` 的两套真实旧测试复现 36/39，诊断 `01150695aa16104c11f4dbbd1eaf29817c07972b` 仅改两夹具而无产品差，39/39，并经原受治理应用入口 70 文件 1528/1528。补丁 SHA-256 `cd853e60d2351a470ca6f54c7841d897d023f5a4e15fa476ea935cdd1b5a60ff`。这里只继承诊断证据；本次实际增量只复用其中 `tests/fe-006/first-goal.test.mjs`；不属于此处测试范围的成果不作新增业务、真机或正式 CI 验收。共享 FE015 的资料权利、已确认现况删除等原用例及断言不改。006 是此次测试增量的唯一写入者；015 参与最终适用性审核，不新增或挪动任何 ownership。待独立 Audit 1 后才可实施，最终产品需真实基线、独立 Audit 2 和正式 CI。

## T110 私有拟冻待独立 Audit 1（非签发，非产品结果）

实际FE官方 484a8e0f9800a6638cb1d540394a7abc5bb56423/tree24f786abbd0fa7d79c9d07d047998321c3bb2b6b，#200 own push 52135010617 六项SUCCESS，FE双生成pin为 b5a21d669；实际BE旧实测6a4649fe60df9a5e6469803a25fe8198963c531f及规划时345ffd3a5a1c4540f9922c9ae49a6362afc762b9双生成与FE逐blob一致：JSON9d7b7252e87989b034d2935d8d091021babde36c/types18e8d8f9c64c630397cca37b49874576bd34f1ff。原最高产品blob41a04a12db3d3a6ce59141e136de968f8a4944ee、技术blob27a5960fc9b2a8adeb4ce9b44082d0af627ce05e两时点不变，不冒新合同或变更FE001。

实证旧断点 libfile_779f8b948eb48191803e637df1f796c4，8023B SHA256 a7f82c3247607ab3c074e3982b17792110de46b5e4425c2071ad36458cf5c5e0，独立回下载CMP；同BE原独占父，PG18.6普通xiaoshuyin_app（非super/BYPASSRLS）真TCP，两独立native child。首进同本人主案F v1已明确点记录，物理原话真实+1、Goal=0、logout；第二新进程同本人原F仍合法，重填六项后也找不到原话/旧回执，不能沿原记录SAVE，业务增量0。旧红1/1，另既有暖态record/SAVE/CONFIRM合成对照1/1，不称新接口。原first-goal.ts:59–79只{content}，index.ts:117–129重读清原baseline；goal.ts在目标ABSENT时不查旧通用消息。现有initial-statement-receipt不属新用途，默认Goal不可读原话。

已实际物化BE003 R1四件 libfile_03209faa215c819191964ff393d0600d SHA711993bf9fc535a2b252f1b321543aa83e810cd420f4f4c3d7966bc2f1d059f4，12544B/7内件核；独立A1 PASS libfile_581aa9dd660481918a990bce835ae639 SHA39344c1fec60dd6e63c6b024fc4528c3d04c79316cb77f72d20580226bada83c，核U07-1–4新明确future-only purpose、唯一授权原话、同事务权证/停源及SAVE再验、no-store无ETag；尚无正式新接口。现只五件规划、原已勾任务/旧A1/owner/原源/实际合同/门禁均不动；新增T110未勾，local gap保真实共享组阻断。真BE私有A2及FE001受审真实overlay才能私有实现，正式需真实BE post及同步、原实际新父续签。独立A1须亲核原件/权限、准确四路径与共owner、原任务及规范化tasks planDigest；未签产品、不添加临床/权限、未改线上。

### R2 最窄宿主补足
原私有产品 ab70cbebcb88bdcc2b500bd5d95e108cccf75f1f/tree6b73dc3fee81c3ec37f17d9986a6a306f6bdd714，libfile_3ec8fd1fb194819185bea7531ff6bba7 SHA931a38b0e4806c589f501c0010fe43e38368cfc5198ca2950a7757aa1308379f。原四路径、同现权真正冷登新流程已过普通PG/TCP/native 1/1，实际final49/49、72/1722、TS0、结构治理18、私有合同2；但原T110“离开/隐蔽”由掌门依据冻结明确包括普通宿主章节切离，现 parent hidden 不是实际卸载，可能残留冷原话或晚到结果。最高权威不改，原T108同页面暖态/六项/未知写入保持。根明确批准 R2薄规划且原002共同宿主唯一写人实际接单；新增 implementation 文件仅原已登记和allow/admission的 family-entry/index.ts，并由002单写。006原四路径仅精确冷退出函数及定向测试；真实旧红复现、配合独立R2 A1才施工；原五件、旧A1历史、正式GAP不冒正式。此处不得视前者原产品为无剩余阻碍的终验。

实际R2旧RED：BE471eb021/treeb33ddc96私有已独A2与FE ab70cbe确切源码，PG18.6/vector0.8.7普通角色真实TCP、原native宿主三个独立合成进程；旧generic零写不猜，warm真实新记后同页切离返回原201/六项逐字保持（0请求），新冷读原话和时间确切真实物理源；已展开的候选、已采用原话以及实际HTTP返回延迟至离开章后送达，三者均在旧host合法返回后再出现，源旧RED 1/1、整个cold零业务写、真Goal仍0。复现材料与sanitized log随R2包，非重打全套。


### T110 正式父等价续签（仅规划，T110 仍未勾）
以上私有基线及旧 GAP 为当时实况，均保留历史限定，并非当前状态。本次直接核官方 FE #208 normal merged 18a7ba540209505f7f3b1cade9495f24378307f5/tree018d3ab2934e94a18ebf99c2c3f7b4c1dbb39783，ordered[5b83783a868c322f83509d05b54f9ae37689130f,d17f4142d66ff3169ec35f9e072b00c21d37eaa4]，actual own push52180746861 原六项全部 SUCCESS，integration 当前仍精确。BE #515 accepted 636bcb9b77d3ca456306216786f37c0911845359/treea7a6c71d5565e68aa808a85e325d8feec4be58fd，actual CI52174728569 / Spec52174728626 均SUCCESS。FE .specify/contract-source.json sourceCommit 精确636bcb9b，两生成 JSON08ad0114a046f8027a331233f18d79fd3bc71f39 / d.ts e5d584508b0638af7b14187ab806cf02d0272b9b 与该实际BE源、已独审私有6fb共享树的两 blob 完全相同；十 Authority 按官方同源逐blob一致，无权限/专业范围变化。实际原T110使用11 operation+57递归components等价证由先前真实机械包 libfile_d316afd7ed2c81918e411c10a3ec4eb5 SHA256 bdb43610f8e85d40e65aca2fcb45fef0df8a0de30d10f6d051361b1ca8267d9c 与现同双blob继承。独立共享A2 libfile_c2671a70ae78819193218cf881233160 SHA342aa50ac5095bbe4fb874257cfa87b6984639bf6f5502d0f9dc4a7debfd60c4。
原私有T110 R2 actual A1 ce8c7b0960c315c6ae933d3c61362d1de226bfa0/treece22fff261c0026e62b7b854342d102a0d23ff18、实际联合产品 b4c2551deef63599021e39c509102333bb06e29f/tree9cf8e89ad2e124661e7ed96cfad2165cb404e2ce 既有fresh A2 FINAL PASS libfile_bd86fcecd19481919cd18cb7e5412b2e SHA256513100168df4bb268ee172152d5b880b993e04c693f4bd5b1d7fef7f3d07f6c4；普通合成两次PG/TCP/native实际各1/1，旧六红到新绿、56/56与15文件419/419、TS0、原1722/157前证继承，非微信/生产/新正式CI。本次实际读取18a7所有原五规划的旧基线 blob、五实施路径（含原002 host）及此前正式audit1/ownership，均与原484a/5b837/6fb底座逐blob同，T016/T117/T118任务保留，不冲突。
本次纯五件，仅解除实际已存在的新GET合同GAP及其原组登记、据实更新当前正式双源与审查时点，产品原五文件、正式前端合同、owner/权限/旧任务勾选、原既有audit1均未改。原草案/暖态/冷章节退出、原先A1/A2实证继承，旧独签不冒充本新父。必须由原独立签发人核本次实际五件/同父新签，再进入纯规划PR的真实CI及合后六检查；之后才实际真父五原产品/任务勾选及登记，有限独立A2并正式CI。此件不称新真实平台/PG/上线测试或当前产品已接受。

## M1 · T112：家长核对来源、保存和确认当版目标 · 规划分析

首次目标与“已有未确认目标另查本人当前观察”分属两种资格。原目标和复合页已有真实核对/提交动作，查询默认只读目标；不能把仅有来源类型、同一个词或一次消息201当作采用。Goal正文、资格、原话披露、可变更 token 分列；查到来源但其他责任 MASKED 时，保持原前端知情门，不能用后端 ALLOWED 冒充该页可确认，也不能强迫再保存。共享宿主 index.ts/.wxml 在本轮由006唯一写；明确交接005理解面板在独立合法入口的挂载及旧数据清除，不让目标不可见挡住理解。F/Case/Goal 同版与现权按操作重读，不碰他组文件。保护所有既成 T101–T110（含冷/暖恢复）；RR9 旧 T111 不复用，不导入它的旧合格判定。新 V3 与查询只消费原操作及共同依赖，全组不增 operation。

四份上位文档、冻结 IA §8 与交互 §22、FE 工程三规范、各自 Spec 和受保护源优先。2027-01-01 10:46 的 M1 总授权不代 Owner 合并。按产品第 5321–5327 行保中央 Case 回退阀，A3000/A4001 两线原有条件并行，不以里程碑制造运行时门禁。

验证分层：先从真实两处 WXML 触发首次/已有选择，记录预期错误和不应发出的请求，再对现有 first-goal/existing-goal/draft/goal 四套定向复验。依源确认四型、精确原句（重复/组合字符）、0/false、保留与采用的四种动作及过期反例，无新术语显示给家庭。最后按四案实物对照原始诉求、实际观察、未确认稿、本人确认后的同一版与重登；任何级别不能代替后一级。

### M1-R2 独立产品复审差量分析（待独立 Audit 1）
根因：已选本人原记录后，旧模板把已存在的 reviewFirstRealitySource 放在 considering；进入 considering 又先要求目标非空，从而循环依赖用户重复填字。目标是解除入口顺序，沿原存在的现势核权和本人原句显式选择机制；不改变正式 SAVE/CONFIRM 或临床、数据权限、合同。已有冻结 Spec 已明确原裁决，因此不改变 Spec；追加 T113 到冻结任务入场组是正式交付所需的唯一规划变化。保留 T112 全部既有有效成果，按任务新增未勾项及对应测试取证；原真机/生产非本范围。独立 Audit 1 必须核精确候选、覆盖和原件，签发另行保全。
