# Codex本地会话

## 摘要与别名

别名为本机会话目录。为 [[按聊天标题提醒]] 提供标题，为 [[点击气泡打开对话]] 提供原始会话 ID 和本机聊天目标。

## 数据与边界

转发脚本读取 `CODEX_HOME` 指定目录，未设置时使用用户主目录的 `.codex`。优先只读查询最新可用 `state_*.sqlite` 的 `threads` 表，再回退 `session_index.jsonl`。不把数据库或个人配置加入仓库。

跳转仅接受有效 Codex 会话 UUID，由本机系统协议处理器打开对应聊天。系统接受请求不代表聊天仍存在，也不发送新消息。该路由是当前客户端观察到的行为，未来兼容性见 [[标题与版本兼容风险]]。

## 证据与置信度

`integrations/codex/title_bridge.py` 及相邻测试、`src/agentCompanionNavigation.ts`、`src-tauri/src/agent_bubble_navigation.rs`。高：查询、身份校验和维护者本机跳转；目标机器加载见 [[当前聊天自动加载验收]]。

## 相关

[[本地标题解析]]、[[会话状态通知流程]]、[[本机运行约束]]。
