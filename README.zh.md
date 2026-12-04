# dsh-github-market

[English](README.md) | 中文

**DeepSeek Harness 里的插件市场**：在 Web 的 **Plugins** 页面新增一个「插件市场」标签页，
列出带 GitHub topic [`dsh-plugin`](https://github.com/topics/dsh-plugin) 的仓库，
并用 DSH 自带的安装流程安装。

![DSH 的 Plugins 页面里的「插件市场」标签页：搜索框、仅显示 dsh 仓库的复选框、排序菜单，以及带「安装」「GitHub」按钮的插件卡片](docs/marketplace.png)

## 功能

- **浏览** topic：每张卡片显示描述、星标数、语言、最近更新时间、topic 标签和 GitHub 链接。
- **搜索**：由 Host 调用 GitHub 搜索接口（输入停止约 300 ms 后发起）。
- **排序与翻页**：按星标最多或最近更新排序，**加载更多**逐页展开。
- **过滤**：只显示名称含 `dsh` 的仓库——**默认关闭**，所以默认列出整个 topic。
- **安装**：走 Plugins 页面自己的安装对话框，把仓库作为 Git spec
  （`github:<owner>/<repository>`）交给 DSH；pnpm 安装、bundle 校验、激活以及失败/取消的处理全部复用 DSH。

## 安装

要求：带 Web GUI 的 DeepSeek Harness（在 `0.2.2-rc.5` 上测试过），以及 DSH 使用的包管理器。

**在 Web 界面里**

1. 侧栏打开 **Plugins**。
2. **Add plugin** → 粘贴 `github:lfchen2017/dsh-github-market` → **安装**。

**命令行**

```bash
dsh plugin add github:lfchen2017/dsh-github-market
```

安装后 bundle 会立即激活（启用 HMR 的 profile 当场生效，否则重启）。
打开 **Plugins**，选择**插件市场**标签页。

## 配置

该 row 从 profile 的 `cordis.patch.yml` 读取可选字段，全部有默认值，可以完全不配：

| 字段 | 默认值 | 含义 |
|---|---|---|
| `topic` | `dsh-plugin` | 要列出的 GitHub topic；只允许字母、数字、`.`、`_`、`-`。 |
| `perPage` | `20` | 每次请求的仓库数量，5–50。 |
| `cacheTtlMs` | `600000` | 单次查询结果缓存时长，30 秒–24 小时。 |
| `timeoutMs` | `15000` | 单次上游请求超时，2–60 秒。 |
| `maxPage` | `50` | 路由最多应答到第几页，1–100。 |
| `token` | 空 | 可选 GitHub token，作为 bearer 凭据提高限流额度。只放在 profile 里，不要放进页面。 |

```yaml
- id: github-market
  name: dsh-github-market
  config:
    topic: dsh-plugin
    perPage: 30
    token: ghp_…
```

## 数据路径

1. 标签页向本 bundle 的 Host 路由发起请求：
   `GET /api/gh-plugin-market/index.json?q=&sort=&scope=&page=`。
2. Host 侧调用 GitHub 搜索接口：先直连，进程无法直连时改用 Host 的
   `web.fetch` 服务；每个查询缓存十分钟。
3. 两条路都失败时，改用包内自带的 `snapshot.json`，并在界面上标注快照日期与失败原因。

GitHub token 与所有上游流量都留在 Host；页面只收到归一化后的仓库字段。

## 限制

- 安装读取仓库**根目录**的 `package.json`；monorepo 子目录里的插件请用它自己的 spec 安装。
- 仓库必须声明 DSH bundle（`dsh.bundle.patch`），否则 DSH 的安装对话框会报「不是 bundle」。
- 仓库是第三方代码。列表没有可信标记，只有在对话框里明确确认后才会安装。
- 未登录 GitHub 时搜索接口限流很紧；缓存与内置快照能缓解，配置 token 可显著提高额度。
- 快照是某一时点的列表（见 `snapshot.json`），不会与实时结果合并。GitHub 搜索最多返回
  1,000 条，因此计数显示为「已加载 / 总数」，到达上限后翻页停止并给出提示。
- 标签页的**标签文字**使用页面加载时的界面语言；标签页内部的文案仍会随语言切换实时更新。

## 卸载

在 **Plugins** 里关掉该 bundle 即可移除标签页与它的路由，或者直接移除包：

```bash
dsh plugin remove dsh-github-market
```

## 开发

没有依赖、没有构建步骤：包是普通 ESM 加一个浏览器 bundle。用 Node 20+ 跑仓库检查：

```bash
npm run check
```

它会校验清单、补丁、语言资源及其详情文档、快照、图标，以及客户端中英文词典的键是否一致。

从保存下来的 GitHub 搜索响应刷新离线快照：

```bash
node tools/make-snapshot.mjs <saved-response.txt> snapshot.json stars
```

输入是下面这条请求保存下来的响应体：

`https://api.github.com/search/repositories?q=topic:dsh-plugin+dsh+in:name&sort=stars&order=desc`

## 发布本仓库

本包从 Git 安装，不发布到 npm（因此刻意保留 `private`）。
仓库地址为 [lfchen2017/dsh-github-market](https://github.com/lfchen2017/dsh-github-market)，
请给它加上 topics：**dsh-plugin**、**deepseek-harness**、**dsh**、**marketplace**——
其中 `dsh-plugin` 决定它能否出现在本插件市场以及其他 DSH 插件市场里。

逐步命令见 [docs/PUBLISH.md](docs/PUBLISH.md)。

## 许可证

[MIT](LICENSE)