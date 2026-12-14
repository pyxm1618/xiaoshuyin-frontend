# FE-018 家庭端与运营端既有视觉增量准入

**Slice**: FE-018
**Kind**: BUSINESS
**Business Semantics**: CHANGED
**Phase**: Phase 4：执行闭环
**状态**：Plan AI 1 已冻结。Owner 授权已有成果准入，限本规格内的技术交付。主阶段为执行闭环，关联身份、场景、历史与运营按下列来源分别约束。

## Scope

本次仅登记前端 #109 从 d80f58bfce1b1541193899ce916f8705757cc9ae 到 2c879e740955b553f6e35bb57e074164c051efb1 的已有成果。原树 5f526bfc414fd9c61ce739cc9dd88c83f75a44cc。前端 c7a47c4a547bb97e05d8f08d8c06e15a6f3dc030 的视觉同步已随 #111 合入规划基线 b16b433e515932c8f436acdaffb68df4f63d702c，该基线未包含原实现增量。上游 22c7de5172c33d48890498392d98990c24c7ca87 冻结 Step 4，视觉文档 blob 4a647ca300212864aa415dc8763e19ad674eac8a。冻结不追溯批准原提交。

以交接件《109-路径归属.tsv》（SHA-256 25abcc38644ab3292dbe23cb172ee865d306b6f95cda67bfaf68ee4f463febd0）逐路径及原内容摘要界定范围。152 项等于 58 PNG、36 WXML、37 WXSS、2 JSON、14 TS、1 CSS、1 TSX、3 测试。原基线已登记 69、待登记 83、排除 0、归属未查 0。已有归属继续保留，关联表只作定位，不能推导写权限。规划须在生效基线逐项匹配授权及任务，覆盖共享主题、素材引用、页面、运营端及测试。禁止目录泛授权。

## Non-goals

不按设计图新增路由、业务能力、接口、授权、专业内容或后端交付。不扩充未挂载页面，不修改上游、生成合同、治理或既有任务结论。其他业务线的整体完成度不决定本增量能否规划。全量视觉还原、真实设备旅程、运营目标环境验收和产品开放不计入本次完成。具体状态若缺真实依赖，仅暂缓对应操作与验收，明确其影响，不用示例填补。

## Upstream Traceability

[AUTH:V1-PRODUCT] U01
[AUTH:V1-PRODUCT] U02
[AUTH:V1-PRODUCT] U03
[AUTH:V1-PRODUCT] U04
[AUTH:V1-PRODUCT] U05
[AUTH:V1-PRODUCT] U06
[AUTH:V1-PRODUCT] U07
[AUTH:V1-PRODUCT] U08
[AUTH:V1-PRODUCT] U09
[AUTH:V1-PRODUCT] U10
[AUTH:V1-PRODUCT] U11
[AUTH:V1-PRODUCT] U12
[AUTH:V1-PRODUCT] U13
[AUTH:V1-PRODUCT] U14
[AUTH:V1-PRODUCT] U15
[AUTH:V1-PRODUCT] U16
[AUTH:V1-PRODUCT] A3000
[AUTH:V1-PRODUCT] A3001
[AUTH:V1-PRODUCT] A3002
[AUTH:V1-PRODUCT] A4010
[AUTH:V1-PRODUCT] A4011
[AUTH:V1-PRODUCT] A4012
[AUTH:V1-PRODUCT] U17
[AUTH:V1-PRODUCT] U18
[AUTH:V1-PRODUCT] U19
[AUTH:V1-PRODUCT] U20
[AUTH:V1-PRODUCT] V1-D27
[AUTH:V1-PRODUCT] V1-D28
[AUTH:V1-PRODUCT] V1-C34
[AUTH:V1-TECHNICAL] Phase 1：Common Core 地基
[AUTH:V1-TECHNICAL] Phase 2：Digital Use Scene 忠实实现
[AUTH:V1-TECHNICAL] Phase 4：执行闭环
[AUTH:V1-TECHNICAL] Phase 5：长期资料、安全运营与权利
[AUTH:FE-SCREENS] 2.1 Parent 一级结构
[AUTH:FE-SCREENS] 2.4 Child Limited Participation 不是 Parent App 缩小版
[AUTH:FE-VISUAL] 1. 冻结范围与生效条件
[AUTH:FE-VISUAL] 2. 家庭端视觉基准
[AUTH:FE-VISUAL] 3. 运营端视觉基准
[AUTH:FE-VISUAL] 4. 画面使用与验收边界
[AUTH:FE-VISUAL] 5. 原稿标识

## Business Semantics Assessment

可见状态、读请求时机、返回路径和提交输入均有变化。以下为候选须满足的可观察结果，不能仅凭换肤或沿用接口申报 NONE。

1. 首页与进展。仅在当前照护计划回执有效时读取任务。只有一项可报告、未完成且行动文本非空时才突出单项，多项不代选。最近反馈取真实回包。换上下文、回执失效或用户已切页后，晚到结果不得覆盖新选择。复盘返回只进可见目标，安全及聚焦流程优先。
2. 家庭联盟。逐层返回，同一会话同一节点保留选项与自评，切换主体清除。核对不能触发提交。四维评分分开编辑，折叠字段仍保留，以当前表单值覆盖同键草稿后交原校验。未知、未采集、清空和数值分别保留，不推算答案。反馈补记、放弃确认、继续填写与实际提交分开。
3. 我的与约定。历史、儿童资料、监护同意、资料权利面板按来源返回，提交中保护当前操作，关闭后清理失效读取。理解题逐题与总览切换不代答，版本变化重置。随访保留原时区和回退标记，无可读时间时清掉旧钟面。
4. 其他模板及共享主题。首答、评估、邀请、有限参与、转介及结案等保留原条件渲染、事件、可见字段与错误恢复。图片不能暗示完成或泄露受限事实。运营端按本人分派展示，核对接手前后焦点、返回和失效清屏。接手仅表示登记，申请或接手均不能显示为已处理。
5. 既有三份测试增量含 10 个新增用例。selection 3 项覆盖会话、核对、折叠输入与评分，lifecycle 6 项覆盖胶囊、可见性、晚回包、首页回执、面板和返回，reader 1 项覆盖时区与清空。保留原断言，在交付候选重跑。模拟组件不能证明模板绑定、真实提交、运营端焦点或设备表现。

## Backend and Contract Dependencies

沿用规划基线 packages/generated/openapi.json 与 openapi.d.ts。按首次登记的原 Slice 列出共享调用，后续复用不重列。首页经 readExecutionTasks 读取 tasks，联盟分组草稿仍经 submitTargetStep 提交原场景响应，随访沿用 followups。运营端沿用 staff/me、分派内转介和申请读写。没有新增 operation。引用既有合同仅限定调用范围，不授予新能力。01000 补充测评包未发布分支沿原限制，不在本次交付内。

### 002-fe-first-entry-identity-family

[CONTRACT] POST /api/v1/families
[CONTRACT] GET /api/v1/compliance/notices
[CONTRACT] GET /api/v1/consents
[CONTRACT] POST /api/v1/compliance/guardian-consents/requests
[CONTRACT] POST /api/v1/compliance/guardian-consents
[CONTRACT] POST /api/v1/families/{id}/members
[CONTRACT] PATCH /api/v1/families/{id}/members/{personId}
[CONTRACT] GET /api/v1/compliance/profile
[CONTRACT] GET /api/v1/cases
[CONTRACT] GET /api/v1/cases/{id}
[CONTRACT] GET /api/v1/cases/{id}/return-summary
[CONTRACT] GET /api/v1/cases/{id}/referrals
[CONTRACT] GET /api/v1/plans/{id}
[CONTRACT] GET /api/v1/cases/{id}/tasks
[CONTRACT] GET /api/v1/cases/{id}/followups
[CONTRACT] GET /api/v1/cases/{id}/scene
[CONTRACT] GET /api/v1/cases/{id}/scene/nodes/{nodeCode}
[CONTRACT] GET /api/v1/cases/{id}/problem-formulations/current
[CONTRACT] GET /api/v1/cases/{id}/digital-use/contract/current/versions
[CONTRACT] GET /api/v1/service-entry
[CONTRACT] POST /api/v1/auth/wechat
[CONTRACT] GET /api/v1/me
[CONTRACT] GET /api/v1/families/current
[CONTRACT] POST /api/v1/auth/logout

### 004-fe-assessment-triage

[CONTRACT] POST /api/v1/cases
[CONTRACT] POST /api/v1/cases/{id}/assessments
[CONTRACT] GET /api/v1/cases/{id}/goals/current
[CONTRACT] POST /api/v1/cases/{id}/scene/nodes/{nodeCode}/responses
[CONTRACT] POST /api/v1/cases/{id}/messages
[CONTRACT] GET /api/v1/cases/{id}/messages/initial-statement-receipt

### 005-fe-current-understanding

[CONTRACT] POST /api/v1/cases/{id}/problem-formulations/{version}/corrections
[CONTRACT] POST /api/v1/cases/{id}/problem-formulations/{version}/confirm
[CONTRACT] POST /api/v1/cases/{id}/problem-formulations/{version}/dispute

### 006-fe-goal-solution-direction

[CONTRACT] POST /api/v1/cases/{id}/goals

### 007-fe-caregiver-intervention-plan

[CONTRACT] GET /api/v1/cases/{id}/interventions
[CONTRACT] POST /api/v1/cases/{id}/interventions/{code}/select
[CONTRACT] POST /api/v1/cases/{id}/plans/propose
[CONTRACT] POST /api/v1/plans/{id}/feasibility
[CONTRACT] POST /api/v1/plans/{id}/confirm
[CONTRACT] GET /api/v1/cases/{id}/reviews
[CONTRACT] POST /api/v1/cases/{id}/reviews
[CONTRACT] POST /api/v1/cases/{id}/checkins

### 010-fe-child-participation

[CONTRACT] POST /api/v1/cases/{id}/participation-invites
[CONTRACT] GET /api/v1/participation-invites/{token}
[CONTRACT] POST /api/v1/participation-invites/{token}/accept
[CONTRACT] GET /api/v1/participations/self/active
[CONTRACT] GET /api/v1/participations/{id}
[CONTRACT] POST /api/v1/participations/{id}/decline
[CONTRACT] POST /api/v1/participations/{id}/withdraw
[CONTRACT] POST /api/v1/participations/{id}/responses
[CONTRACT] POST /api/v1/identity-bindings/bootstrap
[CONTRACT] POST /api/v1/identity-bindings/candidate-decision
[CONTRACT] GET /api/v1/identity-bindings/status
[CONTRACT] POST /api/v1/identity-bindings/session
[CONTRACT] GET /api/v1/identity-bindings/pending
[CONTRACT] POST /api/v1/identity-bindings/pairing-decision
[CONTRACT] POST /api/v1/cases/{id}/digital-use/contract/{version}/confirm

### 011-fe-phone-contract-preparation

[CONTRACT] GET /api/v1/cases/{id}/digital-use/contract/template
[CONTRACT] GET /api/v1/cases/{id}/digital-use/contract/examples
[CONTRACT] POST /api/v1/cases/{id}/digital-use/roleplays
[CONTRACT] POST /api/v1/cases/{id}/digital-use/roleplays/{sessionId}/turns
[CONTRACT] POST /api/v1/cases/{id}/digital-use/roleplays/{sessionId}/rate
[CONTRACT] POST /api/v1/cases/{id}/digital-use/roleplays/{sessionId}/select
[CONTRACT] POST /api/v1/cases/{id}/digital-use/contract/drafts

### 012-fe-phone-contract-execution

[CONTRACT] PATCH /api/v1/cases/{id}/digital-use/contract/drafts/{version}
[CONTRACT] GET /api/v1/cases/{id}/digital-use/contract/faq
[CONTRACT] POST /api/v1/cases/{id}/digital-use/contract/{version}/review
[CONTRACT] POST /api/v1/cases/{id}/digital-use/contract/{version}/revise

### 014-fe-case-continuity-history

[CONTRACT] POST /api/v1/cases/{id}/recurrences
[CONTRACT] POST /api/v1/cases/{id}/switch-primary
[CONTRACT] POST /api/v1/cases/{id}/close
[CONTRACT] GET /api/v1/cases/{id}/closure

### 015-fe-data-rights

[CONTRACT] POST /api/v1/consents/{id}/revoke
[CONTRACT] POST /api/v1/data-requests
[CONTRACT] GET /api/v1/data-requests/{id}
[CONTRACT] GET /api/v1/data-requests/{id}/download

### 016-fe-family-safety-referral

[CONTRACT] POST /api/v1/cases/{id}/referrals/{referralId}/accept
[CONTRACT] POST /api/v1/cases/{id}/referrals/{referralId}/decline

### 017-fe-staff-authority-operations

[CONTRACT] GET /api/v1/staff/me
[CONTRACT] GET /api/v1/staff/cases/{id}/referrals
[CONTRACT] GET /api/v1/staff/cases/{caseId}/data-requests
[CONTRACT] POST /api/v1/staff/cases/{caseId}/data-requests/{requestId}/claim

## Acceptance Scenarios

- FR-01 保全已有实现。以原增量逐路径核对家庭端、运营端和测试，152 项均可追溯到原始字节及本次任务。共享样式、素材和模板沿用真实状态条件，不能据图增加接口、权限或示例事实。差异单列原因并复核受影响范围。
- FR-02 家庭入口。运行 tests/family-entry/lifecycle.test.mjs，验证胶囊位置、隐藏章节、晚回包、唯一行动、保存中返回和联盟层级。无回执不读，多任务不代选。
- FR-03 联盟操作。运行 tests/action-feedback/selection.test.mjs，验证同会话返回、切换清除、只读核对、独立评分和折叠输入，未确定状态不能被默认答案覆盖。
- FR-04 随访。运行 tests/plan-followups/reader.test.mjs，保留时区，非可读及不支持格式不显示过期时间。
- FR-05 原件索引。按完整编号和摘要关联原稿，按场景、宽度、包内路径及摘要定位历史截图。无直接对应时保留原状态，禁止以临近画面推定已验。

## Acceptance Evidence

本次以原始路径摘要、修改内容核对、三个自动测试文件在交付候选上的真实结果及既有索引为证。原始 10 个新增用例不能代表全部模板或运营浏览器交互均已验证。执行适用工程检查并绑定实际 base、变更文件摘要、任务摘要与验证路径，保留原治理失败记录。独立 Audit 2 另在提交外绑定最终 Exact Head。

- 《109-定稿索引.tsv》SHA-256 c809d71675c3147ad31874dfab89ab2156be134cf8b9c6b3ae93169df7e66412。494 个编号中可映射 276、部分映射 160、缺失 47、待核 11。保留小数和波浪号后缀。Step 4 原稿清单 SHA-256 f14464bb406c7a719e08edcbfa5143387c1d46242c414c21cec033b4de0e9614。
- 《109-验收索引-v2.tsv》SHA-256 8172ba7cbe1d6c994da30e6e4710d54bc0cd96ca9470ff16b71eb745ea4dca92。208 张历史运行截图仅作已有成果定位。私有原件继续由 Owner 保管，不在公开仓库存图。
- 真实视觉、体验及真机结论继续由相应验收记录承载。当前技术交付不勾销原 Slice 的未验事项，不以历史截图、模拟器、早期复核或 CI 推定视觉、设备或发布通过。
