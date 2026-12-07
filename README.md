# Skills Manager Web

在 WSL 运行服务，通过浏览器管理本地 AI Agent 技能。独立实现，不依赖原 Skills Manager 项目或其 CLI。

需要 Node.js 22.12 或更新版本。导入 Git 来源时还需要 Git。界面使用 [OpenUI 的 React 组件](https://github.com/thesysdev/openui/tree/main/packages/react-components)，通过 Vite 构建。

```bash
npm ci
npm start
```

`npm start` 会先构建界面，再启动本地服务。在 Windows 或 WSL 的浏览器打开 **http://localhost:8765**。服务仅监听 `127.0.0.1`。按 `Ctrl+C` 停止。

```bash
npm start -- --port 8888
npm start -- --data-dir /path/to/skills-library
```

## 使用

- **技能库**：从本地目录或 HTTPS Git 仓库导入。预览会扫描 `SKILL.md`，可以逐项选择；本地来源支持 `~/`，Git 来源支持 `owner/repo`。
- **Agent 工作空间**：查看 Codex、Claude Code、共享目录 `.agents/skills`、Gemini CLI、Cursor 和 OpenCode 中已有的技能。打开技能可以预览 Markdown、查看原文，或复制到技能库。
- **工作空间发现**：侧栏只显示技能目录已存在的工作空间，空目录也会显示。目录存在不代表已安装对应软件。部署列表默认遵循同一规则，可以展开“其他支持的工具”；部署到新工具时会创建相应技能目录。
- **部署**：打开库内技能，切换目标 Agent 的开关。部署创建软链接，同名目录会报冲突，不会覆盖。
- **更新**：在技能详情中选择“从来源更新”。本地来源重新复制，Git 来源拉取默认分支的最新内容。指向库内副本的部署链接继续生效。
- **移除和删除**：关闭 Agent 开关只移除指向本项目技能库的链接。先移除全部部署，再从技能库删除副本；来源文件保留。

已有技能仅供浏览，直到你主动导入或部署。导入已有 Agent 技能后，其原位置仍是原有文件，可能与部署路径同名；此时会显示冲突，需要你自行决定如何处理原文件。

## 技能分组与组合使用

在“技能分组”中新建分组，勾选库内技能，再用上下按钮安排顺序。整组协作说明记录共同目标，每一步可以补充职责、输入输出和交接条件。同一技能可以加入多个组，文件仍只保存一份。

打开分组后，可以查看组内技能、复制组合指令，或将整组部署到指定 Agent。复制的指令供 Agent 按任务使用，管理器保存顺序和说明。部署会先检查整组是否有同名冲突，再补齐未部署的技能；操作失败时撤回本次已更改的链接。

分组共享实际部署状态。“移除已部署”会关闭这些技能在所选 Agent 的部署，其他包含它们的分组也会显示新状态。编辑分组不会自动改变部署；删除分组只删除分组记录。技能被分组引用时，需要先从分组移除，才能删除技能。

技能库可以按分组筛选，也可以单独查看未分组技能。分组支持 JSON 导入、导出，执行顺序和说明一并保留。导入前需先导入其中引用的技能；同名分组或缺少技能会阻止整批导入。导出文件可以随仓库保存，换一个技能库后按技能目录名重新匹配，不依赖原来的本地 ID。[示例文件](skill-groups.example.json) 包含 Git 仓库贡献和文档质量两个可导入组合。

## 仓库技能库

[`skills/`](skills/README.md) 随仓库保存 12 个技能，包括 `rederive` 代码学习、`doc-ci` 文档检查、代码审查和贡献写作技能。每个目录包含 `SKILL.md` 及其配套资源，可以随 Git 提交、审阅和更新。

贡献技能使用 `git-*` 前缀，适用于 GitHub 和 GitLab。`git-pr` 起草 GitHub PR 或 GitLab MR，`polish-pr` 完成独立的最后一轮编辑。

下载仓库后，在网页选择“添加技能”，输入本地仓库的 `skills/` 目录，预览后选择要导入的技能，再按需部署到 Agent。来源和更新都使用本地文件，无需再从上游下载技能。文档中的上游网址用于来源署名和溯源。

例如，`rederive` 的教学说明、两个分析脚本和 MIT 许可证都在 [`skills/rederive/`](skills/rederive/) 中。离线使用时传入本地代码目录：`$rederive /path/to/local/repo`。技能所用的 Agent 和 Bash、Git、Python 等工具需事先准备；离线运行 Web 管理器还需提前安装 npm 依赖。

`doc-ci` 的一次调用依次执行脚本检查、Agent 上下文分析和结果合并。它支持英文 Markdown 和纯文本。完整 ASD-STE100 词典需要在本地从官方 PDF 生成，生成器和步骤见[词典设置](skills/doc-ci/references/check-contract.md#local-dictionary-setup)。受再发布限制的完整词典与个人项目工作记录保留本地，不加入 Git。离线迁移 `doc-ci` 时，另行备份本地词典；检查脚本运行时不访问网络。

## 存储与范围

默认数据目录是 `~/.skills-manager-web`：`library.json` 保存来源、分组、协作顺序和元数据，`skills/` 保存技能副本，`tmp/` 用于 Git 下载和导入暂存。设置 `TMPDIR` 时，暂存文件改放到 `$TMPDIR/skills-manager-web`。备份时应包含整个数据目录。迁移数据目录前先移除部署，搬迁后再重新部署。

支持常见的 `SKILL.md` frontmatter `name`、`description`，包括引号和多行文本；这不是完整的 YAML 解析器。Markdown 预览跳过原始 HTML 和图片，原文仍可完整查看。技能发现最多递归 5 层，跳过 `.git`、`node_modules` 和 `.cache`。导入会拒绝指向技能目录外部的链接，并把内部链接复制为实际内容。

当前用于单用户本机管理，不提供局域网访问、账户登录、市场搜索或项目工作空间。Git 使用默认分支，通过 HTTPS 下载；不支持在地址里附带凭据。更新会替换库内文件，库内直接修改的内容不会合并，请在来源目录修改。请只导入你信任的技能。

同时运行服务时，每个实例应使用独立的数据目录。不要与外部程序同时编辑 `library.json`。正常关闭会清理尚未导入的 Git 预览，异常退出留下的暂存文件可以在停止服务后清理。

## 开发与验证

See the [performance results](docs/performance.md) and [application invariants](docs/invariants.md) for measurements, test scope, and known limits.

```bash
npm run build
npm run dev
npm run check
npm test
npm run test:skills
```

`frontend/` 保存 React 页面和布局样式，`src/` 保存 Node.js 服务与技能管理逻辑。构建结果在 `dist/`，不加入 Git。修改界面后重新运行 `npm run build` 并刷新浏览器；也可以在另一个终端运行 `npm run dev:ui`，持续重建前端。

`npm test` 会先构建界面。测试使用独立的临时 home 和数据目录，不访问真实 Agent 技能。可以用 `TMPDIR` 指定测试文件的位置。测试覆盖本地导入、已有技能浏览、软链接部署、冲突处理、来源更新、批量导入失败回滚、本机 HTTP 校验及构建资源的访问边界；Git 网络下载和浏览器交互需要另外验证。

`npm run test:skills` 使用 Python 运行 `doc-ci` 的脚本测试，覆盖文档规则、Markdown 处理、词汇候选和 Agent 审查交接。它使用自编测试词表，不需要完整词典或 PDF 解析库；运行时优先使用 `TMPDIR`，否则使用用户缓存目录。
