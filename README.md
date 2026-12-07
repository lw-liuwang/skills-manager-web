# Skills Manager Web

在 WSL 运行服务，通过浏览器管理本地 AI Agent 技能。独立实现，不依赖原 Skills Manager 项目或其 CLI。

需要 Node.js 22 或更新版本。导入 Git 来源时还需要 Git；没有 npm 运行依赖，无需执行 `npm install`。

```bash
npm start
```

在 Windows 或 WSL 的浏览器打开 **http://localhost:8765**。服务仅监听 `127.0.0.1`。按 `Ctrl+C` 停止。

```bash
npm start -- --port 8888
npm start -- --data-dir /path/to/skills-library
```

## 使用

- **技能库**：从本地目录或 HTTPS Git 仓库导入。预览会扫描 `SKILL.md`，可以逐项选择；本地来源支持 `~/`，Git 来源支持 `owner/repo`。
- **Agent 工作空间**：查看 Codex、Claude Code、共享目录 `.agents/skills`、Gemini CLI、Cursor 和 OpenCode 中已有的技能。打开技能可以读文档，或复制到技能库。
- **部署**：打开库内技能，切换目标 Agent 的开关。部署创建软链接，同名目录会报冲突，不会覆盖。
- **更新**：在技能详情中选择“从来源更新”。本地来源重新复制，Git 来源拉取默认分支的最新内容。指向库内副本的部署链接继续生效。
- **移除和删除**：关闭 Agent 开关只移除指向本项目技能库的链接。先移除全部部署，再从技能库删除副本；来源文件保留。

已有技能仅供浏览，直到你主动导入或部署。导入已有 Agent 技能后，其原位置仍是原有文件，可能与部署路径同名；此时会显示冲突，需要你自行决定如何处理原文件。

## 存储与范围

默认数据目录是 `~/.skills-manager-web`：`library.json` 保存来源和元数据，`skills/` 保存技能副本，`tmp/` 用于 Git 下载和导入暂存。设置 `TMPDIR` 时，暂存文件改放到 `$TMPDIR/skills-manager-web`。备份时应包含整个数据目录。迁移数据目录前先移除部署，搬迁后再重新部署。

支持常见的 `SKILL.md` frontmatter `name`、`description`，包括引号和多行文本；这不是完整的 YAML 解析器。文档按 Markdown 原文显示。技能发现最多递归 5 层，跳过 `.git`、`node_modules` 和 `.cache`。导入会拒绝指向技能目录外部的链接，并把内部链接复制为实际内容。

当前用于单用户本机管理，不提供局域网访问、账户登录、预设、市场搜索或项目工作空间。Git 使用默认分支，通过 HTTPS 下载；不支持在地址里附带凭据。更新会替换库内文件，库内直接修改的内容不会合并，请在来源目录修改。请只导入你信任的技能。

同时运行服务时，每个实例应使用独立的数据目录。不要与外部程序同时编辑 `library.json`。正常关闭会清理尚未导入的 Git 预览，异常退出留下的暂存文件可以在停止服务后清理。

## 开发与验证

```bash
npm run dev
npm run check
npm test
```

测试使用独立的临时 home 和数据目录，不访问真实 Agent 技能。可以用 `TMPDIR` 指定测试文件的位置。测试覆盖本地导入、已有技能浏览、软链接部署、冲突处理、来源更新、批量导入失败回滚及本机 HTTP 请求校验；Git 网络下载需要另外验证。
