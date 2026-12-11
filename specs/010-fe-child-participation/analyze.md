# Analyze · FE-010 家长邀请与孩子自主参与

原 Spec、Plan、Checklist、Tasks、Analyze 在 `c12c14835f12e2123088d104d08bcf45175abe59`。原验收结果按其提交和真实适用范围引用。

- 原 FR-01–08、A02/03/08–12 与 T001–T007 留在原五件。G10-1 的普遍发现、G10-2 的通用孩子面和 G10-3/4 的跨受众派生或其他结构化任务仍需原线履行。既有孩子的灵活选取只有在获准来源能给出明确可辨 Person 时适用。
- 现成宿主 family-entry/index.ts:724、730 和 binding-confirmation/index.ts:46–50 读取 bindingConfirmation。普通 session.ts 本身没有该授权字段。后端 confirmer.ts:79–132 按独立本人授权 IDENTITY_BINDING_CONFIRMER_LIST；232–289 以扫码取得的真实 challenge/attempt 重做 IDENTITY_BINDING_SECOND_PARTY_DECIDE。正式后端能力可接普通入口，仍需完成组合接线及获准目标环境取证。 [后端第二方权限](https://github.com/pyxm1618/xiaoshuyin/blob/0feb3d9cccf6197bcc3fa90ab3e6a4ef2db91c43/apps/server/api/src/identity-binding/confirmer.ts#L79-L132)
- 原 A10 的撤回优先和旧键证据保留为历史隔离观察。当前组合需要验证真正普通家长和独立孩子入口中的向前、失权、明确拒绝与旧结果清理。

`735b78ef3913a4beeb073b429c4b2c682bf98dd4` 含 #410、#411 的正式快照。在同一只读源归档上以 Node 26.13.0、Bun 1.4.4 调用了 typecheck 和该组合全部 11 个根测试，140/140 通过。合成断言只证明实际页面与请求组合可复用。 本次冻结核对的受控组合父为 `2707d50f386cf2869757a03cfaaf0fae5127eea4`。真实主人路径由 FE-002、FE-003 和相应 Slice 的原所有者各自接续。

### 2026-12-11 集中交付路径补录

只登记原交付候选二维码生成器 qrcode-generator 2.0.4 的固定依赖和锁记录。二维码编码既有配对材料，与已准入 pairing-qr.ts 同组；不调整验证入口或其他依赖。

### 2026-12-12 已绑定孩子重登退出的增量

- 前端 Main `57446008089462d37746b95e794f12e628e22501` 的 #65 已锁定已发布后端 `0936da22c0b6a08b42bef76d7ac9b20ae168c1b3`，OpenAPI JSON blob `70d40429d79652955a2e447dbeceb7f8171c001f`，TypeScript blob `fa66e1a736210905e2662aa74c3c9a48ee3356ed`。真实前端只有生成的 Transport 索引。在线 PR 列表没有待处理候选。已核查的历史孩子重登入口分支以家长建档和同意为内容。
- 原普通登录逻辑在 `/me` 遇到非成人时返回 unavailable。在该处加入专门的已核实孩子结果，随后由首页装载本人组件。正式后端 HTTP 用例已证明同一绑定孩子退出旧会话、同微信登录得到同 Person 与新会话，以及无凭据拒绝、成年及异家账号无记录、发现零写入和准确退出。用例的两份 ID 由测试预知，真实页面无披露依据区分，多项保留。 [后端用例](https://github.com/pyxm1618/xiaoshuyin/blob/0936da22c0b6a08b42bef76d7ac9b20ae168c1b3/tests/integration/identity-binding-slice4-e2e.test.ts#L402-L476)
- T105 与旧任务共用 `participation/screen.ts` 的本人及退出逻辑，因门禁要求路径唯一，原任务组并入这项新增。实际变更限于本人新组件、精确共享首页接缝、与原退出复用直接相关的代码和定向测试。邀请、绑定、私答与签署的已交付证据保留。审查差量需独立 Audit 1 和当前候选 Audit 2。目标环境仍沿既有认可的交接。
