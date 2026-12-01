# FE-003 设计前接口验证记录

2026-12-01，Phase A。正式 Step 4 暂缓，本轮实测只读接口和交接依赖。前端 12 项业务验收仍为 0/12。FE-003 负责只读呈现和合法交接，首次表达、建案和评估启动由 FE-004 承接。 [Owner 分工登记](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/33#issuecomment-7267608570)

## 核对基线

- 前端以 `61818365ea3dd3a59913f2c783f1be33714cdc8f` 为基线。#33 原候选 `8c2897d84bb83ce34448ac24ee051e46fd00d8bd` 与该主线合并后，使用其中已有的 FE-001 请求层执行验证。#32 和 #41 已登记测试发现入口。FE-003 正式实现仍待适用设计、冻结规划、Audit 1、路径归属和开发准入。 [main CI](https://github.com/pyxm1618/xiaoshuyin-frontend/actions/runs/46560209813) · [FE-003 候选 #33](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/33) · [实现路径登记](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/61818365ea3dd3a59913f2c783f1be33714cdc8f/.specify/implementation-ownership.json)
- 前端 #44 同步来源为后端 `8f65ac7bc2b05d90bc6682af7353fae70d3cba95`。核对时，后端 `34fda08e9a60e7150a3f9172c5ef4cd18f05bc5f` 的九份导入 Authority 与两份生成合同 Git blob 均匹配前端登记。OpenAPI JSON blob 为 `d2aa9f1ccb4407cddf0a09567206c7d98ad0714b`，生成类型 blob 为 `5dbfdad95762c65320e5bcb8a690b95e74cd52e0`。 [同步 #44](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/44) · [合同来源和摘要](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/61818365ea3dd3a59913f2c783f1be33714cdc8f/.specify/contract-source.json)

## 后端已有执行证据

读取了后端 `34fda08e9a60e7150a3f9172c5ef4cd18f05bc5f` 的推送 CI。Integration Tests 使用 PostgreSQL 18 服务容器和正式 `verify-all`，下表为 G1 日志中逐文件确认通过的用例。证据限于后端套件各自的条件和断言。 [Integration Tests 日志](https://github.com/pyxm1618/xiaoshuyin/actions/runs/46559684334/job/142343969531) · [CI 定义](https://github.com/pyxm1618/xiaoshuyin/blob/34fda08e9a60e7150a3f9172c5ef4cd18f05bc5f/.github/workflows/ci.yml#L110-L185)

| 范围 | CI 实际通过 | 已覆盖 |
| --- | ---: | --- |
| R1 读 `cases-read.test.ts` | 7/7 | 授权家庭为空时返回空集合，完整列表按主案及稳定顺序排列，详情独立返回状态与阶段，未知与跨家庭详情统一为防枚举 `404 CASE_NOT_FOUND`，列表无跨家庭数据。 |
| Case 权限 `cases-authorization.test.ts` | 7/7 | 授权者可读，明确列表拒绝为 `403 CASE_ACCESS_DENIED`，无权详情为 `404 CASE_NOT_FOUND`，无法解析当前家庭时沿家庭合同返回。套件也含创建权限。 |
| 授权故障 `cases-authorization-error-classification.test.ts` | 5/5 | 已知拒绝保留 403/404，真实 PostgreSQL `57014` 经 HTTP 映射为 500，覆盖列表、详情及相邻创建命令。 |
| 读请求副作用 `cases-read-no-audit.test.ts` | 2/2 | 列表及详情读取前后事件与业务审计行数不增加，检查现有表和事件词汇。 |
| FE-002 `fe002-entry-and-recovery.test.ts` | 16/16 | 匿名入口及告知、监护同意管理的限域恢复、撤回、失效及故障分类。入口与一般入口授权处于 `UNAVAILABLE`，正向 AC-17 仍待取证。 |
| FE-004 上游 W1/W2 | 6/6、8/8 | `cases-primary-start.test.ts` 验证普通开始，`initial-problem-statement.test.ts` 验证首份陈述及存储边界。W1 201 创建、200 承接既有主案，W2 绑定合法陈述与原键恢复。相关交付由后端 [#240](https://github.com/pyxm1618/xiaoshuyin/pull/240) 与 [#246](https://github.com/pyxm1618/xiaoshuyin/pull/246) 合入。 |

## 本轮实际执行

北京时间 10:45 至 10:50，从 GitHub 的后端 `34fda08e` 归档启动未改动的 Fastify 应用，以 Bun 1.4.4 提供本机回环 HTTP。PostgreSQL 18.6 和 pgvector 0.8.7 使用本次专用容器和数据库，57 个迁移使用 Node 26.13.0 执行。应用连接为非超级用户且受行级权限约束。合成身份、家庭和测试数据在测量前单独准备。目标试验环境、微信登录和家长端体验仍待各自验收。

| 已执行的情形 | 实际观察 |
| --- | --- |
| 获准管理各自家庭的合成身份 | 两个不同主体的 `GET /me` 与 `GET /families/current` 均为 200，返回各自家庭。主案列表和详情均可核对同一主案、版本、状态与阶段。三个 Case 中恰有一个未结主案，状态为 `OPEN`、阶段为 `INTAKE`。 |
| 授权无主案 | 空家庭返回 `200 {"items":[]}`。只有候选或只有已结案的两套合成家庭均返回 200 且零匹配未结主案。两套变体读前读后 Case、事件、业务审计、消息和场景节点行数相同。 |
| 会话、权限与防枚举 | 无凭证列表为 `401 UNAUTHENTICATED`。同家庭无权成员列表为 `403 CASE_ACCESS_DENIED`。无权详情、跨家庭详情和不存在详情均为 `404 CASE_NOT_FOUND`。无当前家庭为 `404 CURRENT_FAMILY_NOT_FOUND`，家庭歧义为 `409 CURRENT_FAMILY_AMBIGUOUS`。 |
| 读取失败 | 访问无监听的回环端口实际发生连接拒绝，前端请求层返回 `network`，无 HTTP 状态。另在同一专用库运行六个上游测试文件，40/40 通过。数据库故障用例以真实 PostgreSQL `57014` 验证列表与详情返回通用 500，解除故障后恢复 200。该用例经 Fastify 注入执行。 |
| 当前问题理解 | 同案同版本的合成问题理解经真实 HTTP 返回 200，含非空问题文字、来源引用、`PRESENTED` 和 `CURRENT`。同家庭无权成员得到防枚举 404。另一主案仍存在时，当前理解可返回 `200 {current:null}`，且未启动的 Scene 返回 `409 SCENE_NODE_UNREACHABLE`。已读到的 `PRESENTED` 是待家长核对的表述。它的首页呈现用途仍待 R2 批准。 |
| 已有 Scene 和 FE-004 资格 | 单独一套已启用 Scene 的合成主案，Scene 与 A1001 节点均可读到 200。本轮实际观察节点内容为 `UNAVAILABLE`。`GET /service-entry` 仍同时返回 `SERVICE_OPENING_NOT_VERIFIED` 与 `ENTRY_AUTHORIZATION_SCOPE_NOT_APPROVED`。合规恢复返回 `NOT_A_FAMILY_ROSTER`。没有取得正向交接资格。 |

直接回环 HTTP 的三组断言为 17/17、2/2、8/9，合计 27/28。失败的一项是隔离夹具中缺陈述的评估启动应返回 422，实际返回 500。同键复测结果一致，Case 仍为 `INTAKE`、版本未变化，Scene 未创建。独立诊断查到服务层返回 `422 TRACEABLE_PROBLEM_STATEMENT_REQUIRED`，路由错误 schema 无法序列化该错误。

另在隔离夹具中读取同案 W2 首份陈述回执，再提交较晚的普通消息并启动评估。A1001 的读投影含后发普通消息引用，未见首份陈述引用。讨论所需的 W2 与 A1001 同一来源证明仍待 008/012 补齐。上述两项为隔离测试准备或专项预检中的后端调用。 [首份陈述解析](https://github.com/pyxm1618/xiaoshuyin/blob/34fda08e9a60e7150a3f9172c5ef4cd18f05bc5f/packages/domain/src/problem-formulations.ts#L1288-L1311) · [A1001 初始化](https://github.com/pyxm1618/xiaoshuyin/blob/34fda08e9a60e7150a3f9172c5ef4cd18f05bc5f/apps/server/api/src/services/digital-use-assessment.ts#L540-L555) · [422 映射](https://github.com/pyxm1618/xiaoshuyin/blob/34fda08e9a60e7150a3f9172c5ef4cd18f05bc5f/apps/server/api/src/plugins/error-handler.ts#L50-L53) · [评估错误 schema](https://github.com/pyxm1618/xiaoshuyin/blob/34fda08e9a60e7150a3f9172c5ef4cd18f05bc5f/packages/contracts/src/digital-use-assessment-schemas.ts#L260-L315)

前端复用 FE-001 的 `createTransport` 和当前生成合同，通过本机 fetch 适配器接到同一个隔离环境。11/11 组通过，22 次 GET 尝试（其中一次连接拒绝），零次业务写请求。独立复测再次得到 11/11。本次验证覆盖 AC-05 的部分接口结果和 AC-10 的读取前置条件。小程序控件、家长真实操作和正向交接尚待验收。历史 FE-002 T007 环境只获准用于身份与会话验证，现已停用。 [T007 授权](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/30#issuecomment-7267878206) · [T007 结果](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/30#issuecomment-7268599331)

既有粗原型在 Chrome 的 320 和 390 像素视口分别打开。两种宽度均展示首次进入、回访和九种补充状态，无横向溢出、页面错误或 HTTP 请求，记录为合成原型走查。 [静态交互候选](interaction-candidate.html)

## 待回交的最小事实

| 阻断 | 负责人及回交 |
| --- | --- |
| J01（FE-002 G02/G04、AC-17） | FE-002 负责人会同 Owner、合规与运行方，确认获准环境、受众、服务开放及同一会话下的用途授权与最少 Family/Person 事实，并交付一次正向 AC-17 证据。 [FE-002 #30 AC-17](https://github.com/pyxm1618/xiaoshuyin-frontend/blob/8c6fbc8afbecca7c3802a584ebd8a581bbdf39c3/specs/002-fe-first-entry-identity-family/spec.md#L212) |
| J02/R2（U04） | 后端 Case/Scene 负责人会同产品确认当前查看者可读的最少问题语境、最近确认事实/变化、合法下一步或可公开等待原因及各自的版本失效规则。优先复用现有授权读源。只有 Case 阶段或代表节点时，下一步保留未知。 [上游交接](upstream-request.md) |
| J03/W3（U05） | 后端 008/012 评估与 A1001 负责人会同 FE-004，回交 W2 合法陈述与同案版本、目标 Person、当前许可的服务端绑定。用真实数据库和 HTTP 证明 A1001 使用同一来源，补错案、错版本、撤权和未提供陈述的断言，并恢复缺陈述时的结构化 422。FE-004 需要可开始或继续的正式服务端信号并在接收后重查资格。 [FE-004 #34](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/34) · [后端合同交接](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/33#issuecomment-7272497286) |

## 脱敏记录摘要

记录只保留 HTTP 状态、错误码、计数和布尔断言。探针读取使用同一 `createTransport`，其发送入口限定回环、GET 和无 body。后端专项复测使用当前仓库的原始测试文件。

| 本轮记录文件 | SHA-256 |
| --- | --- |
| `wire-evidence.json` | `16946c72a543df34ac1250aab2a04a2d707080832739241346a10bf126e4d0a9` |
| `case-variants-evidence.json` | `41a7dffd0fa50028e02bc5378de23c630f39625d82016f7d629c7c9394cf054c` |
| `scene-and-formulation-evidence.json` | `c35714d965c3fdd17cce048156824399f325ab6984157967e5f4604187779172` |
| `scene-and-formulation-diagnostic.json` | `9c7ae4dc4d0fbea40921562978ebd7a5e25851e0ee1a0134edb99f8db6c91c49` |
| `transport-evidence.json` | `1f6f80125ffcce069503dcdb55d1e785515de76f22f248cdcffa47187d6b4a2c` |
