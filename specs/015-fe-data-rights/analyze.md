# Analyze · 本人资料与获准的监护同意撤回

完整 U18 权利需求和原隔离证据保留在 `a387035`。本轮接现有可操作的本人资料与监护同意范围。

- 历史 `a387035` 保有 U18 的独立隔离结果，真实监护同意与退出/重入验证按原范围使用。
- 稳定 `5af1d83` 上本人资料 8 项、监护 18 项根测试通过。现有撤回正例由合成上下文提供 `guardianConsentRevoke`；普通家长正例须改用实际注册的宿主和可核记录。后端正常授权、撤回版本、同链并发已有 [正式集成用例](https://github.com/pyxm1618/xiaoshuyin/blob/af60173aefcf3540dc4f3cf3181c141ac80b74c9/tests/integration/consent-revoke.test.ts#L69-L105)。

正式上游同步与本轮五工件、受控实施及之后独立审查各有单独证据。

## 稳定整合差额

`2a779b7` 独立原生回放确认取消零写，201 后读回不可用保持未知，刷新核同一孩子 v3，刷新零写、零建档。稳定既有 guardian-consent 测试实跑 23 项。告知的正式法律适用性与目标环境按各自流程留证。

规划父 `362a42de4eda2fc16d920c867b27ad75c0332f04`，实现证据源 `53d76f2a3cb0bc5acb9a6b737d19325f45de0af7`。源测试结果只用于已覆盖行为。各原任务及独立审查保留在 `a7ab382`，新提交按共同技术父上的真实差异登记。

## 038 本人受理增量

产品入口重新核对至前端 Main `d99538fed03934fc4685ab4ca9703165406c9a3f`。隔离业务候选 `ab84b2fe8784fc1f3c54eb2c27dee41d89fc4533` 给出 24 个实际路径，已保留主线 #69/#70 的预检保稿。T104/106/107 在原三条回执复用一个本人申请命令。T105 与已交付本人资料按钮共用宿主，新增输入只有普通本人会话、索引游标和本人明确选择的回执 ID。分组覆盖四条实际验证并保留 T101–103 的定义。

- 后端显式首述和无模式消息经同一个 writer 持久化真实 Case、Family、Account 与 Person。038 在当次事务重核成年本人、当前 Case 权限和确切原记录。A2001 及无模式消息有既有服务用例。正式候选验收仍应沿显式首述实走完整受理。 [消息写入](https://github.com/pyxm1618/xiaoshuyin/blob/91202bc0bd8fff45e9068d6598c7df53d3f4254b/apps/server/api/src/routes/messages.ts) · [独立受理校验](https://github.com/pyxm1618/xiaoshuyin/blob/91202bc0bd8fff45e9068d6598c7df53d3f4254b/apps/server/api/src/services/data-requests.ts#L103-L159) · [现有受理测试](https://github.com/pyxm1618/xiaoshuyin/blob/91202bc0bd8fff45e9068d6598c7df53d3f4254b/tests/integration/data-requests.test.ts#L156-L180)
- 同账号重登的三路原生入口已在隔离候选 f5dddf4 用微信开发者工具与合成 HTTPS 复演。三路均用当前会话和选中的准确 ID，零业务写。新来源接任务专项、撤权与完成目标的回归，按后续实际产品候选重新验证。隔离证明不替代正式主线与获准部署的验收。
- FE-002 普通登录四个文件、FE-004 首答、首述现有共有人、FE-006 目标现有共有人均限定在实际文件。无家庭入口的授权单独由当前普通成人身份与服务端权利用途裁定。只读交接、旧缓存和无可辨消息失效后不能产生申请或回执数据。
- 后端 Main 的双生成与隔离候选采用的正式文件字节匹配。前端 Main 此时仍锁在 0936da22。独立 FE-001 同步及适用的签入流程完成前，前端产品候选只保留隔离证据。此轮规划不修改生成、传输、实现或既有 Audit 1 记录。

## #440 已发布的本人接手读回

隔离产品 `7370e54fdef77cc23a549977e535b939aa621815` 的四文件与原本人入口相接。#440 正式 `3b4564373447c38409d2451cf836546695d4d99c` 与隔离操作及生成传递闭包等价。独立隔离复核在组合 `3d537eb9123ce7fae3a22769275fd9ae339ecf1e` 通过。复用原本人回执范围及微信合成证据，正式 FE-001 同源同步后验证真实候选。 [正式路由](https://github.com/pyxm1618/xiaoshuyin/blob/3b4564373447c38409d2451cf836546695d4d99c/apps/server/api/src/routes/data-requests.ts)


## #438 已发布后的本人首答选择

既有实现 73138426bb5dea1ffbd8437108b8c6949d4feea1，原隔离合同 5bbf4da21f153c473a7a05bbdf4345e617b85b4d。原有限 A2 和微信开发者工具的合成 HTTPS 普通重登、401、403 记录位于 work/audit2-fe015-438-7313842/。5 项独立定向、作者 14 文件 272 项按其原范围继承。原结论绑定后端 Draft。以实际正式来源与前端 Main 核本次差量及 #95 接缝后再签。后端原冻结、独审及 Main CI 有各自有效证据。 [后端 #438](https://github.com/pyxm1618/xiaoshuyin/pull/438) · [后端 Main CI](https://github.com/pyxm1618/xiaoshuyin/actions/runs/48988146827)

T109 只增一个权利用途入口，原申请命令、回执、结案与历史导航继续沿既有正式边界。正式后端合同及传输同步先行。五条应用及测试路径以现有接缝准备，三条保留 FE-014 共同所有权，原宿主不产生净变动。合同合并后由独立 Audit 1 复签实际规划五件与允许范围。

T110 增量仅限 #449 本人单条回访。显示层缺原始精度与操作版本，因此仅为导出增持两条 FE-001 精确路径，保留默认读取限制。沿 FE-014 回访组件增加独立确认和下载，不改路由及原复盘目标。新增模块与测试各一条。身份、家庭、当前案和同组件精确计划读取均纳入，泛型传输执行全量合同检查。#105 已验回执隔离。无通用导出、清除或跨端文件找回。正式有效期与微信设备能力分开验收。

## T111 本人单条删除申请办理进度

前端 #115 `fbb351c7bacf9b5c5253430a99aced4e59d1c90a` 已绑定后端 [#459 正式合同](https://github.com/pyxm1618/xiaoshuyin/blob/1c0c1573551ccb2b2bf59d42adb0a09df375d417/packages/generated/openapi.json)。

现有 reader 仅处理 data，组件仅接收 PENDING，原详情固定显示待核对。#115 已区分 progress 并校验显式接手投影，故只扩充既有本人回执的读取、状态、模板和测试。直接消费原 GET，不改 Transport、列表合同、申请来源、导出或运营端。T105/T108 与 T111 共用路径及操作，追加同组避免重复登记。服务只返回已核实进度和未结类别；无权宣告在线删除完成、备份清除或全链路证明。

## T112 有限差额与证据（原未签规划等价更新，正式待独立Audit 1）
**真缺口**：FE `adca8a4c04e157b50644f8d21f508e5a5d75ca35` 的本人索引 reader 仅取默认DELETE投影并检查响应的account/person；本人面板和无家庭入口共同使用该reader。回访T110需同会话选中、案/version和原键；其设备附件writer把三字段用 JSON.stringify(...,null,2)重新排版，不证明原文件字节。T112不重跑既有后端79/31，也不把它们或T110当冷重登FE实测。[原reader](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/adca8a4c04e157b50644f8d21f508e5a5d75ca35/apps/miniprogram/pages/parent-data-rights/receipt-reader.ts) · [原附件](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/adca8a4c04e157b50644f8d21f508e5a5d75ca35/apps/miniprogram/pages/plan-followups/return-export.ts#L18-L52)。

**正式依据**：[Docs U18](https://github.com/pyxm1618/xiaoshuyin/blob/fcc8f8e5e47a67437080a692db35b3464b492705/Docs/V1产品需求.md#L5975)／§17.1、技术§28.9/34.1、[038冻结](https://github.com/pyxm1618/xiaoshuyin/blob/fcc8f8e5e47a67437080a692db35b3464b492705/specs/038-data-rights-request-intake/own-confirmed-return-receipts/spec.md)、[HTTP schema](https://github.com/pyxm1618/xiaoshuyin/blob/fcc8f8e5e47a67437080a692db35b3464b492705/packages/contracts/src/data-request-schemas.ts#L114-L128)、[真实查询与再次验资格](https://github.com/pyxm1618/xiaoshuyin/blob/fcc8f8e5e47a67437080a692db35b3464b492705/apps/server/api/src/services/data-requests.ts#L426-L470)、[loopback真HTTP+文件库bytes](https://github.com/pyxm1618/xiaoshuyin/blob/fcc8f8e5e47a67437080a692db35b3464b492705/tests/integration/own-confirmed-return-export.test.ts#L380-L446)。LIST无可唯一解析家庭→正常空；详情相同条件→404；详情UNAVAILABLE只对可证原属主返回。原无Person证据的旧单不显示。真实服务端details已READY也不是保留名额；download另验。

**FE001三道前置，独立于本五件**：
- 原规划基线 Authority 锁d6081325、Contract 锁db4c6570；前端 #168 已正式受理源合同锁定以下已接受的上游 `dbf9521d3c77b53421ef1c9cf74f50f5ef2ae553` 本次回读的10个导入Docs blobs均未变，不创造Authority改动。正式合并树的生成JSON/TS分别是 `c15b0301d7beb48f85afbc05be43a8b3b8a7778b` / `262bbcff1924a59085c73d240b73ab8539c09151`。与旧双blob不同，不拣选局部定义或手写生成件。 从原已审fcc8到真实#501 dbf，10个Docs、旧92方法及所有传递引用闭包、222组件逐一相同；唯一新增复发SOURCE GET不在本任务范围。原U18来源链接与真实PG证据照旧。
- 原 `scripts/upstream.mjs:416-422` 的官方freshness只认BE main；原 `#158`只让**FE自身**的集成PR/push合法。前端 #167 独立审核与合并前后六项正式CI现均通过，精确实现原约束：仅可靠官方 target=integration/dot-v1 的FE事件可选同名BE受保护集成ref，解析一次、锁确切commit、校ref/树/完整性和真实事件可达；所有main事件仍对原main、未证上下文fail closed，没有开放环境变量任填ref/PR头或跳过。保留 T023 main-only 和原CI/规则；未证的事件上下文仍不得提交正式产品或声称绿。
- 原独立受控FE001步骤是在已核FE/BE基线上后台先 `node scripts/upstream.mjs preview contract <exact-BE-sha> <new-directory-outside-checkout>`。比对双生成的准确blob/sha256、旧新operation与传递类型及所有实际受影响slice；单独受控同步（包含必要的operation/传输索引与下游影响制品）；未实际满足治理则STOP。随后办理FE001最小typed transport：严格按query区分默认本人身份/DELETE/EXPORT/源选项、DELETE detail/EXPORT detail；验真实header及ERROR/status；仅既有鉴权取得该历史附件的合法路径交付原二进制或可证的UTF-8无损原载荷，schema验证照旧，不把解码重编码/格式化等价宣称原bytes。维持同会话T110与所有其它路径原接口寓意。必要的共享锁/所有权、是否重签以真实差额和治理报错为准，同次只有一个写入负责人。
- **隔离联验实际接缝**：后端正式 `registerCaregiverReviewCompleteFixture/selectReturn/buildApp`、真实PG18.6 loopback server；受控测试运行器把当前非真实账号的会话注入真实FE的现有平台适配/组件，清掉旧组件所有内存后触发新ordinary会话/用户点击；不能用同一个JavaScript mock同时承担服务和断言。比较应用实际写出/回读的 bytes 与库中原附件（不只比较JSON解析），取回初次真实submittedAt、expiresAt，无历史ID预置、至少双项防串。现场随机token只在内存，销毁合成源；撤权、到期、技术失败不误显为可取／无申请。没有PG或设备时标明未验，禁止以合成微信壳冒充真实微信。
- 原冻结规划定向建议（当时未运行；既有私有验收另见下述证据）：Node 26.13.0/Bun 1.4.4；FE `bunx vitest run tests/parent-data-rights/cold-return-history.test.mjs tests/parent-data-rights/receipts.test.mjs tests/parent-data-rights/return-export.test.mjs`、`bun run typecheck`、`bun run verify-all`；BE既有 `bunx vitest run tests/integration/own-confirmed-return-export.test.ts -t 'downloads exact bytes'` 单独证明BE，不替代新联验。在新的定向用例/临时fixture入口还没真正存在前不报测试成功；冻结规划、独审、集成exact-head CI、真机/生产分栏。

**必要的401有限返修纳入**：旧未签Plan第4项排除父入口与资料组件源；实际私有U18独审发现确凿401仅屏蔽局部回执，未退出已失效普通会话，关闭再开仍用旧token。原业务边界不变，仅复用已存在的 expireClosureSession、当前 host handoff、context/runtime entry 等值门禁。私有实际候选 c7e1b4a687a8dc594d2571e2ba82c156109a8582 的独立复审及同案隔离真HTTP/PG 4/4继承；增加两枚已登记FE015共用owner文件的窄接线，以及 return-session-expiry.test.mjs。实际401合成微信测试13/13；未验真机；不把原真4/4称为本轮重跑。新模块、冷登录测试及追加401测试三个未登记文件仅精确加FE015 owner，不改变任何其它owner、流程或权限。

**独立A合法前置**：FE001现行 transport-maintenance 模式，私有候选 89725ed7bb4b32e0ebe6896ef2f3062f72668c47/tree d9ca571be673fe88e11cf656ddcc7b16d8446be9，只有原index.ts加change-binding，实际当前私有S父上治理18、tsc和FE001/原T110定向86/86通过。原FE001 Audit1及existing owner/Plan允许该模式，不增FE001任务或改旧完成状态。T009 #166、G #167、S #168、A #169 已分别独立审核、正式CI与合后验收，T112 规划的实际正式父为前端集成 `16efb7ebf90cbae5fe539f47539063a737eb666c`，A 合后正式 CI `51935265055` 六项成功。本规划仍由独立A1对真实父有限复签；未签前不能发布或宣称已有正式签。
