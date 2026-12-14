# Plan — FE-017 本人分派与范围核对接手

**状态**：FR-01 本人只读沿用原冻结。沿用 T005 接手登记，本批 [Spec](spec.md) 仅增本人原分派内的 T006 范围核实，沿原登记交独立 Audit 1。FR-02–04 保留原验收义务，完整 FE-017 正式验收 0/4。

## Upstream Traceability

- 规格父提交 `87bad37d91be36cb97a52005092acc2975df99e6`，原 Spec blob `e4161ac0ce019d4594ffcb8b26872c80cf08e714`。沿用 V1-C34、技术 Phase 5 / §§28.10、28A 和 C3。原 BUSINESS / CHANGED 仍适用。
- 前端工程准入候选 `e8bd03b10d23ce2306ac42a291bf90efc1917466` 继承合同父 `f6500cc9489229e0eb95fbdc21cee6f03e9e9c2c`。后端发布提交 `6df6aaa0c7cf4de73a21a51e1f2fb219841d8e48`，JSON blob `06d2a48c39c52d7c5363448a4d5b54d8cc565e7f`，TypeScript blob `b10c697392dc6d4bf236b9feba00c28765b4a9e6`。原 FR-01 只消费 `getStaffMe`。 [正式合同](https://github.com/pyxm1618/xiaoshuyin/blob/6df6aaa0c7cf4de73a21a51e1f2fb219841d8e48/packages/generated/openapi.json)

## Constitution Check

服务端拥有会话、actor 与当前能力计算。采用批准的运营浏览器请求入口和生成契约，前端只呈现被批准披露的字段。数据限当前会话内存，换主体、会话失效或退出后清除，日志不得保存 bearer 或敏感业务标识。工程路径和验证独立获审后，正式规划再绑定对应候选，合成联验和真实浏览器分别取证。

## Scope Contract

FR-01 的本人分派请求为 `getStaffMe`（`GET /api/v1/staff/me`）。入口由认证负责人提供已知合法现有会话及同一 Account/Person 绑定，受众为运营端该会话本人。200 有效时按批准范围展示本人当前有效 assignment，包括 capability、GLOBAL / CASE 与必要的作用域标识。服务端投影还带 assignment ID、familyId、caseId、parentGrantId，浏览器接收和展示的范围均须明确批准。200 的 `staffPrincipal: null, assignments: []` 表示当前无有效分配，身份仍来自受控会话。尚未读取、加载、401 和运营入口保护层的 403 分别呈现。500、网络及解析失败按实际失败处理。切换会话或主体时使旧请求失效，采用结果前再次核对当前会话归属，阻止已返回但尚未采用的旧结果写回。 [正式路由](https://github.com/pyxm1618/xiaoshuyin/blob/6df6aaa0c7cf4de73a21a51e1f2fb219841d8e48/apps/server/api/src/staff-authority/routes.ts#L66-L77) · [本人投影](https://github.com/pyxm1618/xiaoshuyin/blob/6df6aaa0c7cf4de73a21a51e1f2fb219841d8e48/apps/server/api/src/staff-authority/commands.ts#L65-L84)

`/me`、目标查找、授权与撤销、业务处理后台、FE-016 Safety、家庭页面及其 Step 4 不进入本草案。读取本人分配无需 GLOBAL SERVICE_CONTROL，任何分配均不据此推导其它操作资格。

T004 继承原隔离实现与两份验证入口的计划。正式接入复用运营端现有生成合同的 typed Transport，只消费 `getStaffMe` 与 `listStaffCaseReferrals`，无写请求。根验证复用既有 `tests/fe-017/account-session-host.test.mjs`，补齐待处理转介在换号或失效后拒收旧响应、当前结果仍可采用及零写的回归。原 T001–T003 任务文本、已批准交付顺序及同候选浏览器证据要求保持。

### Paths

原 Staff 分派继续使用上述已发布快照，T005 另采用 #440 正式合同。浏览器通过同文档 Account 宿主使用当前受控会话。显示 capability、GLOBAL/CASE 与必要家庭及个案标识，assignment ID 仅作列表键，parentGrantId 不呈现。401 与运营保护层 403 分开。实际宿主、字段披露、失效及环境由运营与认证负责人确认。

[ALLOW] apps/operations/tests/account-session-host.test.ts
[ALLOW] apps/operations/tests/staff-session.test.ts
[ALLOW] apps/operations/README.md
[ALLOW] apps/operations/account-session-host.ts
[ALLOW] apps/operations/bun.lock
[ALLOW] apps/operations/index.html
[ALLOW] apps/operations/main.tsx
[ALLOW] apps/operations/operations.tsx
[ALLOW] apps/operations/package.json
[ALLOW] apps/operations/staff-session.ts
[ALLOW] apps/operations/tsconfig.json
[ALLOW] apps/operations/vite.config.mjs
[ALLOW] tests/fe-017/staff-session.test.mjs
[ALLOW] tests/fe-017/account-session-host.test.mjs
[ALLOW] tests/evidence/fe-017/staff-me-browser.json
[ALLOW] apps/operations/assigned-referrals.ts
[ALLOW] apps/operations/tests/assigned-referrals.test.ts
[ALLOW] apps/operations/assigned-data-requests.ts
[ALLOW] apps/operations/tests/assigned-data-requests.test.ts
[ALLOW] tests/fe-017/assigned-data-requests.test.mjs
[FORBID] apps/miniprogram/
[FORBID] .specify/
[FORBID] packages/generated/
[ADMISSION] {"tasks":["T001","T002","T004","T005","T006"],"paths":["apps/operations/README.md","apps/operations/account-session-host.ts","apps/operations/bun.lock","apps/operations/index.html","apps/operations/main.tsx","apps/operations/operations.tsx","apps/operations/package.json","apps/operations/staff-session.ts","apps/operations/tsconfig.json","apps/operations/vite.config.mjs","tests/fe-017/staff-session.test.mjs","tests/fe-017/account-session-host.test.mjs","apps/operations/tests/account-session-host.test.ts","apps/operations/tests/staff-session.test.ts","apps/operations/assigned-referrals.ts","apps/operations/tests/assigned-referrals.test.ts","apps/operations/assigned-data-requests.ts","apps/operations/tests/assigned-data-requests.test.ts","tests/fe-017/assigned-data-requests.test.mjs"],"operations":["GET /api/v1/staff/me","GET /api/v1/staff/cases/{id}/referrals","GET /api/v1/staff/cases/{caseId}/data-requests","POST /api/v1/staff/cases/{caseId}/data-requests/{requestId}/claim","POST /api/v1/staff/cases/{caseId}/data-requests/{requestId}/verify-scope"],"gaps":[]}
[ADMISSION] {"tasks":["T003"],"paths":["tests/evidence/fe-017/staff-me-browser.json"],"operations":["GET /api/v1/staff/me"],"gaps":[]}

T005 复用同文档 Account 宿主和现有 Staff 列表；精确复核本人分派项与父授予。打开案内列表才读申请，分页使用当次游标。明确选中后再次确认并发空 JSON 和幂等键。200 精确回执才报告接手并重读；未知保留原键并由本人主动重试。409 只提示冲突并重读；撤权和换会话清除回执与入口。现有转介保持。原独审运营应用测试经一条根用例入口复用。

### T006 本人接手后的范围核实

前端 #115 `fbb351c7bacf9b5c5253430a99aced4e59d1c90a` 已绑定后端 [#459 正式合同](https://github.com/pyxm1618/xiaoshuyin/blob/1c0c1573551ccb2b2bf59d42adb0a09df375d417/packages/generated/openapi.json)。

T006 沿 V1-C34 和 T005 原组，仅触及 `apps/operations/` 下的 `assigned-data-requests.ts`、`staff-session.ts`、`operations.tsx`、`tests/assigned-data-requests.test.ts` 及 `tests/fe-017/assigned-data-requests.test.mjs`。保留 A 版布局和焦点行为。只由当前受控工作人员同一会话、同案本人接手成功的精确回执进入。接手后不自动核实。使用已披露的申请编号、范围和时间辨认，明确说明核实会启动办理时限，另行确认或取消；不读原回答，不凭列表推断来源资格。

写前再次通过 `GET /api/v1/staff/me` 核对宿主主体、有效 GLOBAL DATA_RIGHTS 和唯一 CASE 分派，原 familyId、caseId、assignment.id、parentGrantId 均须一致。沿 typed Transport 发 `POST /api/v1/staff/cases/{caseId}/data-requests/{requestId}/verify-scope`，正文 `{}`，新建与接手不同的 Idempotency-Key。服务核对原接手、准确来源和适用范围。提交中禁止重复或串单。仅 200 且 requestId 精确、verifiedAt 与 onlineDueAt 合规才展示核实时间及在线办理期限，保留原精度，禁止自行起算。未知结果限当前授权下同一意图主动原键恢复。409 冲突停写重读，422 不报成功；401、403、404、换人或撤权清除受保护状态并拒收旧响应。

## Verification Plan

- 运营独立锁构建，根 Vitest 运行两份登记测试，验证 200 有分配／空、401、403、500、失败、迟到和切身份。原 Stage A 合成账户／Fastify／PostgreSQL 证据只作为服务端基线。
- 经批准的目标运营浏览器用两个测试 Staff、一个普通 Account、到期或失效分派与无会话复核本人隔离、空态与错误、切换／退出、受控延迟和键盘可达。T003 的脱敏证据与有实际应用变更的同一未合交付候选绑定。可先复核 T001/T002，目标环境待交时 T003 仍为未完成。目标可用后，沿该候选补 T003 的实际观察及绑定，并随适用变更重新核验。
- Stage B 另由部署方提供目标环境真实首授作业原始回执与前态，并由同环境受控会话读回该精确 assignment，仍归原 FR-04。

T006 复用应用测试并在根入口增加真实断言。覆盖独立确认、取消零写、错案或旧分派停写、两步不同键、重复点击、未知原键、错回执、期限、冲突及失权。隔离实库和 FE-015 T111 联验同一准确可核申请，运营端核对键盘焦点和失效清理，真实目标浏览器及部署权限另记。

## STOP Conditions

正式开发准入依冻结 Spec、四份配套规划、独立 Audit 1、明确的 Owner 开发范围和生效的路径登记。目标浏览器使用前，Owner、运营与认证负责人须确认浏览器受众、运营 UX、既有登录宿主、Account／Person 绑定、披露及失效方式。目标环境交接决定 T003 验收时点，隔离技术核验沿准入范围继续。

T006 仅限当次本人接手回执。无已接手重登读取合同，不提供手填 ID、跨会话恢复或代办。缺实库执行权限时仅暂缓该环境联验，不改后端权限。
