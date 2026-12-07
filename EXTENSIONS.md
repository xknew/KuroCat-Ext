# KuroCat-Ext：Codex 会话气泡增强

本 fork 基于 KuroCat 5.2.1，对应上游提交 `f436fab086110260a8a59b15d41a02727632cebf`，保留原项目许可与署名。当前新增功能适用 Windows Codex 桌面客户端，是源码定制能力；尚未实现可独立加载的气泡插件。

## 功能

- 聊天标题提醒：开始、工具执行、权限请求和本轮完成通知附带对应标题；同名聊天仍使用不同会话 ID。
- 点击跳转：点击气泡打开对应 Codex 聊天，支持键盘激活；透明空白继续穿透，气泡按下不拖动猫咪。
- 完成保留：可跳转的 Codex 完成气泡没有自动消失计时器，点击且系统接受打开请求后收起。打开失败保留以便重试。
- 多条提醒：最多显示 4 条，未读完成提醒按完成顺序排队补位，不因 12 个临时会话上限丢弃。

工作等临时状态仍按原时限显示，悬停或键盘聚焦暂停计时。完成提醒仅保存在当前桌宠进程内，重启会清空；相同聊天进入下一轮时更新原气泡。隐私模式暂时隐藏提醒。锁定穿透时沿用 Alt 临时交互。

气泡沿用上游头饰避让和圣诞帽解锁提示布局，布局更新后同步原生点击区域。普通气泡保留节点回收优化；可点击气泡只复用同一 UUID 的节点，离场时立即清除跳转身份。

## 使用与构建

标题转发脚本、测试及脱敏 hook 示例见 [integrations/codex](integrations/codex/README.md)。仅编译桌宠不会自动修改用户的 Codex 配置。

Windows 构建需要 Node.js 22、Rust stable、Visual Studio C++ 构建工具及 WebView2。沿用上游构建流程：

```powershell
npm ci
npm run tauri -- build --no-bundle
```

产物为 `src-tauri/target/release/KuroCat.exe`。替换正在运行的版本前，备份旧 EXE 和设置。官方更新可能覆盖这些源码定制能力；同步上游后应重新构建并验收。本仓库不提交个人设置、聊天数据、截图或构建产物。

## 测试与验收范围

```powershell
python integrations/codex/test_title_bridge.py
node --experimental-strip-types --test scripts/test-agent-companion-label.mjs scripts/test-agent-companion-navigation.mjs scripts/test-cat2d-math.mjs scripts/test-fishing-modes.mjs scripts/test-handover-compat.mjs scripts/test-handover-stage.mjs scripts/test-key-bubbles.mjs scripts/test-name-tag-3d.mjs scripts/test-obs-eye-anchor.mjs scripts/test-v520-features.mjs
cargo test --manifest-path src-tauri/Cargo.toml
```

浏览器交互测试需要额外安装 Playwright，默认使用 Windows 标准位置的 Edge，也可通过 `KUROCAT_BROWSER` 指定浏览器可执行文件：

```powershell
npm install --no-save --package-lock=false playwright
node --test scripts/test-browser-agent-navigation.mjs
```

Playwright 位于仓库外时，可将 `KUROCAT_PLAYWRIGHT_MODULE` 设为其 `index.mjs` 的文件 URL。该工具仅用于本地验收，不作为生产依赖。

基于 5.2.1 的验证包括 9 项标题脚本测试、51 项前端回归、19 项真实 Edge 浏览器测试，以及 209 项 Rust 测试（上游另有 2 项忽略测试），均通过；TypeScript、Vite 和 Windows 普通 release 构建通过。浏览器覆盖控制器、节点回收边界及头饰锚点，不加载完整应用或原生命中循环。

完整应用验收使用同源、额外启用 `tauri/devtools` 的 release 验证构建，在独立配置和 WebView 数据目录进行。Win32 鼠标输入验证了圣诞帽提示与聊天气泡不重叠、单独关闭帽子提示、缩放及 2D/3D/Naiwa 切换后的气泡点击。Codex 前后台均接受跳转，目标聊天标题在辅助功能文档节点中得到核对；完成提醒移开鼠标真实等待 9.5 秒仍在，点击后移除，猫咪舞台位置不变、空白保持穿透，未记录前端异常。

普通发布构建与上述验证构建分别保留，不能将验证构建的运行结果表述为普通发布二进制的直接验收。浏览器中的 24 小时为时钟模拟；贴边模式头饰锚点为隔离验证，未覆盖全部贴边位置的原生鼠标操作。系统接受打开请求不保证目标聊天仍存在。其他设备、远程聊天、未来 Codex 版本及目标机器的 hooks 自动加载需要重新验证。

普通发布构建已在维护者本机安装，既有设置字段保持一致，健康响应为 5.2.1。安装后的基本检查通过：完成气泡移开鼠标真实等待 10 秒仍在，Codex 前后台点击均打开目标聊天并收起提醒，目标文档标题和空白穿透得到核对。该结果来自已安装的普通发布二进制；未对其重复验证构建的帽子提示、角色切换和缩放全套操作。

## 维护入口

- [项目知识库导航](KNOWLEDGE.md)
- [实现范围和验证限制](docs/discovery/Review.md)
- 气泡状态、显示、计时：`src/agentCompanion.ts`
- 布局和热区同步：`src/main.ts`、`src/pet.css`
- 原生点击和受控跳转：`src-tauri/src/agent_bubble_navigation.rs`、`src-tauri/src/lib.rs`
- 会话 ID 校验：`src/agentCompanionNavigation.ts`
