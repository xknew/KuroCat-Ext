# 已查阅材料

- 本仓库当前上游版本为 KuroCat 5.2.2，对应上游提交 `fd3f6f215e4078c37e693ffed9a863cd5935d95c`；最初增强基线为 5.1.9 的 `8aaf8d45ccbfd3127971415a0691b4a7666cebec`。没有 `.codegraph/`；根导航为 `KNOWLEDGE.md`。
- `package.json`、`package-lock.json`、`src-tauri/Cargo.toml` 和 `src-tauri/tauri.conf.json` 包含 TypeScript、Vite、Rust、Tauri 及构建配置。
- 已查阅 `src/agentCompanion.ts`、`src/agentCompanionNavigation.ts`、`src/main.ts`、`src/pet.css`、`index.html`、`src-tauri/src/agent_bubble_navigation.rs`、`src-tauri/src/lib.rs` 和 `src-tauri/src/mcp.rs`。
- `integrations/codex/title_bridge.py` 包含按完整 ID 查询 SQLite/JSONL、一次短暂重查、文案处理及回环 HTTP 转发；相邻 26 项测试使用临时数据库、索引、数据库锁和模拟 HTTP。
- `integrations/codex/hooks.example.json` 包含七类生命周期处理器的 PowerShell 命令模板，路径为占位值。
- `scripts/test-browser-agent-navigation.mjs` 包含 26 项真实浏览器测试，加载气泡控制器、锚点计算与 CSS，使用 Vite 页面及模拟时钟；其他前端测试共 54 项。
- 已查阅 `src/agentCompanionLabel.ts` 的用量格式化、`src/agentCompanion.ts` 的思考状态、`src/main.ts` 的进度加载和更新提示高度同步、`src-tauri/src/progress.rs` 的钓鱼与编织存储及迁移测试。四份 Node/Rust 包清单与锁文件的差异仅含应用版本号。
- 已核对 `src/knittingState.ts`、`src/main.ts` 中的圣诞帽提示与头饰布局，以及 `src-tauri/src/lib.rs` 中的头部横幅和气泡鼠标检测路径。未将上游换装、编织和其他角色整体纳入知识库覆盖范围。
- `src-tauri/src/agent_bubble_navigation.rs` 内含会话 ID、区域命中和非法输入测试；已查阅 Windows 构建流程及 `.github/workflows/release.yml`。
- 已查阅 5.2.2 普通发布版在维护者本机安装后的健康响应、进程和端口归属、EXE 校验、47 个既有设置字段对比、换装文件校验、备份文件清单、钓鱼旧记录与新进度文件对比、气泡截图、Win32 鼠标及 Codex 辅助功能文档标题记录。已查阅 `src-tauri/src/config.rs` 的应用数据路径与 `src-tauri/src/progress.rs` 的旧 WebView 数据扫描路径。个人路径、配置、聊天数据库、截图、运行日志及 EXE 不作为本仓库内容发布。
- 本次气泡数量修复的普通 Windows release 已从当前源码重新构建并安装；本机健康端点返回 5.2.2，监听端口归属新桌宠进程。安装备份逐文件哈希核对通过，原自启动路径和 8 个既有 MCP 辅助进程保留。
- 本机桌宠窗口经回环端点收到 3 条临时并行活动事件；截图观察到 3 条测试气泡同时显示。发送对应结束事件后，后续截图中测试气泡不再显示，原有气泡仍在。
- 已查阅维护者本机会话库、索引和运行日志中两条临时会话与正常聊天的完整 ID 对照，以及标题桥的真实只读查询、本地 HTTP 接收器、脚本部署哈希、两条定点隐藏响应和清理后截图。运行日志含临时会话记录，会话库和索引未查得对应登记；未取得临时会话具体用途的证据。
- 已查阅维护者本机最近会话登记行、未登记临时 ID 查询、最近 Codex 日志线程范围、当前 hooks 命令、桌宠设置与进程健康；未取得实际生命周期 hook 收件负载或桌宠实时气泡列表的直接日志证据。
- 依赖缓存、生成的前端与 Rust 构建产物不参与知识盘点。原项目其他桌宠、OBS、移动端、官网和模型服务功能未纳入本知识库覆盖范围。

审查时点：2026-12-09。此页仅记录查阅对象；业务结论见 [[ProductModel]]。
