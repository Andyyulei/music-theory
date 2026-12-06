# 单音双向识谱训练 v1 交付报告

状态：第一版已完成验证并发布到 GitHub Pages。应用代码提交为 0a76018f15e61b3df819bb1827cb2370bff4fc27；main 根目录 Pages 构建成功，部署检查见下文。

## 入口

- 首页：<https://andyyulei.github.io/music-theory/>
- 训练应用：<https://andyyulei.github.io/music-theory/apps/single-note-trainer/>
- 集中卡片式设置：<https://andyyulei.github.io/music-theory/apps/single-note-trainer/?ui=card>
- 左右工作台式设置：<https://andyyulei.github.io/music-theory/apps/single-note-trainer/?ui=workbench>
- 大谱台式设置：<https://andyyulei.github.io/music-theory/apps/single-note-trainer/?ui=stage>

## 实现

高音 F3–E6 与低音 A1–G4 各 21 个自然音位由生成脚本写入唯一标准 JSON。浏览器加载后校验完整范围、音名顺序、谱面步数、MIDI、位置名称及独立音乐锚点。共用模块提供抽题、干扰项、判分、手动状态迁移、绝对截止时间与谱面坐标吸附；三种 UI 仅改变布局，完整支持混合题型、反馈和结束流程。

集中卡片式把谱面和操作上下收在中央卡片；左右工作台式让谱面占左侧、问题和控制固定在右侧；大谱台式扩展谱面面积，并把操作压在底部。设置页可分别直达三套设置状态；各套默认相同的范围，并在选定练习时长后直接开始。

## 本地运行和自动验证

项目不需要额外依赖。运行 `python3 scripts/generate_staff_notes.py` 重新生成并校验数据；运行 `npm test` 执行 Node 内置测试。13 项测试覆盖 42 个音位和音乐锚点、数据损坏拒绝、全部题目的干扰项、可控随机源、选项位置、几何和窗口尺寸、改答案与单次提交、到时仍答题/反馈、后台时钟跳进、Enter 按住与重复事件门控，以及邻位和错八度反馈标记。数据连续重新生成后 SHA-256 不变。

浏览器以本地静态服务器 python3 -m http.server 4173 --bind 127.0.0.1 访问 http://127.0.0.1:4173/。部署入口使用仓库相对路径，因此项目子路径 /music-theory/ 下的应用脚本、样式和 data/staff-notes.json 共用同一映射。线上应用入口、三种 ?ui= 直达链接及刷新均已检查，刷新后保留所选 UI 的设置状态。

## 浏览器操作检查

三种布局均在真实浏览器中运行，并分别完成看谱选音名、看音名点谱、修改、提交、答对/答错反馈、手动下一题和返回设置。真实浏览器确认未选择时 Enter 不提交、设置页 Enter 能启动计时、提交后的双击不会跳过反馈；按住 Enter 与重复事件由 13 项测试中的可控键盘门控用例验证；点谱的淡色预览没有固定答案或显示音名，点击使用同一坐标映射，缩放后仍可放置答案。F3 最外侧三条加线预览保持到提交并判对。大谱台开始后回到顶部，倒计时更新不会清除预览。四个极端音位 E6、F3、A1、G4 的加线在常用笔记本视窗完整可见。一次实际五分钟练习在反馈页到时，反馈被保留，手动结束后进入结束页；可控时钟覆盖答题到时、反馈到时、提交与到时相邻、下一题与到时相邻及后台恢复。浏览器控制台未见应用错误或警告。

本地已实际操作三种布局的两种题型。线上还实际启动了卡片式、工作台式和大谱台式练习；大谱台两种题型均实际作答，其中错误反馈清楚显示谱面和完整音名。线上首页与原音乐基础文章均可访问，文章源文件哈希与基线一致。线上标准 JSON 在浏览器中直接打开，核到 42 行音位、F3/E6、A1/G4、C4 和 MIDI 60；应用无控制台错误或警告。设置、题目、错误对照、到时反馈/结束页截图在本次浏览器检查输出中展示；截图未存入仓库，也未保留浏览器配置。

## 发布和维护记录

GitHub Pages 使用 main 根目录静态发布。页面构建运行 47680852846 已完成并成功，地址为 <https://github.com/Andyyulei/music-theory/actions/runs/47680852846>；线上首页为 <https://andyyulei.github.io/music-theory/>，应用为 <https://andyyulei.github.io/music-theory/apps/single-note-trainer/>。三种 UI 均可用 ?ui=card、?ui=workbench、?ui=stage 直达设置。首次应用发布提交为 0a76018f15e61b3df819bb1827cb2370bff4fc27；最终验证与交付记录也已提交到 main，并由 Pages 再次构建。没有新增账户、记录、成绩统计、同步、自动升级或音频功能。
