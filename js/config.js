/*
 * Settings you can edit without touching the rest of the code.
 * Question content lives in the Excel workbook; pictures live in the images folder.
 */
window.CSSBB_CONFIG = {
  // Workbook with the questions (relative to index.html).
  workbook: 'data/CSSBB_Study_Guide_Practice_Questions.xlsx',

  // Folder with the extracted PNGs, and how a picture's filename is built from a
  // question. Tokens: {prefix} bank image prefix, {section} Roman numeral,
  // {number} 3-digit question number, {field} question/option_a..option_d/solution,
  // {image} 2-digit [Image n] number.
  imageFolder: 'images/',
  imageFile: '{prefix}_Sec{section}_Q{number}_{field}_{image}.png',

  // Column headings in row 1 of each worksheet (matched case-insensitively).
  columns: {
    number: 'Question Number',
    section: 'Section',
    question: 'Question Text',
    a: 'Option A',
    b: 'Option B',
    c: 'Option C',
    d: 'Option D',
    answer: 'Correct Answer',
    solution: 'Solution Text'
  },

  // The three question banks. "sheet" is the worksheet name; if a sheet with that
  // name isn't found, the worksheet in the same position is used instead.
  // "numbering" says whether question numbers restart in each section or run
  // through the whole bank (used to keep linked questions together).
  banks: [
    {
      id: 'A',
      sheet: 'Part A',
      imagePrefix: 'PartA',
      numbering: 'section',
      name: 'Part A: Study guide section questions',
      origin: 'The ASQ Certified Six Sigma Black Belt Study Guide (ed. Mary McShane-Vaughn)',
      description: 'The study guide\u2019s practice questions for each Body of Knowledge section, with the guide\u2019s worked solutions. Numbers restart in each section.'
    },
    {
      id: 'B',
      sheet: 'Part B',
      imagePrefix: 'PartB',
      numbering: 'global',
      name: 'Part B: Study guide sample exam',
      origin: 'The ASQ Certified Six Sigma Black Belt Study Guide (ed. Mary McShane-Vaughn)',
      description: 'The study guide\u2019s full-length sample exam, kept in the guide\u2019s original order and numbering, with its worked solutions.'
    },
    {
      id: 'C',
      sheet: 'Part C',
      imagePrefix: 'PartC',
      numbering: 'section',
      name: 'Part C: AI-written supplement',
      origin: 'Written by ChatGPT, modeled on Parts A and B and the CSSBB Handbook',
      description: 'Original questions aligned to the 2022 CSSBB Body of Knowledge, including newly drawn charts, tables, and worked calculations. Not official ASQ material and not reviewed by ASQ, so check anything that looks off against the handbook.'
    }
  ],

  exam: {
    title: 'ASQ Certified Six Sigma Black Belt (CSSBB)',
    // The real computer-based exam: 165 questions (150 scored + 15 unscored) in 4 h 18 min.
    realQuestions: 165,
    realUnscored: 15,
    realMinutes: 258,
    // Benchmark shown on results. ASQ reports a scaled score (550 of 750 to pass),
    // not a fixed percentage, so treat this only as a rough practice target.
    passBenchmark: 0.70,
    // Section mix for generated practice tests. null = copy the mix of Part B.
    // Otherwise give weights by Roman numeral, e.g. { I: 12, II: 13, ... }.
    sectionWeights: null,
    // Warn when this many minutes remain.
    warnMinutes: 5
  }
};
