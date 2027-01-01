# Tasks · FE-002 普通登录与当前家庭

- [x] T001 在注册的小程序入口显示服务及 AI 说明，只让获准的同源普通成人入口主动取新微信 code 并交换，核对服务端 Account/Person。验匿名、专项、受邀、错误来源和双击等入口及失败行为 [REQ:U01] [VERIFY:test:tests/fe-002/ordinary-entry.test.mjs]
- [x] T002 读取并区分本人当前家庭、明确无家庭与未知，验证会话恢复、换人、撤回、过期、晚到和显式退出。仅从真实受权状态交接，保留 FE-001 原路由 [REQ:V1-C20] [VERIFY:test:tests/fe-002/ordinary-entry.test.mjs]
- [x] T003 在普通已获准无家时以当前成人资料或首次明确成年自报、可选名称建家，验证撤权/未知零写及 201 后重读唯一当前家 [REQ:U03] [VERIFY:test:tests/family-establishment/component.test.mjs]
- [x] T004 在现有普通家长控件完成两种年龄段最小建档与适用的首次 Mode A 明确同意，验证准确告知、未绑定同意、同家作用域、过期/歧义、重复及后续本人补称呼 [REQ:V1-C39] [VERIFY:test:tests/child-profile/component.test.mjs]
- [x] T005 用现有注册 App 普通入口及原根用例回放登录、恢复、同会话建家进入我的/首页、家庭与进展交接、Safety、迟到、切换、已核支持和退出，登记生命周期原用例及共同测试夹具 [REQ:V1-C20] [VERIFY:test:tests/family-entry/lifecycle.test.mjs]

- [x] T107 U19 转介组件当前真实会话失效，通过原普通家庭宿主的同Case/视图/会话 callback 清除原活动会话并只交还既有明确登录资格；核真实三参原接线、晚到旧callback、Case/人切换、受限/无许可、非401及原Scope，原FE016真实组件与组合普通PG同案再登录合法读取零业务写 [REQ:U19] [VERIFY:test:tests/family-entry/lifecycle.test.mjs]

- [x] T006 普通当前成年家庭创建者冷登录在原家庭资料中找回本人仍有效的已获准观察称呼，真实有界分页和本人明确单项条件修改；守双本人原证、同家年龄适用权、同源/同值版、不可辨/未知/失权清旧、同键未知与精确204再读、当前会话401/旧回包隔离；真实原宿主+同案隔离普通PG/TCP 验同一原记录修改及新版冷登与零读写副作用，旧暖态建档/低龄流程独立不动 [REQ:U03] [VERIFY:test:tests/child-profile/component.test.mjs]

- [x] T108 当前原创建家长冷登原家庭后主动找回本人尚未记称呼的未绑定14–17资料；完整可辨后明确选定原人，以真实 created 条件及独立键 PATCH，空204后另行默认分页 GET 核同一人及本人本次称呼/真实值版，重登回原案；未选、不可辨、失权零写，保持原已名及暖态 [REQ:U03] [VERIFY:test:tests/child-profile/component.test.mjs]
