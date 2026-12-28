# Boldlet

[English](README.md) · **简体中文**

Boldlet 读作 *bold-let*，名字来自 bold 和 letter。它在 Chrome 网页上加粗英文单词的前几个字母，让视线在每个词的开头有个落点。正文的用词、标点和顺序保持不变。

![同一段英文在开启 Boldlet 前后的实测对比](docs/reading.png)

## 安装到 Chrome

1. 下载仓库压缩包并解压，或克隆仓库。选一个日后不会移动的目录保存。
2. 在地址栏打开 `chrome://extensions/`，开启右上角的「开发者模式」。
3. 点击「加载已解压的扩展程序」，选择仓库中的 [`extension/`](extension/) 目录。如果拿到的是精简安装包 `boldlet-0.1.0.zip`，解压后选择直接包含 `manifest.json` 的目录。
4. 刷新一篇英文文章。可以从 Chrome 的扩展程序菜单把 **Boldlet** 固定到工具栏。

安装后默认开启，无需注册、构建或配置 API 密钥。更新时，把新版本放到原目录，在扩展程序管理页点击「重新加载」，再刷新正在阅读的网页。

## 调到适合自己的程度

<img src="docs/popup-zh.png" width="360" alt="Boldlet 工具栏弹窗，包含阅读预览、词首加粗比例、短词加粗和网站暂停设置">

- **总开关** 对所有支持的标签页生效。关闭后恢复原文。
- **查看原文** 只切换弹窗中的示例，方便比较同一句话的两种排版。
- **词首加粗比例** 可在 30% 到 70% 之间调整。默认 50% 时，*reading* 显示为 **rea**ding。拖动滑块会实时更新预览，松开后应用到已打开的网页。
- **短词加粗** 会将 1 到 3 个字母的单词整体加粗。关闭后，短词保留原样。
- **在此网站暂停** 会记住当前主机名。例如，暂停 `news.example.org` 不会影响 `example.org`。点击「在此网站恢复」即可撤销。

建议先读一段，移开视线，用一句话概括这段的意思。再关掉 Boldlet，换一段难度相近的文字试试。选择更容易跟上作者思路的设置。这个工具旨在辅助英文阅读练习，实际阅读速度和理解效果因人而异。

## 适用范围

首版面向支持 Manifest V3 的桌面 Chromium 浏览器。它处理普通 HTTP 和 HTTPS 网页的主文档，也会跟进页面加载后追加的文字。弹窗跟随 Chrome 界面语言，支持英文和简体中文。

- 扩展会遵守网页明确标注的语言，结合句子线索和 [Chrome 的语言识别功能](https://developer.chrome.com/docs/extensions/reference/api/i18n#method-detectLanguage) 判断英文。整页标记为其他语言时，英文段落需要单独标注为英文。短句、多语言混排或标记错误的页面仍可能漏判或误判。
- 编辑区、表单、代码、导航、带隐藏标记的元素，以及 Flex 和 Grid 容器直接包含的文字会被跳过。单独占用一个文本节点的短词可能保持原样。内嵌框架、Shadow DOM、图片、内置 PDF 阅读器和浏览器内部页面暂不支持。
- 加粗后换行位置可能变化。遇到自定义排版的网站显示异常时，可在该网站暂停 Boldlet，再刷新页面。

## 隐私与权限

为了在浏览时自动调整排版，Chrome 会允许[内容脚本](https://developer.chrome.com/docs/extensions/develop/concepts/content-scripts)访问 HTTP 和 HTTPS 网页。扩展通过 `storage` 在本机保存偏好设置和暂停使用的主机名。网页内容不会上传，不记录阅读历史，也没有统计服务或远程脚本。

## 开发与验证

扩展可从源码直接加载。开发检查使用 Node.js 22 或更高版本，打包需要 Python 3.9 或更高版本。

```sh
npm ci
npm test
npx playwright install chromium
npm run test:browser
npm run package
```

浏览器测试在独立的 Chrome for Testing 配置中加载扩展，使用本地测试文章和真实工具栏弹窗。设置 `BOLDLET_LOCALE=zh-CN` 可测试中文弹窗，`BOLDLET_DIR` 可指定其他解压目录，`CHROMIUM_PATH` 可指定兼容的 Chrome for Testing 可执行文件。安装包输出到 `dist/boldlet-0.1.0.zip`。

要在本机打开[阅读对照页](demo/index.html)，运行 `python3 -m http.server 8080 --bind 127.0.0.1 --directory demo`，再用已启用 Boldlet 的浏览器访问 [127.0.0.1:8080](http://127.0.0.1:8080/)。
