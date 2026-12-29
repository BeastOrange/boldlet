[English](research.md) / **简体中文** / [返回 README](../README.zh-CN.md)

# 阅读流畅度与加粗提示

**练习的目标是关掉加粗后，读一段新英文也能跟上句意。** 先借助提示学会一个词组，再重读原文，最后换个语境试着自己认出它。[试着读一整段](guide.zh-CN.md#练习阅读速度)

## 练习背后的研究

### 为什么把词放在一起读

单看 *slipped*，你可能会想到「滑了一下」。读到 *the ferry slipped away*，**slipped away** 合起来才表达出渡轮「悄然驶离」的意思。boldlet 的[词组规则](../extension/emphasis.js)会尝试把动词和紧随其后的小品词标在一起。

[LaBerge 与 Samuels（1974）](https://www.sciencedirect.com/science/article/pii/0010028574900152 "Toward a theory of automatic information processing in reading")提出了阅读的**自动化理论**。按这个理论，识别单词越熟练，所需的注意力就越少，读者就越能专注于整句话的意思。这个理论可以解释为什么值得练习认词，但无法告诉我们该加粗几个字母。

[Li 等（2022）](https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2022.845590/full "Insights Into the Processing of Collocations During L2 English Reading: Evidence From Eye Movements")记录了 38 名中文母语者阅读英文时的眼动。研究者把同一个名词与不同的形容词配对，例如 *black coffee* 和 *bitter coffee*。读者在搭配更紧密、出现更频繁的组合上注视的时间更短，上下文也会影响结果。实验没有使用加粗，也没有测试 *slipped away* 这类短语动词。

### 识别与回想

[Boers 等（2017）](https://onlinelibrary.wiley.com/doi/abs/10.1111/ijal.12141 "Typographic enhancement of multiword units in second language text")发现，学习者事后更容易认出文中画过线的词组，这种优势没有延伸到其他词组。boldlet 用**粗体**标出可以一起理解的词，用**蓝线**提示可能的发音变化。实验检验的是下划线对词组记忆的影响，不能据此判断这两种提示的效果。

在阅读器里遮住 *slipped away*，试着从记忆中找回它，再揭开核对。[Kang、Gollan 与 Pashler（2013）](https://pubmed.ncbi.nlm.nih.gov/23681928/)研究了外语口语词汇学习。看图时先回想物品名称、再听正确读音的学习者，比只跟读的学习者表现更好。阅读器把这个练习思路用到了书面词组上。

### 为什么重读

[Chang 与 Millett（2013），第 132–138、141–142 页](https://files.eric.ed.gov/fulltext/EJ1015754.pdf#page=7 "Improving reading rates and comprehension through timed repeated reading")分析了 26 名英语学习者连续 13 周的练习。两组都计时并回答理解题，一组每篇默读五遍，另一组只读一遍。在练过的文章上，重读组平均每分钟多读了 47 个词，单次阅读组多读了 13 个词。

学生自行选择是否参加重读组，重读组也读得更多、答题更多。研究者另外选了一篇没有用于日常练习的故事来检验效果，但两组在前测时就读过这篇故事。由此很难判断，换一篇从未见过的文章，读者能提速多少。

### 为什么还要换一段新英文

第二遍读得顺，也可能是因为记住了原句。换个场景，试着在没有加粗提示的情况下读懂这句话。

*Two guests slipped away before dessert.*

这里的 *slipped away* 依旧表示「悄悄离开」。这次是两位客人在甜点上桌前离席了。练习提速时，跟不上句意就放慢。[Rayner 等（2016）](https://pubmed.ncbi.nlm.nih.gov/26769745/)的综述讨论了阅读速度和理解准确性之间的取舍。boldlet 的[四篇试读对比](#怎样为自己做比较)只记录舒适度，无法衡量阅读能力的变化。

**还需要验证的部分。** 从加粗过渡到原文是 boldlet 的设计选择。以上论文都没有直接测试这款插件，也没有确定读两遍是最佳次数。

## 从词首假说到阅读证据

按设计者 [Renato Casutt 的自述](https://bionic-reading.com/br-method/)，他于 2009 年在苏黎世学习字体设计时提出 Bionic Reading，试图以字重变化引导注视。这个来源解释了设计意图。boldlet 自行实现了规则，未使用该产品的算法或服务。

一个读者看到 `communication`，需要辨认字母、从词汇记忆中选出候选词，再把它放回句子。`com` 同时也可以是 `community` 或 `company` 的开头。即使开头有用，后面的字母和上下文仍有辨别作用。[首尾字母换位实验](https://www.sciencedirect.com/science/article/abs/pii/S0001691812001564)考察的是字母位置变化，不能据此推导应加粗前几个字母。[词长与语境可预测性研究](https://pmc.ncbi.nlm.nih.gov/articles/PMC3543826/)也表明，词长只是影响眼动的因素之一。

| 研究 | 能支持的结论 |
| --- | --- |
| [Snell，2024](https://pubmed.ncbi.nlm.nih.gov/38723450/ "No, Bionic Reading does not work") | 比较 100 段文字，词首加粗与普通排版的阅读时间没有显著差异。 |
| [Spear 等，2025](https://pubmed.ncbi.nlm.nih.gov/40240742/) | 在五种条件中，强调前半个词相对中间或后半部分没有优势。与普通排版比较，还观察到额外阅读成本。 |
| [Parker 等，2026，注册报告](https://doi.org/10.1098/rsos.250177) | 较长单词的首次注视位置发生了变化，整句阅读时间与理解未见相应收益。 |
| [Zhang、Zhao 与 Wang，2026](https://pubmed.ncbi.nlm.nih.gov/42685589/) | 二语学术阅读中，词首或词尾加粗没有带来可靠的效率或理解优势。加粗与灰字并用、词内反差更强的条件降低了效率。 |
| [Journal of Computer Assisted Learning，2026](https://doi.org/10.1002/jcal.70354) | 另一组英语学习者实验发现理解正确率有所提高，总注视时长和部分回视指标下降。这是值得关注的正向结果，尚不足以推导出普遍适用的长度或字重。 |

[Readwise 的线上测试](https://blog.readwise.io/bionic-reading-results/)吸引了两千多名读者，平均速度差异不到 1%。[Hacker News 上的讨论](https://news.ycombinator.com/item?id=31826204)记录了相反的主观体验。自愿参与的测试和个人感受可以帮助发现问题，无法替代控制材料与阅读任务的研究。上述研究也都没有直接测试 boldlet。

## 三种模式的取舍

| 读法 | 实际规则 | 可能出错的地方 |
| --- | --- | --- |
| 词组 | 依据本地词性标注寻找形容词与名词、复合名词、动词与小品词等相邻搭配。例如 **red bus**、**slipped away**。 | `light` 可能是名词、动词或形容词。跨标签的搭配也可能漏掉。 |
| 整词 | 在同一组里保留一个完整词。例如 red **bus**、**slipped** away。 | 只标动词可能丢失辨义的小品词。学习短语时可以改选词组。 |
| 词首 | 跳过常见功能词，参考英文断词模式、常见拼写组合和屈折变化。例如 **read**ing、**slip**ped。边界不明确时可以保留整词。 | 印刷断词、音节和词素并不总是一致。 |
| 原文 | 关闭加粗。阅读器仍然允许调字体、大小、行距、字距、词距和背景。 | 如果频繁被局部反差打断，可以从这里开始。 |

前两种模式没有找到搭配时，先尝试句中的第一个合适名词，再考虑实义动词。不会根据单词长短给它们排序。词组规则是可检验的设计假说。[二语短语分组实验](https://escholarship.org/uc/item/9st803r1)在某些条件下观察到推理理解收益，研究采用的分组版式与这里的加粗不同。

**程度和位置可以分开调节。** 三档设置分别给原有字形增加 0.014、0.027 或 0.038 em 的笔画。对比度滑块调节重点和普通字之间的明暗差，字重不变。调到 0% 时，两者都保留原来的字色。阅读器默认设为 80%，此时普通文字在白色和米色背景上的对比度均不低于 6.7∶1，在深色背景上不低于 9.5∶1。三种底色下，滑块调到 50% 时对比度均不低于 8∶1，调到 100% 时仍不低于 5∶1。百分比代表滑块位置，不能用来衡量阅读效果。

在普通网页上，boldlet 根据每段文字的字色和底色限制调淡幅度。链接、彩色文字、混合语言的文本和图片背景上的文字保留原色。深色背景（`#16161D`）和滑块默认值都是排版选择，目前没有证据表明它们能提高阅读速度。网页字体、缩放比例和连字仍可能影响换行。[Wallace 等人的研究](https://doi.org/10.1145/3502222)发现，不同读者读得最快的字体不同。阅读器提供五种字体，默认使用 Newsreader。行宽和留白也参考了[这篇排版文章](https://anmoldeep.dev/writing/invisible-work-of-typography)。

## 可复查的排版数据

![相同的两句英文，上方保留原文，下方在 Chrome 中加粗完整词组](reading.png)

在仓库根目录运行 `npm run measure`。下表只统计[示例原文](../demo/index.html)两句共 34 个词、195 个字母，不含空格与标点。一处词内切换表示加粗在一个词结束前停止。

| 排版 | 加粗区间 | 涉及单词 | 涉及字母 | 词内切换 |
| --- | ---: | ---: | ---: | ---: |
| 0.1.0 默认 | 34 | 34 | 109 | 21 |
| 词组 | 7 | 14 | 111 | 0 |
| 整词 | 7 | 7 | 55 | 0 |
| 词首 | 19 | 19 | 69 | 15 |
| 原文 | 0 | 0 | 0 | 0 |

词组模式在这段里加重的字母甚至略多于旧版，差别在于 7 段连续的字形与 21 处词内切换。换到四篇试读短文，词组模式只覆盖 376 词中的 86 词。**覆盖率随文本而变，不能当作提速或学习效果。**

## 连读与省音

蓝线提示朗读时可以留意的词间发音。它和三种加粗方式相互独立，四篇试读对比中不显示蓝线。

| 例子 | 可以留意的声音 |
| --- | --- |
| suppor**t t**o、bla**ck c**at | [霍华德社区学院的发音课](https://campusweb.howardcc.edu/ehicks/YE618/Mastering%20American%20Pronunciation/Sentenc_Stress_Linking_Blending_revised/Sentenc_Stress_Linking_Blending_revised_print.html)介绍了相同辅音的衔接。前后两个音可以共用一次闭塞和释放。拼写不同，也可能读同一个音。 |
| las**t n**ight、ol**d f**riend | [英国文化教育协会的教学材料](https://www.teachingenglish.org.uk/professional-development/teachers/knowing-subject/connected-speech-part-2)讨论了辅音群中 /t/ 和 /d/ 的省略。可以留意完整读法和省音读法各在什么情境下出现。 |

[构建脚本](../scripts/speech-data.mjs)从美式英语发音词典 [CMUdict](https://github.com/cmusphinx/cmudict) 提取词首和词尾的信息。[匹配程序](../extension/speech.js)先判断两边的辅音是否相同，或特定词尾辅音群后面是否接了另一个辅音，再找出对应的字母。`that thing` 中第二个词以 `th` 起音，和前面的 /t/ 不同，因此不会标成两个 /t/ 连读。

上面的词组用作测试。扩展会在本机根据新段落里的词自动计算蓝线起止位置。比如 `red dress` 只标 `d d`，留下前面的元音。`stopped talking` 中的 `ed` 读作 /t/，因此标 `ed t`。离线演示页用同一套程序提前算好示例短文的位置。

两个词需要在同一个文本节点内相邻，且都能识别。标点、明确标为其他语言的段落、跨标签的文字或未收录的拼写会中断匹配。词典无法判断实际说话时的停顿、口音和语速。可以对照 [RMIT 的连读示例](https://www.rmit.edu.au/up/news/blog/connected-speech)练习听辨。这些资料说明了英语里的语音现象，蓝线对学习的帮助仍需单独验证。

## 怎样为自己做比较

1. 在「使用指南」打开「试读对比」。四篇各 94 词的英文短文随机对应四种排版。字体、间距和加粗程度保持一致。
2. 每篇读完，选「舒适」「一般」或「费力」。点返回箭头可以改选。最后一页用同一句英文展示四种排版和对应的感受。只有主动选择排版后，设置才会改变。
3. 舒适度因人而异。每种排版只出现一次，文章难度、熟悉度和先后顺序都可能影响感受。想继续比较，可以分几天交替使用原文和偏好的排版。[速度与理解的综述](https://pubmed.ncbi.nlm.nih.gov/26769745/)讨论了为什么提速和理解效果需要分别验证。
4. 想学习词汇，先选一个自己确实想记住的词组。在阅读器遮住正文中的匹配项，尝试回想并揭开核对。次日换个句子再试。工具只做即时练习，不记录生词或安排复习。

[26 项研究的元分析](https://doi.org/10.1111/lang.12343)显示，接触次数与词汇学习存在中等相关（1,918 人，r = 0.34）。遇见一个词组多少次和怎样[练习主动回想](#识别与回想)是两个不同的问题。
