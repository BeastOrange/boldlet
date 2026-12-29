<h1 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/readme/wordmark-dark.png">
    <img src="docs/readme/wordmark.png" width="208" alt="boldlet">
  </picture>
</h1>

<p align="center">boldlet 是一款 Chrome 英文阅读插件，支持词组、整词和词首加粗，也能标出连读与省音。</p>

<p align="center">
  <a href="https://github.com/BeastOrange/boldlet/releases/download/v0.7.0/boldlet-0.7.0.zip"><strong>下载扩展</strong></a> &nbsp;&nbsp;
  <a href="https://github.com/BeastOrange/boldlet/archive/refs/heads/gh-pages.zip">离线试读</a> &nbsp;&nbsp;
  <a href="docs/guide.zh-CN.md">使用指南</a> &nbsp;&nbsp;
  <a href="README.md" lang="en">English</a>
</p>

<picture>
  <source media="(max-width: 700px) and (prefers-color-scheme: dark)" srcset="docs/readme/ferry-zh-dark-small.png">
  <source media="(max-width: 700px)" srcset="docs/readme/ferry-zh-small.png">
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/ferry-zh-dark.png">
  <img src="docs/readme/ferry-zh.png" width="100%" alt="《The last ferry》原文和词组版对照。加粗的词组包括 last ferry 和 slipped away，蓝线标出了 last 和 ferry 之间可能省略的 t 音。">
</picture>

同一句话，选「词组」会突出 **slipped away**，选「整词」会突出 **slipped**，选「词首」则只加粗 **slip**ped 的前四个字母。

解压「离线试读」包，打开 `index.html`。点「试读对比」读四篇短文，只选阅读感受，不计时、不答题。

## 安装到 Chrome

1. 把 `boldlet-0.7.0.zip` 解压到准备长期保留的文件夹。
2. 打开 `chrome://extensions`，开启「开发者模式」，点击[「加载未打包的扩展程序」](extension/guide/install-zh-CN.png)，选择直接包含 `manifest.json` 的文件夹。克隆了仓库可以直接选 [`extension/`](extension/)。
3. 在指南里点「试读文章」，或直接打开一篇英文文章。安装前打开的网页需要刷新一次。

点击网页边缘的 **b** 就能打开[设置面板](extension/guide/action-zh-CN.png)。如果只想在特定文章里使用，可以关闭「自动应用」。在 Mac 上按 <kbd>Option</kbd> + <kbd>R</kbd>，在 Windows 上按 <kbd>Alt</kbd> + <kbd>R</kbd>，就能把偏好应用到当前页。

## 用文章练习词组和发音

点击[「打开阅读器」](extension/guide/reader-zh-CN.png)，选中 *slipped away*，再点「在文中遮住」。这组词每次出现的地方都会留空。顺着句子往下读，试着想起原词，再点「显示答案」核对。

打开「连读与省音」，把鼠标移到 *last ferry* 之间的蓝线上。语速快时，*last* 末尾的 /t/ 有时会省略。再看 *support to*，相邻的两个 /t/ 可以连在一起，舌尖只松开一次。

boldlet 会查本机的美式英语发音词典，自动比对相邻单词的首尾发音。实际读法还会受口音、重音和停顿影响。[了解标注依据](docs/research.zh-CN.md#连读与省音)。

## 隐私与适用范围

英文正文只在设备上处理。本地会保存阅读偏好和暂停的网站。无需账号，没有访问统计，也不调用远程 AI 服务。

支持桌面版 Chrome 112 及以上版本和兼容的 Chromium 浏览器。扩展在普通网页上跳过编辑区、代码和导航栏，不处理浏览器内置 PDF 查看器和内嵌框架中的文字。

[阅读器与词汇练习](docs/guide.zh-CN.md#在阅读器中练习) / [仿生阅读研究与加粗原理](docs/research.zh-CN.md) / [构建与测试](docs/development.md)

## 许可

[MIT + NO CLAUDE（MITNC-1.0）](LICENSE) 第 2 条排除了 Anthropic 及条款界定的其他主体。第三方字体和组件保留[各自的许可](extension/vendor/NOTICE.txt)。
