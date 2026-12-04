# 已查阅材料

- 本仓库基于 KuroCat 5.1.9，基线提交 `8aaf8d45ccbfd3127971415a0691b4a7666cebec`，没有 `.codegraph/`；根导航为 `KNOWLEDGE.md`。
- `package.json`、`package-lock.json`、`src-tauri/Cargo.toml` 和 `src-tauri/tauri.conf.json` 包含 TypeScript、Vite、Rust、Tauri 及构建配置。
- 已查阅 `src/agentCompanion.ts`、`src/agentCompanionNavigation.ts`、`src/main.ts`、`src/pet.css`、`index.html`、`src-tauri/src/agent_bubble_navigation.rs`、`src-tauri/src/lib.rs` 和 `src-tauri/src/mcp.rs`。
- `integrations/codex/title_bridge.py` 包含 SQLite 和 JSONL 查询、文案处理及回环 HTTP 转发；相邻测试使用临时数据库和模拟 HTTP。
- `integrations/codex/hooks.example.json` 包含七类生命周期处理器的 PowerShell 命令模板，路径为占位值。
- `scripts/test-browser-agent-navigation.mjs` 通过真实浏览器、Vite 页面和时钟模拟运行 12 项交互测试；其他相关前端测试共 28 项。
- `src-tauri/src/agent_bubble_navigation.rs` 内含会话 ID、区域命中和非法输入测试；已查阅 Windows 构建流程及 `.github/workflows/release.yml`。
- 维护者本机的运行结果在 `EXTENSIONS.md` 中概述；个人路径、配置、聊天数据库、截图、运行日志及 EXE 不作为本仓库内容发布。
- 依赖缓存、生成的前端与 Rust 构建产物不参与知识盘点。原项目其他桌宠、OBS、移动端、官网和模型服务功能未纳入本知识库覆盖范围。

审查时点：2026-12-04。此页仅记录查阅对象；业务结论见 [[ProductModel]]。
