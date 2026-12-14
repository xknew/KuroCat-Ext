# 项目知识库导航

本知识库覆盖基于上游 KuroCat 5.2.4 的 KuroCat-Ext：Codex 会话标题通知、未登记会话的并行活动状态与完成清除、Windows 气泡点击跳转、完成提醒点击收起，以及本地化、用量第二行、思考状态、头饰和解锁提示布局的兼容边界；不覆盖上游 KuroCat 全部业务。

- 知识库目录：[docs/discovery](docs/discovery/)
- 概览：[Overview.md](docs/discovery/Overview.md)
- 索引：[Index.md](docs/discovery/Index.md)
- 审查、证据和验证限制：[Review.md](docs/discovery/Review.md)
- 功能、构建及维护：[EXTENSIONS.md](EXTENSIONS.md)
- 标题脚本、测试和配置示例：[integrations/codex](integrations/codex/README.md)

本机源码已更新至上游 5.2.4，TypeScript/Vite 构建、90 项 Node 回归（含 27 项 Edge 浏览器交互）及 269 项 Rust 测试通过；本机已安装版本仍为 5.2.3。5.2.4 尚未构建发布版或安装，原生鼠标、七条气泡布局及与上游新模式的组合仍待复验；证据和范围见上述审查入口。
