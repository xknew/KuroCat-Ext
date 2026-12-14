# KuroCat-Ext：Codex 会话气泡增强

本 fork 基于 KuroCat 5.2.4，对应上游提交 `9c36c2280d9a8015676aabfae67f3facd1123a65`，保留原项目许可与署名。当前新增功能适用 Windows Codex 桌面客户端，是源码定制能力；上游新技能生态未承载该气泡定制，尚未实现可独立加载的气泡插件。

## 功能

- 聊天标题提醒：开始、工具执行、权限请求和本轮完成通知附带对应标题；按完整 ID 查找本地标题，同名聊天仍使用不同会话 ID。未登记活动状态仍用短编号显示，完成后清除临时气泡；已登记但无标题的聊天也显示短编号。
- 点击跳转：点击气泡优先在运行中的 Codex 客户端打开对应聊天，支持键盘激活；通过窗口所属进程的实际程序路径传递受控会话 URI，避免应用别名激活另一实例。未找到运行窗口时才使用别名冷启动，再回退系统协议。透明空白继续穿透，气泡按下不拖动猫咪。
- 完成保留：可跳转的 Codex 完成气泡没有自动消失计时器，点击且系统接受打开请求后收起。打开失败保留以便重试。
- 多条提醒：最多显示 7 条，原生层同步接收最多 7 个有效点击区域；进行中的聊天状态优先，未读完成提醒按顺序使用剩余位置并排队，不因 12 个临时会话上限丢弃。
- 用量第二行：事件提供费用、币种、Token 或缓存读写信息时显示，第二行也可点击跳转；标题桥只透传已有字段，不主动查询或计算用量。
- 状态本地化：内置状态按桌宠语言显示，自定义标题与原始会话 ID 保持不变；翻译后的完成提醒仍保留到点击打开。

工作等临时状态仍按原时限显示，悬停或键盘聚焦暂停计时。完成提醒仅保存在当前桌宠进程内，重启会清空；相同聊天进入下一轮时更新原气泡。隐私模式暂时隐藏提醒。锁定穿透时沿用 Alt 临时交互。

气泡沿用上游社区头饰避让和圣诞帽解锁提示布局，单/双行或窗口布局更新后同步原生点击区域。普通气泡保留节点回收优化，分组考虑用量；可点击气泡只复用同一 UUID 的节点，离场时立即清除跳转身份。思考状态持续托腮，服从真实输入、自动打字和隐私、喂食、钓鱼等状态。

## 使用与构建

标题转发脚本、测试及脱敏 hook 示例见 [integrations/codex](integrations/codex/README.md)。仅编译桌宠不会自动修改用户的 Codex 配置。

标题桥无法确认标题时在 50 毫秒后重查一次；未登记活动事件继续以短编号显示，完成时清除临时状态，不生成持久提醒。数据库不可用不视为会话不存在的证明。现有 hook 与 notify 共用固定脚本路径时，可备份并原子替换该脚本，无需重新编译桌宠。登记时序、查询异常与过期索引的边界见脚本说明。

Windows 构建需要 Node.js 22、Rust stable、Visual Studio C++ 构建工具及 WebView2。沿用上游构建流程：

```powershell
npm ci
npm run tauri -- build --no-bundle
```

产物为 `src-tauri/target/release/KuroCat.exe`。替换正在运行的版本前，备份旧 EXE、应用数据和 WebView 数据。5.2.2 为钓鱼与编织增加进度持久化和旧数据恢复，但聊天完成提醒仍不跨重启保留。官方更新可能覆盖这些源码定制能力；同步上游后应重新构建并验收。本仓库不提交个人设置、聊天数据、截图或构建产物。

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

当前 5.2.3 的 TypeScript/Vite 生产构建、Windows 普通 release 构建、26 项标题脚本测试、63 项前端回归、27 项真实 Edge 交互及 246 项 Rust 测试通过。另有 4 项上游忽略测试，涉及真实浏览器密码检测、技能源及更新镜像网络验证。浏览器覆盖 3 条活动状态与 4 条完成提醒同时显示、本地化与点击组合、控制器节点身份、保留与排队、双行用量交互、思考动作协调和头饰锚点；不加载完整应用或原生命中循环。Rust 额外验证全部七个有效热区及无效区域过滤。

本机 Cargo 测试 EXE 导入 `TaskDialogIndirect`，需要 Common Controls 6 清单；未声明时可能在测试运行前报入口点缺失。本次本地测试产物补入该清单后运行，未修改发行源码或已安装程序。Node 实际使用 22 版，避免系统旧 Node 的语法错误被错误的零退出码掩盖。5.2.3 已正式安装并验证基本窗口显示；原生鼠标和完整组合验收范围见下文。

此前 5.2.2 普通 release 在独立设置、应用数据和 WebView 目录运行，健康响应为 5.2.2。Win32 鼠标输入确认用量第二行前后台点击、目标聊天标题、真实等待 10 秒保留、猫咪舞台位置和空白穿透；缩放与 2D/3D/Naiwa 切换后点击有效。4 条双行气泡、圣诞帽提示叠放及独立关闭通过截图和鼠标核对；合成编织进度和佩戴偏好在独立进程重启后恢复。此证据来自普通发布二进制的隔离运行，个人数据迁移和正式安装后验收另行记录。

此前 5.2.2 的同源 `tauri/devtools` release 验证构建也已生成，但本机 WebView 未开放调试端口，因此没有当前版本完整 DOM 或控制台验收结果。社区配饰实物、更新说明展开/收起与聊天气泡组合、全部贴边位置、多显示器与 DPI 组合尚未原生复验。浏览器中的 24 小时是时钟模拟；系统接受跳转不保证目标聊天仍存在。其他设备、未来客户端版本和 hooks 自动加载需重新验证。

本机已由 5.2.2 升级为普通发布版 5.2.3，EXE 与本次构建哈希一致。旧 EXE、应用数据和完整 WebView 的 570 个数据文件已备份并核对；47 个既有设置字段、换装、钓鱼、编织文件和自启动路径保持一致，6 个 MCP 辅助进程保留。健康响应为 5.2.3，监听端口归属新桌宠进程。通过已部署标题桥发送三条临时活动状态，实际窗口同时显示三条测试气泡；结束清理后测试气泡消失，原有提醒仍在。标题桥部署文件与仓库源码哈希一致。这是合成回环事件，不能表述为三个真实聊天的自动 hooks 已验收。新版原生前后台点击、七条气泡布局及技能/咖啡馆组合尚未复验，旧版点击与个人进度迁移的证据边界见 [审查记录](docs/discovery/Review.md)。

## 维护入口

- [项目知识库导航](KNOWLEDGE.md)
- [实现范围和验证限制](docs/discovery/Review.md)
- 气泡状态、显示、计时：`src/agentCompanion.ts`
- 布局和热区同步：`src/main.ts`、`src/pet.css`
- 原生点击和受控跳转：`src-tauri/src/agent_bubble_navigation.rs`、`src-tauri/src/lib.rs`
- 会话 ID 校验：`src/agentCompanionNavigation.ts`
