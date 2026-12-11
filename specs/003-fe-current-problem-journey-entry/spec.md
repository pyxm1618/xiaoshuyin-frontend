# FE-003 当前主案、进展与首述交接

**Slice**: FE-003
**Kind**: BUSINESS
**Business Semantics**: CHANGED
**Phase**: Phase 1：Common Core 地基

本轮 Plan AI 1 冻结原 FE-003 的 R1、R2 已发布回访摘要和 J03 的只读交接。家长从正常登录后的家庭首页进入当前问题，自己决定是否继续到同案首述。首述的编辑、提交及收据由 FE-004 持有。 [原分工裁决](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/33#issuecomment-7267608570)

## Scope

- 后端分别核对本人 active Account、成年 Person、当前 Family、当前个案列表及详情。保持唯一主案的准确 id、version、状态、阶段。无当前案、读取未知、需重新进入或已结束按实际事实显示。
- 默认回访读取准确同案的七个顶层字段 `case`、`understanding`、`scene`、`comparison`、`actions`、`safety`、`support`。依发布投影展示获准的阶段、理解状态、可验变化和支持。Safety 优先关闭普通入口，理解、行动资格和支持缺少正式值时保留相应未知或不可用。四个家庭及个案读取按请求独立授权。
- 当普通已核家庭管理者停留于当前 `OPEN/INTAKE` 主案，明确可用动作必须匹配同案和当前版次。默认 `actions: UNKNOWN` 时，在其余已核条件满足时可由本人尝试打开 FE-004 首述，由该组件再次核验当前条件，实际写入由服务端决定。专项只读来源只按其明确获准作用域读取。专项来源、明确阻断、Safety、会话失效、错版、错案、归属未知均不出现普通首述入口。
- 交接只在进程内传实际 Transport、已核会话与最小 `{caseId, version}`。返回时先清理首述组件，再读取原案最新事实。同案仍合法时可回其进展。主案改变、撤权、换家、退出或取消则清屏，由用户在当前首页重新选择。旧结果在请求已返回而尚未采用时也应丢弃。

- 普通 App 的首页、进展和我的沿现有入口屏映射及已核 journey 读取。保留本人、家庭、当前 Case、权限不足、防枚举的不可确定结果和 Safety 的各自状态。授权门槛依据发布服务入口和合规资料，回访仍用默认七字段。
- 进展交接前重读准确 Case 和默认摘要。已获准回到评估时可只读当前 Scene 与活动 Node；若 A2010 需要正式已确认问题理解，则向 FE-004 已实现的读取组件取得 `problem-formulations/current`。读回事实先匹配同案、评估对象、会话和版次。首述、建案与评估写入由 FE-004 组件响应独立手势。

## Non-goals

FE-002 负责会话签发、失效和退出。FE-004 独占首述写与收据，以及另行获准的建案和评估。FE-003 保留只读及合法交接。未批准的等待解释、未披露原首述、后续流程、目标环境与 Step 4 依各自范围。

## Upstream Traceability

[AUTH:V1-PRODUCT] U04
[AUTH:V1-PRODUCT] V1-C01
[AUTH:V1-PRODUCT] V1-C03
[AUTH:V1-PRODUCT] V1-C20
[AUTH:V1-TECHNICAL] Phase 1：Common Core 地基

V1 技术 §28.11 U04、冻结信息架构「首页／进展」、原 #33 `c5a790d7f9de30bf1598d583c8552f330429dd15` 的 FR-01、03、04、05、06、07。 [原规格](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/33)

## Business Semantics Assessment

家长只看到当前受众获准的 Case 与回访事实。当前主案、阶段、允许行为、现有记录和现实结果各使用自己的来源。显示入口与显式交接不产生业务写，首述组件收到范围后仍以自己的服务器核验为准。

## Backend and Contract Dependencies

[CONTRACT] GET /api/v1/service-entry
[CONTRACT] GET /api/v1/compliance/profile
[CONTRACT] GET /api/v1/cases/{id}/scene
[CONTRACT] GET /api/v1/cases/{id}/scene/nodes/{nodeCode}
[CONTRACT] GET /api/v1/cases/{id}/problem-formulations/current
[CONTRACT] GET /api/v1/me
[CONTRACT] GET /api/v1/families/current
[CONTRACT] GET /api/v1/cases
[CONTRACT] GET /api/v1/cases/{id}
[CONTRACT] GET /api/v1/cases/{id}/return-summary

受控前端父 `277b56f2860c32a3c22b9f1c17d8f9c0060720c9`。正式生成源 `3c1c2e90c843ceb27a1139a187fe54d865c17967`，JSON blob `de808c61452e8b5f0c807b41bb95b51b066f76e8`，类型 blob `e500734380aa2f8a3ec2770d01709d652aab9556`。默认摘要调用沿 #379，#407 的可选选人是 FE-004 写入前的界面。五个旧读操作原已核对递归引用与受众。 [正式生成件](https://github.com/pyxm1618/xiaoshuyin/blob/3c1c2e90c843ceb27a1139a187fe54d865c17967/packages/generated/openapi.json) · [回访 #379](https://github.com/pyxm1618/xiaoshuyin/pull/379)

公共技术父为 `362a42de4eda2fc16d920c867b27ad75c0332f04`，生成合同锁定已发布 #414。JSON blob `799f8bf9a63a3556fc2cc3bcf08d76845afb344b`，类型 blob `f35813e7a50fc61d78254dec87754a625f2f36c1`。 [正式生成合同](https://github.com/pyxm1618/xiaoshuyin/blob/af60173aefcf3540dc4f3cf3181c141ac80b74c9/packages/generated/openapi.json)

## Acceptance Scenarios

| 范围 | 实际可观察结果 |
| --- | --- |
| 当前案及回访 | 本人及家庭确认后才读唯一当前主案，详情与摘要反查同案同版。无案、异常、权限不足、歧义、防枚举 404、版本变化分别显露适用状态。七字段只消费获准事实，默认未知与安全优先有效。 |
| 打开首述 | 普通当前已核管理者主动选择且同案仍为 `OPEN/INTAKE`，按动作真实条件调用在内存中的 FE-004 组件。访问、刷新、等待、返回及未获准状态均零写。 |
| 返回与失效 | 在同一会话返回并重读原案，采用仍授权的当前事实。切案、撤权、换家、退出、过期和取消均清屏，旧回包不会恢复内容或动作。 |
| 普通家长入口 | 首页、进展和我的只显示当前本人可知的授权数据与可交接动作。默认摘要给出的暂停、未知和阻断各自保留。可进展时再核同案。打开、重新读和取消全程零业务写。 |
| 从进展回到评估 | 只接收当前授权 Case/目标的 Scene 和活动节点；A2010 依正式已确认的问题理解。出现模糊、错案或失权时撤回待操作内容，保留可重读入口。 |

## Acceptance Evidence

原整合候选已在 DevTools 与合成会话用实际 HTTPS 回环复演普通家庭、当前案、默认回访与本人 W2。当前独立 Slice 须重跑准确候选和后续经独审的 FE-002／004 组合。真实目标微信与正式视觉分别取证。
