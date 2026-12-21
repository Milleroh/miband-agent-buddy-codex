# Codex 状态上报脚本 0.1.1

已配置 0.1.0 的用户只需更新两个 Python 文件。请在任务结束后备份原脚本，将 report.py 和 reconcile.py 一起复制到 ~/.codex/miband-buddy/，保留原数据库、bundle 和 Hooks 配置。不要再次执行 init。定时核对程序下次运行时读取新代码。若 Codex 提示重新审核，请检查后授权。

首次安装请按[项目接入说明](https://github.com/Milleroh/miband-agent-buddy-codex/tree/codex-v0.1.1#开发与接入)配置 Hooks 与每 60 秒运行一次的 reconcile.py。Mac 应用不会自动安装这些脚本。

脚本优先核对会话和轮次。会话标识变化时，可通过唯一匹配的轮次确认结束。对于历史中找不到的普通运行记录，桌面活跃列表也不包含对应会话时，连续至少 6 次核对且持续至少 5 分钟后，脚本将 Buddy 状态标记为取消，不会终止 Codex 任务。新活动重置计时。等待确认的任务不参与超时清理。

核对依赖 Codex 本地 SQLite 数据结构。两个数据源同时遗漏长时间无事件的真实任务时，手环可能提前显示空闲。
