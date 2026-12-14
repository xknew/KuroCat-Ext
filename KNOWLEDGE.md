# 项目知识库导航

本知识库覆盖基于上游 KuroCat 5.2.4 的 KuroCat-Ext：Codex 会话标题通知、未登记会话的并行活动状态与完成清除、Windows 气泡点击跳转、完成提醒点击收起，以及本地化、用量第二行、思考状态、头饰和解锁提示布局的兼容边界；不覆盖上游 KuroCat 全部业务。

- 知识库目录：[docs/discovery](docs/discovery/)
- 概览：[Overview.md](docs/discovery/Overview.md)
- 索引：[Index.md](docs/discovery/Index.md)
- 审查、证据和验证限制：[Review.md](docs/discovery/Review.md)
- 功能、构建及维护：[EXTENSIONS.md](EXTENSIONS.md)
- 标题脚本、测试和配置示例：[integrations/codex](integrations/codex/README.md)

本机源码和安装版均为 KuroCat 5.2.4。Windows 发布版通过仓库的 Tauri CLI 构建并完成本机安装；完成提醒在无悬停 9.5 秒后仍可点击，Win32 鼠标点击已在已有 Codex 窗口打开两条目标会话、核对标题并收起提醒。七条气泡完整窗口布局、多个屏幕与 DPI、以及上游新增模式组合仍待目标环境验收；证据和范围见上述审查入口。

点击导航优先复用运行中 Codex 的实际程序路径；未找到受支持的运行窗口时才冷启动。范围见 [气泡物理点击验收](docs/discovery/气泡物理点击验收.md)。
