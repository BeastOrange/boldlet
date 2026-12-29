**English** / [简体中文](research.zh-CN.md) / [README](../README.md)

# Reading fluency and the role of emphasis

**The goal is to follow a new passage at a comfortable pace with the highlights off.** Use the cues to learn a phrase, reread the original, then look for that phrase in a different context. [Try the exercise](guide.md#practice-reading-faster).

## The research behind the exercise

### Recognizing a phrase

In *the ferry slipped away*, the two words **slipped away** tell you how the ferry left. If you stop at *slipped*, you might picture someone losing their footing. The [phrase rules](../extension/emphasis.js) keep a verb and its particle together when they can identify the pair.

[LaBerge and Samuels (1974)](https://www.sciencedirect.com/science/article/pii/0010028574900152 "Toward a theory of automatic information processing in reading") proposed a model of **automaticity**. With practice, recognizing a word can take less attention, leaving more for the meaning of the sentence. The model offers a reason to practice recognition. It makes no prediction about how many letters to bold.

[Li and colleagues (2022)](https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2022.845590/full "Insights Into the Processing of Collocations During L2 English Reading: Evidence From Eye Movements") tracked the eyes of 38 native Chinese speakers reading English. They spent less time looking at stronger adjective–noun combinations such as *black coffee* than at weaker ones such as *bitter coffee*. Context also mattered. The researchers varied the combinations and their predictability. They did not test bold text or phrasal verbs.

### Noticing and remembering

[Boers and colleagues (2017)](https://onlinelibrary.wiley.com/doi/abs/10.1111/ijal.12141 "Typographic enhancement of multiword units in second language text") found that learners were better at recognizing expressions they had seen underlined. The benefit did not extend to other expressions in the same text. In boldlet, **bold type** marks a reading unit and a **blue underline** marks a possible sound change. The study tested neither of these specific cues.

To practice recall, cover *slipped away* in the reader, try to supply it from memory, then reveal the original. [Kang, Gollan and Pashler (2013)](https://pubmed.ncbi.nlm.nih.gov/23681928/) found an advantage for retrieval followed by feedback over imitation in a spoken vocabulary task. Their learners named objects in pictures. The reader adapts that idea to written phrases.

### Rereading at a faster pace

[Chang and Millett (2013), pp. 132–138 and 141–142](https://files.eric.ed.gov/fulltext/EJ1015754.pdf#page=7 "Improving reading rates and comprehension through timed repeated reading") analyzed data from 26 English learners over 13 weeks. One group read each practice passage silently five times. The other read it once. Both groups timed their reading and answered comprehension questions. On the passages they had practiced, the rereading group gained an average of 47 words per minute, compared with 13 for the single-reading group.

Students chose whether to join the rereading group. That group also read more and answered more questions. The researchers tested progress on a story outside the practice set, but both groups had seen it on the pretest. That leaves open how much faster they would read a completely new text.

### Trying a new passage

The second reading may feel easier because you remember the sentence. Try a new one without the cue.

*Two guests slipped away before dessert.*

Here, *slipped away* still means *left quietly*, even though the subject has changed from a ferry to two people. As you pick up the pace, slow down if you lose the thread. [Rayner and colleagues (2016)](https://pubmed.ncbi.nlm.nih.gov/26769745/) review the trade-off between speed and comprehension. The [four-passage comparison](#a-personal-comparison) records comfort only. It cannot measure a change in fluency.

**What remains untested.** The switch from marked to plain text is a design choice. None of these studies evaluated boldlet or established that two readings are optimal.

## The word-start hypothesis

[Renato Casutt’s account](https://bionic-reading.com/br-method/) dates Bionic Reading to his typography studies in Zürich in 2009. The proposal was to create visual fixation points by changing weight within words. This explains the design intent. boldlet uses independent local rules and does not call the branded service.

Consider the beginning of `communication`. The letters `com` also start `community` and `company`. A reader uses later letters, familiar word forms and sentence context to resolve that ambiguity. Experiments on [transposing first and last letters](https://www.sciencedirect.com/science/article/abs/pii/S0001691812001564) tell us about sensitivity to letter position. They cannot establish a useful percentage to emphasize. Research on [word skipping](https://pmc.ncbi.nlm.nih.gov/articles/PMC3543826/) also implicates contextual predictability alongside word length.

| Evidence | What the authors found |
| --- | --- |
| [Snell, 2024](https://pubmed.ncbi.nlm.nih.gov/38723450/ "No, Bionic Reading does not work") | A comparison across 100 paragraphs found no significant difference in reading time between word-start bolding and regular text. |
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

**Weight and placement are independent.** The three settings add a stroke of 0.014, 0.027 or 0.038 em to the existing glyphs. The contrast slider changes the difference in tone between marked and unmarked words without changing their weight. At 0% both use the original color. At the 80% default, ordinary text in the reader measures at least 6.7:1 against white and ivory and 9.5:1 against the dark background. At 50% it measures at least 8:1 on all three backgrounds, and at 100% at least 5:1. The slider percentage describes the position on a color scale. It does not measure reading performance.

On websites, boldlet checks the text and background around each passage. It limits how far ordinary text can fade, preserves links and colored text, and skips the color adjustment on mixed-language runs and image backgrounds. The dark background (`#16161D`) and default contrast setting are design choices. We have no evidence that either improves reading speed. Fonts, zoom and ligatures can still affect line breaks. [Wallace and colleagues](https://doi.org/10.1145/3502222) found that the fastest font differed by reader. The reader offers five choices, starting with Newsreader. The line measure and spacing also draw on [Anmoldeep’s essay on typography](https://anmoldeep.dev/writing/invisible-work-of-typography).

## Reproducing the typography counts

![The same paragraph in Chrome with the original typography and with phrase emphasis](reading.png)

Run `npm run measure` from the repository root. The [original example](../demo/index.html) contains 34 words and 195 letters across two sentences, excluding spaces and punctuation. A cut is a weight change before the end of a word.

| Style | Emphasized spans | Words touched | Letters touched | Cuts |
| --- | ---: | ---: | ---: | ---: |
| 0.1.0 default | 34 | 34 | 109 | 21 |
| Phrases | 7 | 14 | 111 | 0 |
| Words | 7 | 7 | 55 | 0 |
| Word starts | 19 | 19 | 69 | 15 |
| Original | 0 | 0 | 0 | 0 |

Phrases touches two more letters than the old default in this paragraph. Its seven continuous spans contain no internal cuts. In the four comparison passages, Phrases touches 86 of 376 words. **Coverage depends on the passage. These counts measure formatting only.**

## Connected speech

A blue line marks a place to listen for a sound across a word boundary. It is independent of the three emphasis styles and stays out of the four-passage comparison.

| Example | What to listen for |
| --- | --- |
| suppor**t t**o, bla**ck c**at | [Howard Community College](https://campusweb.howardcc.edu/ehicks/YE618/Mastering%20American%20Pronunciation/Sentenc_Stress_Linking_Blending_revised/Sentenc_Stress_Linking_Blending_revised_print.html) describes blending identical consonants. In these examples, the speaker can hold one closure and release it once. The letters can differ even when the sounds match. |
| las**t n**ight, ol**d f**riend | The [British Council](https://www.teachingenglish.org.uk/professional-development/teachers/knowing-subject/connected-speech-part-2) describes elision of /t/ and /d/ in consonant clusters. Try listening for both the full and shorter forms. |

The [index builder](../scripts/speech-data.mjs) keeps only word-edge information from [CMUdict](https://github.com/cmusphinx/cmudict). The [matcher](../extension/speech.js) checks for matching consonants or a small set of final clusters before another consonant. It then maps the sounds to the visible letters. In `that thing`, `th` starts a different sound, so there is no /t/ join.

The examples above are test cases. For each new paragraph, the extension computes offsets from the actual words it finds. In `red dress` it marks `d d`, keeping the preceding vowel outside the line. In `stopped talking` it marks `ed t` because the first word ends in /t/. The offline demo precomputes these same offsets for its built-in passages.

Marks require adjacent recognized words in the same text node. Punctuation, explicit non-English text, inline markup and unknown spellings can interrupt a match. The dictionary cannot hear an actual pause, regional accent or conversational speed. [RMIT’s examples](https://www.rmit.edu.au/up/news/blog/connected-speech) are a starting point for listening practice. These references describe speech patterns. They do not establish a learning benefit for this visual cue.

## A personal comparison

1. Open **Getting started → Compare styles**. Four 94-word passages and four styles appear in independently shuffled order. Type, spacing and weight stay constant.
2. Pick **Comfortable**, **Neutral** or **Tiring** below each passage. Use the back arrow to revise a choice. The last screen pairs your impressions with the same sentence set in each style. Pick a style only if you want to use it.
3. Comfort is subjective. Each style appears just once, and passage difficulty, familiarity and order can influence your choice. For a longer comparison, alternate your preferred style and the original over several days. [Rayner and colleagues’ review](https://pubmed.ncbi.nlm.nih.gov/26769745/) discusses why speed and understanding need separate evidence.
4. For vocabulary practice, select an expression you want to remember. Hide its matching occurrences, recall it and reveal the text for feedback. Try a different sentence the next day. This is an immediate exercise with no saved word list or review schedule.

[A synthesis of 26 studies](https://doi.org/10.1111/lang.12343) reported a moderate association between repeated encounters and vocabulary learning (1,918 participants, r = 0.34). How often you encounter a phrase and how you [practice recalling it](#noticing-and-remembering) are separate questions.
