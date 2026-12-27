# Plan · FE-006 已有目标

## Upstream Traceability

承接 [Spec](spec.md) 中的 U07、Phase 4 与当前 Goal 源。当前 Case 和理解的来源仍由各真实服务决定，FE-005 可传一个用来重读的同案定位。

## Constitution Check

沿用 FE-001 强类型请求层，不引入派生资格、第二套 DTO、影子目标状态或持久化家庭资料。当前服务器资料不支持的显示或写入保持未通过。

## Scope Contract

FE-006 持有现行 `understanding-goal/index.{json,ts,wxml,wxss}` 的组合接线。FE-005 保有 `formulation-panel` 和理解命令。本组合只装载和清理该面板、接收已核事件并重读 Goal。保留 `f53e06e` 的请求归因、读取失败与已存基线保护，复用稳定树原控件和既有测试。

复用 `b09d84deaaf4e6358b1e237c0002e39a725c85c9` 的 `goal.ts` 和原组件中仅处理目标的控件、渲染与请求失效逻辑。原定向面板保留冻结验证和独立 Goal 行为。现有组合接线复用上一段的理解面板。复用 `family-entry/journey.ts` 中只读本人、当前家庭管理及唯一主案的局部检查，保有各自的当前受众核验。当前进展的接线由原负责人承接。

修订前比对同一 Case 版本、当前理解 ID/version、精确 Goal ID/version、原目标和观察内容、获准基线与依赖，以及 SAVE 提供的实际 basis。沿用原本人责任，仅调整可编辑的三个字段。收到 201 停在待确认并复核。只使用已保存的 Goal ID/version 和 CONFIRM 确认依据，收到冲突、权限或未知时按已取得的事实显示，不循环写入。换会话、失权或取消时清理展示和未提交草稿。

T106 沿用现有普通同案目标面板。确定本人可写、当前 `OPEN/GOALS`、理解为同版 `CONFIRMED/CURRENT`、Goal `ABSENT` 且 `save.ALLOWED` 与所读案和理解吻合。只有家长明确选择记录这次现况后，按精确 Case 发无 mode 的 `{content}`。用户可辨认实际提交原话及对应 201，明确采用这条 `DIALOGUE_MESSAGE` 作为唯一 `baselineRefs` 来源。现况可能已作为原案记录保存，首次目标继续由单独动作提交。

首次 SAVE 前重查当前本人、案版、所选消息收据、独立 Goal 投影及准确理解的获准完整依赖，传当前理解所要求的 `EVIDENCE`、`CONSENT`、`PACKAGE`，并将同次本人明确采用的消息证据列为目标依赖。来源不可见或有不能传递的依赖时停步。本人行动填既有 `parentActions`。无获准成员责任时使用空 `participantResponsibilities`。表单沿目标现有变化、观察、观察窗口、保护、本人行动与复盘。另有本人明确确认保存、独立幂等键及准确 `If-Match` 后才发 SAVE。校验 201 和服务端独立回读精确 Goal v1、理解版本、目标正文和实际来源。待确认沿原 CONFIRM。

原消息端点不提供案版本前置。客户端收到本人手势后、发送前重核当前案，发送固定所选案。若消息已入原案后发现案、理解或目标发生竞争变化，仅按当下可证明的结果展示并阻断首版 SAVE。两次写的未知状态分别以原键、同请求及当前获准范围核对；同文旧记录、竞态结果或缺回执不得归为本次成功。当前会话内存保留必要在途输入和凭据，切案、失权、过期或离开清理。

T107 限本组已有 `understanding-goal/goal.ts`、`understanding-goal/index.ts`、`tests/fe-006/first-goal.test.mjs` 及共享 `family-entry/index.ts`。仅共享宿主这一文件增列 FE-006，其他家庭入口文件不在允许范围。原组路径、旧任务和验证均保留。

沿用 `confirmDisplayedGoal` 对本次本人、Goal ID 与版次、确认时间、案版和独立回读的匹配结果，仅在已核实本次确认且服务返回 PLANNING 时给普通进展宿主一次性同案定位。通过原组件配置传递，不解析提示文案，不以已确认状态代替本次回执。定位只在当前会话、当前页及原案有效。退出、重绑、切案或失权清理，晚到无效。

「返回全部进展」沿原 `showChapter` 手势消耗定位，复用 `screen.open` 和 `readAuthorisedReturn` 核对身份、家庭、唯一主案、详情和摘要的同案同版，再按原流程配置组件。失败沿原读状态停下，不沿用旧计划或改开别案。保留无交接的切章、评估聚焦返回和首页重进。FE-007 仍在本人查看时判定计划与目录，不添加写入、按钮、样式或其他路由。

[ALLOW] apps/miniprogram/pages/family-entry/index.ts
[ALLOW] apps/miniprogram/pages/understanding-goal/goal.ts
[ALLOW] apps/miniprogram/pages/understanding-goal/first-goal.ts
[ALLOW] apps/miniprogram/pages/understanding-goal/goal-panel.json
[ALLOW] apps/miniprogram/pages/understanding-goal/goal-panel.ts
[ALLOW] apps/miniprogram/pages/understanding-goal/goal-panel.wxml
[ALLOW] tests/fe-006/existing-goal.test.mjs
[ALLOW] tests/fe-006/first-goal.test.mjs
[ALLOW] apps/miniprogram/pages/understanding-goal/index.json
[ALLOW] apps/miniprogram/pages/understanding-goal/index.ts
[ALLOW] apps/miniprogram/pages/understanding-goal/index.wxml
[ALLOW] apps/miniprogram/pages/understanding-goal/index.wxss
[ALLOW] tests/understanding-goal/draft.test.mjs
[ALLOW] tests/understanding-goal/goal.test.mjs
[FORBID] apps/miniprogram/app.ts
[FORBID] apps/miniprogram/app.json
[FORBID] apps/miniprogram/pages/family-entry/entry-screen.ts
[FORBID] apps/miniprogram/pages/family-entry/journey.ts
[FORBID] apps/miniprogram/pages/understanding-goal/formulation.ts
[FORBID] apps/miniprogram/transport/
[FORBID] packages/generated/
[FORBID] .github/
[ADMISSION] {"tasks":["T101","T102","T103","T104","T105","T106","T107","T108","T109","T110"],"paths":["apps/miniprogram/pages/understanding-goal/goal.ts","apps/miniprogram/pages/understanding-goal/first-goal.ts","apps/miniprogram/pages/understanding-goal/goal-panel.json","apps/miniprogram/pages/understanding-goal/goal-panel.ts","apps/miniprogram/pages/understanding-goal/goal-panel.wxml","tests/fe-006/existing-goal.test.mjs","tests/fe-006/first-goal.test.mjs","apps/miniprogram/pages/understanding-goal/index.json","apps/miniprogram/pages/understanding-goal/index.ts","apps/miniprogram/pages/understanding-goal/index.wxml","apps/miniprogram/pages/understanding-goal/index.wxss","tests/understanding-goal/draft.test.mjs","tests/understanding-goal/goal.test.mjs","apps/miniprogram/pages/family-entry/index.ts"],"operations":["GET /api/v1/me","GET /api/v1/families/current","GET /api/v1/cases","GET /api/v1/cases/{id}/goals/current","POST /api/v1/cases/{id}/goals","POST /api/v1/cases/{id}/messages","GET /api/v1/cases/{id}/problem-formulations/current","POST /api/v1/cases/{id}/problem-formulations/{version}/corrections","POST /api/v1/cases/{id}/problem-formulations/{version}/dispute","POST /api/v1/cases/{id}/problem-formulations/{version}/confirm","GET /api/v1/cases/{id}","GET /api/v1/cases/{id}/return-summary","GET /api/v1/cases/{id}/reviews","GET /api/v1/cases/{id}/interventions","GET /api/v1/cases/{id}/plans/current-draft","GET /api/v1/cases/{id}/messages/first-goal-baseline-receipt"],"gaps":[]}

## Verification Plan

沿用既有 FE-001 和根 Vitest 入口，使用锁定 Node/Bun。按实际候选执行定向测试、typecheck、verify-all 和精确父的远端治理。覆盖受限身份、ABSENT/MASKED、过期、精确版、正文与引用、现行两种 readiness、修改后未确认、确认回读、超时归因及迟到清理。核对成功分支及应为零写的失败分支。面板可在合成授权会话下隔离测试。

T106 在正常目标组件验证先建本人基线并明确选用，再以独立键保存 v1 及真实回读，测试此时原确认仍取独立服务条件。覆盖只写本地、先取消、消息未知、SAVE 未知、并发已有目标、错理解、跨案回执、遮蔽、依赖不完整及晚到结果清除。保留已有目标读修订确认的原测试，并在原 `tests/understanding-goal/goal.test.mjs` 清理断言中核基线原话和操作状态一并撤下。

T107 用真实宿主及目标和计划组件按页面事件复演，从首版基线、SAVE、独立 CONFIRM 到返回同页再查看计划。核实回读案版、目录实际调用与无发布状态，返回及查看零写。对照首页重进、仅观察到确认、切案或案版变化、失权和离页迟到。联跑原目标确认及 FE-007 读取测试。

## STOP Conditions

实际准入需独立 Audit 1、Owner 开发范围及生效的路径登记。缺少可辨的本人基线、当前获准正文或获准动作时按实际边界停在现态。后续专业采集和外部目标环境继续待各自依据与验收。

## T108 在当前页继续填写目标

仅在原组合父组件 `apps/miniprogram/pages/understanding-goal/index.ts` 区分理解确认后的首次进入、同次重复进入与用户明确重新读取。必要时仅调整同目录 `index.wxml` 的事件绑定。首次进入仍读取最新同案目标，不能沿用理解确认前的快照。首次读取进行中也要防止重复触发。沿用原会话和案的组件生命周期，不跨页持久化，不改 FE-005 的事件与权限。

扩测 `tests/fe-006/first-goal.test.mjs` 的原生组件事件和合成请求。比较每次重入前后目标区内容与请求序列，核对恢复时各写入原键和原请求。联跑原目标与草案回归。身份或授权变化时停止，按既有规则清理，保留原主动重读、写前核验与确认门槛。

## T109 · 区分查看已存计划与主动拟定（相邻宿主夹具）

本任务仅允许改 `tests/fe-006/first-goal.test.mjs`，复用原组已有路径；因准入组路径不可重叠，原 ADMISSION 仅追加本任务与已正式同步的草稿定位 GET，不向本任务授予其他实现或写命令。共享 FE015 的资料权利、已确认现况删除等原用例及断言不改。006 是此次测试增量的唯一写入者；015 参与最终适用性审核，不新增或挪动任何 ownership。

夹具在实际当前 Case 的定位 GET 上回复 200，仅 `{state:"UNAVAILABLE"}`，`ETag: "case-v<当前Case版本>"` 与 `Cache-Control: no-store` 传到真实请求层。驱动既有 `loadPlan`，确认 locator 实际被调用、不可创建、无自动 goal/catalog/写请求；再 `returnToPlanEntry`，待 `mayOpenPlanning` 为真，明确 `beginPlanning`，继续原断言。原有 released=true 与 false 两个分支均保留：父用同版目标及真实首次三写回执；目录已发布才可进入后续拟定，未发布如实停止。首页重进仍须再次主动拟定。不能用 AVAILABLE、ABSENT、隐藏断言、调整产品/门禁来造通过；若诊断补丁与已审入口或原断言有差，停止并复核。规划与本任务勾选/实施必须分离。

## T110 · 原同案同F本人目标起点恢复

限定以下四原已有精确归属路径及R2下节唯一宿主路径；006为原四路径唯一写入人，与原共有人协作核原例：
- apps/miniprogram/pages/understanding-goal/first-goal.ts (006);
- apps/miniprogram/pages/understanding-goal/index.ts (006/004/015);
- apps/miniprogram/pages/understanding-goal/index.wxml (006/015/018);
- tests/fe-006/first-goal.test.mjs (006/015)。

原评估、资料权利、视觉及旧行为保留。原同组 admission 不拆共享路径，T110 与已完成的原任务共用路径；原 local gap 已随实际 BE #515 accepted636bcb9b 和 FE001 #208 accepted18a7ba54 唯一共享同步解除；本次只在实际父18a7ba54 登记真正新增 [CONTRACT] GET 和原同组 operation，且须独立 A1 续签，正式产品另行提交；不得提前登记未发布 API、改 owner、共享 transport/生成/宿主（R2唯一明确例外见下节）/goal.ts、其它业务或治理。未正式接纳不能发布。

BE003 R1 exact 四件 libfile_03209faa215c819191964ff393d0600d SHA256 711993bf9fc535a2b252f1b321543aa83e810cd420f4f4c3d7966bc2f1d059f4，独A1 libfile_581aa9dd660481918a990bce835ae639 SHA256 39344c1fec60dd6e63c6b024fc4528c3d04c79316cb77f72d20580226bada83c：
- 原POST /api/v1/cases/{id}/messages，本人主动记录且透明说明，仅该动作 body {mode:"FIRST_GOAL_BASELINE",expectedCaseVersion,formulationId,formulationVersion,content}，准确当下原SAVE basis，原 Idempotency-Key/同请求重试，201 原{id,caseId,recordedAt}，不送actor/audience/权限/旧ID，不改原话及其它POST分支。
- 已同步 GET /api/v1/cases/{id}/messages/first-goal-baseline-receipt，仅Bearer及Case path，无旧key/ID、body/query/HEAD。200 no-store、无ETag。AVAILABLE仅state,caseId,caseVersion,formulationId,formulationVersion,messageId,recordedAt,content；UNAVAILABLE仅state。错误依真正生成合同，严 decoder 由 FE001 负责；使用实际 FE001 #208 同源正式生成与严 decoder；此前私有联验成果仅继承，不裸fetch、不手刻schema、不回填旧记录。
- 在真正 draft.kind=new 且 saveOffered 原资格、用户进入草案后明确点查找。原 readFirstGoalBasis 先核同本人、原当前案/F、完整依赖和真实SAVE前置；在展示前再核当次 current snapshot、准确 case/F 与记录所属当前 binding/请求owner。候选显示原话/原时间/F版，错误shape/header/空或错原话/引用/时序不得展示。未选状态不同于已记录/可SAVE；用户亲选后沿原六项填齐/核对，也不写入。查找不可核或错误时中性提示，不推断不存在，不自动补录/尝试其它端点；普通第一次记录的独立原资格及明确本人手势保留。
- 两类基线：暖态真201有原本次真实提交键；冷态经新专用收据参加本人选择，无原提交键，不伪造 BaselineSubmission/201 或“本次写入成功”。冷态不挂“申请删除刚记录的这条情况”，不新开删除能力；暖态原真实回执删除保持。把当次读和选择关联同一 binding/current scope，取消/离开/换案/失权/隐蔽/新读取等撤下候选/选中和原话、时间；原本地草案不跨页持久化。同一当前绑定的401清组件并原 session-unavailable，旧绑定晚到不得清新绑定，不让其他错误误报登出。readOnly/MASKED及资格不全不显示或采用。
- 首次 SAVE 之前原 readFirstGoalBasis 重验 + 专用 GET 再核同一 messageId、原话、时间及精确当前 Case/F，若源变化/第二项/撤权/资格不明/已有Goal清候选并闭门，不退 generic。暖态201仍须准确匹配，提交采用原 DIALOGUE_MESSAGE 与完整依赖、原六项、原 /goals SAVE + Case If-Match + 新安全随机键；与暖原真实消息键分离，冷恢复不猜前次 key。未知 SAVE 仍同一次真实键/请求，原独立目标读回若已匹配只如实“当前读到”不虚称本次结果，不因 GET UNAVAILABLE 自动再 POST，原 CONFIRM 独立真实资格/手势不变。后台仍独立物理重验原授权/源。

真实测试方案：原旧PG+native冷登1/1继承不重跑；新正式受审 BE/private shared 合成的同一真正父夹具，只给两个真实新FE子进程loopback和合成loginCode，不注入原id/key/内容或草案。第一进程原生首页→理解/目标→明确新模式记一笔→真退出未SAVE；第二次同人同F从当前案→明确查找原话/真实时间逐字与父物理源匹配→本人显式选用（0写）→重新填写原六项→主动原SAVE一次、真实未确认v1→另点原CONFIRM才确认（不自动）。父证原角色与请求、物理原记录/审计/写次数/目标引用。定向拒绝旧generic/未标记/他人/旧F/别案/错版、两条或其中一条停止、源失效/撤权/过期/同案已有Goal、安全态，严格UNAVAILABLE/错误、晚到跨会话、展示后真源变化、明确重读/未知同键、暖态及旧保存与相邻计划/删除回归。既有测试仅允许因新模式/F/Case新请求及独立必要收据核对的精确适配，不删任何原三次手势、原删除、原明确计划/已确认等旧业务断言。不用 mock 冒真PG、真机/上线。实际 A1→合成唯一writer→真PG/native/类型/完整正式门禁→全新A2及真实CI；BE未冻/私有A2未过、真实共享不具备或无法证明现权时停止相应实施。

### T110 R2 唯一必要宿主精确路径
原T110允许四路径之外，仅添加既有FE006/T107共同登记的 apps/miniprogram/pages/family-entry/index.ts；原 registry 已含006/002/014/004/010/015/018/013，不新增owner、第2任务组、权限或其它实现文件。此处为R1指定四路径规则的唯一具体例外。原002宿主单写人按共同核准负责该文件，006单写其余原四路径，不交叉写。已有 [ALLOW]/[ADMISSION] 同组实际有该path，现正式双源已受理且本组合同缺口解除；原T110 R2签发仅限当时私有候选，本次真实18a7父必须另行独立A1续签。
现真实家长宿主 index.wxml:270 用 hidden 切章节但不卸载 understanding-goal；index.ts:313–336 的 showChapter 合法切离不触发 child page hide。唯一添加 UnderstandingGoalComponent.leaveGoalChapter():void 接口及合法离开 goal 章节时的精确调用；原聚焦理解、非法切章、同章重复进入、持久目标确认后的返回，原宿主其余都不改。由其新方法撤下冷态候选、选中及原话/记录时间，回返不自动GET，用户明确另查。专属新的 lookup owner/cancel 状态单独识别，迟到回复不能重露。必须保留原六项、暖态已有真201、原记录未知重试键及原删除途径、可能在途或已经未知的真实SAVE原请求/幂等键；若当次冷SAVE已在途/未知，只隐藏冷正文不取消既有提交，也不再显示旧原话或自动重发；只有本人明确原重试按原键与新权证再核允许。切章不能影响暖态在途操作、目标确认、其它请求owner或后续绑定；不清整个组件、旧Formulation及草案。若无当前冷原料/查找，hook必须零变化。
测试加入已有 tests/fe-006/first-goal.test.mjs 的真实宿主切章、候选/已选与迟到读取清除，进入前后原六草案与暖真实201/键、已开始/未知SAVE的重试同键及确认流；同章重复进入零请求。复用本次真实旧gap和原ab70普通PG、新功能与全app已过证据，不重跑旧无关。实际用同一真普通PG/TCP原生宿主组合对应章节旧缺口和新正确清理，展示原话时间正对照、切离候选/已选/在途旧回复清掉，回返无自动GET，无业务写；原冷取得后再次明确查找/选择及原SAVE仍可依法操作。新增仅合体独立审核与受影响定向；不作为真实微信/真机或正式验收。两owner各保真实HEAD/tree及source，审前不实施R2。
