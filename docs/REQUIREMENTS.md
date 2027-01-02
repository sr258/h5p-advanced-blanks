# Requirements

Inferred on 2027-01-01 from the 1.1 code, semantics, test contents, `TODO` and GitHub issues.
Reviewed by Sebastian on 2027-01-01. Each session refines its own requirements in the planning phase.

How to review: change ❔ to 👍 (correct), ✏️ (edit the text) or 👎 (drop it).

| Icon | Meaning |
| --- | --- |
| 🟢 | Works like this in 1.1 (read from the code, not yet tested) |
| 🟠 | Exists in 1.1, but broken or incomplete |
| 🆕 | New in the rewrite |

## Answered questions

Answers by Sebastian, 2027-01-01. The requirements below include them.

| | Question | Answer |
| --- | --- | --- |
| Q1 | Do corrected mistakes give points (#16)? | Yes by default. An option lets only the first answer count (REQ-SCO-03) |
| Q2 | Does Enter on the last blank move to "Check" (#6)? | Yes (REQ-KEY-02) |
| Q3 | Say why the solution isn't available yet? | Yes, with the existing message (REQ-SOL-02) |
| Q4 | Keep the reaction to any other answer? | Yes, with a clear label in the editor (REQ-FBK-04) |
| Q5 | Be stricter with typos in short words? | No, keep the rule (REQ-ANS-04) |
| Q6 | Keep the limits for highlights (3 positions, 40 characters)? | No, remove both (REQ-HLT-02) |
| Q7 | Can a hint trigger a highlight? | Yes (REQ-HLT-01) |
| Q8 | WCAG 2.1 AA or 2.2 AA? | The stricter one, which is 2.2 AA (REQ-A11Y-01) |

## Learner: answering

### REQ-ANS-01 Type answers 🟢 👍️

As a learner, I want to type words into the gaps, so that I practise recalling them.

- [ ] Each blank is an input field in the running text, wide enough for the longest correct answer.
- [ ] Browser suggestions and automatic capitals are off.
- [ ] A blank that was checked as correct can't be changed any more.

### REQ-ANS-02 Fair comparison 🟢 👍️

As a learner, I want unimportant differences to be ignored, so that I'm judged on what matters.

- [ ] Spaces at the start and end and repeated spaces are ignored.
- [ ] Upper and lower case is ignored unless the author turned on "Case sensitive".
- [ ] If case is ignored, a correct answer is changed to the author's spelling after the check.
- [ ] 🟠 Repeated or special spaces inside the author's answer are ignored too. The right answer stays visible and
      gives the point, also in a dropdown (1.1: no point, and the dropdown goes empty; #69). Special are non-breaking,
      narrow and wide spaces. Invisible characters (zero-width spaces, soft hyphens) are left out.

### REQ-ANS-03 Several correct answers 🟢 👍️

As an author, I want to accept several answers for a blank, so that learners aren't marked wrong for a valid one.

- [ ] Each correct answer gives the point.
- [ ] In old content, answers are separated by `/`. They become separate answers.
- [ ] 🟠 An empty blank never gives a point (1.1, 1.2, 1.4: it does if the answer starts or ends with `/`).
- [ ] 🆕 New answers may contain `/`, for example `km/h`.

### REQ-ANS-04 Spelling mistakes 🟢 👍️

As an author, I want to choose how typos are treated, so that the exercise fits its goal.

- [ ] Options: regular mistake (default), warn, accept as correct.
- [ ] Allowed: one wrong character, plus one per full 10 characters of the answer.
- [ ] "Warn" marks the blank as "try again", shows which characters are wrong or missing, and gives no point.
- [ ] "Accept" gives the point and shows the correct spelling.
- [ ] An exact match with a wrong answer comes before a near match with a correct one.

### REQ-ANS-05 Choose from a dropdown 🟢 👍️

As a learner, I want to choose from given options, so that I can practise before I recall words freely.

- [ ] The author chooses the options: the wrong answers of this blank, or the correct answers of the other blanks.
- [ ] With answers of other blanks, the author can limit the number of options (default 5, 0 = no limit).
      The limit includes the correct answers.
- [ ] Nothing is chosen at the start. The order is random.
- [ ] 🟠 No option appears twice (1.1: possible if the author enters the same answer twice).
- [ ] Case and typo settings don't apply.
- [ ] 🆕 The author can turn off the random order.
- [ ] 🆕 Options can show formulas (#47).

### REQ-ANS-06 Mode per blank 🆕 👍️

As an author, I want to mix typing and choosing in one exercise, so that I can vary the difficulty.

- [ ] Each blank uses the mode of the exercise or its own.
- [ ] Blanks where learners choose several options (NDLA 1.5) aren't supported yet. Their content is kept. They can't be
      filled in, don't count, and don't hold back the solution. Learner and author are told.

### REQ-ANS-07 Numbers 🆕 👍️

As an author, I want numeric blanks with a tolerance, so that I can use them in science (#41).

- [ ] `2.5`, `2,5` and `2.50` are the same number.
- [ ] Answers within the tolerance are correct. The default tolerance is 0.

## Learner: checking and feedback

### REQ-CHK-01 Check everything at once 🟢 👍️

As a learner, I want to check my answers when I'm ready, so that I can think first.

- [ ] "Check" marks every filled blank as correct, wrong or "try again". Empty blanks stay unmarked.
- [ ] "Check" disappears afterwards and comes back when I change an answer.
- [ ] The author can require a confirmation.

### REQ-CHK-02 Check while answering 🟢 👍️

As a learner, I want feedback after each blank, so that I'm guided through the exercise.

- [ ] With auto-check, a blank is checked when I leave it, press Enter or choose an option.
- [ ] There is no "Check" button.
- [ ] The result appears when all blanks are filled.

### REQ-CHK-03 Correct or lock after "Check" 🆕 👍️

As an author, I want to choose whether learners can correct their answers after "Check", so that an exercise can be
for practice or for a test.

The option is "After checking": "Learners can correct their answers" or "Answers are locked until Retry".

- [ ] New content and content from 1.0 to 1.2: learners can correct. Content from 1.4 and 1.5: locked, as it was.
- [ ] Locked: after "Check", no blank can be changed, not even an empty one. Feedback can still be opened.
- [ ] "Retry" unlocks all blanks. If the author turned it off, the first check is final.
- [ ] Locked exercises stay locked when I come back later (1.4 and 1.5: unlocked).
- [ ] The solution is available after "Check", also if blanks are empty, because they can't be filled any more.
- [ ] It has no effect with auto-check.

### REQ-FBK-01 Feedback for a specific wrong answer 🟢 👍️

As a learner, I want to know why my answer is wrong, so that I can correct it myself.

- [ ] If my answer matches a wrong answer of the author, I see its feedback next to the blank.
- [ ] Several wrong answers can share one feedback.
- [ ] Feedback can contain formatting and links.
- [ ] Escape closes it and puts me back in the blank. Typing also closes it.

### REQ-FBK-02 Open feedback later 🟠 👍️

As a learner, I want to open the feedback of each wrong blank after "Check", so that I see them one by one.

- [ ] A wrong blank with feedback has an (i) button that opens it, **in every mode**
      (1.1: only in dropdown mode; #5, #45, #58).
- [ ] Entering the blank also opens it.

### REQ-FBK-03 Hints 🟢 👍️

As a learner, I want to ask for a hint, so that I can continue when I'm stuck.

- [ ] Blanks with a hint have a button. Other blanks don't.
- [ ] 🆕 It can still be used once the blank is solved or the solution is shown (1.1: it can't; idea from 1.4).
- [ ] Using a hint doesn't cost points.

### REQ-FBK-04 Reaction to any other answer 🟢 👍️

As an author, I want feedback for unexpected answers, so that nobody is left without help.

- [ ] A wrong answer without text applies when nothing else matches. Example: "went" is correct, "goed" has its own
      feedback, and "walked" gets the feedback of the answer without text.
- [ ] 🆕 The editor offers it as "Any other answer" instead of an empty field.

### REQ-HLT-01 Highlight a part of the text 🟢 👍️

As a learner, I want to see which words decide the answer, so that I learn to notice them.

- [ ] Feedback can be linked to a highlighted passage. 🆕 A hint can too.
- [ ] When the feedback or hint opens, the passage is highlighted and the message points to it.
- [ ] Before that, nothing gives the passage away.

### REQ-HLT-02 Choose the passage 🟠 👍️

As an author, I want to mark passages and link them, so that feedback refers to the right words.

- [ ] The link is still there after the editor is reopened (#17).
- [ ] 🆕 A passage can have any length and any distance from the blank (1.1: 40 characters, 3 positions).
- [ ] A passage can contain formatting and can run over several paragraphs. It still counts as one.
- [ ] A missing passage is never ignored silently: the learner gets the feedback without a highlight, the author is told.
- [ ] Exclamation marks that 1.1 showed as normal text stay normal text in existing content. 🆕 In new content they
      always are.

### REQ-FBK-05 Overall feedback 🟢 👍️

As a learner, I want a summary with my score, so that I know how I did.

- [ ] The author sets texts for score ranges. `@score` and `@total` are replaced.
- [ ] A score bar is shown, with a text for screen readers.

## Learner: score, solution, retry

### REQ-SCO-01 Points 🟠 👍️

As a learner, I want one point for each correct blank, so that the score is easy to understand.

- [ ] "Show solution" gives no points, also when I come back later.
- [ ] The score is the same before and after "Check" (1.1: different case or spaces score 0 before).
- [ ] Corrected mistakes give the point, unless the author turned that off (REQ-SCO-03).

### REQ-SCO-02 Results for the platform 🟢 👍️

As a teacher, I want the results in my platform, so that I can follow progress.

- [ ] xAPI "answered" is sent on check, with score, answers and correct answers of type `fill-in`.
- [ ] The statement works with the H5P report view, also with long blanks.
- [ ] Case sensitivity and several correct answers are included in the H5P extensions.
- [ ] 🟠 Nothing is sent when saved answers are restored.

### REQ-SCO-03 Corrected mistakes 🆕 👍️

As a teacher, I want to choose whether corrected mistakes give points, so that guessing isn't rewarded (#16).

The option is "Only the first answer counts".

- [ ] Off by default: existing exercises score as before.
- [ ] If it is on, a blank gives no point once an answer in it was marked wrong. It can still be corrected.
- [ ] These cost nothing: changing an answer before it is checked, leaving a blank empty, using a hint, and
      "try again" after a typo (REQ-ANS-04).
- [ ] It works the same with "Check" and with auto-check, and in every mode.
- [ ] A corrected blank is marked as correct, and it can be seen and heard that it gives no point.
- [ ] Score bar, `getScore` and xAPI report the same score.
- [ ] Coming back later doesn't bring the point back. "Retry" does, because it starts a new attempt.

### REQ-SOL-01 Show solution 🟢 👍️

As a learner, I want to see the solution, so that I can learn from it.

- [ ] 🆕 The first correct answer appears next to each wrong or empty blank, marked as solution. My own answers stay, so
      that I can compare (1.1: the solution replaces them; idea from 1.4).
- [ ] The author can turn the button off.

### REQ-SOL-02 Try first 🟢 👍️

As a teacher, I want learners to answer before they see the solution, so that they think about it.

- [ ] On by default: the solution is available only when all blanks have been answered and checked. Exception: locked
      exercises (REQ-CHK-03).
- [ ] 🆕 While blanks are empty, the button says "Please fill in all blanks to view solution" (1.1: the button is
      hidden without a reason).

### REQ-RET-01 Retry 🟢 👍️

As a learner, I want to start again, so that I can practise.

- [ ] Clears answers, marks, feedback and score. The author can turn it off or require a confirmation.
- [ ] 🆕 The author can hide it after a full score (#18).

### REQ-STA-01 Continue later 🟢 👍️

As a learner, I want my answers back when I return, so that I don't lose work.

- [ ] Saved answers are restored if the platform supports it.
- [ ] Answers saved with an older version are restored too.

## Access and integration

### REQ-KEY-01 Keyboard 🟢 👍️

As a learner, I want to work with the keyboard, so that I can answer quickly or without a mouse.

- [ ] Every function can be reached and used by keyboard.

### REQ-KEY-02 Enter moves on 🟢 👍️

As a learner, I want Enter to take me to the next open blank, so that I keep my flow.

- [ ] Without auto-check, always. With auto-check, only if the answer was correct.
- [ ] Blanks that are already correct are skipped.
- [ ] 🆕 If no open blank follows and there is a "Check" button, Enter moves to it (#6).

### REQ-A11Y-01 Screen readers 🟠 👍️

As a learner with a screen reader, I want to know what each blank expects and how I did (#8).

- [ ] Each blank has a useful name. Result, hint and feedback are announced.
- [ ] Correct and wrong are not shown by colour alone.
- [ ] Player and editor meet WCAG 2.2 AA.

### REQ-UI-01 Small screens and themes 🟢 👍️

As a learner, I want the exercise to fit my device and the look of my platform.

- [ ] Works on phones. 🆕 Fields grow with the text (#9). 🆕 H5P themes are supported.

### REQ-INT-01 Part of a larger content 🟠 👍️

As an author, I want to use it in Column, Question Set and similar types (#3, #42, #44).

- [ ] Follows the H5P question contract; asking for the score has no side effects.
- [ ] Several exercises on one page don't influence each other.
- [ ] H5P Group has to add the type to those containers. That is outside this project.

### REQ-L10N-01 Languages 🟢 👍️

As an author, I want the editor and the exercise in my language.

- [ ] All texts for learners can be translated, and every offered text is really used.
- [ ] Existing translations are kept.

## Author

### REQ-CNT-01 Text, task and media 🟢 👍️

As an author, I want to add a task description, a formatted text and a medium.

- [ ] Text: bold, italic, underline, strikethrough, lists, headings, tables, lines, sub- and superscript, font
      size, family and colours.
- [ ] Image (zoom can be turned off) or video above the exercise. 🆕 Audio.
- [ ] 🟠 Blanks work inside table cells (#22).
- [ ] A gap without a correct answer isn't shown to learners and doesn't count, as in 1.1. The author is told.
- [ ] 🆕 An exercise without blanks shows a message instead of an empty exercise (idea from 1.4).

### REQ-CNT-02 Reusable feedback 🟢 👍️

As an author, I want to write recurring explanations once, so that I save time.

- [ ] A snippet has a name (letters, digits, underscore) and a formatted text.
- [ ] `@name` in feedback and hints is replaced by it, **every time** it occurs.
- [ ] The longest name that fits counts: `@rule_long` is the snippet "rule_long". If there is none, it is "rule" and the
      text "_long", as in 1.1. Unknown names stay as text.
- [ ] A snippet can contain other snippets, but not itself.

### REQ-EDT-01 Edit without markup 🆕 👍️

As an author, I want to see and edit blanks in the text, so that I don't count underscores (#7, #40).

- [ ] A blank appears as an element showing its correct answer.
- [ ] I can turn a selected word into a blank.
- [ ] Clicking a blank opens answers, hint and feedback.
- [ ] Moving, copying, deleting and undo keep text and answers together.
- [ ] Highlights are marked in the text and picked by clicking.

### REQ-EDT-02 Fast entry 🆕 👍️

As an author, I want to paste a finished text with answers, so that I can create many exercises (#13).

- [ ] `*answer/alternative:hint*`, as in "Fill in the Blanks", becomes blanks.

### REQ-EDT-03 Hints about mistakes 🆕 👍️

As an author, I want to see problems at once, so that learners never get a broken exercise.

- [ ] Shown at the blank: no correct answer, the same answer as correct and wrong, missing highlight.

### REQ-EDT-04 Keep existing work 🆕 👍️

As an author, I want my existing exercises to keep working, so that I don't have to rebuild them.

- [ ] Content from 1.0, 1.1, 1.2, 1.4 and 1.5 can be upgraded and scores as before.
- [ ] If an old version finds as many gaps as answers, all of them stay where they are. Otherwise each answer goes to the
      gap it was written for, also if an answer is missing before it or a gap is between `!!` (1.1: later ones shift).
      If an answer would have no gap then, the exercise is read as before.
- [ ] Opening and saving without a change doesn't change the exercise.
