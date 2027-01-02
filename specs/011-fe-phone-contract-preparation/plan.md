# Plan · FE-011 家长准备手机约定

## Upstream Traceability

从 [Spec](spec.md) 和原五件的已发布范围续接。采用正式生成合同和当前前端的已审普通入口。

## Constitution Check

复用 FE-001 Transport。授权、生命周期、内容可披露和允许动作以服务端为准。应用页只显示当前受众实际获准的必要数据，主体或授权变化时清理旧投影与晚到结果。

## Scope Contract

FE-003 从普通进展传受信会话和当前 Case 定位；FE-011 持有准备组件与其测试。FE-012 持有拟稿命令与条款投影。FE-012 的监督查看进入本组件时传精确合约 ID、版本及修订，返回时由原宿主重新核对同版，路由与共享文件归原 owner。

复用现有 phone-contract-preparation、答题、reader、roleplay、tools。沿用 FE-001 Transport 和原批准的共用请求生命周期，使用 FE-003／FE-007 的合法主体和当前案读取。调用前按当前节点可达和获权状态重读；A4001/A4002 的实际版本与本人动作贯穿提交和读回。

保留现有 A4003 真人练习与 HOLD 的完整组件；普通宿主当前没有已核专业版本生产者。只有可核批准版本带来正式客户可用入口时才开放写，用实际 `expectedCaseVersion`、节点及会话修订约束。服务决定已批准内容、模型和 Prompt、年龄/合规与阻断，参与人或帮助按钮无法解除。以原同案授权与可披露产物保持清理和受众隔离。

A4004 至 A4009 重验证 Case、节点、同一目标、包、实际可达性和本人产物。复用已发表结构槽、用语和实录；例子、FAQ、练习的发布分别取各自服务端事实。保留模板/示例返回同一工具输入的位置，切换 Case、版本或授权时清理。

[ALLOW] apps/miniprogram/pages/phone-contract-preparation/index.json
[ALLOW] apps/miniprogram/pages/phone-contract-preparation/index.ts
[ALLOW] apps/miniprogram/pages/phone-contract-preparation/index.wxml
[ALLOW] apps/miniprogram/pages/phone-contract-preparation/index.wxss
[ALLOW] apps/miniprogram/pages/phone-contract-preparation/quiz.ts
[ALLOW] apps/miniprogram/pages/phone-contract-preparation/reader.ts
[ALLOW] apps/miniprogram/pages/phone-contract-preparation/roleplay.ts
[ALLOW] apps/miniprogram/pages/phone-contract-preparation/tools.ts
[ALLOW] tests/phone-contract-preparation/reader.test.mjs
[ALLOW] tests/phone-contract-preparation/roleplay.test.mjs
[ALLOW] tests/phone-contract-preparation/tools.test.mjs
[FORBID] apps/miniprogram/app.ts
[FORBID] apps/miniprogram/app.json
[FORBID] apps/miniprogram/family-entry-host.ts
[FORBID] apps/miniprogram/pages/family-entry/
[FORBID] apps/miniprogram/pages/current-problem/
[FORBID] apps/miniprogram/pages/action-feedback/
[FORBID] apps/miniprogram/transport/
[FORBID] packages/generated/
[FORBID] .github/
[ADMISSION] {"tasks":["T101","T102","T103","T104","T105"],"paths":["apps/miniprogram/pages/phone-contract-preparation/index.json","apps/miniprogram/pages/phone-contract-preparation/index.ts","apps/miniprogram/pages/phone-contract-preparation/index.wxml","apps/miniprogram/pages/phone-contract-preparation/index.wxss","apps/miniprogram/pages/phone-contract-preparation/quiz.ts","apps/miniprogram/pages/phone-contract-preparation/reader.ts","apps/miniprogram/pages/phone-contract-preparation/roleplay.ts","apps/miniprogram/pages/phone-contract-preparation/tools.ts","tests/phone-contract-preparation/reader.test.mjs","tests/phone-contract-preparation/roleplay.test.mjs","tests/phone-contract-preparation/tools.test.mjs"],"operations":["GET /api/v1/me","GET /api/v1/families/current","GET /api/v1/cases","GET /api/v1/cases/{id}/scene","GET /api/v1/cases/{id}/scene/nodes/{nodeCode}","POST /api/v1/cases/{id}/scene/nodes/{nodeCode}/responses","GET /api/v1/cases/{id}/digital-use/contract/template","GET /api/v1/cases/{id}/digital-use/contract/examples","POST /api/v1/cases/{id}/digital-use/roleplays","POST /api/v1/cases/{id}/digital-use/roleplays/{sessionId}/turns","POST /api/v1/cases/{id}/digital-use/roleplays/{sessionId}/rate","POST /api/v1/cases/{id}/digital-use/roleplays/{sessionId}/select","GET /api/v1/cases/{id}/digital-use/contract/current/versions","POST /api/v1/cases/{id}/digital-use/contract/drafts","GET /api/v1/cases/{id}/digital-use/roleplays/entry"],"gaps":[]}

T104 聚焦原 A4003 发送一轮表达后服务明确返回可恢复 HOLD 的场景，沿用原服务合同、action owner 与模拟身份。仅本人点击重试并重核当前授权与节点后续交同一轮；再次等待不增轮次、不自动重发，未获核实不显示成功，网络未明不作可重发 HOLD。同一轮核实成功后只展示一次并清空已发送输入，下一轮从空白开始；退出、切换身份或个案清理旧输入、结果与迟到回执。缺专业批准仍零练习写，不改原开场、评分、选择与家庭联盟入口，不增存储、模型、外发或上线范围。实施限 `apps/miniprogram/pages/phone-contract-preparation/index.ts`、`index.wxml`、`roleplay.ts` 必要子集和 `tests/phone-contract-preparation/roleplay.test.mjs` 的既有路径子集。

## Verification Plan

用现有根用例验证准确请求、当前专业内容和合法命令、相邻状态、HOLD、错案、换受众和 help 返回。真配置缺失分支按零启动验证；实际正向运行待适用发布和正式目标环境。只复用现有模板及组件样式。 根测试复用 `735b78e` 的真实断言。测试只使用既有允许的共用输入，原组合 fixture 若依赖未入基线的路由，取其最小合成输入并接到当前受审 Transport，保留原验证的所有关键断言。使用锁定 Node/Bun 运行定向测试、`verify-all` 和正式远端治理。T104 在既有 `roleplay.test.mjs` 合成替身环境验证发送 HOLD、重试续交、轮次不重复、成功后单次展示与输入清空、未核实及隔离失效，不重做准入或套件。

## STOP Conditions

正式开发和发布沿用独立 Audit 1、有效 Ownership、Owner 和各自的真实验收。共享入口由其现有负责人接线与验证。适用的资格、批准内容或服务投影无法确认时，停在该用户动作的现行合法状态。

## T105 · M2 普通成人 A4003 当前资格

来源：FE #231 真实合后 79d6356815edd4ca6126e7b2b97cfaf8e46b00e5 / tree aabd3d9893cf3b49e3710879cb680550f584eabf，BE #531 合后 52048dca9ad02862c74eb9e8adcacb504b0b4930 / tree 1ecb97db3341a4ee01a1298d78e120b7f3cae32a。V1-C40/D17、产品 §19A.3–4、技术 §12.3B.7、§27B.1、Phase 2、冻结体验 §13.9、IA §22.4、恢复原则。此次替换原普通宿主无专业版本来源的停止点，不重做原 T101–104。

**资格及操作合同。** 普通成年家长从首页原当前案→手机约定准备→原练习，复用 FE003/FE001 当前本人 Account/Person、Family、唯一 OPEN Case/locator、既有授权与生命周期核验；只读资格不授写权。getPhoneUseRoleplayEntry (GET /api/v1/cases/{id}/digital-use/roleplays/entry) 仅可选 sessionId(UUID) query、无 body；200 及 401/403/404/409/422/500 均唯一 Cache-Control: private, no-store，复用正式 decoder。200 共有 caseId、nodeCode=A4003、caseVersion、scenePackageVersion=v1、nodeRevision 正整数。entry 不返回 actorId，主体依法依原登录、家庭/案读取及服务授权来核，不伪补。分支：
- READY/START 有 professionalContentVersion、无 session。显示原开始按钮，仅本人点击后重核当下仍 START、本人/案/专业版一致，才能 POST 原 createPhoneUseRoleplay expectedCaseVersion 与 professionalContentVersion，原 Idempotency-Key；201 校验实际会话主体、家庭/案、包、模拟角色及 OPEN，200 HOLD 不当创建。未确认结果不自动再开。
- READY/RESUME 仅对本人当前真实已知 sessionId；核 session.id/revision 与准确 professionalContentVersion、真实本地进度一致；本人明确继续先只读重验，不调用 create；其后本人选择继续发送/评分/选择或原 T104 明确重试，沿原 turn/rate/select 的 session、版本及幂等约束，使用服务核实的修订，不凭本地猜轮或修订。原两轮、本人评分、选取参考及实际 A4004 可达条件保持。
- HOLD 只有两类 reasonCode，不含版本/session；只读核查不能产生业务记录或开始写。明确可恢复本轮 HOLD 依法保同主体同当前会话的已核轮次、待重试表达及模拟标识，只有本人点重试/继续重新核获准同一 session 方能续交，仍 HOLD 不增加轮次。结果不明先核现势，没有可证的轮次回执则仍未核实、不自动重发；错案/人、包漂移、失权、离页及迟到撤可写意图和不可披露内容。
- HISTORY 通过 reference.artifactId/revision/roundNumber/professionalContentVersion 与当下授权及原本人可披露产物精确核实，仅读已选参考；不要求此历史专业版本仍是当前新练习发布版本、不给 START 或 RESUME；没有原文读权仍如原页面诚实提示。其它非数据/错误按实际拒绝、等待或不可用；A4004 只由服务真实可达裁定，不以历史/HOLD 作为新解锁。

冷重登：正式 GET 只能带已知 sessionId 获取本人精确恢复指针，不枚举开放会话也不返回完整轮次；当前已有同会话真实轮次可热态恢复，冷进程仅据实际读到的本人现势/历史，不能凭新 START 假装续练，不造旧轮、自动重开或补发。原跨设备完整轮次/正式流式恢复 Non-goals 不动。成年用户明确扮孩子、AI 模拟家长；不写孩子本人事实或同意；未准资格保其它合法家长路线。

**最小路径与验收。** 本项只限 apps/miniprogram/pages/phone-contract-preparation/{roleplay.ts,index.ts,index.wxml,必要时index.wxss} 与 tests/phone-contract-preparation/roleplay.test.mjs。原 ALLOW/FORBID 和 T101–104 字节不改，仅原组追加 T105 及新 GET。UI 三文件与 FE018 共登记需核适用视觉，不改注册表或冻结设计；FE003/FE012/FE001 材料、合同、共享路径只复用。无需要增加全新存储、接口、权限。首先原测试文件补普通入口不手工传专业版本的红例，旧用例保留关键断言，新增上述实际分支与主体、恢复/撤权、结果不明及确切回读。实现后执行锁定 Node26.13/Bun1.4.4/Vitest3.2.7：bunx --no-install vitest run tests/phone-contract-preparation/roleplay.test.mjs tests/phone-contract-preparation/reader.test.mjs tests/phone-contract-preparation/tools.test.mjs；bun run typecheck；bun run verify-all；正式精确 CI。不得放宽旧断言或改其它域。
M2 整案从真正常主页挂载的按钮和已编译原 WXML，经实际公开 HTTP/受控普通库角色核同家长两轮、评分、选定及 A4004、无资格/HOLD/HISTORY 分案零写（前后会话/轮次/评分/选中/业务状态），不用 helper 代替用户动作。区分热态及冷重登，核实际可见可点。视觉、宿主、微信开发工具、实体设备各有适用条件和证据；物理设备未验如实登记 BLOCKED/DEFERRED，非真实家庭或专业/模型投产授权。遇真实共同层或缺少适用合同停相应动作，不扩范围或冒认完成。
