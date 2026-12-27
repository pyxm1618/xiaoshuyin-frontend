# Checklist · FE-007 照护者干预与行动计划

- [ ] CHK001 同案当前 Goal 与正式目录的配对，真资格、空态和保护理由。
- [ ] CHK002 已确认和草案、可行性及激活之间的真实差异，精确版本与幂等。
- [ ] CHK003 原住计划/任务反馈/本人回顾交接及各自归属。
- [ ] CHK004 取消、权限丢失和换家，获准的真实发布样本独立留证。

## 原生新增验收

- [ ] 原计划拒绝激活、后继保留原保护、冲突和重放、两次独立可行性与确认；保留仅局部授权或空目录时零写、安排和反馈来源独立。

- [ ] CHK005 无旧回执仍可阅读准确原版；区分正常空集合、无可披露计划和无法核实；原 #74 权源与查看零写保持。

- [ ] CHK006-1 真PG/HTTP同案：无旧ID冷登、原宿主→真实locator+严格view读回同一DRAFT原备注/有据原因，暖态原回执同样显示；读取零业务写，未确认保持；主动初次拟定独立时原资格仍可用，UNAVAILABLE绝不证明ABSENT。
- [ ] CHK006-2 两读顺序/严格 union/ETag、body.caseVersion、caseId/id/version/contentHash/owner/真实DRAFT(NEEDS_REVIEW合法)匹配；已存原feedback首选真实strict200；只有严格成功且无feasibility是真未答，旧默认为未知；不存在备注不补字；当前新答案以严格返回为准；历史、错版本、失权、故障不猜且清残文。
- [ ] CHK006-3 真实401只清精确当前会话，实际原宿主通过已有授权 reentry handoff 确保用户可重登且不误表业务成功；迟到401、替代会话、取消、切案、403/404/409/503不误退。保持原 ACTIVE、历史、复盘、原确认、专业边界、既有 owner，无新增写或扩大归属。

- [ ] CHK007-1 普通PG/TCP同案真CAN_EXECUTE而未确认，重登不带旧ID、明确新入口、严格两读原同版PENDING_CONFIRMATION/CURRENT与原反馈、零业务写；另显式原确认按原受权及真实回执启用原同版，失败不推断成功。
- [ ] CHK007-2 新两读同案强Case ETag/no-store、caseId/id/version/hash/CaseVersion/owner、PENDING_CONFIRMATION/CURRENT、同版CAN_EXECUTE/READY_TO_CONFIRM反馈、无确认/随访，UNAVAILABLE不等ABSENT、重读同回执仍严格、不fallback或自动探另一状态，无来源无旧文及确认。
- [ ] CHK007-3 真实401只清原当前受控会话，晚401、403/404/409/503、换人/家/案和取消不误退；保原首次拟定、DRAFT/ACTIVE/历史/回顾、原确认幂等，完整相邻测试和verify-all及fresh A2；官方合前后6，不称真机或生产。
