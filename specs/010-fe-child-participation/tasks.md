# Tasks · FE-010 家长邀请与孩子自主参与

- [x] T101 接已核普通家长、当前案和可辨 Person 的真实邀请与中性分享，覆盖错案、过期、同键回执和跳过 [REQ:U11] [VERIFY:test:tests/parent-invite/component.test.mjs]
- [x] T102 按正式 pending 和 pairing-decision 接回普通第二方窗口，验证扫码、手输、不同微信、显式确认或拒绝及旧消息隔离 [REQ:V1-C20] [VERIFY:test:tests/binding-confirmation/component.test.mjs]
- [x] T103 用已注册真实邀请页接本人核验与接受、拒绝、暂离、返回和退出，核对错本人、撤权或过期清理 [REQ:U11] [VERIFY:test:tests/participation/invite-page.test.mjs]
- [x] T104 按当前 ACTIVE 和披露说明服务本人明确私答，核对一次真实收据、按原意图重试及成人无正文 [REQ:V1-C21] [VERIFY:test:tests/participation/private-reply.test.mjs]
- [x] T105 将已绑定 14–17 岁孩子的普通微信重登接入本人参与的发现和准确退出，覆盖空、多项不可辨、取消、幂等、失权和切换账号 [REQ:U11] [VERIFY:test:tests/family-entry/child-active-reentry.test.mjs]

- [x] T106 从已绑定孩子的「我的参与」复用 T104 告知、自愿新写或略过及准确回执，重核同会话唯一 ACTIVE、本人和同案，验证失权、显式同键重试、生命周期清理及相邻路径 [REQ:U11] [VERIFY:test:tests/family-entry/child-active-reentry.test.mjs]

T106 同时核对 V1-C21，并保留相邻私答回归 `tests/participation/private-reply.test.mjs`。

T101–T104 的完成依据留在原交付。T105 的完成状态见任务复选框，目标环境与独立验收各自留证。

- [x] T107 闭合同会话原邀请确已生成后链接失效的正常恢复：核实不可用可回原问题；仅同案同人原参与经管理合同确认为自然到期才可明确另发；区分旧键、未知结果及真实新分享 [REQ:U11] [VERIFY:test:tests/parent-invite/component.test.mjs]
