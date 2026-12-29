<h1 align="center">
  <img src="docs/readme/wordmark.png" width="238" alt="boldlet">
</h1>

<p align="center"><strong>读原文，学英语，逐步加快阅读速度。</strong></p>

<p align="center">
  <a href="https://microsoftedge.microsoft.com/addons/detail/hkekhkdclfbgbngdoicajlmpdkjhdhhn"><strong>安装到 Edge</strong></a> &nbsp;
  <a href="https://github.com/BeastOrange/boldlet/releases/download/v0.9.0/boldlet-0.9.0.zip">下载 Chrome 版 ZIP</a> &nbsp;
  <a href="https://beastorange.github.io/boldlet/zh.html">在线试读</a> &nbsp;
  <a href="#练习背后的研究">研究依据</a> &nbsp;
  <a href="README.md" lang="en">English</a>
</p>

<picture>
  <source media="(max-width: 700px)" srcset="docs/readme/ferry-zh-small.png">
  <img src="docs/readme/ferry-zh.png" width="100%" alt="先按词组读，再试着读快一点。The last ferry of the evening slipped away from the pier with a bicycle, two passengers and a crate of oranges.">
</picture>

**先借助提示，再独立阅读。** boldlet 在英文网页上标出词组。第一遍，把 **slipped&nbsp;away** 合起来理解为「悄然驶离」。第二遍，关掉加粗，在读懂的前提下稍微加快速度。最后换一句英文，练习自己认出这个词组。

*A fishing boat slipped away into the morning mist.* [试着读一整段](docs/guide.zh-CN.md#练习阅读速度)

## 练习背后的研究

[LaBerge 与 Samuels（1974）](https://www.sciencedirect.com/science/article/pii/0010028574900152 "Toward a theory of automatic information processing in reading") 提出了**阅读自动化理论**。认词越熟练，读者就越能专注于整句话的意思。

**为什么按词组读？** [Li 等（2022）](https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2022.845590/full "Insights Into the Processing of Collocations During L2 English Reading: Evidence From Eye Movements") 记录了 38 名中文母语者阅读英文时的眼动。读者在 *black&nbsp;coffee* 这类常见搭配上的注视时间，比在 *bitter&nbsp;coffee* 这类较少见的组合上更短。

**标记有什么用？** [Boers 等（2017）](https://onlinelibrary.wiley.com/doi/abs/10.1111/ijal.12141 "Typographic enhancement of multiword units in second language text") 发现，学习者事后更容易认出文中画过下划线的词组。boldlet 借鉴这一思路，用加粗提示哪些词可以一起读。

**为什么重读？** [Chang 与 Millett（2013）](https://files.eric.ed.gov/fulltext/EJ1015754.pdf "Improving reading rates and comprehension through timed repeated reading") 分析了 26 名英语学习者的计时练习。13 周后，每篇默读五遍的学生比只读一遍的学生提速更多。学生自行选择是否参加重读组。

**加粗词首能提速吗？** [Snell（2024）](https://pubmed.ncbi.nlm.nih.gov/38723450/ "No, Bionic Reading does not work") 对比了 100 段文字，发现词首加粗与普通排版的阅读时间没有显著差异。这些研究都没有直接测试 boldlet 或这套两遍练习。

[查看实验方法、其他研究与证据局限](docs/research.zh-CN.md)

## 安装扩展

无需安装就可以[在线对比四种排版](https://beastorange.github.io/boldlet/compare-zh.html#styles)。想离线练习，可以解压[离线试读包](https://github.com/BeastOrange/boldlet/archive/refs/heads/gh-pages.zip)，打开 `zh.html`。

### 安装到 Edge

用桌面版 Edge 打开 [boldlet 商店页面](https://microsoftedge.microsoft.com/addons/detail/hkekhkdclfbgbngdoicajlmpdkjhdhhn)，点击「获取」，再选「添加扩展」。

### 安装到 Chrome

1. [下载 Chrome 版 ZIP](https://github.com/BeastOrange/boldlet/releases/download/v0.9.0/boldlet-0.9.0.zip)，解压到准备长期保留的文件夹。
2. 打开 `chrome://extensions`，开启「开发者模式」，点击[「加载未打包的扩展程序」](extension/guide/install-zh-CN.png)，选择直接包含 `manifest.json` 的文件夹。克隆了仓库可以直接选 [`extension/`](extension/)。

**Chrome 版需要手动更新。** 将[最新版扩展 ZIP](https://github.com/BeastOrange/boldlet/releases/latest) 解压到原文件夹，在 `chrome://extensions` 中点击 boldlet 的「重新加载」，再刷新文章页。

## 开始阅读

在指南里点「试读文章」，或直接打开一篇英文文章。安装前打开的网页需要刷新一次。

点击网页边缘的 **b** 就能打开[设置面板](extension/guide/action-zh-CN.png)。如果只想在特定文章里使用，可以关闭「自动应用」。在 Mac 上按 <kbd>Option</kbd> + <kbd>R</kbd>，在 Windows 上按 <kbd>Alt</kbd> + <kbd>R</kbd>，就能把偏好应用到当前页。

## 用文章练习词组和发音

点击[「打开阅读器」](extension/guide/reader-zh-CN.png)，选中 *slipped away*，再点「在文中遮住」。这组词每次出现的地方都会留空。顺着句子往下读，试着想起原词，再点「显示答案」核对。

打开「连读与省音」，把鼠标移到 *last ferry* 之间的蓝线上。语速快时，*last* 末尾的 /t/ 有时会省略。再看 *support to*，相邻的两个 /t/ 可以连在一起，舌尖只松开一次。

boldlet 会查本机的美式英语发音词典，自动比对相邻单词的首尾发音。实际读法还会受口音、重音和停顿影响。[了解标注依据](docs/research.zh-CN.md#连读与省音)。

## 把喜欢的段落做成卡片

无需安装扩展，也可以[在线制作阅读卡片](https://beastorange.github.io/boldlet/zh.html#card)。

选中几行英文，打开扩展面板，点击[「制作卡片」](docs/guide.zh-CN.md#制作阅读卡片)。编辑摘录和出处，选择方图、竖图或长图。可以保留原文，也可以加粗、标记连读或隐藏字标。确认预览后，保存或复制图片。

## 隐私与适用范围

英文正文只在设备上处理。本地会保存阅读偏好和暂停的网站。无需账号，没有访问统计，也不调用远程 AI 服务。

支持桌面版 Microsoft Edge、Chrome 112 及以上版本和其他兼容的 Chromium 浏览器。扩展在普通网页上跳过编辑区、代码和导航栏，不处理浏览器内置 PDF 查看器和内嵌框架中的文字。

[使用指南](docs/guide.zh-CN.md) / [阅读器与词汇练习](docs/guide.zh-CN.md#在阅读器中练习) / [隐私说明](https://beastorange.github.io/boldlet/privacy-zh.html) / [构建与测试](docs/development.md)

## 许可

[MIT + NO CLAUDE（MITNC-1.0）](LICENSE) 第 2 条排除了 Anthropic 及条款界定的其他主体。第三方字体和组件保留[各自的许可](extension/vendor/NOTICE.txt)。
