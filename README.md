# Academic Homepage (`qzq.ac`)

数据与界面解耦的个人学术主页，已适配 **Cloudflare Workers（Static Assets）** 与 **Cloudflare Pages（Pages Functions）** 双部署方式。

## 目录结构

```text
.
├── public/                     # 静态资源目录（Workers Assets 与 Pages 共用）
│   ├── index.html              # 页面入口
│   ├── data.json               # 个人资料、研究方向、项目、动态数据
│   ├── favicon.svg             # 站点图标
│   ├── robots.txt              # 搜索引擎规则
│   ├── _headers                # 安全响应头与缓存策略
│   └── _redirects              # 路径重定向（如 /cv -> /cv.pdf）
├── src/
│   ├── api.js                  # 共享边缘 API 逻辑（/api/health, /api/profile）
│   └── worker.js               # Cloudflare Workers 入口
├── functions/
│   └── api/[[path]].js         # Cloudflare Pages Functions 入口
├── scripts/
│   └── check.mjs               # 本地数据与脚本校验
├── wrangler.jsonc              # Cloudflare Workers 配置（默认）
├── wrangler.pages.jsonc        # Cloudflare Pages CLI 配置
└── package.json
```

## 本地开发与校验

```bash
npm install
npm run check          # 校验 data.json、index.html 内联脚本及边缘 API

# Cloudflare Workers 本地预览
npm run dev

# Cloudflare Pages 本地预览
npm run pages:dev
```

## 部署到 Cloudflare

### 方式一：Cloudflare Workers（推荐，Workers + Static Assets）

- **Git 自动部署（Cloudflare Dashboard）**：
  1. 进入 **Workers & Pages -> Create -> Workers -> Import a repository**，关联 `shujing422/home`。
  2. 构建命令填 `npm run build`（或留空），部署命令保持默认 `npx wrangler deploy`。
  3. Cloudflare 会自动读取根目录 `wrangler.jsonc`，将 `public/` 作为静态资源托管，并将 `/api/*` 路由至 `src/worker.js`。
- **CLI 手动部署**：
  ```bash
  npx wrangler login
  npm run deploy
  ```

### 方式二：Cloudflare Pages

- **Git 自动部署（Cloudflare Dashboard）**：
  1. 进入 **Workers & Pages -> Create -> Pages -> Connect to Git**，关联 `shujing422/home`。
  2. **Build command**：`npm run build`（或留空）
  3. **Build output directory**：`public`
  4. Cloudflare Pages 会自动识别 `functions/api/[[path]].js` 提供 `/api/*` 接口，并应用 `public/_headers` 与 `public/_redirects`。
- **CLI 手动部署**：
  ```bash
  npx wrangler login
  npm run pages:deploy
  ```

## 日常内容维护

- 更新简介、论文、项目、动态、荣誉与技能：直接编辑 `public/data.json`。
- 更新学术简历：将编译好的 `cv.pdf` 放入 `public/cv.pdf`（访问 `/cv` 会自动跳转）。
- 修改后运行 `npm run check` 验证无误再推送至 `main` 分支即可触发自动部署。
