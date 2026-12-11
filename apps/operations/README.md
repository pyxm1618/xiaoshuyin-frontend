# 小树荫运营端

使用仓库根目录锁定的 Node 和 Bun。在仓库根目录执行：

```sh
bun install --frozen-lockfile
cd apps/operations
bun install --frozen-lockfile
bun run dev
```

运行 `bun run test` 检查 Staff 响应处理，运行 `bun run build` 做 TypeScript 检查并在 `dist/` 输出浏览器构建。

首页显示当前工作账户的分派，唯一业务请求是 `GET /api/v1/staff/me`。它复用仓库的生成合同、强类型传输和响应校验。运营端独立锁定 React、Refine 和所需对等依赖，构建和测试复用根目录已锁定的 TypeScript 和 Vitest。Vite 是运营应用的直接构建依赖，沿用根锁中的版本。运营包保留单独安装与构建入口，避免改动现有小程序的包、锁文件和治理入口。运营端 TypeScript 配置保留应用代码的严格检查，跳过第三方声明内部的兼容性检查。

直接打开页面会显示未进入。获准的 Account 会话宿主在同一页面运行其受控模块，并从运营端根目录的 `account-session-host.js` 导入 `setOperationsAccountSession`（源码为 `account-session-host.ts`）。宿主取得获准 Account 会话及其 Account、Person 绑定之后传入 `{ accountId, personId, bearerToken }`。宿主换号时传入新绑定，注销或会话失效时传入 `null`。交接作用于同一已挂载页面。生产页面和宿主模块须来自同一份运营构建。

运营页以该会话同源读取，拒绝跳转，禁用请求缓存。会话和分派仅保存在内存中。「退出运营页」清空本页会话及分派，账户级注销由 Account 会话宿主负责。真实账户会话发放和获准的目标 HTTPS 环境待联验。
