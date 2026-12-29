<h1 align="center">
  <img src="docs/readme/wordmark.png" width="238" alt="boldlet">
</h1>

<p align="center">读原文，学英语，逐步加快阅读速度。</p>

<p align="center">
  <a href="https://github.com/BeastOrange/boldlet/releases/download/v0.7.0/boldlet-0.7.0.zip"><strong>下载扩展</strong></a> &nbsp;
  <a href="https://github.com/BeastOrange/boldlet/archive/refs/heads/gh-pages.zip">离线试读</a> &nbsp;
  <a href="docs/guide.zh-CN.md">使用指南</a> &nbsp;
  <a href="README.md" lang="en">English</a>
</p>

<picture>
  <source media="(max-width: 700px)" srcset="docs/readme/ferry-zh-small.png">
  <img src="docs/readme/ferry-zh.png" width="100%" alt="先按词组读，再试着读快一点。The last ferry of the evening slipped away from the pier with a bicycle, two passengers and a crate of oranges.">
</picture>

**slipped away** 在这里意为「悄然驶离」。把这两个词一起读，再接上 *from the pier*。[试着读一整段](docs/guide.zh-CN.md#练习阅读速度)

安装 Chrome 扩展前，可以先解压「离线试读」包，打开 `index.html`。点「试读对比」体验四种排版，不计时、不答题。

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
