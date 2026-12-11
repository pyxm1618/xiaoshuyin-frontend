# Analyze · FE-010 家长邀请与孩子自主参与

原 Spec、Plan、Checklist、Tasks、Analyze 在 `c12c14835f12e2123088d104d08bcf45175abe59`。原验收结果按其提交和真实适用范围引用。

- 原 FR-01–08、A02/03/08–12 与 T001–T007 留在原五件。G10-1 的普遍发现、G10-2 的通用孩子面和 G10-3/4 的跨受众派生或其他结构化任务仍需原线履行。既有孩子的灵活选取只有在获准来源能给出明确可辨 Person 时适用。
- 现成宿主 family-entry/index.ts:724、730 和 binding-confirmation/index.ts:46–50 读取 bindingConfirmation。普通 session.ts 本身没有该授权字段。后端 confirmer.ts:79–132 按独立本人授权 IDENTITY_BINDING_CONFIRMER_LIST；232–289 以扫码取得的真实 challenge/attempt 重做 IDENTITY_BINDING_SECOND_PARTY_DECIDE。正式后端能力可接普通入口，仍需完成组合接线及获准目标环境取证。 [后端第二方权限](https://github.com/pyxm1618/xiaoshuyin/blob/0feb3d9cccf6197bcc3fa90ab3e6a4ef2db91c43/apps/server/api/src/identity-binding/confirmer.ts#L79-L132)
- 原 A10 的撤回优先和旧键证据保留为历史隔离观察。当前组合需要验证真正普通家长和独立孩子入口中的向前、失权、明确拒绝与旧结果清理。

`735b78ef3913a4beeb073b429c4b2c682bf98dd4` 含 #410、#411 的正式快照。在同一只读源归档上以 Node 26.13.0、Bun 1.4.4 调用了 typecheck 和该组合全部 11 个根测试，140/140 通过。合成断言只证明实际页面与请求组合可复用。 本次冻结核对的受控组合父为 `2707d50f386cf2869757a03cfaaf0fae5127eea4`。真实主人路径由 FE-002、FE-003 和相应 Slice 的原所有者各自接续。

### 2026-12-11 集中交付路径补录

只登记原交付候选二维码生成器 qrcode-generator 2.0.4 的固定依赖和锁记录。二维码编码既有配对材料，与已准入 pairing-qr.ts 同组；不调整验证入口或其他依赖。
