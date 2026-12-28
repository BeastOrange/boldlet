[English](README.md) / **简体中文**

![boldlet 在 Chrome 中展示同一句英文的原文、词组、整词和词首四种排版](docs/styles-zh-CN.png)

**boldlet** 是一款用于英文阅读的 Chrome 扩展。在网页上选择加粗词组、整词或词首，也可以打开独立阅读器，调整版式，或在上下文中练习回想单词。所有处理都在本机完成。

[下载扩展 0.5.0](https://github.com/BeastOrange/boldlet/releases/download/v0.5.0/boldlet-0.5.0.zip) / [离线演示](https://github.com/BeastOrange/boldlet/archive/refs/heads/gh-pages.zip) / [研究笔记](docs/research.zh-CN.md)

## 安装到 Chrome

1. 将 **boldlet-0.5.0.zip** 解压到一个准备长期保留的目录。若已克隆仓库，可直接使用 [`extension/`](extension/)。
2. 打开 `chrome://extensions`，开启「开发者模式」，点击「加载未打包的扩展程序」，选择直接包含 `manifest.json` 的文件夹。[查看 Chrome 操作截图](extension/guide/install-zh-CN.png)。
3. 刷新英文文章，从扩展程序菜单打开 **boldlet**。首次安装还会打开使用指南，里面有一篇可以直接试读的文章。

更新时，将新版文件放回同一目录，在扩展程序管理页点击「重新加载」，再刷新文章。想先体验效果，可以单独下载离线演示，解压后打开 `index.html`。

## 在网页上使用

| 操作 | 方法 |
| --- | --- |
| 打开设置 | 点击工具栏图标，或点击英文正文旁的[悬浮球](extension/guide/launcher.png)。 |
| 应用已保存的偏好 | Mac 按 **Option+R**，Windows 按 **Alt+R**。当前页直接应用加粗位置、程度和连读偏好，不弹出面板。 |
| 移动或隐藏悬浮球 | 拖到页面任意一侧，点 **×** 隐藏。需要时，在工具栏设置中重新打开「悬浮球」。 |

「自动应用」默认开启。关闭后，或在某个网站暂停后，仍可使用快捷键临时处理当前页面。点击「恢复本页原文」或刷新页面，原来的暂停设置仍然有效。如果快捷键被占用，可以在 `chrome://extensions/shortcuts` 重新指定。

## 找到适合自己的读法

默认使用「词组」和「适中」。如果整组加粗太显眼，试试「整词」。如果习惯从单词开头辨认词形，可以选「词首」。调节加粗程度时，加粗的位置保持不变。

- 点击「**查看原文**」只改变[工具栏预览](extension/guide/action-zh-CN.png)。「在此网站暂停」只会暂停当前主机名下的自动应用。
- 从「使用指南」进入「**试读对比**」，用四种排版分别读一篇英文短文。每篇只需选「舒适」「一般」或「费力」。最后，同一句英文会按四种方式排版，旁边列出你的感受。选中喜欢的排版即可应用。
- 选择「**打开阅读器**」，在「排版」中设置字体、字号、行距、字距、词距和背景。关闭加粗也可以保留这些设置。
- 在阅读器选中一至五个英文词，点击「**在文中遮住**」。先根据上下文回想，再点「显示答案」核对正文中的匹配项。点击「完成」即可清除练习标记。

### 练习连读与省音

「**连读与省音**」默认关闭。可以从[工具栏](extension/guide/action-zh-CN.png)或阅读器的「排版」中开启。短蓝线连起两个词交界处的字母，悬停可查看发音提示。

- 读 `support to` 时，试着把两个 /t/ 连起来，舌尖只松开一次。
- 听到 `last night` 时，留意说话人在快读时是否省去了 /t/。

在阅读器中可以单独保留蓝线，关闭加粗。原文和复制出来的文字保持不变。扩展会查本机的美式英语发音词典，自动比对相邻单词的词尾和词首发音。滚动时新加载的段落也会参与判断。实际读法会受口音、重音和停顿影响。[了解判断方法](docs/research.zh-CN.md#连读与省音)。

### 语言和外观

用「**中文 / EN**」切换界面语言，英文正文保持原样。太阳代表明亮模式，月亮代表深色模式，显示器代表跟随系统。首次安装默认跟随系统。

在「背景」里选白色或[米色](extension/guide/reader-cream-zh-CN.png)，切回明亮模式时会恢复上次选的颜色。外观设置适用于整个阅读器和扩展的其他界面。原网站保留自己的配色。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="extension/guide/reader-night-zh-CN.png">
  <img src="extension/guide/reader-zh-CN.png" alt="独立阅读器里的英文短文与排版面板">
</picture>

## 适用范围与隐私

适用于桌面版 Chromium 浏览器普通 HTTP 和 HTTPS 网页主文档中的英文。扩展会跳过表单、编辑区、代码和导航栏。混合语言、跨链接的句子可能出现漏判或分组错误。独立阅读器提取文章正文，浏览器内部页面、内置 PDF 查看器、图片和内嵌框架不在支持范围内。

Chrome 授予扩展访问相应网页的权限，以便处理原文和动态新增的内容。本地扩展存储只保存偏好和暂停的主机名。演示页在本机单独保存语言和外观。文章、选词和试读感受只在内存中处理。无需注册，没有访问统计，也不调用远程模型。扩展仅允许网页通过[会话专用地址](https://developer.chrome.com/docs/extensions/reference/manifest/web-accessible-resources)读取通用发音索引。索引中没有用户数据。

一次试读可以帮你选择更舒服的版式，无法证明长期提速、理解或记忆改善。详见[研究依据与设计取舍](docs/research.zh-CN.md)和[构建与测试说明](docs/development.md)。

## 许可

项目原创文件采用 [MIT + NO CLAUDE（MITNC-1.0）](LICENSE)。第 2 条排除了 Anthropic 及条款界定的相关主体。该许可与标准 MIT 有别，不符合 [OSI 的开源定义](https://opensource.org/osd)。第三方组件和字体保留[各自的许可](extension/vendor/NOTICE.txt)。
