# MiBand Agent Buddy · Codex 桌面版

基于 [JamesGZM/miband-agent-buddy](https://github.com/JamesGZM/miband-agent-buddy) 的 [v0.7.11](https://github.com/JamesGZM/miband-agent-buddy/tree/v0.7.11) 二次开发。感谢 JamesGZM 和上游贡献者。保留[原版说明](README.upstream.md)、提交历史、[AGPL-3.0 许可](LICENSE)与[第三方声明](THIRD_PARTY_NOTICES.md)。本仓库由 Milleroh 独立维护，定制部分面向 macOS 和小米手环 9。

> **实验版**　实机使用中出现过整机重启，原因尚未确认。10 FPS 仅经过短时观察。请先保存手环数据，遇到异常请退出 Buddy。下方调试包是 Vela 快应用，不包含系统固件。

[下载 0.1.4 实验版](https://github.com/Milleroh/miband-agent-buddy-codex/releases/tag/codex-v0.1.4) · [更新 Codex 脚本与残留状态清理说明](custom/codex/README.md)

## 三个横屏页面

| 页面 | 内容 |
| --- | --- |
| 角色 | 绿色微笑表示空闲，黄色动态眼睛表示运行，红色感叹号表示需要介入 |
| 资源 | 磁盘、内存、CPU 使用率与三色进度环 |
| 额度 | 上方为 5 小时额度，下方为周额度，显示剩余百分比和重置倒计时 |

左右滑动循环切页，长按退出。Mac 端可切页，预览根据手环回执绘制。支持连接时保持亮屏及跟随 Mac 熄屏、休眠。额度读取依赖本机 Codex CLI 和登录状态。

开启「关闭窗口后继续同步」后，关闭主窗口会隐藏 Dock 图标。点击菜单栏中的 Buddy 图标可直接选择角色、资源或额度，也可重新打开主窗口。

按 **Control + Option + Command + B** 循环切页。快捷键默认开启，可在「设置 → 全局切页快捷键」中关闭，重启后保留选择。关闭快捷键后仍可用菜单栏切页。

## V7 小熊支架

[打印 3MF](models/V7/V7.3mf) · [打印 STL](models/V7/V7.stl) · [编辑 STEP](models/V7/V7.step) · [装配参考](models/V7/V7-fit.step) · [CadQuery 源码](models/V7/holder.py) · [安装说明](models/V7/安装说明.txt)

![V7 装配预览](models/V7/view.png)

尺寸单位为毫米。3MF 和 STL 二选一。装配模型含估算尺寸，打印前请核对显示器底面、线缆和手环间隙。

## 开发与接入

- [上游构建指南](docs/zh-CN/development/README.md)覆盖基础项目。手环版本为 0.5.28，仓库附带[调试包](custom/com.macprobe.band9.debug.0.5.28.rpk)。请搭配本分支运行时。
- [macOS 扩展源码](custom/macos)单独集成，上游构建命令不会自动加载。将 control.js 放到应用 Contents/Resources，将下方命令生成的动态库放到 Contents/Frameworks，在桌面主程序链接阶段使用 -Wl,-needed_library 加入该库，完成后重新签名。可用 otool -L 检查加载路径。
- [Codex 接入脚本](custom/codex)按用户安装。将两个脚本放在 ~/.codex/miband-buddy，首次执行 python3 -I report.py init。将 Buddy 应用包的绝对路径写入同目录的 bundle 文件。为 UserPromptSubmit、PreToolUse、PermissionRequest、PreModelRequest、Stop、Interrupt 分别配置 python3 -I 加 report.py 的绝对路径，在 Codex 中审核并信任。可用 launchd 每 60 秒运行一次 reconcile.py，按本地轮次元数据核对结束状态。依赖当前 Codex 数据库结构，版本变化后需复核。

从仓库根目录运行以下命令编译扩展并执行针对性测试。

```sh
clang -dynamiclib -fobjc-arc -framework Carbon -framework CoreGraphics -framework Cocoa -framework WebKit -install_name @executable_path/../Frameworks/DeskControl.dylib custom/macos/control.m -o DeskControl.dylib
python3 scripts/prepare_shared.py
node --test tests/band/{desk,keep-screen,channel-lifecycle}.test.mjs
```
