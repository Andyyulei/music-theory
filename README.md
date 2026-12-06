# music-theory

个人音乐学习空间：学习路线、理论笔记、训练工具与可复用的数据资产。

[打开学习首页](https://andyyulei.github.io/music-theory/)

## 单音双向识谱训练

[打开训练应用](https://andyyulei.github.io/music-theory/apps/single-note-trainer/)

应用在设置页提供三套布局：集中卡片式、左右工作台式和大谱台式。也可直接打开各自的设置状态比较手感：

- [集中卡片式设置](https://andyyulei.github.io/music-theory/apps/single-note-trainer/?ui=card)
- [左右工作台式设置](https://andyyulei.github.io/music-theory/apps/single-note-trainer/?ui=workbench)
- [大谱台式设置](https://andyyulei.github.io/music-theory/apps/single-note-trainer/?ui=stage)

高音谱号覆盖 F3–E6，低音谱号覆盖 A1–G4；两种题型随机混合。选好谱号范围和时长后立即开始。设置、布局和规则见 [第一版开发说明](docs/single-note-trainer-v1-spec.md)，实际验收与维护方式见 [交付报告](docs/single-note-trainer-v1-report.md)。

## 学习文档

[音乐基础训练：从认出一个音，到听见音乐](https://andyyulei.github.io/music-theory/docs/music-foundation-training.html)

完整中文讨论的独立 HTML 重建版，包含 SVG 图解、题量计算器、翻卡和训练时间线。[HTML 源文件](docs/music-foundation-training.html) 也可下载后离线使用；训练应用未改动这篇文档。

## 数据与实现

- data/staff-notes.json：两个谱号共 42 个自然音位的标准映射，含音名、MIDI、谱面步数与位置名称。
- scripts/generate_staff_notes.py：重复生成并校验标准 JSON。
- apps/single-note-trainer/：可由 GitHub Pages 托管的无依赖静态应用；使用相对路径读取仓库根目录的标准 JSON。
- tests/single-note-trainer.test.mjs：用可控随机源与时钟验证出题、几何、判分和会话时序。
- skills/：已有语音识谱训练流程。

运行校验与测试：

    python3 scripts/generate_staff_notes.py
    npm test

生成脚本仅使用 Python 标准库；测试仅使用 Node.js 内置测试运行器，不需要安装依赖。GitHub Pages 从 main 根目录发布，应用和数据共用 /music-theory/ 子路径。
