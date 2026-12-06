# music-theory

个人音乐学习空间：学习路线、理论笔记、训练工具与可复用的数据资产。

[打开学习首页](https://andyyulei.github.io/music-theory/)

## 学习文档

[音乐基础训练：从认出一个音，到听见音乐](https://andyyulei.github.io/music-theory/docs/music-foundation-training.html)

完整中文讨论的独立 HTML 重建版，包含 SVG 图解与乐谱、题量计算器、翻卡和两年训练时间线。[HTML 源文件](docs/music-foundation-training.html) 也可下载后离线使用。

## 开发计划

[单音双向识谱训练：第一版开发说明与三种 UI](docs/single-note-trainer-v1-spec.md) · [开发待办](TODO.md)

需求已确认，应用等待开发；详细规则与验收标准见开发说明。

## 仓库结构

- `index.html`：网站首页，连接学习计划、文档、训练工具和资产。
- `docs/`：学习文档与交互文章。
- `data/`：可复用的知识数据，现有识谱标准映射为 `data/staff-notes.json`。
- `scripts/`：数据生成与校验脚本。
- `skills/`：已有识谱训练流程。

独立训练应用及 Flashcard、音频等资产按实际需求逐步加入，不预先生成完整题库。网页和未来卡片尽量复用同一份基础数据。

## 发布与维护

GitHub Pages 使用 `main` 分支的根目录 `/` 发布；`.nojekyll` 表示直接提供静态文件。更新 `main` 后由 Pages 自动发布。文档和数据保留现有路径，网站可直接读取同一来源下的 JSON，无需复制数据。

新增文档放入 `docs/` 后，在 `index.html` 添加入口。已有文章保持可独立打开、可离线保存。网站首页只展示已经可用的功能，并明确标记后续设想。
