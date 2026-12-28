# Tasks — FE-017 FR-01 本人权限只读

T001/T002 按实际技术证据核验。T003 以有实际应用变更的同一未合候选取证。环境待交时先推进两项技术核验，T003 保留待验。

- [x] T001 在独立获准的运营应用路径以生成契约接入当前会话的 `getStaffMe`，验证实际 200 有分配与 200 空、批准的作用域投影、未读取、401、403、500、异常响应和请求失败 [REQ:V1-C34] [VERIFY:test:tests/fe-017/staff-session.test.mjs]
- [x] T002 在同一入口验证会话换人、失效、退出清除旧数据，旧请求飞行中或已结算尚未采用时均不得覆盖当前主体，验证当前请求结果仍可采用 [REQ:V1-C34] [VERIFY:test:tests/fe-017/account-session-host.test.mjs]
- [x] T003 在批准的运营浏览器用两个测试 Staff、一个普通 Account、到期或失效分配与无会话完成 FR-01 实际只读和键盘核对，保存脱敏证据并绑定同一实际应用变更候选及批准环境 [REQ:V1-C34] [VERIFY:manual:tests/evidence/fe-017/staff-me-browser.json]
- [x] T004 从运营端本人分派主动打开获准 Case 的待处理转介，读取最小系统状态。复用原应用定向用例，根回归验换号或失效后拒收旧响应、准确当前结果仍可采用及零写。 [REQ:V1-C34] [VERIFY:test:tests/fe-017/account-session-host.test.mjs]

- [x] T005 工作人员从本人有效 DATA_RIGHTS 个案分派按需读取待核对申请、明确接手所选一条并读回，覆盖冲突、原键恢复、撤权及原转介保留 [REQ:V1-C34] [VERIFY:test:tests/fe-017/assigned-data-requests.test.mjs]

- [x] T006 同一工作人员凭原分派和本人接手回执明确核实范围，验独立确认、原键恢复、准确期限、冲突、错案、撤权与晚到清理。 [REQ:V1-C34] [VERIFY:test:tests/fe-017/assigned-data-requests.test.mjs]

- [x] T007 工作人员从本人原分派重登找回待核申请，明确核实后重读。核两视图分页隔离、原同页接手、失权清理和原键恢复。 [REQ:V1-C34] [VERIFY:test:tests/fe-017/assigned-data-requests.test.mjs]

- [x] T009 保全本人原分派无选择参数的转介只读清单。默认空/非空可读，选择或混形、错案或失权均不当作本人默认清单，保持原时间状态、同主体和零写。 [REQ:V1-C34] [VERIFY:test:tests/fe-017/account-session-host.test.mjs]

- [x] T010 工作人员从本人当前全局服务管理分派核对家庭入口的实际版本、范围、AI 告知和两项未决状态。重登、换人及真实撤权不遗留旧视图；读取失败不得变为未开放或已批准，原操作不变。 [REQ:V1-C34] [VERIFY:test:tests/fe-017/service-scope.test.mjs]

- [x] T008 从本人现势受信分派选择同案已接受服务及已发生联系尝试，明确确认、登记、核对准确回执并刷新；含可辨性、同键未明恢复与原分派复核。缺源/撤权不写且不冒充已接通。 [REQ:V1-C34] [VERIFY:test:tests/fe-017/account-session-host.test.mjs]

- [x] T011 获得唯一有效全局专业审核分派的工作人员查看专业知识候选版本的只读元信息及当前有效来源数；实际分页、重新核权、错误/空列表、换人清理，无审核写入或资格认定。 [REQ:V1-C34] [VERIFY:test:tests/fe-017/professional-candidates.test.mjs]

- [x] T012 从本人当次已实际发送而结果未明的核实动作，在当前同一有权Staff会话手动读取原已结算核实回执（不首次办理），准入、核原键、未结/失权/晚到拒、原当前有效行POST保留、真实原时间与期限，且不称删除完成。 [REQ:V1-C34] [VERIFY:test:tests/fe-017/assigned-data-requests.test.mjs]

- [x] T013 工作人员从本人现势GLOBAL SERVICE_CONTROL服务状态区域明确打开实际已确认的可管理授权目标，真实选择、核对与确认原授予/撤销；同会话目标/权限前后复核、原键未知恢复、离场/换人/失权拒，合法空与缺源分离；确认不是查询、未送达可能首次写；正常宿主保持原服务说明且无真实部署授权。 [REQ:V1-C34] [VERIFY:test:tests/fe-017/staff-capability-command.test.mjs]

- [x] T014 专业候选真实行同号同秒可辨：按既冻结授权元信息展开各自完整versionId及原GET的精确UTC ISO毫秒时间，准确当前页及撤权清理，保持原读取/分页与零业务写。 [REQ:V1-C34] [VERIFY:test:tests/fe-017/professional-candidates.test.mjs]

- [x] T015 本人同一当前受信Staff/原CASE及GLOBAL父分派打开真实已发生转介后续结果，当前权威可辨衔接或完整有序失败组明确确认，原两个命令精确版本与实际回执、未知原键且当前源仍允许方人工再送、源移出/失权无自动写、真实空与缺源区分、原列表刷新和换号迟回清除，无现实联系。 [REQ:V1-C34] [VERIFY:test:tests/fe-017/referral-outcome.test.mjs]

- [x] T016 工作人员从本人现势原 DATA_RIGHTS 个案分派主动读取已真实核实且仍待处理的本人原经办申请，显示真实状态、核实时间、期限和类别，重登恢复、原授权前后复核、旧两视图及 T012 独立意图不变、失权换人清理、真空故障区分、零业务写、不称删除完成。 [REQ:V1-C34] [VERIFY:test:tests/fe-017/assigned-data-requests.test.mjs]

- [x] T017 本人唯一现势 GLOBAL PROFESSIONAL_REVIEW 工作人员从原候选工作区主动查看真实曾发布 V1 DIGITAL_USE 版本行政元信息，独立三登记状态、完整版本标识/两实际精确时间、实际20+1分页、真空/故障及现权区分、换号/隐藏/失权清除；不推断资格或当前可用，无审批及业务写。正式接受及当前父独立规划签发/产品复审后才完成。 [REQ:V1-C34] [VERIFY:test:tests/fe-017/professional-candidates.test.mjs]

- [x] T018 工作人员从本人现势原 CASE SAFETY_RESOLVE 及同人 GLOBAL 父授权主动查看当前安全暂停登记，真实三态与原登记时间严格区分，未登记不代表无风险或解除；当前原双权前后复核，拒绝失权、换人、迟到和异常，零业务写、不执临床判断。 [REQ:V1-C34] [VERIFY:test:tests/fe-017/staff-session.test.mjs]
