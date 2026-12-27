# Plan · FE-008 家庭联盟准备

## Upstream Traceability

用已有 [Spec](spec.md) 连接冻结 Step 1–3 和当前正式操作。审核五件承接历史 `b7a4ee048ec47ef81f5825cca1a7a87e39f4b9df`。本地父是已经审核的 FE-003 `8bd9ece4b68edcdda42ee38b6990ae6200857316` 与它实际包含的后端 #411 合同。

## Constitution Check

复用原生小程序组件、FE-001 请求层和受信普通宿主。凭据、家庭、Case 定位只在受控内存交接。每次动作以服务端正当授权、最新版本与适用节点为准。四次独立受权读取是逐次核对。退出、撤权、切案或取消后，已发出、已结算但尚未采用的旧结果均舍弃。

## Scope Contract

复用已运行的五个 preparation 文件；改接 FE-007 `current-scope.ts` 和 `command-key.ts`。独立完成原生组件。FE-009 在共同进展内按相同 locator 和 context 注册 `alliance-preparation`，不增加全局路由，也不依赖 A3002 已保存。A3000 最新自评只在具有当前可信本人回执证明时标识，现有 projection 的无作者 artifact 不能在新会话重建作者。

取整合 `tests/action-feedback/selection.test.mjs` A3000/A3001 双主线场景的调用、节点和回执夹具，落到本 Slice 独立定向入口。对同案、两次自评、新会话无本人作者证明、已结算未采用的旧响应分别断言。

[ALLOW] apps/miniprogram/pages/action-feedback/preparation-content.ts
[ALLOW] apps/miniprogram/pages/action-feedback/preparation-reader.ts
[ALLOW] apps/miniprogram/pages/action-feedback/preparation.json
[ALLOW] apps/miniprogram/pages/action-feedback/preparation.ts
[ALLOW] apps/miniprogram/pages/action-feedback/preparation.wxml
[ALLOW] tests/fe-008/alliance-preparation.test.mjs
[FORBID] apps/miniprogram/app.ts
[FORBID] apps/miniprogram/app.json
[FORBID] apps/miniprogram/transport/
[FORBID] apps/miniprogram/pages/family-entry/
[FORBID] packages/generated/
[FORBID] .github/
[ADMISSION] {"tasks":["T001","T002","T003"],"paths":["apps/miniprogram/pages/action-feedback/preparation-content.ts","apps/miniprogram/pages/action-feedback/preparation-reader.ts","apps/miniprogram/pages/action-feedback/preparation.json","apps/miniprogram/pages/action-feedback/preparation.ts","apps/miniprogram/pages/action-feedback/preparation.wxml","tests/fe-008/alliance-preparation.test.mjs"],"operations":["GET /api/v1/me","GET /api/v1/families/current","GET /api/v1/cases","GET /api/v1/cases/{id}","GET /api/v1/cases/{id}/scene/nodes/{nodeCode}","POST /api/v1/cases/{id}/scene/nodes/{nodeCode}/responses"],"gaps":[]}

## Verification Plan

先用现有 Vitest 原生断言跑定向测试，覆盖注册组件、点击后实发请求、必要版本和回执重读，实际写入和不确定/无权停点都需证明。测试夹具使用合成身份。集成在普通宿主内打开当前案进展并在合成环境完成对应动作，同步验证安全/撤权后清理。最终按实际实施父运行锁定工具链的 `verify-all` 和认证远端治理。

## STOP Conditions

专业帮助和长期自评历史需要正式能力证据。现有六题自评和 A3001 的确认/回读按已发布 Scene 合同可各自完成。本次合成复跑没有目标微信或真实服务开放证据。

按仓库规则将本地冻结交独立 Plan AI 2 和 Audit 1。正式 Owner 开发授权、代码交付和最终合并沿现有流程，按当前头留取相应证据。

## T003 实施切面（不另开接口；不改变 T001/T002）

1. 只用原 getDigitalUseSceneNode GET、原 content.body/provenance 字符串 DTO。上游013把同一产品原件发布在 A3000 专属 `digital-use-a3000-content-v2`：顶层与 provenance.contentVersion 必须同值，authorityDocument 为 Docs/V1产品需求.md，authorityDocumentVersion 为 v3.9，sourceBlob 为 8eb660cd905d8fba4b52fe0f74bbc214b3113117，v2 的 sectionHeading 严格为已独审的共同父章“家庭手机使用联盟”（原权威 blob L2027，包含 L2061 原原则与 L2083 原自评），v1 仍仅认其旧子节“建立家庭手机使用联盟的原则和注意事项”；case/node/可答当前状态、PRODUCT_FROZEN、availability、question:null、missing 均核对。普通 v1 仍按原 T001 行为，不尝试从旧的普通原则正文猜题。若后端决定改DTO、边界/版本/原字节不等，则本版不实施，先回原013与本组独立审修订，不用宽类型/裸请求。没有新 API、生成许可、共用 transport 工作或缓存。
2. preparation-reader.ts 从上述已核 A3000 v2 完整 body 中取受控文字。原1256字节原则/规则与后面逐题区用唯一 `\n\n自我评估提示：\n\n` 分隔。就该版本，以后端已审核的**完整UTF-8正文**为基准作完整性比对（可复用已存在且不改源码的 noticeHash）；源定稿预计3948字节、SHA256 4a7393e8f38c7e23c24d4290c9f10bf106d7b8412c4751ce7063c2e6dfd24075，不是身份或授权凭证。通过后仅按冻结的精确六个编号边界，固定依次绑定 emotionAttention / negotiatedAgreement / trustsAgreement / familyCoordination / parentEmotionFluctuation / keepsPromises，不以关键词、句号、显示排序或可变空行猜切；第三与第六原有段内空行及原标点/字词完整。顶部只保留获准原原则，不把整个 v2 正文再显示一遍；可用排版容器呈现，显示逐段源字节不改动，不 trim/重写/省略任何编号或例子。版本/来源/完整性/界限有误或漏末段则不显示逐题说明，也绝不以未知整段为“原则”回显；对依然合法的原自评不加提示阅读门槛。保留原题、答项、重新评估及回执。
3. preparation.ts + preparation.wxml（与 FE018 既有共属，不替换原UI/样式/可访问性断言）在现行可答题区域提供本题一处可展开/收起的原文，复用普通原生 text 并保留段落/标点。显式展开先清旧文并通过原只读链核实同一当前用户/家/案/Case版/目标人/节点/版本、同一题和本次绑定；在途切题、收起、回看、重新打开、换Session、退出/隐藏、取消或失权，旧响应不得回写。读成功只改变当前提示控件，绝不发自评POST、伪造幂等键/回执、改答案或自动翻题。无法确认授权/来源需隐藏旧文；真实会话失效不作用于新会话，不伪造宽权限；原提交/重新评估/四种回答及未采集、现有旧版正常展示/返回继续保持。
4. 仅 reader/component/WXML 与 tests/fe-008/alliance-preparation.test.mjs 四处可改；原 T001/T002 的六路径 ADMISSION 仍保持完整，T003不使用其它已准入路径或写transport、generated、父宿主、跨团队文件/任何专业源。独立A1先看五件和真正上游明确合同；未接妥上游时只准备隔离夹具；初次/再次进入沿已有可达节点，不伪造物理状态或答卷作为功能前置。
5. 私有真实验用原隔离普通 PG/TCP + 实际注册小程序页/组件、原 WXML及真实请求；当前有权本人已存在A3000，逐项点开六段（与 BE 冻结文本逐字含续段核对），切题、收起，证明无业务写/不改答案。撤权或会话/节点改变时不回显，原自评保存/回读及相邻原生交互仍正确。只测受影响边界，不据此宣称微信真机或生产开放。
