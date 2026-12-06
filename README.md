# CSSBB practice exam

A browser-based practice exam for the ASQ Certified Six Sigma Black Belt (CSSBB) computer-based test. The exam screens are modeled on the Prometric test interface. That includes the time-remaining clock, the numbered question buttons, Flag for review, the review screen, the on-screen calculator, highlight and strikethrough tools, and display preferences.

It's a static site with no build step, no server code, and no third-party libraries. All question content is read at run time from an Excel workbook and a folder of PNGs. To change the content, edit those files; you don't need to touch the code.

## Modes

- **Practice:** Browse a whole bank, or one section of it, in order. There's no timer and no score. Show or hide any answer and solution at any time.
- **Quiz:** Choose banks, sections, and a number of questions. They're drawn at random, with an optional timer. Each answer and solution appears once you submit that question, and you get a score at the end.
- **Practice test:** Full exam conditions, with answers and solutions only after you end the exam. You can take it two ways:
  - **Study guide sample exam:** Part B in the guide's original order and numbering.
  - **Build a new exam:** Random questions from Part A and/or Part C. The section mix copies Part B, and the questions are numbered 1 to n like a real exam. By default it's 165 questions in 4 h 18 min, with 15 unscored items, matching the real exam.

Linked questions (for example "Use the figure below to answer questions 18 and 19") always stay together. When a quiz or test renumbers them, the reference in the question text is updated to the new numbers.

Progress is saved automatically in the browser's local storage. You can close the tab and resume later; the clock pauses while the page is closed. Recent scores are kept on the home screen.

## Putting it on GitHub Pages

1. Create a repository and upload everything in this folder, keeping the folder structure. That includes the hidden `.nojekyll` file.
2. In the repository, go to **Settings → Pages**. Under "Build and deployment", choose **Deploy from a branch**, pick `main` and `/ (root)`, and save.
3. After a minute or so the site is live at `https://<your-user>.github.io/<repo-name>/`.

Opening `index.html` by double-clicking it won't work, because browsers don't let a page read local files. To preview on your own computer, run `python -m http.server` in this folder and open <http://localhost:8000>.

Note that a public repository, or a Pages site built from one, makes the study guide's questions publicly readable. If that's a concern, keep the repository private. GitHub Pages from a private repository requires a paid GitHub plan.

## Folder structure

```
index.html                 the page
css/styles.css             all styling
js/config.js               settings you can edit: file paths, bank names and descriptions, exam timing
js/xlsx-reader.js          reads .xlsx files in the browser (no libraries)
js/data.js                 turns worksheet rows into questions; renders text, tables, and pictures
js/calculator.js           the on-screen calculator
js/app.js                  screens and exam behavior
data/CSSBB_Study_Guide_Practice_Questions.xlsx   the questions
images/                    question pictures (plus the image manifest and README from the ZIP)
```

## Editing questions

Each bank is one worksheet: `Part A`, `Part B`, and `Part C`. Row 1 holds the column headings below, matched by name, so the column order doesn't matter.

| Heading | Contents |
| --- | --- |
| Question Number | Number within the section (Parts A and C) or within the exam (Part B) |
| Section | For example `Section V Measure`. The Roman numeral is used for scoring by section and for picture filenames. |
| Question Text | The question. Line breaks are kept. |
| Option A to Option D | The four answer choices |
| Correct Answer | `a`, `b`, `c`, or `d`. If it's blank, the question still appears in Practice but is left out of quizzes and tests. |
| Solution Text | The explanation shown after answering |

Formatting conventions in the text:

- `[Image 1]`, `[Image 2]`, and so on show a picture at that spot. Pictures work in the question, the options, and the solution.
- Two or more consecutive lines containing `|` are shown as a table, with the first line as the header row. For example: `Year | Cost | Benefit`.

To add or replace a picture, put a PNG in `images/` named like this:

```
Part{A|B|C}_Sec{Roman numeral}_Q{3-digit number}_{field}_{2-digit image number}.png
```

`field` is `question`, `option_a`, `option_b`, `option_c`, `option_d`, or `solution`. For example, `[Image 1]` in the solution of Part A, Section V, question 66 is `PartA_SecV_Q066_solution_01.png`. The pattern can be changed in `js/config.js`. If a picture is missing, the question shows a short "Picture not found" note with the expected filename.

To add another bank, add a worksheet and a matching entry to `banks` in `js/config.js`.

## About the included workbook

The workbook that was provided arrived incomplete: the upload stopped at 12 MB, partway through its embedded pictures. All of the worksheet text, including the cell notes, came before the cut-off and was recovered intact. The copy in `data/` is that recovered text in the same layout, without the pictures embedded in the cells. The app takes its pictures from `images/` rather than from the workbook, so nothing is lost.

You can replace it with your original workbook under the same filename; both formats load the same way. The text-only copy is about 0.2 MB, though, so it loads much faster on a phone than a copy with embedded pictures.

## Browser support

Current versions of Chrome, Edge, Firefox, and Safari (Safari 16.4 or later). The workbook reader uses the browser's built-in decompression.
