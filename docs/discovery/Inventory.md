# 已查阅材料

- 当前源码基于上游 KuroCat 5.2.4，目标提交为 `9c36c2280d9a8015676aabfae67f3facd1123a65`；最初增强基线为 5.1.9 的 `8aaf8d45ccbfd3127971415a0691b4a7666cebec`。没有 `.codegraph/`；根导航为 `KNOWLEDGE.md`。
- `package.json`、`package-lock.json`、`src-tauri/Cargo.toml` 和 `src-tauri/tauri.conf.json` 包含 TypeScript、Vite、Rust、Tauri 及构建配置。
- 已查阅 `src/agentCompanion.ts`、`src/agentCompanionNavigation.ts`、`src/main.ts`、`src/pet.css`、`index.html`、`src-tauri/src/agent_bubble_navigation.rs`、`src-tauri/src/lib.rs` 和 `src-tauri/src/mcp.rs`。
- `integrations/codex/title_bridge.py` 包含按完整 ID 查询 SQLite/JSONL、一次短暂重查、文案处理及回环 HTTP 转发；相邻 26 项测试使用临时数据库、索引、数据库锁和模拟 HTTP。
- `integrations/codex/hooks.example.json` 包含七类生命周期处理器的 PowerShell 命令模板，路径为占位值。
- `scripts/test-browser-agent-navigation.mjs` 包含 27 项 Edge 浏览器测试，加载气泡控制器、锚点计算与 CSS，使用 Vite 页面及模拟时钟；当前 Node 脚本共报告 90 项测试。
- 已查阅 `src/agentCompanionLabel.ts` 的用量格式化、`src/agentCompanion.ts` 的思考状态、`src/main.ts` 的进度加载和更新提示高度同步、`src-tauri/src/progress.rs` 的钓鱼与编织存储及迁移测试，以及 Node、Vite、Rust、Tauri 和 Android 构建配置。
- 已核对 `src/knittingState.ts`、`src/main.ts` 中的圣诞帽提示与头饰布局，以及 `src-tauri/src/lib.rs` 中的头部横幅和气泡鼠标检测路径。未将上游换装、编织和其他角色整体纳入知识库覆盖范围。
- `src-tauri/src/agent_bubble_navigation.rs` 内含会话 ID、区域命中、非法输入及七个有效点击区域的测试；`src-tauri/src/lib.rs` 使用其过滤结果。已查阅 Windows 构建流程及 `.github/workflows/release.yml`。
- 已查阅 5.2.4 上游新增的 `src/core/stageArbiter.ts`、`src/companion/director.ts`、`src/overheadStack.ts` 及其在 `src/main.ts` 的装配，并检查气泡原生命中区域、Windows 鼠标释放回退、Codex URI ID 校验和权限边界。
- `src-tauri/src/agent_bubble_navigation.rs` 枚举 Codex 窗口、读取进程实际路径并传递受控 URI；未找到运行窗口时调用应用执行别名，再回退系统协议。Windows release 仍使用 Tauri CLI。
- 已查阅 `src/agentCompanionLabel.ts` 的状态文案映射、`locales/en-US.json`、`src/i18n.ts`，以及浏览器中的内置文案本地化、原始标题与点击收起组合测试。已核对自动合并后的 `src/main.ts`、`src-tauri/src/lib.rs` 和 `src/pet.css` 与上游之间的定制差异。
- 5.2.3 基线曾通过 TypeScript/Vite 构建、63 项 Node 回归、27 项 Edge 交互、26 项 Python 测试及 246 项 Rust 测试；该记录对应 5.2.3 源码。
- 已查阅 5.2.2 普通发布版在维护者本机安装后的健康响应、进程和端口归属、EXE 校验、47 个既有设置字段对比、换装文件校验、备份文件清单、钓鱼旧记录与新进度文件对比、气泡截图、Win32 鼠标及 Codex 辅助功能文档标题记录。已查阅 `src-tauri/src/config.rs` 的应用数据路径与 `src-tauri/src/progress.rs` 的旧 WebView 数据扫描路径。个人路径、配置、聊天数据库、截图、运行日志及 EXE 不作为本仓库内容发布。
- 已查阅 5.2.3 普通发布版安装记录、健康响应、监听进程归属和 EXE 哈希；备份清单中的 570 个数据文件逐文件核对哈希。47 个既有设置字段及换装、钓鱼、编织文件与升级前一致，原自启动路径和 6 个 MCP 辅助进程保留。标题桥部署文件与仓库源码哈希一致。
- 5.2.3 正式窗口经已部署标题桥和回环端点收到 3 条临时并行活动事件；截图观察到 3 条测试气泡同时显示。发送对应结束事件后，后续截图中测试气泡不再显示，原有气泡仍在。本次未注入原生鼠标点击。
- 已对 5.2.4 源码执行前端构建、90 项 Node 测试、26 项 Python 测试、269 项 Rust 测试（另有 4 项忽略）及 4 项气泡导航模块测试。Windows release 通过仓库 Tauri CLI 构建。
- 本机 `E:/KuroCat/KuroCat.exe` 的版本与健康端点为 5.2.4；窗口复用修正版安装备份含 573 个数据文件，逐项哈希核对通过，自启动与 4 个 MCP 辅助进程保留。记录见 `../../../kurocat-v524-window-reuse-install.json`。
- `../../../../outputs/kurocat-click/v524-native-click-navigation-acceptance.json` 与 `../../../../work/v524-native-click-before.png`、`../../../../work/v524-native-click-after.png` 记录窗口复用修正前 5.2.4 的 Win32 点击：完成提醒无悬停 9.5 秒仍显示，命中气泡后 Codex 激活并显示目标文档标题，提醒收起。
- 2026-12-14 在 2D 与 3D 模式向七个临时 session key 派发状态事件。每种模式的当前窗口截图均显示六个验收气泡及一个当前 Codex 气泡；七个验收会话清理后截图只剩 Codex 气泡。运行位置在左侧 1920×1080 副显示器，窗口 DPI 为 96。截图和结构化记录见 `../../../../outputs/kurocat-click/v524-seven-bubble-layout-acceptance.json`、`../../../../work/v524-seven-bubble-layout.png`、`../../../../work/v524-seven-bubble-cleanup.png`、`../../../../work/v524-seven-bubble-3d.png`、`../../../../work/v524-seven-bubble-3d-cleanup.png`。
- 已查阅维护者本机会话库、索引和运行日志中两条临时会话与正常聊天的完整 ID 对照，以及标题桥的真实只读查询、本地 HTTP 接收器、脚本部署哈希、两条定点隐藏响应和清理后截图。运行日志含临时会话记录，会话库和索引未查得对应登记；未取得临时会话具体用途的证据。
- 已查阅维护者本机最近会话登记行、未登记临时 ID 查询、最近 Codex 日志线程范围、当前 hooks 命令、桌宠设置与进程健康；未取得实际生命周期 hook 收件负载或桌宠实时气泡列表的直接日志证据。
- 依赖缓存、生成的前端与 Rust 构建产物不参与知识盘点。原项目其他桌宠、OBS、移动端、官网和模型服务功能未纳入本知识库覆盖范围。

- 已运行应用别名与实际程序路径的对照探测，记录跳转前后各 Codex 窗口的句柄、进程与文档标题；记录见 `../../../../outputs/kurocat-click/codex-window-reuse-before-fix.json`、`../../../../outputs/kurocat-click/codex-window-reuse-direct.json`。
- 当前安装版的两次 Win32 点击记录原窗口文档标题、前台采样、相同窗口句柄集合及提醒收起；第一条真实等待 9.5 秒，见 `../../../../outputs/kurocat-click/v524-window-reuse-acceptance.json`。导航模块 5 项 Rust 测试通过，发布版经 Tauri CLI 构建。

审查时点：2026-12-14。此页仅记录查阅对象；业务结论见 [[ProductModel]]。
