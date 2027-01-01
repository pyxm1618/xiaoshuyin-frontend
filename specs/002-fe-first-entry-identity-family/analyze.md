# Analyze · FE-002 普通登录与当前家庭

- 原 #30 `8c6fbc8afbecca7c3802a584ebd8a581bbdf39c3`，Spec blob `56d2944d15e0b234302a83d16f1f83b46d5492c8`。保留原 G02 公众服务开放、G04 儿童资料受众及完整 T007 的范围。本组以实际已获准主体及现行已发布操作验证普通技术路径。 [原规格](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/30)
- 原 T007 已在更早批准的 `62f74170` 隔离环境证实两次真实新票、同 Account/Person 复用及真机本人会话。原批准限定原测试者、设备与合成资料，保留其准确用途，不扩至当前目标或受邀行为。 [原批准](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/30#issuecomment-7267878206)
- 本地整合 `41faf11` 的 `tests/family-entry/lifecycle.test.mjs` 已复跑真实注册页、一次普通换票与退出、同进程宿主重入、拒绝无标签限权来源。邻近四套测试 29/29、独立 14 套件 168 项和原生回环各有记录。当前新候选仍须在冻结范围重验。整合树的普通入口首次发行由目标 App 宿主提供。
- 规格已由本轮 Plan AI 1 按 `f6500cc` 真实合同父冻结。两项任务待验。同步基线、共享根路径和五条操作交独立 Audit 1，正式开发授权、真机与环境按实际时点。
- 普通宿主、建家和生命周期已有工作。本轮截止 `53d76f2a3cb0bc5acb9a6b737d19325f45de0af7`，Mode A 实作从本地既有 `8238081` 沿用。依据 V1 产品 U02/U03、V1-C39、前端信息架构 Pre-Case 和发布的监护同意 Mode A。实际验收沿三份新增登记的既有根测试。目标微信会话与正式公开服务按各自证据验收。
- 已核后继 `2d8214a` 只改普通家庭页 TS/WXML 和既有生命周期测试。T005 接收同一获准会话建成家庭后直接进「我的」新增孩子，或留在首页开始问题；保留同家读回与退出约束。

### 2026-12-11 集中交付路径补录

保留既有工程探针，仅允许原交付候选的家长入口事件和按钮接线；不改探针行为。

### 2026-12-27 U19 原 FE002 家庭宿主最薄接缝（独立 A1 前）
真实 integration/dot-v1 当前 4a355834a2335637bca51510948da641ed29914f/tree81e41e9090b9565644e0ff9f3c37f18ed18ecc96，正式旧pin6aee1a938cde794a29f2da99aae928113524e94b。原用户批准由root和掌门传达本窄普通家庭U19恢复功能，FE016 T103实际原五件及旧真断点从 libfile_3324e55b22348191beb928a03c1075fe SHA2793292cf50d2fd1d5bd27f3169d8894f66dd2de3138e79105db76896caf60fd 实际另取，六清单SHA同，原真实Git 6f3b1aabe137488d90d322958c67ad98690d2304/tree4b4b4875ca8d3f4eb53cfc5d4a063d10c70c2383/sole4a355。其测试旧现象 ordinary PG18.6/vector0.8.7 app nonsuper/NOBYPASSRLS/TCP；真实同一普通家长的获准转介原记录可见，服务端logout后本地时间尚未到期，当前刷新2次真实401、原条已隐藏，但是宿主仍无原重登录手势，普通登录次数1、转介写0。此1/1是真缺口，不重复旧联调。不扩真实支持/临床授权。

原代码权源 V1产品 U19与V1-C20、Phase 1 Common Core、原U19发布合同 GET return-summary/GET referrals及已有明确决定的原路径由 FE016 保持。前端 :98既有FamilyReviewComponent interface, :783原只三参configure；:620+真实render每代 ++viewSequence，:1269页面隐藏也++，:532–541既有 expireClosureSession 只有精确current context/runtime entry与真实host持有项一致才撤旧并恢复已批准普通登录，原restricted/无准入不产生许可。原普通家庭 host 及 lifecycle 测试实际注册为 FE002（分别兼其他旧owner及视觉），FE016明确禁止跨写 host、共享/生成。故无需新owner、无新临床或外部权利，FE002只这两路径、T107新任务绑原admission group；不重构/加入其他回调。原 U03 c2d7c4私有独立成品已保全，在 /family-entry/index.ts 仅 mine child-profile 回调 hunk，与此详情转介hunk互不重合；共同 owner lifecycle 只是各自独立追加块，不删、不改 U03 审过的内容。正式实际新父若两计划都需，则以真实前一已接受父等价核签、保护原唯一写窗口，不把未来父/私有源当正式。此阶段只有5规划，不自己签 audit1，不写产品。

### 2026-12-27 · U03 冷态本人观察称呼（私有规划待本 FE A1）
实际 FE b204d99fb995a3e6355662968408631e3238aa43/tree9112138f78e1daa2159bce67117a486ee4436230（正式 integration/dot-v1）；实际旧 pin BE efa8b919bace1b7b29ad84076d561218b0b19ed8。Owner 本轮明确范围见 spec；原技术 V1 产品 U03、V1-C39 与原 Phase 1 Common Core；原 BE 001 spec 64–68 的一般名册延期不改变，只批准本人原来源这个窄用途。实读 BE R2 四工件 + 独立A1真实包并逐项校验：
- spec 6ac925c2be5cf95c29ba7f7d6c1abdf342ecc6c71718d7c23248643b07540806
- plan f6f751121599a460c35d2f016d318e59870ebc87a5e2a74fc0e2bb24505fa8ef
- checklist 60a0ffa02ecf31d214860cc47d596c334f2b4951422ee9a4c561a0bb96e4e38f
- tasks 439c488ad88af54b3d8d15cf9d4755e27b14e6b678606782e76c2669e754250a
实际私有冻结 libfile_1cfe70b081b08191861b932ac0902ca2 / SHA4df849e84c8ee5b390e5fbdbeb4bd0716c6655b130a5f96b87f1716a77212520，独立A1 libfile_c24479e1cb948191a6ebfda936b68c69 / SHA f3cba4334a111c97bc2a07d9a84022d5c6245413d61a41878226301fcb7c3def；本阶段不是正式发布，此 FE A1 尚未签。真实祖先 BE 6b809a76127e654f7ba21cb7c04f135f661f058c。

原真实1/1旧断点 libfile_dd887075efec8191bcbde42eed049a5a / SHA d3a03805c0648bf0e90b49a1491537e8fd90400ffe202d36141acab247ddda41，从当时准确 FE b204/tree9112、实际 BE efa8/tree8a10016（到6b809的19净项为U09非此成员功能）用真正 PG18.6/vector0.8.7普通NOBYPASSRLS及真实TCP，原组件暖态201建档/原PATCH200本人补名；真logout204旧401，新冷进程只合成code/loopback，同会话人/家/管理者/2人均真，原名仍在，UI只有新建、无旧称呼和编辑目标、零业务写。青少年原两个guardian/consent绑定为null，只证明不能推监护，不说明适用14–17门无法成立；实际R2/A1确认以该年龄本身的既有处理门收窄、非UNDER14规则。旧PATCH依据 source category 整组替换且返回广 MemberResponse，因此不是冷态安全修改路径；仅原R6强CAS新分支可用。

原 child-profile/observe-name.ts 真实原singleton方案及其同屏生命周期不改，恢复以独立新状态；六精确现有路径全属FE002（index.ts/index.wxml视觉共属018，family-entry/index.ts 与多业务slice共属但仅同位原 expiry 接线）。所有旧业务准入、旧任务签及原视觉来源保留，根治理要求 group paths 不能重叠，因此仅为了共同宿主与原组件的真实任务，合并原两组并保留完整旧集合；新 T006 的实际本轮净改必须严格限列的六条。没有新增owner、没有改 audit1/共享规则、没有假定实际新合约或生成件已授权。当前五件用明确 local GAP 阻止实施于旧正式pin；独立审批本私有规划后仅可使用实际新BE源与经审shared私有组合继续，须对实际私有父与解除GAP等价审签。真正正式前由原独立签者对当前正式新父、真实发布GET与条件PATCH、实际 shared 类型/运行验收、等价GAP解除后五件重新签。不得在旧pin提交未实现的接口合同/运行，不借此次重做原已交付真机/发行、U09、其他成员、专业或生产路径。

2026-12-27 当前限定私有组合重绑：真实共享经独立A2 PASS 的 60c6bc4b4014a2bd8a5da452cafd2a19c9f8007a / tree0c8482ffe81fbb75c6189fe308dc93c4e8fcf511，源包 libfile_8c15fbae13508191ac7775baf670bff2 SHA a8075b5e020a1fa79ae028fde97700a01f1bcbe39484828f053dbdfac26cb52c；已实际恢复，精确私有 pin 7b54ca365e3ef6d11302cc885307aec26f566e3e 双生成 JSON aaaa7c0121b9af4ad0150ad2e9df4927f8659278、d.ts49fc3187e760f9b23b98de6c234bafa61ebc2282（不称正式生效）。新真实共享契约要求条件 PATCH 的第四个本地参数 {ownObservedMemberName:true}，不能放入第三参 options/HTTP、不能使用三参暖态/裸写或以断言绕类型。真实词义、显示、六路径和本次证据要求一字不改变。上述旧pin的GAP在此真实私有父仅因实际contract存在已替换为同一GET/ADMISSION项，正式发布仍待真实两端合后受理及再签；后端具体实际运行证据按最新同源精确HEAD核验后绑定，不把c870旧代码称为新同源。独立签者核此最薄等价变化后才实施。

2026-12-27 新的私有组合 (unsigned rebind for later actual-parent review): FE b7530c7b0c7db5fed356eafdba7b724c16b3af67/treec337c5a42b6990fb9e2964abcd7f0db6d2e18450 is accepted after #195 own 52099574814; the audited independent shared overlay b9bc7932757a18c91a42f819402872c08ba129dc/treea598328e4baeb7e07cb216574fbe794c00c8d842 sole b753 (libfile_b09170b539e8819191d4dd996b2c52aa, SHA051918ac085fd0d497f0bebfde1b861e4b0f773e56364195fff1741643d45ac3; independent A2 libfile_4d9f27eb087c8191bb0a5858e341d14e) is bound to private BE e3d63a2d4705271173364c8cff0670c473687638/tree0e6282c5bbce7fb83a56a5845c0a06316e730f04, generated JSON a877cbb7eb619558d59390808c0294623d3b6823 and d.ts91e1fc368bab713d9a861e49642aa9f4684626b9. Only the previous U03 exact six-product-path candidate is equivalently combined with accepted U19 T107; the T107 completion mark, every prior obligation and original audit record remain unchanged; original U03 T006 is not marked complete here. Shared local ownObservedMemberName:true discriminator, strict original CAS/no-store, authority and all six exact paths are unchanged. Host lifecycle tests preserve both prior appended blocks without editing either. No new authority, broader write or additional source; no private source is represented as official. This unsigned combination is evidence only. Real current accepted post-S parent and independently re-signed actual five-artifact planDigest are still required before official implementation acceptance, with changed-file and actual parent review, binding and formal CI.


## 四 Slice／五任务共同私有采用预检（未签）

实际已受理 FE b7530c7b0c7db5fed356eafdba7b724c16b3af67/tree c337c5a42b6990fb9e2964abcd7f0db6d2e18450（#195 own52099574814 六项真绿）；本机共同私有父为独审真实 FE001 9209d39976b13abdb5ede4e02d4cffa03f197c84/tree caf76150381bba9c77dc91f54a1d9c44be5fcda9，与 BE 私有3ff5bd00095e0f09e43c02851b364991a1dc24c9两生成 9d7b7252/18e8d8f9 原字节一致；均非正式当前pin。原 50947c77 五工件和89890aed 六产品原字节独立 A2 通过 libfile_e55f44eea9288191b5721aaee9d984f9（新正式父仍需重签）；U19 T107 保持已完成，原合法本人命名只读取和确切写；不扩大成员资料。现依共享9209d实际新合同（新增待确认操作不影响002语义）机械组合。
正式准备仍须实际BE新源合后六绿、唯一FE001 S正式受理、真实当前父的原各owner独立A1/五规范签发、纯P正式受理。仅机械预检，不标任务完成、不更新正式pin、旧audit1原样保留，不提前伪签或写正式绑定。


## 实际 #196 同源正式父重绑（新增本次事实，待独立签）

实际 GitHub FE integration/dot-v1 569f106cad942dff56df1bfc3092f86af42579dc/tree ff78862976012678ae8cdc5a4806ab01ea631024，#196 普通合并 ordered[b7530c7b0c7db5fed356eafdba7b724c16b3af67,60e60f2e1a8d4e29c330dc771b65832db348bfe3]，自身实际 push 52122928056 attempt1，App15368 六检查均 SUCCESS，Main 7ecd8c725b4b8d50ab09e8225343107567d91828 未改。真实 BE 现势 b5a21d669208e7367303701595fbdfc0ad91a6cd/tree e026e3c0651b26235877ca92e68b6425726540df，正式#510同审完整树，own CI 52117122292 + Spec 52117122318 均 SUCCESS、双G1/Full Integration 真绿。FE #196实际两生成 JSON9d7b7252e87989b034d2935d8d091021babde36c/d.ts18e8d8f9c64c630397cca37b49874576bd34f1ff 与原受审私有9209d精确相等，整树相较9209d仅正式 .specify/contract-source.json 与 .specify/sync-impact.json 两记录不同，原既属源码、治理、测试、原Docs、任务、归属、共享实现无变化。本次复用原四feature五task 21 原审产品字节及原共同规划，原全部已完成项与旧审记录保留；未发布/未替签，实际 P 应独立 A1 绑定当前真实父及五份规范，后正式六门禁与合后六绿，方采用原产品与此真实产品父的新绑定/A2。上方此前历史时间的私有或未受理状态由此真实受理事实更新，不冒签、不重做已验PG、无生产/真机。

## M1 / T108 · 当前源、范围及证据边界

实际源 members.ts 的两个合同读取分支：created 依 creationRef 排序/游标，默认已记观察依 personId 排序/游标，二者紧靠同一 operation；建立授权及原创建资格完全由服务端裁定。现 observe-name.ts 原 readOwnObservedNames / 条件修改仅接受原 AVAILABLE、valueId、ppv 强条件及 204；本任务不能把 creationRef 塞进 valueId 或从返回昵称猜目标。原 child-profile 页面是既有可达入口，TS/WXML 要同步选、取消、不可辨/未知提示和离开清理；原 204 不含姓名，缺少独立真实同人回查不能声称验证成功。家长能看见的日期/时间精度才是区分标准；未展示的毫秒及内部键不是辨认材料。副作用须查本人目标之外另一原记录、家庭/案/同意数量与原值，避免“页面看似成功”冒充可验状态。

U03 是业务行为变化，保现 V1-C20/V1-C39、U01/U02 条件与 Phase 1：Common Core 地基；非建档资格扩张、不是 U19、没有第二种家庭/案件身份。现有历史 T007（旧真机）/T008（G02/G04）不复用；T108 实际父未占。原 T006/T107 等完成行及证明不重排、不翻框；只加入原 ordinary 组，与 T003 互斥。既有源、ownership 与两个 registration/verification 操作均已真实存在，四路径限额，不创建新目录/审批或远端数据。M1 的同案由后续实际宿主与 PG 证据承担，家庭 API 不接受虚构 caseId；历史旧权限不构成真实家庭开放、临床判断或新真机通过。
