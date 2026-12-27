# FE-008 家庭联盟准备

**Slice**: FE-008
**Kind**: BUSINESS
**Business Semantics**: CHANGED
**Phase**: 2
**Status**: Plan AI 1 本地冻结，待独立 Audit 1
**沿用原工件**: `b7a4ee048ec47ef81f5825cca1a7a87e39f4b9df`

## Scope

- 家长主动打开 A3000 或 A3001。展示正式可达且有 provenance/可用正文的当次节点。A3000 六道家长自评沿用冻结题义，明确保存或获允再评，读取当前会话本次保存找到的准确本人回执。未采集、未知、不愿答保持各自含义。
- A3001 展示获准的沟通准备，家长明确确认看过后提交，回读节点版本。A3001 与 A3002 可以依正式节点各自可达。FE-009 持有 A3002 目录、选择及后续页，FE-008 交给同一个进展父容器。
- 同一次保存重新核当前本人、家庭、本案版、目标人、Scene 包和节点版。撤权、Safety、退出或切案时撤下旧结果。重复或网络未知时维持原尝试，实际回执读回来后才显示记录完成。

## Non-goals

- 专业帮助、正式评分或自动临床判断、其他家人的回答、历史作者的跨会话推断、现实沟通产生的效果、通知送达不在本轮。无正式披露时保留相应未知停点。A4001 手机约定和 A3002 选目标交各自子件。

## Upstream Traceability

[AUTH:V1-PRODUCT] U10
[AUTH:V1-PRODUCT] A3000
[AUTH:V1-PRODUCT] A3001
[AUTH:V1-PRODUCT] A3002
[AUTH:V1-PRODUCT] V1-D10
[AUTH:V1-PRODUCT] V1-D31
[AUTH:V1-TECHNICAL] Phase 2：Digital Use Scene 忠实实现
[AUTH:FE-IA] Dual-stream Structure
[AUTH:FE-IA] Case-level Journey 与 Stream Position 分离
[AUTH:FE-INTERACTION] M7 — Positive Continuity Contract

## Business Semantics Assessment

家长自己的自评反映其观察。可能出现不清楚、未填写或拒绝。A3001 的完成只记录看过准备并愿意继续。家长现实上是否行动、孩子是否同意以及专业门槛均由各自事实支撑。并行 Scene 各自推进，客户端不补前置规则。

## Backend and Contract Dependencies

[后端 #411 已发布生成合同](https://github.com/pyxm1618/xiaoshuyin/blob/5eb7c00eacd5a48bea148bab38d31c4025956317/packages/generated/openapi.json) 的生成 JSON 与类型由独立受控同步导入。正常入口使用 FE-002 普通会话和 FE-003 当前案进展、已有 FE-001 Transport。

[CONTRACT] GET /api/v1/me
[CONTRACT] GET /api/v1/families/current
[CONTRACT] GET /api/v1/cases
[CONTRACT] GET /api/v1/cases/{id}
[CONTRACT] GET /api/v1/cases/{id}/scene/nodes/{nodeCode}
[CONTRACT] POST /api/v1/cases/{id}/scene/nodes/{nodeCode}/responses

Slice 13 节点 GET 的正式 product-frozen 内容及节点 POST 已可消费。六题取冻结的《V1产品需求》「用户自我评估（家庭联盟）」和当前正式提交类型，不从旧 artifact 推断当前题目。实际可见性及目标范围由当前证据决定。

## Acceptance Scenarios

| 场景 | 家长操作 | 可核验结果 |
| --- | --- | --- |
| AC01–AC04 | 家长打开 A3000 或 A3001，分别保存自评或确认准备 | 两种结果准确读回，A3002 可各自按发布可达而进入。 |
| AC05–AC12 | 同案再次自评，旧会话撤回或切换目标人、Case | 旧记录仍源于准确本人和节点证据。无披露、无权和未知保持停点。 |

## Acceptance Evidence

以本地审阅父 `8bd9ece4b68edcdda42ee38b6990ae6200857316` 的真实普通宿主，以及整合源码 `d08da4c44632421ed11db295093bd09921d463bd` 为技术续接。原十二月工件与隔离证据仍可由 `b7a4ee048ec47ef81f5825cca1a7a87e39f4b9df` 读取。当前候选在真实注册小程序组件上重跑冻结的定向测试和标准项目门。获准非生产部署与真机取证按实际许可和范围记录。

## T003：原六项自评逐项查看咨询师原提示（独立增量）

已获准的家长在本案「共同进展→家庭联盟→家庭联盟原则与家长自评」的当前题点“查看本题提示”，可读这**一题**对应的已发布原说明；收起或切题后返回原答题位置。提示非必读，不预选答案、不计分、不保存、不归因为阅读完成或承诺。第3题的第二段、第6题的两个例子及末段“注意”都是同一题的一部分；按源逐字及分段显示，不展开 Markdown/HTML，不补建议、不改用词。顶部原原则及规则保留。

以 V1-D10/A3000 和 v3.9 产品需求 L2140–2160 为准；“浮窗形式？？”不是指定实现，不挡答题/导航/回看。不是新专业知识、诊疗意见或对用户的评估。六题的答案数据、本人回执、A3001–A3002、原始 POST 与旧读合同不改变。只认获准节点返回的已发布提示，不复制原文为前端兜底或从原则正文猜配。
