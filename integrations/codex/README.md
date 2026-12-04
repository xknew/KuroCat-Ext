# Codex 会话标题通知

`title_bridge.py` 在通知进入 KuroCat 前附加聊天标题，保留原始会话 ID。桌宠原生气泡的点击与完成保留由本仓库的 Windows 定制代码提供，脚本本身不修改气泡界面。

## 安装与配置

1. 安装 Python 3，运行本仓库构建的 Windows KuroCat，并启用其 MCP/AI 伴侣服务。脚本只使用 Python 标准库。
2. 将本目录保存在固定位置，也可以把 `title_bridge.py` 复制到自己的 Codex 配置目录中。
3. 修改 `hooks.example.json` 的每个 `command`，替换 Python 可执行文件和脚本的绝对路径。示例中的 `C:/Python/`、`C:/KuroCat-Ext/` 均是占位路径。
4. 将示例的七类处理器合并到自己的 Codex `hooks.json`，保留已有的其他处理器。配置目录默认是用户主目录的 `.codex`，设置了 `CODEX_HOME` 时使用该目录。
5. 按当前 Codex 版本的要求启用并信任这些 hook 命令。信任记录与命令内容相关，应在目标机器生成，不能复制其他机器的 `config.toml` 或信任摘要。
6. 完全退出并重新启动 Codex，在聊天发送消息，观察开始及完成气泡。已加载聊天可能继续使用旧处理器。

脚本从标准输入接收生命周期 JSON，读取 `state_*.sqlite` 的会话标题；查询失败时回退到 `session_index.jsonl`，再失败则显示会话短编号。标题最多 18 字符，不写入 Codex 数据库。

接收端固定为 `http://127.0.0.1:27420/hook`，HTTP 超时 0.8 秒，hook 示例超时 3 秒。端口与本机 KuroCat 配置不一致时需同步调整脚本。服务不可用时脚本快速返回，不中断正常任务。

示例使用 PowerShell 的 `&` 调用语法，覆盖 `UserPromptSubmit`、`PreToolUse`、`PostToolUse`、`PermissionRequest`、`Stop`、`Interrupt`、`SessionEnd`。已有通知包装器可将相同生命周期 JSON 转交脚本，但本仓库不包含个人通知脚本、数据库或配置副本。

## 验证

在仓库根目录运行：

```powershell
python integrations/codex/test_title_bridge.py
```

9 项测试覆盖标题、重名会话、重命名、索引回退、缺失标题、通知负载、长度及 UTF-8 转发。

这些测试使用临时数据库和模拟 HTTP 调用。目标机器上的 Codex hooks 自动执行仍需按上述步骤单独验收。

## 使用边界

- “本轮回复完成”表示当前回复结束，不表示整个项目完成。
- 当前标题来源依赖 Codex 的内部数据结构，升级后需要复验。
- 可跳转的 Codex 完成气泡保留到点击并成功发起跳转，多条提醒排队显示；工作状态和其他客户端沿用原有超时。
- 提醒只在桌宠本次运行期间保存，同一聊天的新一轮状态会更新原气泡。
- 安装前备份自己的 hooks 和相关配置，回退时仅撤销本次新增的处理器。
