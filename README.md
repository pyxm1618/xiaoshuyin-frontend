# 小树荫前端

小树荫 V1 原生微信小程序的独立工程仓库。阅读 [开发规则](AGENTS.md)、[冻结体验索引](Docs/frontend/README.md)、[工程与验收规范](Docs/frontend/engineering/V1前端开发与验收规范.md) 和 [API 合同同步规范](Docs/frontend/engineering/前后端合同与集成规范.md)。

## 工程进度

FE-001 工程实现及 A 批已合入，T023 仍待实际切网验收。应用入口位于 `apps/miniprogram/`。启动页进入工程探针，覆盖微信运行时、请求生命周期、隔离后端 `GET /api/v1/me` 和分块传输。家长及孩子使用的业务页面仍待各自 Slice 准入，所需的 Step 4 冻结设计和后端能力见规格索引。 [FE-001 规格](specs/001-fe-wechat-runtime-transport/spec.md) · [原实现 PR #24](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/24) · [A 批 PR #29](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/29) · [上游依赖](specs/README.md#上游依赖与开发阻断)

## 验证

安装 Node 26.13.0 和 Bun 1.4.4，运行：

```sh
bun install --frozen-lockfile
bun run verify-all
```

验证包括 Authority、API 合同、Spec 治理、TypeScript、Node 治理自测及 FE-001 的 Vitest 应用测试。对候选分支校验实际差异时使用 `GOVERNANCE_BASE=<exact-main-sha> bun run governance:check --remote`。正式 CI 针对候选 head 运行。原生编译和预览使用微信开发者工具打开仓库根目录的 `project.config.json`。后端探针通过页面输入配置隔离测试服务地址，应用当前无需运行时环境变量。

FE-001 的历史归档在合入基线 `f2060094` 留存的最终候选记录包含原生预览包 107.1 KB、43 项应用测试、隔离后端联调及真机探针。以上数字属于原实现归档。A 批合入时通过 156 项应用测试，24 项任务中完成 23 项，唯一未完成项为 T023。生产 Streaming readiness 尚未验证。该轮真机归档中，最终启动记录附有当轮照片，其余四份 device PASS 的附件只绑定日志。公开 PR 记录未能确认最终候选的独立 Audit 2。后续候选按适用 Slice 重新验证原生构建、联调、E2E、视觉与真机。 [原生构建](tests/evidence/fe-001/native-build.json) · [工程记录](tests/evidence/fe-001/engineering.json) · [启动真机记录](tests/evidence/fe-001/final-device.json) · [PR #24](https://github.com/pyxm1618/xiaoshuyin-frontend/pull/24)

## Spec Kit

```sh
uvx --from git+https://github.com/github/spec-kit.git@0d1be13ed486b6f5737806af24299d5242773b1f specify version
uvx --from git+https://github.com/github/spec-kit.git@0d1be13ed486b6f5737806af24299d5242773b1f specify integration status
```

官方版本 v1.2.1，generic、skills、sh、sequential。技能位于 `.agents/skills/`，按 [规格入口](specs/README.md) 在各自授权的 AI 上下文中执行。官方 generic 属于 IDE/agent prompts 集成，bundled `speckit` 工作流无法命令行派发。各角色在独立上下文运行技能。计划产物齐全后，运行 `specify workflow run .specify/workflows/frontend-audit1.yml`，官方工作流引擎检查前置条件和治理并停在 Audit 1 审查门。工作流选择需有对应审计证据。

仓库保护的预期配置见 `.specify/repository-ruleset-contract.json`。用 `node scripts/check-ruleset.mjs` 核验 GitHub 上的有效规则与真实检查名，并由管理员读取实际 bypass 列表。
