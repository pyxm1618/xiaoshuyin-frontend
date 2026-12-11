# Tasks · FE-003 当前主案与只读交接

- [x] T001 用五个已发布 GET 核对本人、家庭及唯一主案，读取准确版详情与七字段授权回访。验无案/失权/歧义、同案版变化、空与未知、Safety 优先和过期响应 [REQ:U04] [VERIFY:test:tests/fe-003/current-case-journey.test.mjs]
- [x] T002 在现有正常登录页接只读进展。已核普通管理者主动打开 FE-004 同案首述，退出先清组件再重读原案，换案换家或会话失效撤下旧视图。验证无个人数据 URL、无隐式交接及 FE-003 零写 [REQ:V1-C20] [VERIFY:test:tests/fe-003/current-case-journey.test.mjs]
- [x] T003 登记并复验已接通的普通入口读控制器、当前案恢复和真实页面映射，明确区分缺案、未知、权限与 Safety，以只读方式交接 FE-004 [REQ:U04] [VERIFY:test:tests/family-entry/journey.test.mjs]
