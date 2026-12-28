**English** / [简体中文](research.zh-CN.md) / [README](../README.md)

# Where should emphasis go?

**Start with the task.** To follow an argument, check comprehension and fatigue before time. To learn an expression, try recalling it in a different sentence tomorrow. A change in where the eyes land tells us about attention. Reading and retention require separate measurements.

![The same paragraph in Chrome with the original typography and with phrase emphasis](reading.png)

## The word-start hypothesis

[Renato Casutt’s account](https://bionic-reading.com/br-method/) dates Bionic Reading to his typography studies in Zürich in 2009. The proposal was to create visual fixation points by changing weight within words. This explains the design intent. boldlet uses independent local rules and does not call the branded service.

Consider the beginning of `communication`. The letters `com` also start `community` and `company`. A reader uses later letters, familiar word forms and sentence context to resolve that ambiguity. Experiments on [transposing first and last letters](https://www.sciencedirect.com/science/article/abs/pii/S0001691812001564) tell us about sensitivity to letter position. They cannot establish a useful percentage to emphasize. Research on [word skipping](https://pmc.ncbi.nlm.nih.gov/articles/PMC3543826/) also implicates contextual predictability alongside word length.

| Evidence | What the authors found |
| --- | --- |
| [Snell, 2024](https://pubmed.ncbi.nlm.nih.gov/38723450/) | A comparison across 100 paragraphs found no significant difference in reading time between word-start bolding and regular text. |
| [Spear and colleagues, 2025](https://pubmed.ncbi.nlm.nih.gov/40240742/) | Across five conditions, bolding the first half offered no advantage over bolding the middle or end. It carried costs relative to ordinary text. |
| [Parker and colleagues, 2026, registered report](https://doi.org/10.1098/rsos.250177) | The first fixation moved toward the beginning of longer words. Sentence reading time and comprehension showed no corresponding gains. |
| [Zhang, Zhao and Wang, 2026](https://pubmed.ncbi.nlm.nih.gov/42685589/) | In second-language academic reading, neither start nor end bolding reliably improved efficiency or accuracy. Stronger contrasts combining gray and bold text reduced efficiency. |
| [Journal of Computer Assisted Learning, 2026](https://doi.org/10.1002/jcal.70354) | A different set of experiments with English learners found improved comprehension accuracy, shorter total fixation duration and reductions in some regression measures. This positive result leaves the question of an optimal weight or position open. |

[Readwise’s online comparison](https://blog.readwise.io/bionic-reading-results/) attracted over 2,000 readers. Mean speeds differed by less than 1%. [Readers discussing it on Hacker News](https://news.ycombinator.com/item?id=31826204) describe mixed experiences. Self-selected tests and personal accounts are useful for identifying questions. Controlled experiments help test them. None of these sources evaluated boldlet directly.

## What the extension does

| Style | Rule | Limitation |
| --- | --- | --- |
| Phrases | Use local part-of-speech tags to find neighboring modifiers and nouns, noun compounds and verb particles. Examples include **red bus** and **slipped away**. | A word such as `light` can play several roles. Inline markup can split a phrase. |
| Words | Keep a single whole word from the group, as in red **bus** and **slipped** away. | A verb alone may lose the meaning carried by its particle. Try Phrases when learning a collocation. |
| Word starts | Skip common function words and consider spelling breaks, letter clusters and inflections. Examples include **read**ing and **slip**ped. An uncertain break can leave the entire word emphasized. | Printed hyphenation, syllables and meaningful word parts do not always coincide. |
| Original | Switch emphasis off. The reader still offers font, size, spacing and background controls. | Use this as a baseline if changes in weight interrupt your reading. |

When no multiword group is found, Phrases and Words try the first eligible noun, then a lexical verb. They never rank words by length. This is a design hypothesis. A [phrase segmentation study](https://escholarship.org/uc/item/9st803r1) reported some benefits for inference under specific conditions. It used a different presentation from the weight changes here.

**Weight and placement are independent.** The three settings add a same-color stroke of 0.012, 0.021 or 0.032 em to existing glyphs. The rest of the word keeps its color. These are design settings. Fonts, zoom and ligatures can still affect line breaks. [Wallace and colleagues](https://doi.org/10.1145/3502222) found that the fastest font differed by reader. The reader offers five choices, starting with Newsreader. The line measure and spacing also draw on [Anmoldeep’s essay on typography](https://anmoldeep.dev/writing/invisible-work-of-typography).

## Reproducing the typography counts

Run `npm run measure` from the repository root. The [original example](../demo/index.html) contains 34 words and 195 letters across two sentences, excluding spaces and punctuation. A cut is a weight change before the end of a word.

| Style | Emphasized spans | Words touched | Letters touched | Cuts |
| --- | ---: | ---: | ---: | ---: |
| 0.1.0 default | 34 | 34 | 109 | 21 |
| Phrases | 7 | 14 | 111 | 0 |
| Words | 7 | 7 | 55 | 0 |
| Word starts | 19 | 19 | 69 | 15 |
| Original | 0 | 0 | 0 | 0 |

Phrases touches two more letters than the old default in this paragraph. Its seven continuous spans contain no internal cuts. In the four comparison passages, Phrases touches 86 of 376 words. **Coverage depends on the passage. These counts measure formatting only.**

## A personal comparison

1. Open **Getting started → Compare styles**. The exercise independently shuffles four 94-word passages and four styles. It keeps type, spacing and weight settings constant. Timing ends when you select **Finished reading**. It excludes questions and time with the document hidden. Switching windows while a page remains visible can still count.
2. Rate comfort and answer a detail question and an inference question for each passage. The results show style, comfort, correct answers and seconds. Look for tiring layouts or lower comprehension first. You choose which style to apply.
3. Each style appears once with just two questions. Passage difficulty, guessing, familiarity and order matter. For a better test, alternate a preferred style and the original across several days using unfamiliar articles of comparable difficulty. Close each article and summarize it from memory. Compare times when understanding is similar. [Rayner and colleagues’ review](https://pubmed.ncbi.nlm.nih.gov/26769745/) discusses the trade-off between speed and accuracy.
4. For vocabulary practice, select an expression you want to remember. Hide its matching occurrences, recall it and reveal the text for feedback. Try a different sentence the next day. This is an immediate exercise with no saved word list or review schedule.

[Research on typographic enhancement](https://doi.org/10.1111/ijal.12141) found better recall for the target expressions that were underlined, without a corresponding benefit for other expressions. [A synthesis of 26 studies](https://doi.org/10.1111/lang.12343) reported a moderate association between repeated encounters and vocabulary learning (1,918 participants, r = 0.34). [Foreign vocabulary experiments](https://pubmed.ncbi.nlm.nih.gov/23681928/) also support attempting retrieval before feedback. These tasks differ from hiding text in a browser. Their effect sizes cannot be assigned to this feature.
