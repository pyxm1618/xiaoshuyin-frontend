# Spec — FE-005 当前问题理解与纠正确认

**Slice**: FE-005
**Kind**: BUSINESS
**Business Semantics**: CHANGED
**Phase**: Phase 1 / Phase 2 / Phase 3
**Step 4 Dependency**: REQUIRED
**Status**: Plan AI 1 候选，冻结及实现准入 BLOCKED
**Frontend base**: `61818365ea3dd3a59913f2c783f1be33714cdc8f`
**Backend main checked**: `34fda08e9a60e7150a3f9172c5ef4cd18f05bc5f`
**Interaction candidate**: [离线交互原型](interaction-candidate.html)，所有内容和结果为合成演练。

## Upstream Traceability

[AUTH:PRODUCT] 4. 小树荫解决的是“真实问题”，不是无条件服从家长提出的诉求
[AUTH:ARCHITECTURE] 3.2 事实、陈述和假设必须分开
[AUTH:V1-PRODUCT] 2.2 证据、陈述、事实和假设必须分开
[AUTH:V1-PRODUCT] 2.5 每个 Case 都必须有 Problem Formulation
[AUTH:V1-PRODUCT] U06
[AUTH:V1-PRODUCT] V1-C22
[AUTH:V1-PRODUCT] V1-C24
[AUTH:V1-PRODUCT] V1-C27
[AUTH:V1-PRODUCT] V1-C28
[AUTH:V1-PRODUCT] V1-C32
[AUTH:V1-PRODUCT] V1-C38
[AUTH:V1-PRODUCT] 19A.4 AI 身份与生成合成内容标识
[AUTH:V1-PRODUCT] V1-X05
[AUTH:V1-TECHNICAL] Phase 1：Common Core 地基
[AUTH:V1-TECHNICAL] Phase 2：Digital Use Scene 忠实实现
[AUTH:V1-TECHNICAL] Phase 3：专业知识与 AI
[AUTH:V1-TECHNICAL] 8.2 Formulation / Plan / Contract 不可原地覆盖
[AUTH:V1-TECHNICAL] 12.4 Problem Formulation 与 Intervention Gate
[AUTH:V1-TECHNICAL] 18.4 微信小程序 Chunked Streaming Contract
[AUTH:V1-TECHNICAL] 29.1 Confirm Problem Formulation
[AUTH:V1-TECHNICAL] 29.6 事实更正 / 来源失效
[AUTH:FE-EXPERIENCE] 5.4 视觉聚合绝不等于业务合并
[AUTH:FE-EXPERIENCE] 10.4 四类信息必须区分
[AUTH:FE-EXPERIENCE] 14.3 AI 生成 / 实质改写内容按规则标识
[AUTH:FE-IA] 8.2 Problem Formulation
[AUTH:FE-IA] 18.4 Re-entry
[AUTH:FE-INTERACTION] 3A.5 M2 — Cognitive Convergence Contract
[AUTH:FE-INTERACTION] 3A.7 M7 — Positive Continuity Contract
[AUTH:FE-INTERACTION] 22.1 Problem Formulation
[AUTH:FE-SCREENS] 4.3 Current Chapter

前端 #44 将产品、技术、Step 1–3 的导入来源锁定在后端 `8f65ac7bc2b05d90bc6682af7353fae70d3cba95`。2026-12-01 对照后端 main 的 GitHub 树和前端 `.specify/authority-source.json`，九份导入 Authority 的 blob 均一致。M2 源 blob `3c18b1639ceed5f36535f89dbbf1acf1205ad00b`，文件 SHA-256 `dcad0d4de40cac64af2dc5a88fed79576c657006ec0ef4a8137738c456846acf`。该树的 `Docs/frontend/screens/` 只有冻结 Step 3 屏幕架构，`Docs/frontend/design-system/` 无正式文件。正式 Step 4 已暂缓，恢复时仍须上游批准、冻结、Registry 准入及独立同步。[前端 #44](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/44)

## Business Semantics Assessment

面向获准查看当前主要 Case 的当前 Family 创建管理者，将已有 U06 业务能力交付到「进展」的当前章节及获准进入的既有连续流程中。提交异议、纠正和正式确认属于可观察的业务行为，故按 BUSINESS/CHANGED 追溯；页面选择、网络状态和退出仅负责表达和导航。Assessment/Scene 提供合法入口及上下文，服务端拥有版本、来源真实性、专业和安全判断、发生的变化及确认后是否可进入下一阶段。家长确认一版理解的业务事实与授权、孩子本人意见、安全状态及 Goal 确认继续各自独立。

## Backend and Contract Dependencies

当前生成合同由前端 #44 同步自 `pyxm1618/xiaoshuyin@8f65ac7bc2b05d90bc6682af7353fae70d3cba95`。按 `.specify/contract-source.json`，OpenAPI JSON blob 为 `d2aa9f1ccb4407cddf0a09567206c7d98ad0714b`，SHA-256 为 `c91eeff42b21d56ca19b4a0e649e0f7073cbddf96551db710061aad7f63c3d37`。OpenAPI TypeScript blob 为 `5dbfdad95762c65320e5bcb8a690b95e74cd52e0`，SHA-256 为 `e1f5352995e0666858f00e237767dbd498281da92d52508212ddc4cbd58813da`。两份生成件与本次查验的后端 main blob 一致。#257 引入的生成件漂移已由后端 #262 修复空选项 schema、前端 #42 同步并由 #44 续期。以下四项 U06 operation 及其 33 个组件的闭包与前一基线一致（32 个传递 `$ref` 及安全方案 `bearerAuth`），沿用闭包 SHA-256 `43bde0e95f7b2fb1b2952107e04ce4508e2b91a294f64bf0b5adf237c4c4eda4`。四项均为 CONTRACT-LISTED，FE-005 目标隔离环境的 VERIFIED-IN-TEST 和 APPROVED-FOR-TARGET 仍待取证。[后端 #262](https://github.com/pyxm1618/xiaoshuyin/pull/262) · [前端 #42](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/42) · [前端 #44](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/44)

[CONTRACT] GET /api/v1/cases/{id}/problem-formulations/current
[CONTRACT] POST /api/v1/cases/{id}/problem-formulations/{version}/confirm
[CONTRACT] POST /api/v1/cases/{id}/problem-formulations/{version}/dispute
[CONTRACT] POST /api/v1/cases/{id}/problem-formulations/{version}/corrections

- Phase 1，GET current 返回 `caseVersion` 和可空 `current`。对 current 的 version、生命周期和独立 `reviewState` 分别投影。当前合同无逐项操作资格；普通 Case 权限由服务端针对当前 Family 创建管理者逐次检查，前端不得以角色、已读取或缓存推断写资格。mutation 同时需要合同声明的 Case 版本、请求幂等与目标 formulation version；旧 Case、旧 formulation、上下文变化与 Safety 由服务真实拒绝。
- `corrections` 要求结构化 `changes`，`note` 可选。可提交范围仅限经过授权、合法映射到当前生成合同的明确改动。依据和依赖引用来自已存在且获准使用的真实对象。家长口语纠错、补充与重判可能需要不同的服务端承接，客户端禁止将输入拼接成专业结论、来源引用或授权。
- FE-001 微信请求层已合入。T021 普通 HTTP 和适用请求生命周期证据已通过，T023 已在 iPhone 上验证同一隔离流请求收到首块后真实微信切网，并于前端 #45 合入。FE-002 的 G02／G04 身份会话与权限条件仍是正式旅程的阻断依赖，按准确候选和目标环境核验。[前端 #45](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/45)
- FE-003 保持只读，承接已定 W1、W2、R1 边界。在这条普通旅程中，由 FE-004 独占合法建案、首份陈述和评估的业务入口，一并承接启动与合法分流。W1/W2 生成合同和既定责任已确认。后端 [#97](https://github.com/pyxm1618/xiaoshuyin/pull/97) 的合入仅证明活动中的 INSUFFICIENT HOLD 指向 A1001 时存在窄恢复，不涵盖 W3 合法首份陈述的同源／版本绑定或一般回访。仍须取得 W3 与本线实际依赖的正式证据。[FE-003 交接](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/33) · [FE-004 交接](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/34)
- U05→U06 只有服务端已正式 PRESENT，且当前受众获准，才交接同一 Case 标识与有效会话。FE-005 从权威 current 重读同案、活动受众、实际版本与适用动作；评估答完、A2003、阶段、推断资格或空/过期结果不建立入口。隔离环境仍须实证同案正向路径及空、旧版、撤权等阻断。后端 [Slice 008 Spec](https://github.com/pyxm1618/xiaoshuyin/blob/d9c8e083c0bd4443af1297a48911551756b359f6/specs/008-problem-formulation-core/spec.md) 提供版本和正式异议的规则。

[CONTRACT] GAP: U06 真实生成和 AI run 的流式/current 恢复职责未在生成合同列出。Phase 2 确定性交接和 Phase 3 AI 生成须分别取得目标环境证据，流或回访恢复前不得显示假草案、假流或假恢复。
[CONTRACT] GAP: U06 一句口语更正或补充无法直接表达为现有 `changes`；尚需真实的证据更正/补充入口及其对重新判断和完整新版本的权威承接，或显式缩小为服务已承载的结构化编辑。
[CONTRACT] GAP: evidence 引用和 formulation 层 `reviewState` 可列证；四个直接 operation 没有提供逐条可展示来源正文/确认出处及全部关联对象受影响清单。仅展示当前主体获准读取且传递依赖可验证的投影。环境若无法安全证明分歧双方可见、依据的版本/来源、或相关对象复核范围，完整场景保持阻断。
[CONTRACT] GAP: 现行生成合同将 GET 的 `current: null` 描述为无当前版本。后端 #179 已合入 `ff98983e711cf317c486c10cc388880e38e03984`。授权后的 GET 在没有可用当前版本，或因来源不可访问或依赖的 Consent 无效而无法披露时，均可返回 HTTP 200 和 `current: null`。前端统一给出中性不可显示反馈，不对调用方确认对象存在或原因。细分状态需先获批准并具备正式的 viewer-scoped 信号。 [正式读取](https://github.com/pyxm1618/xiaoshuyin/blob/ff98983e711cf317c486c10cc388880e38e03984/apps/server/api/src/services/problem-formulations.ts#L640-L663) · [响应投影](https://github.com/pyxm1618/xiaoshuyin/blob/ff98983e711cf317c486c10cc388880e38e03984/apps/server/api/src/services/problem-formulations.ts#L399-L419) · [上游请求](upstream-request.md)
[CONTRACT] GAP: 四项 U06 直接 operation 未提供逐段文本来源、生成或实质改写标识及其与获准当前版本的绑定。不能从当前 Scene、AI 服务身份、文本内容或状态推断来源和标识。
[CONTRACT] GAP: 用户侧主动重判、特定 case 的历史版本阅读及已确认后更正所需职责超出四个直接 operation。这里可表达服务已提供的重判条件、复核状态和允许入口，不能因本候选新增产品路径。

## Scope

- **FR-001** 从既有进展 / 连续流程进入，按当前 viewer 和 Case 读取。首层用一句可核对的话讲明本轮先处理什么，连接为何先看这件事、哪些现象支持与哪里尚不确定；不将 M2 做成专门页面、业务模式或强制步骤。
- **FR-002** 让家长能辨认关键因素、获准可见的来源及时间/确认程度、分歧和未知。看法不一致时保留各自归属。家长观察、孩子本人明确获准分享、共同确认和系统候选只在实际存在时分别标示。内容或范围缺失时不猜测、不透露受限内容及其存在。
- **FR-003** 允许阅读为什么继续现有场景、什么解释仍可能成立、哪些新信息需要重判，以及什么情形需要重新考虑适用的服务范围。展示来源和现有事实，不自动发起重判或选择 Scene。
- **FR-004** 能从有权纠正的内容抵达该内容的纠错入口，并有补充入口。待权威承接的形态允许描述改动前后；提交成功后重新读当前，明确新旧版关系、新版依据与待确认事实。旧版保留可追溯；是否能浏览历史服从服务端授权和合同。
- **FR-005** 单独提供明确不同意和暂不确认。不同意按当前版真实提交，可有理由，结果按服务端返回且不自动进入重新评估。暂不确认与离开不调用写入、不记作异议，跨退出重读保留服务事实。
- **FR-006** 正式确认必须先看获准的当前版，再由获准家长明确提交该版。失效、待复核、受限、网络结果未知或旧视图不可继续作为确认依据。只有服务端确认结果才能显示已确认；下一步由已有旅程事实呈现。
- **FR-007** 提交结果未知、版本冲突、成功更正及重新进入均重读权威当前版；未成功重读期间禁止写入。不把同一次结果未知变成重复命令或未经选择的新版本确认。退出、撤权或切换受众时撤下旧内容和操作，销毁当前编辑草稿与返回上下文，取消或忽略旧结果。
- **FR-008** 复核状态独立于历来是否确认。呈现由服务告知的受影响对象、状态及可行下一步；有受影响建议时不可把它作为仍适用的执行依据。未获准或未核实的关联详情不展示。普通旅程遇到已有 Safety Priority 事实时按冻结准则让位。
- **FR-009** 按 V1-C38、§19A.4 与冻结体验 §14.3 呈现获准文本的来源。只有能验证该文本绑定当前 Case、当前可见版本、实际生成或实质改写来源及适用标识规则，才并列展示对应文本和真实标识。明确为确定性材料或固定界面文案时按实际来源呈现。来源、版本或所需标识缺失时仅省略有问题的内容，继续呈现独立核实的当前事实及其获准操作。需确认的核心理解未展示时，不能提交该版确认。不能将确定性内容标为 AI、冒充真人，或用全页提示补足逐项标识。与 FE-003 候选 AC-12 的降级语义一致。

## Clarifications

- 暂不确认只表达从容退出。它与正式不同意、失效、再次评估和撤销已确认使用不同的权威事实。
- 用户说「这段话说错了」时先定位来源与原话。原型逐字回显编辑内容作为本次草稿，另有独立入口可演练一份预设修正版。离开、取消、编辑上下文变化或完成演练清理该草稿。现有合同只列出结构化改动。待 Owner 决定承接方式：上游批准可接受用户原话和补充内容的真实流程，或明确冻结可由现有合同合法承载的结构化范围，并标记其余路径阻断。
- 故障恢复只保证重读和暂停写入。若读取未显示足以判定某次命令结果的版本和响应事实，只可说仍未知。只有可归因的真实结果才能使用「你已提交」等表述。
- 出现已确认后的证据更正、受众改变或关联对象复核时，原型的固定复核结果仅用于阅读和隐藏写入的验收。实际可见来源、跨对象状态及重判/返回入口待上游证明，具体组件、布局和动效待 Step 4 冻结。

## Non-goals

实现 Assessment 或 Scene、AI 生成与恢复、Goal/Plan 写入、权限或 Safety 判定、客户端改写用户原始陈述、跨对象依赖计算和历史版本读取。待上游补齐的职责走独立批准、来源同步与影响收敛。此候选网页不进入小程序应用构建，也不作为正式可用性、视觉或真机证据。

## Acceptance Scenarios

| ID | 给定与操作 | 用户可观察结果 |
| --- | --- | --- |
| AC-01 / FR-001–003 | 打开一份有两条相冲突来源的获准理解，先读首层，再展开其他解释和重判条件 | 家长可从内容指出当前先看收手机时的沟通、为什么先看、哪两条说法分歧、什么仍未知及哪种新信息需重判；孩子陈述、家长观察和专业判断归属分明 |
| AC-02 / FR-004、007 | 在家长的一条观察行点击「这段话说错了」，按合法承接方式提交 | 原话明确，空内容可修正。成功更正后重读到新版本并能指出具体变化，旧版没有原地覆盖，新版未替用户确认 |
| AC-03 / FR-004、005 | 补充新情况、另一次明确不同意、另一次点暂不确认并回来 | 补充分辨其来源，异议不自动重判，暂不确认没有写入。回访以再次读取的实际版本、响应和可用动作继续 |
| AC-04 / FR-006、007 | 确认过程中另一设备更正家长观察的晚睡频次，或服务端出现其他合法版本变化／并发提交 | 先提示旧操作未应用并重读当前，明确显示改后的来源陈述、变化和新版理解，继续保留未知。新版须重新阅读和明确提交；无重复事实 |
| AC-05 / FR-006、007 | 提交回复中断，分别覆盖结果可核实、仍未知、同账号可能在另一设备完成确认和重读失败 | 未取得权威结果时不显示本次成功或继续提交。重读可呈现真实当前状态；若缺少本次因果证据，保持其结果与设备未知。账号同版已确认的并发样例仅用于该版本的合法明确确认路径；纠正、补充和异议超时只按其自身可证实的结果呈现。失败可离开和再次重读；快速退出再进入不受旧读取阻塞，迟到结果不得刷新当前视图 |
| AC-06 / FR-006 | 老版本经明确确认后重新进入；在其他场景只离开或关闭 | 只有真实成功时显示「已确认」。页面提供退出，下一阶段由服务决定；主动离开不触发确认 |
| AC-07 / FR-002、008 | 上游证据变化后分别给出明确获准的待复核关联项、无获准关联条目及不受影响的条目；再更换或撤回 viewer 授权 | 旧确认与待复核并存且不可用作当前依据，按真实状态呈现明确返回的待复核关联项。无相应获准条目时不呈现关联部分，无关对象不受牵连。随后撤下旧内容及操作并清除草稿、返回指针与待发状态，范围外无特定内容或存在性提示 |
| AC-08 / FR-007、008 | 当前不可取、无当前理解、权限不足或普通处理被 Safety 暂停 | 重读失败与 Safety 各按真实结果反馈。统一不可显示反馈承接 current:null 和不可披露，不向用户推断形成状态或受限对象存在；适用支持以服务端已给内容为准 |
| AC-09 / FR-001–009 | 在隔离环境用合成家庭数据通过 Common Core 正式 PRESENT 并获准进入；分别验证答完／A2003、空或过期、会话撤权与适用的 AI 生成／恢复中断 | 正向同案重读可追溯当前受众、实际版本和适用动作；负向分支不产生 U06 阅读入口。记录可证实的服务端生成与恢复结果；缺能力显示实际阻断 |
| AC-10 / FR-009 | 分别重读同案同版、获准且有必要标识的 AI 内容，确定性材料，以及来源、版本或必要标识缺失的内容 | 合格 AI 文本旁有对应真实标识，确定性材料按实际来源展示；未能核实的内容单独省略，仍可阅读独立的观察和分歧。核心理解未显示时无正式确认入口。阶段变化、等待或重复重读不沿用旧版标识 |

## Acceptance Evidence

候选只用浏览器演练固定数据，检查 AC-01–08、AC-10 中可表达的场景与文案；未进行真实家长体验、真实授权、后端部署/流恢复、微信与 Step 4 保真。正式规划须逐项设计 Engineering Correctness、Business / Contract Correctness、Experience Correctness 和独立 Experience Quality Gate，以准确候选和获准 Step 4 设计留证，真机覆盖交接、版本冲突及前后台切网重读。验收不能单靠打开页面或显示操作。M2 要求使用者能复述「先处理什么、为何、哪里不确定、怎么纠正」。未验证 Gate 保持阻断。

局部 Step 4 的审阅范围为既有进展及连续流程中的 M2 首读、来源和分歧、AI 内容标识及省略、纠正／补充／异议／暂不确认、精确版本确认、重入与复核。覆盖撤权、旧版冲突、超时未知、安全优先和空结果。交付一份覆盖本次范围的正式批准记录与上游路径、selector、源 commit／blob／SHA-256。以状态矩阵把对应画面或连贯动作稿映射到验收准则。明确已批准的业务范围、可见动作和仍延期的合同能力；前端按来源独立同步，再以准确候选提供截图或录屏、实际微信设备／环境、权威业务结果与 Gate 结论。合成原型用于范围、状态和文案审阅。

正式设计暂缓，FE-005 正式实现仍待冻结规划、独立 Audit 1、路径归属和 Owner 准入。获准的隔离部署、同案正式 PRESENT 和有效会话具备后，T015 的 HTTP 部分可在正式界面前独立执行。该轮仅验证四个真实接口的当前读取、结构化更正、异议、精确版本确认和旧版拒绝。结果仅覆盖实际运行的接口与样本，T015 的完整验收、正式旅程、体验和真机证据仍待核验。
