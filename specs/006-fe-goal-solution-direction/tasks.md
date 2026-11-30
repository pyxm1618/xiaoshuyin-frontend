# Tasks — FE-006 家庭目标与解决方向

## Dependencies

全部任务为未开始。按现有条件开发授权，需正式 Freeze、合入的 PASS Audit 1 与已准入路径。按 [Plan](plan.md) 先具备 FE-002/003 家长路径、FE-004 合法前序、FE-005 同案交接、适用 Step 4、正式合同、实际隔离部署、适用的 APPROVED/PUBLISHED 专业内容及受审的测试入口。以下测试和验收路径供冻结后按任务建立，当前只登记用途。跨层依赖用正式契约表述，禁止在缺口处自建领域接口。

## Tasks

- [ ] T001 在 apps/miniprogram/pages/goals/ 接入获审的家长正常导航与同案引用，按有效会话重读 Case、Formulation、受众与动作；由 Owner 协调的已授权单一写入人按需补 app.json 路由 [REQ:U07] [VERIFY:test:tests/fe-006/entry.test.mjs]
- [ ] T002 在 apps/miniprogram/pages/goals/ 复用正式 Scene read/response 呈现 A2003–A2010 的合法当步、期待与尝试、选择分支、时间线、总结与可见提醒依据 [REQ:V1-D07] [VERIFY:test:tests/fe-006/scene.test.mjs]
- [ ] T003 在 apps/miniprogram/pages/goals/ 依冻结 Step 4 实现小改变编辑和可核对摘要，保留当前基线、变化观察、保护、家长本人行动和真实责任来源 [REQ:V1-C05] [VERIFY:test:tests/fe-006/goal-projection.test.mjs]
- [ ] T004 在 apps/miniprogram/pages/goals/ 依正式生成合同实现精确 Formulation 基线 SAVE、版本回执和写入结果投影 [REQ:U07] [VERIFY:test:tests/fe-006/save.test.mjs]
- [ ] T005 在 apps/miniprogram/pages/goals/ 依服务端资格实现 exact persisted Goal CONFIRM 和分别呈现两条 downstream 资格 [REQ:U07] [VERIFY:test:tests/fe-006/confirm.test.mjs]
- [ ] T006 在 apps/miniprogram/pages/goals/ 完成版本冲突、授权变化、A3000 更正证据及 FE-005 实质更正后的合法呈现 [REQ:V1-C22] [VERIFY:test:tests/fe-006/conflicts.test.mjs]
- [ ] T007 在 apps/miniprogram/pages/goals/ 按正式合同实现超时复验，独立呈现当前 Goal 和原命令归因，保留受控同意图重放与回前台恢复 [REQ:U07] [VERIFY:test:tests/fe-006/recovery.test.mjs]
- [ ] T008 在 apps/miniprogram/pages/goals/ 用正式 viewer 投影恢复当前与历史确认、复核状态及 FE-007 所需已授权入口事实 [REQ:V1-D08] [VERIFY:test:tests/fe-006/reentry.test.mjs]
- [ ] T009 对当前候选从正常家长入口进行真实隔离联调与人在环体验验收，记录授权、版本、阻断、复验、连续性与质量门结果 [REQ:U07] [VERIFY:manual:tests/evidence/fe-006/contract-experience.json]
- [ ] T010 按批准冻结 Step 4 核对目标尺寸、状态与无障碍视觉反馈并留当轮对照媒体 [REQ:U07] [VERIFY:visual:tests/evidence/fe-006/visual.json]
- [ ] T011 运行同候选真实微信设备业务旅程、回访、版本漂移、两种更正和三种超时并绑定原始媒体和后端观察 [REQ:U07] [VERIFY:device:tests/evidence/fe-006/device.json]

## 执行顺序和通过断言

| 任务 | 依赖与测量 |
| --- | --- |
| T001 | 先确认正式家长入口、已获审的跨 Slice 调用点与受众。Test 断言旧/跨案/跨 session 回执丢弃，缺失或 stale 正式读事实不能授权下一步。 |
| T002 | T001 后；Test 覆盖服务端响应的路线/动作、A2003 字段和 A2004 双分支、A2007 时间与 A2010 产物可见性、不合法分支与不足资格停留。A2010 完成不得把 Goal 标成 confirmed。 |
| T003 | T001 后可与 T002 并行编写自有文件；Test 核对目标单一，确认当前基线、变化、观察方式/窗口、保护条件、家长动作和复盘点。孩子未表态、拒绝或未知不改变相关来源或权限。 |
| T004 | T001、T003 后；SAVE 测试核查生成 payload 的 exact Formulation identity、Case 前置版本、幂等键、真实依赖来源、201 返回精确 Goal identity 与 UNCONFIRMED；错误或不完整响应禁止显示已保存。 |
| T005 | T002、T004 后；先覆盖 A2010 不全、完成但其他门槛不足、服务端已允许，合法请求只传已保存 Goal identity，校对匹配的 200；A3000/A4001 分别覆盖有资格/无资格/未知。 |
| T006 | T001–T005 相关入口建立后；Test 覆盖两台设备旧 Case/理解/Goal 受拒、主案变化和晚包、授权撤回和两种更正。D07a 核对 #221 样例保留 Case phase、Goal lifecycle 和原确认历史，仅实际受影响 Goal 进入复核。D07b 观察官方中央 owner 回退与真实依赖失效，授权重读后过期动作仍受阻。 |
| T007 | T005、T006 后；Test 覆盖 durable commit 但回执丢失、请求未到达、同账号 B 在 A 超时期间确认同一精确目标、双击、取消、同意图 exact replay 及版本变化。D08c 断言 A 的 GET 已确认与原命令 UNKNOWN 同时保留，自动追加写入为零，只有关联原请求的正式回执才结算，并独立重读当前 Goal。精确重放由用户发起并保持正式合同要求的原语义。不同 payload 或不同主动作单独核对合同。 |
| T008 | T005–T007 后；Test 核查未确认、现行已确认、历史确认加需复核三类回访，冷启动丢弃不合法缓存，FE-007 接手重读各自资格。 |
| T009–T011 | T001–T008 及所有适用依赖具备后，按当前候选的 13 行验收执行。T009 验 D01–D09（含 D07a/b、D08a/b/c）和体验质量。T010 验 D10 与冻结设计所有关键状态。T011 在实际受支持设备验完整矩阵。 |

T001–T008 各先建立该行指向的 Vitest 用例并确认目标断言能观察失败，再实现最小接入、从仓库根运行 `bun x --no-install vitest run <本行 VERIFY 的完整仓库相对路径>`，检查确实运行且通过。回归由受审后的 `bun run verify-all` 跑全套应用测试。T009–T011 在真实候选中按 [验收方案](acceptance.md) 记录对应实际证据。任一路径、正式依赖或失败语义变化须走规划续期，不在实现时变更冻结任务正文。

## Acceptance Evidence Contract

每行完成须有冻结任务行摘要、Exact Base、实际 Change Binding、Task Evidence 和指向当轮验证的实际文件。非 test 记录按 [验收方案](acceptance.md) 保留精确候选文件摘要 `candidateFiles`、已冻结设计、观测时间、环境、操作/预期/实际、媒体摘要、缺陷和未验证点。计划中的文件名只是交付契约。任何未跑、未验证、存在阻断缺陷或正式依赖缺失的任务所有完成框保持空白。合并前由 Developer AI 提交 actual Exact Head 六项 CI 和独立 Audit 2，Owner 决定合并。
