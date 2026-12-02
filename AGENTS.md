# 小树荫前端工程规则

本仓库为 `pyxm1618/xiaoshuyin-frontend`。执行仓库写命令前确认工作目录和 origin。后端主仓 `pyxm1618/xiaoshuyin` 只允许通过 GitHub 读取正式来源；禁止后端工作区、分支、PR、规则、CI、部署及生产数据写入。

## Authority

必读 `Docs/总产品需求.md`、`Docs/总体技术架构.md`、`Docs/V1产品需求.md`、`Docs/V1技术设计.md` 及 `Docs/frontend/README.md` 所列冻结 Step 1–3。再读 `Docs/frontend/engineering/`、本宪法和适用冻结 Spec。产品、技术、领域、API、批准体验由后端主仓拥有。前端拥有工程设计、开发验收、实现和测试治理。Spec 是可追溯实现合同。

上游变更走独立同步 PR，必须绑定真实 Source Commit、blob、内容 hash 和影响；Step 4 须先在上游批准冻结。业务开发禁止顺手改 Authority 和治理。解析依赖只用真实生成合同；若 Zod / Fastify / OpenAPI 未承载某能力，登记 Contract Gap。客户端禁止实现领域状态机、Scene Routing、业务资格、安全、授权、专业判断、伪造 Consent、事件或 API。

### 专业素材的使用与审核

项目 Owner 已确认，其提供给小树荫的 Word 原稿及其他原始专业素材均由具备专业资质的咨询师撰写。规划、开发和审核直接按原意采用。《V1产品需求》裁定 V1 产品行为，《总产品需求》约束长期方向及版本边界。

- 先查原稿，复用能定位到文件和相关段落、题号、表格或图的出处。同一条专业原则可以支持多个情形和等义表述。不得以原稿缺少作者信息或认证标记为由质疑其专业性，不向 Owner 追问咨询师姓名、机构或证照。发现具体病句或逻辑矛盾时，指出原文位置及影响，保留原文供勘正。
- 只有当前已批准的需求或验收必须作出一项专业判断，而原稿和适用的已定规则都无法支持时，才在现有任务中写明缺哪一项、查过哪里、影响哪一步。未单列例子、未要求的分支、未来设想均不单独列缺口。只暂缓依赖该意见的输出或验收，其余工作按已有准入继续。
- AI 可以忠实转录、排版、建立检索索引和实现已定流程。AI 不得自行补写原稿和适用的已定规则未支持的专业判断，包括建议、题目、评分、阈值或正式评测答案。原稿只写了“有”的处理时，不能据此反推“没有”时该怎么做。引用外部文章、模型输出、测试夹具、下游规格或代码，均不能替代上述依据。原稿中标为模型生成的示例只按示例使用。
- V1 要求某个版本的专业发布、某一用途的法律适用决定或当事人授权时，由对应工作线复用涵盖该范围的现行记录。缺哪一项就报告该版本、用途和所缺记录。发布、法务、授权或技术接入问题不得登记成专业素材缺口。

## 工程自主决策与上游交接

前端对本仓库的工程设计、开发与验收规范、实现与测试治理拥有自主决策权。在不改变产品语义、冻结体验、生成合同、安全与合规规则的前提下，工程决策可在同一受控 PR 内完成：Owner 明示的批准依据（`.specify/engineering-authority-approval.json`）、工程 Authority 文本、影响评估、直接相关规划修订及续期 Audit 1 共同交付，并保留真实批准与独立 Audit 2。批准记录必须绑定旧/新内容的准确哈希；批准无文档变更时仍独占 PR。

需要修改后端拥有的产品需求、总体/技术架构、冻结体验或 API 合同时，Developer AI 必须停在最小安全点，向 Owner 提交“上游变更请求”，至少说明：所需变更、原因与证据、受影响 Authority 选择器或合同 operation、当前暂缓或阻断范围、建议方案与待决决策。只有 Owner 促成上游权威文档或合同变更，并完成独立同步与影响收敛后，前端才可继续。禁止直接修改上游 Authority、静默同步、用旧合同准入或绕过同步影响评估。

Freshness 依赖判断仅覆盖仓库 Spec 已声明的 imported Authority 文件与合同 operation 及其传递组件闭包，不构成 Slice 级或条款级影响隔离；无法解析或无法证明相关性时按阻断处理。工程 Authority 变更按 [集成规范的审批流程](Docs/frontend/engineering/前后端合同与集成规范.md#authority-变更准入) 执行。上游待办与受阻范围见 [规格索引](specs/README.md#上游依赖与开发阻断)。

## 交付与 STOP

遵循 [四 AI 流程](Docs/frontend/engineering/V1前端开发与验收规范.md)。Plan AI 1 Specify / Clarify / 冻结，Plan AI 2 Plan / Checklist / Tasks / Analyze / Audit 1，Developer AI Implement / Test / Converge，独立 Audit 2 对抗性只读审计当前 Exact Head。独立审计由不同 AI 完成，CI 和 GitHub human approval 均不能代替。只有 Owner 在审计与门禁通过后决定合并。

按 FE-Slice 的范围、非目标、明确依赖、Allowed / Forbidden Paths 和真实验收执行。不扩大任务、绕过保护、降低断言、套用历史 PASS 或生成虚假结果。不要复制真实家庭数据或凭证；避免敏感日志，测试用合成数据和隔离环境。按实际范围执行工程、合同、体验、视觉、真机验收。证据随 head 变化需要重新复核。遇到未知仓库、上游冲突、缺失真实依赖、越权或无法验证时停止并报告。

Frontend Engineering Bootstrap 已关闭，Engineering Foundation 已冻结。已合入的 FE-001 覆盖微信小程序工程探针和请求层。后续 Slice 依各自的冻结范围、上游依赖和 Owner 授权准入，继续遵循上述四 AI 流程。Developer AI 不得完成自己的 Audit 2。
