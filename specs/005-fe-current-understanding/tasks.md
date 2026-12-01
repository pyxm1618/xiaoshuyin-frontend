# Tasks — FE-005 当前问题理解与纠正确认

**状态**：全部待确认与待验证。只有正式 Step 4、范围、关联能力、冻结计划与 Audit 1、Ownership、开发授权和适用共享改动具备时，Developer AI 才能执行相应实现。以下验证文件是当前路径预案，尚无 FE-005 应用、测试或验收结果。精确路径、命令及任务定义须在放行前收敛。

正式设计暂缓。取得隔离部署、获准用途与受众、合成同案及会话并获准相应操作后，可先做 T015 非 UI 接口预联调。当前无 FE-005 正常业务入口，预联调只使用获准的真实后端。正式应用实现与 UI 验收仍须冻结规划、适用 Step 4、Audit 1、Ownership 和 Owner 开发授权。 预联调证据按真实覆盖记账，完整 T015 仍待验证。

## 基础：同一合法入口与请求归属

- [ ] T001 [US1] 在 `tests/fe-005/current-entry.test.mjs` 用生成合同验证 FE-003 主要 Case 和 FE-004 同案正式 PRESENT 交接，覆盖 A2003、仅答完、Phase 变化、null、错 Case、错 actor/session、旧请求；没有有效入站即无可操作入口 [REQ:U06] [VERIFY:test:tests/fe-005/current-entry.test.mjs]
- [ ] T002 [US1] 在 `apps/miniprogram/pages/current-understanding/index.ts` 用既有 session/transport 接读取、重读、请求 owner、actor/Case 切换、取消和清理；验证退出、取消与受众变化后未提交草稿、编辑模式和旧提示不回显；如路由必须由 FE-005 写，先走 `app.json` 审批及顺序；测试断言原受众正常返回及晚到成功/失败均不串案 [REQ:18.4 Re-entry] [VERIFY:test:tests/fe-005/current-entry.test.mjs]
- [ ] T003 [P] [US1] 在 `tests/fe-005/formulation-contract.test.mjs` 验证同源 GET 和三种 mutation 的 method/path/status/JSON/headers，区分 declared 401/404/409/422/500、取消及网络错误，覆盖 GET 合法返回、空/隐藏响应在调用方的同一中性输出、读取和服务端动作授权独立；适用预先可用性判定时覆盖正式资格投影；报告生成合同与实际隔离服务的差异 [REQ:29.1 Confirm Problem Formulation] [VERIFY:test:tests/fe-005/formulation-contract.test.mjs]

## 阅读：M2、来源、场景和真实限制

- [ ] T004 [US1] 在 `apps/miniprogram/pages/current-understanding/projection.ts` 依实际授权投影 §2.5 全部要素与可见顺序。测试用分歧的已知来源、关键因素、未知、候选解释、Scene 理由、重判/退出条件以及无足够依据的场景证明保持原语义 [REQ:2.5 每个 Case 都必须有 Problem Formulation] [VERIFY:test:tests/fe-005/current-projection.test.mjs]
- [ ] T005 [US1] 在同一投影及 `tests/fe-005/viewer-boundary.test.mjs` 覆盖家长、明确获准的受众、不可读参与者、只读/单动作权限、变版或撤回授权、读取/写响应/重放可见性，向 UI 传入真实可见的本人/转述/共同确认/候选；私密原话、衍生自由文本、引用/标识/存在性均不得越权展示 [REQ:10.4 四类信息必须区分] [VERIFY:test:tests/fe-005/viewer-boundary.test.mjs]
- [ ] T006 [US1] 在 `apps/miniprogram/pages/current-understanding/index.wxml` 与该页控制中落实冻结 Step 4 的面向使用者首层和合法展开，APIs 中的来源冲突各归其主，空与隐藏统一反馈，按实际 viewer-safe 信号呈现等待、加载、失败、限制、复核、未知和 Safety 抢占 [REQ:3A.5 M2 — Cognitive Convergence Contract] [VERIFY:test:tests/fe-005/current-projection.test.mjs]

## 用户动作：纠正、补充、异议、稍后与精确确认

- [ ] T007 [US2] 在 `tests/fe-005/formulation-actions.test.mjs` 验证查看、暂不确认、取消和离开无写请求，异议有真实结果且不会自行进入重判，同一 DISPUTED 版本不能直接确认；分别验证受权的逐项纠正、补充和确切响应，禁止用 note 承载伪造 evidence、容忍改写旧版或替用户确认 [REQ:8.2 Problem Formulation] [VERIFY:test:tests/fe-005/formulation-actions.test.mjs]
- [ ] T008 [US2] 在 `apps/miniprogram/pages/current-understanding/index.ts` 与页面呈现中完成已批准的来源定位、纠正与补充、异议、暂不确认、精确确认；先读合法当前，按批准入口表达发起动作意图，保持逐命令服务端校验和拒绝；仅在批准体验要求预判动作时消费正式资格投影。主要理解不可读时停止该版确认；重读呈现真实当前事实，能归因时才反馈本手势成功 [REQ:22.1 Problem Formulation] [VERIFY:test:tests/fe-005/formulation-actions.test.mjs]
- [ ] T009 [P] [US2] 在 `tests/fe-005/formulation-recovery.test.mjs` 断言 A/B 同案跨设备竞争、Case 或 formulation 版本过时、已/未提交的断线、2xx+null、同账号另一设备合法确认且本次确认无法归因、纠正/补充/异议超时只呈现各自可证实结果、无权/重读失败与晚到回包；调用绑定 actor/session、Case、exact version、If-Match 和幂等键。仅按合同合法重放原 payload/key；没有确认新版或重复推进 [REQ:V1-C28] [VERIFY:test:tests/fe-005/formulation-recovery.test.mjs]
- [ ] T010 [US2] 在 `apps/miniprogram/pages/current-understanding/index.ts` 完成写后、失败/未知、版本竞争、重新进入后的重读与迟到隔离；未知留未知，Safety／授权变化清除旧内容和操作，重读失败仍可退出或稍后重读 [REQ:V1-C27] [VERIFY:test:tests/fe-005/formulation-recovery.test.mjs]

## 复核、退出与向下游交接

- [ ] T011 [US3] 在 `tests/fe-005/dependency-review.test.mjs` 验证两种真实对象：确依赖旧 formulation 的对象收到独立 NEEDS_REVIEW 或阻断，非依赖对象不变，只有获准项呈现且无可见项时不显示或暗示任何具体对象；CONFIRMED + NEEDS_REVIEW 可并存，旧确认或历史回执不得继续作执行依据 [REQ:29.6 事实更正 / 来源失效] [VERIFY:test:tests/fe-005/dependency-review.test.mjs]
- [ ] T012 [US3] 在 `apps/miniprogram/pages/current-understanding/projection.ts` 与页面中只消费获准且真实的受影响、可行动与阻断事实，保留新旧版关系以及非惩罚的继续/等待/退出 [REQ:V1-C22] [VERIFY:test:tests/fe-005/dependency-review.test.mjs]
- [ ] T013 [US3] 在 `tests/fe-005/goal-handoff.test.mjs` 验证 CONFIRMED/CURRENT 同案精确版本和授权；旧、不可见、待复核及 changed/撤回无可执行交接。用实际 Case/Scene 验证 GOALS 后 A2003–A2010 仍可能继续，A2010 未完成不得 ConfirmGoal、完成也不等同 Goal confirmed，A3000/A4001 资格分别由服务端给出 [REQ:12.4 Problem Formulation 与 Intervention Gate] [VERIFY:test:tests/fe-005/goal-handoff.test.mjs]
- [ ] T014 [US3] 在 `apps/miniprogram/pages/current-understanding/index.ts` 接服务端授权的向下游输出。只交现有同案授权引用、精确版本、读回当前确认事实；接收侧正式重读由 FE-006 负责 [REQ:29.1 Confirm Problem Formulation] [VERIFY:test:tests/fe-005/goal-handoff.test.mjs]

## 实际验收与当前候选证据

- [ ] T015 用批准的合成家庭、部署 SHA、生成合同与真实服务端运行 `tests/evidence/fe-005/isolated-contract.json` 的实际操作。覆盖合法 PRESENT/无 PRESENT、鉴权与撤回、私密来源与错误/重放、同案冲突与补充/纠正、仅真正依赖者复核和 U06 合法确认。验证 U06 交出的同案且仍获准当前确认事实。可用正式合法 PRESENT、同案已授权且版本可核的样本独立执行 U06 合同验证。记录实际 FE-004 交接证据覆盖入站全程 [REQ:U06] [VERIFY:manual:tests/evidence/fe-005/isolated-contract.json]
- [ ] T016 记录 `tests/evidence/fe-005/m2-m7.json` 冻结 Step 4 适用真实使用者操作、无提示复述、独立体验否决、五维、Reality First 和适用的成长世界删除对照；覆盖重新进入后的变更、合法离开及低刺激 [REQ:3A.5 M2 — Cognitive Convergence Contract] [VERIFY:manual:tests/evidence/fe-005/m2-m7.json]
- [ ] T017 记录 `tests/evidence/fe-005/visual.json` 及该目录的正式候选截图/录屏，核 Step 4 版本、合法章节入口、关键状态、窄屏、触控、字号、读屏信息以及严肃状态 [REQ:4.3 Current Chapter] [VERIFY:visual:tests/evidence/fe-005/visual.json]
- [ ] T018 记录 `tests/evidence/fe-005/device.json` 及该目录媒体，在真实微信、适用最低版本和基础库完成前后台/切网、跨设备冲突、超时结果归因、换 actor/撤回及可行重读验证 [REQ:3A.7 M7 — Positive Continuity Contract] [VERIFY:device:tests/evidence/fe-005/device.json]
- [ ] T019 在 `tests/evidence/fe-005/generation-recovery.json` 为 FE-005 适用的上游 §18.4 真实 run 流、UTF-8/帧边界、网关透传、授权或版本变化、切后台和中断恢复保留设备媒体，核验本线实际 run 的阻断与恢复。FE-001 #45 的 T023 已通过，其探针证据仅覆盖 FE-001；本线实际 U06 run 仍须取证。若只批准确定性交接，重冻时记录延后范围与证据义务 [REQ:18.4 微信小程序 Chunked Streaming Contract] [VERIFY:device:tests/evidence/fe-005/generation-recovery.json]

- [ ] T020 在 FE-006 接收候选和实际环境就绪后记录 `tests/evidence/fe-005/fe-006-handoff.json`，真实验证接收方重读 Case/current/获准 Scene、理解 CONFIRMED/CURRENT、A2010 未完成时服务端拒绝 ConfirmGoal、完成后继续检查全部确认条件，以及撤回或更正后的交接失效。此跨线验收独立于 T015 [REQ:12.4 Problem Formulation 与 Intervention Gate] [VERIFY:manual:tests/evidence/fe-005/fe-006-handoff.json]

- [ ] T021 用批准的隔离部署和合成记录在 `tests/evidence/fe-005/content-provenance.json` 验证真实受众、精确当前版本、可见来源和适用合规依据。覆盖获准 AI 生成或实质改写内容的必要标识及独立 AI 服务身份提示、已证实的确定性内容的真实来源、必要标识或来源未知只省略相关内容并保留仍获准且可核实的事实。分别核对主要理解不可读时无确认请求但仍可阅读获准依据、重读或离开，以及仅可选说明缺失不额外阻断其他获准动作。更换受众或版本、阶段变化、等待或重复重读后重验，不凭内容样式、固定文案或单独字段判断 [REQ:V1-C38] [VERIFY:manual:tests/evidence/fe-005/content-provenance.json]

同一顺序内先写能区分负例的测试后实现。T003 与入口文件独立。T009 可与动作投影编写并行。T015 的 U06 正式样本操作可独立执行；入站全程按 FE-004 正式交接实测。FE-006 已确认职责，T020 的跨线验收等待接收候选和相应环境。所有适用的自动化任务必须在正式 CI 的测试入口可发现并完成，人工验收的证据格式、绑定与独立 Audit 2 见 [Plan](plan.md)。
