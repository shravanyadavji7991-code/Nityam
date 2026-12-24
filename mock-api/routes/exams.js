/*
 * To-do, Exams and Progress: homework posts, assignments, personal to-dos, diary, practice bank,
 * exam date sheets, released results, report cards, badges, points streak, online tests and their
 * attempts (start -> answer -> submit -> result, all in memory), and sample papers.
 */
const { raw, iso, ymd, newId, MEDIA, USER, SUBJECTS, TEACHERS, subjectById } = require("../lib");

const S = Object.fromEntries(SUBJECTS.map((s) => [s.key, s]));
const CLASS = USER.academic.batch; // "Class 8 - A"
const notFound = (message = "Not found") => raw({ status: 404, body: { success: false, message } });
const bad = (message) => raw({ status: 400, body: { success: false, message } });
const pdf = (name) => ({ name, url: MEDIA.pdf, mimeType: "application/pdf" });

/* =====================================================================================
 * SCHOOL POSTS — homework, notes, date sheets, sample papers (GET /users/me/school-posts)
 * ===================================================================================== */
const POSTS = [
  { id: "hw-1", kind: "homework", s: "math", title: "Exercise 8.2 — Q1 to Q8 (Comparing Quantities)", description: "Solve all questions in your Maths notebook. Show every step of the percentage working.", due: -2, set: -5 },
  { id: "hw-2", kind: "homework", s: "hin", title: "पाठ 6 — प्रश्न-अभ्यास (भगवान के डाकिए)", description: "पाठ के सभी प्रश्नों के उत्तर अपनी कॉपी में लिखिए।", due: 0, set: -2 },
  { id: "hw-3", kind: "homework", s: "sci", title: "Draw and label the structure of a neuron", description: "Use a pencil and A4 sheet. Label dendrites, axon, cell body and nerve ending.", due: 1, set: -1, att: [{ name: "Neuron reference.jpg", url: MEDIA.img("neuron", 800, 600) }] },
  { id: "hw-4", kind: "homework", s: "eng", title: "Write a diary entry — ‘A day without electricity’", description: "120–150 words. Remember the format: date, day, time and ‘Dear Diary’.", due: 3, set: 0 },
  { id: "hw-5", kind: "homework", s: "sst", title: "Map work — mark the major coal and petroleum fields of India", description: "Use the outline map given in class. Paste it in your SST notebook.", due: 9, set: 0 },
  { id: "hw-6", kind: "homework", s: "comp", title: "Create a 5-slide presentation on ‘Cyber Safety’", description: "Use at least one image and one transition per slide. Bring it on a pen drive.", due: null, set: -3 },
  { id: "nt-1", kind: "note", s: "math", title: "Chapter 9 notes — Algebraic Expressions and Identities", description: "Summary of the identities with solved examples. Revise before the periodic test.", due: null, set: -4, att: [pdf("Algebraic identities - notes.pdf")] },
  { id: "nt-2", kind: "note", s: "sci", title: "Force and Pressure — key definitions", description: "One-page sheet of definitions and SI units.", due: null, set: -6, att: [pdf("Force and pressure.pdf")] },
  { id: "ds-1", kind: "datesheet", s: null, title: "Periodic Test 3 — date sheet", description: "The periodic test starts next week. Syllabus is attached with the date sheet.", due: null, set: -7, att: [pdf("PT3 date sheet - Class 8.pdf")] },
];

const SAMPLE_PAPERS = [
  { id: "sp-1", s: "math", title: "Mathematics — Half Yearly paper 2025", paperYear: 2025, paperSource: "school", sol: true, set: -40 },
  { id: "sp-2", s: "sci", title: "Science — CBSE sample paper (Class 8)", paperYear: 2026, paperSource: "cbse_sample", sol: true, set: -30 },
  { id: "sp-3", s: "eng", title: "English — Annual Exam paper 2025", paperYear: 2025, paperSource: "school", sol: false, set: -25 },
  { id: "sp-4", s: "sst", title: "Social Science — Annual Exam paper 2024", paperYear: 2024, paperSource: "school", sol: true, set: -20 },
  { id: "sp-5", s: "math", title: "Mathematics — NCERT exemplar practice paper", paperYear: 2026, paperSource: "board", sol: true, set: -12 },
  { id: "sp-6", s: "hin", title: "हिंदी — वार्षिक परीक्षा प्रश्न-पत्र 2025", paperYear: 2025, paperSource: "school", sol: false, set: -10 },
];

function postView(p) {
  const subj = p.s ? S[p.s] : null;
  const dueDate = p.due === null || p.due === undefined ? "" : ymd(p.due);
  const isHw = p.kind === "homework";
  return {
    id: p.id,
    kind: p.kind,
    title: p.title,
    subject: subj ? subj.subject : "",
    description: p.description || "",
    attachments: p.att || [],
    by: subj ? subj.teacher.name : "Class teacher",
    from: CLASS,
    dueDate,
    overdue: isHw && !!dueDate && p.due < 0,
    dueToday: isHw && p.due === 0,
    createdAt: iso(p.set, 9, 30),
  };
}

function samplePaperView(p) {
  const subj = S[p.s];
  return {
    id: p.id, kind: "sample_paper", title: p.title, subject: subj.subject, from: CLASS, by: subj.teacher.name,
    description: "", paperYear: p.paperYear, paperSource: p.paperSource,
    attachments: [pdf(`${p.title}.pdf`)],
    solutions: p.sol ? [pdf(`${p.title} — marking scheme.pdf`)] : [],
    dueDate: "", overdue: false, dueToday: false, createdAt: iso(p.set, 11),
  };
}

/* =====================================================================================
 * ASSIGNMENTS — per subject batch (GET /assignments?course=)
 * ===================================================================================== */
const ASSIGNMENTS = [
  { id: "as-1", course: "c-math", title: "Project: Survey of family expenses as a pie chart", instructions: "Collect one month's household expenses under 6 heads, find each head's percentage and draw a pie chart. Upload a photo or a Google Drive link.", dueAt: iso(-3, 20), createdAt: iso(-10, 10), maxMarks: 20, allowText: true, allowLinks: true },
  { id: "as-2", course: "c-sci", title: "Activity report: Effect of friction on different surfaces", instructions: "Write up the ramp activity done in the lab — aim, materials, method, observation table and conclusion.", dueAt: iso(-1, 18), createdAt: iso(-7, 11), maxMarks: 10, allowText: true, allowLinks: false },
  { id: "as-3", course: "c-eng", title: "Book review — ‘The Best Christmas Present in the World’", instructions: "Write a 200-word review of the story covering plot, characters and your opinion.", dueAt: iso(0, 23, 30), createdAt: iso(-4, 9), maxMarks: 10, allowText: true, allowLinks: false },
  { id: "as-4", course: "c-comp", title: "Scratch game: Catch the falling apples", instructions: "Build the game in Scratch with a score variable and a 30-second timer. Share the project link.", dueAt: iso(0, 23, 45), createdAt: iso(-6, 12), maxMarks: 15, allowText: false, allowLinks: true },
  { id: "as-5", course: "c-sst", title: "Case study: Rainwater harvesting in your locality", instructions: "Visit two buildings near your home and report whether they harvest rainwater, how, and what could be improved.", dueAt: iso(4, 18), createdAt: iso(-2, 10), maxMarks: 20, allowText: true, allowLinks: true, attachments: [pdf("Case study guidelines.pdf")] },
  { id: "as-6", course: "c-hin", title: "निबंध — ‘मेरा प्रिय त्योहार’", instructions: "लगभग 250 शब्दों में निबंध लिखिए। भूमिका, मुख्य भाग और उपसंहार अवश्य हों।", dueAt: iso(6, 20), createdAt: iso(-1, 9), maxMarks: 10, allowText: true, allowLinks: false },
  { id: "as-7", course: "c-math", title: "Worksheet: Linear equations in one variable", instructions: "Solve the 15 word problems in the worksheet. Type the final answers with one line of working each.", dueAt: iso(12, 18), createdAt: iso(0, 8), maxMarks: 15, allowText: true, allowLinks: true, attachments: [pdf("Linear equations worksheet.pdf")] },
  {
    id: "as-8", course: "c-sci", title: "Chart: Kharif and Rabi crops", instructions: "Make a chart of 5 kharif and 5 rabi crops with the sowing and harvesting months.", dueAt: iso(-5, 18), createdAt: iso(-12, 10), maxMarks: 10, allowText: true, allowLinks: true,
    mySubmission: { status: "submitted", text: "Kharif: rice, maize, soyabean, groundnut, cotton (June–Sept). Rabi: wheat, gram, pea, mustard, linseed (Oct–March).", links: [{ name: "Chart photo", url: MEDIA.img("crops-chart", 800, 600) }], submittedAt: iso(-6, 19, 10), marks: null, feedback: "", reviewedAt: null },
  },
  {
    id: "as-9", course: "c-eng", title: "Letter to the editor — stray animals on roads", instructions: "Formal letter format. 150 words.", dueAt: iso(-9, 18), createdAt: iso(-15, 10), maxMarks: 10, allowText: true, allowLinks: false,
    mySubmission: { status: "reviewed", text: "To\nThe Editor\nDainik Bhaskar, Indore\n\nSubject: Menace of stray animals on our roads\n\nSir,\nThrough the columns of your esteemed newspaper I wish to draw attention…", links: [], submittedAt: iso(-10, 17, 40), marks: 9, feedback: "Excellent format and a clear subject line. Watch the spelling of ‘esteemed’.", reviewedAt: iso(-7, 15) },
  },
  {
    id: "as-10", course: "c-comp", title: "HTML page: My favourite sport", instructions: "Make a web page with a heading, an image, an ordered list and a table. Share the CodePen link.", dueAt: iso(-14, 18), createdAt: iso(-20, 10), maxMarks: 15, allowText: false, allowLinks: true,
    mySubmission: { status: "reviewed", text: "", links: [{ name: "CodePen", url: "https://codepen.io/" }], submittedAt: iso(-13, 21, 5), marks: 12, feedback: "Good use of the table. Add alt text to your image next time.", reviewedAt: iso(-11, 12) },
  },
];

const assignmentView = (a) => ({
  attachments: [], ...a, courseName: subjectById(a.course)?.title || "", mySubmission: a.mySubmission || null,
});

/* =====================================================================================
 * PERSONAL TO-DOS
 * ===================================================================================== */
const TODOS = [
  { id: "td-1", title: "Revise identities for the Maths periodic test", notes: "(a+b)², (a−b)², (a+b)(a−b), (x+a)(x+b)", dueDate: ymd(2), dueTime: "18:00", priority: "high", done: false, doneAt: null, link: { kind: "exam", label: "Periodic Test 3" }, createdAt: iso(-1, 20) },
  { id: "td-2", title: "Get the science chart signed by a parent", notes: "", dueDate: ymd(-1), dueTime: "", priority: "medium", done: false, doneAt: null, link: null, createdAt: iso(-3, 19) },
  { id: "td-3", title: "Re-watch the lesson on friction (from 12:40)", notes: "Didn't understand rolling friction.", dueDate: ymd(0), dueTime: "", priority: "medium", done: false, doneAt: null, link: { kind: "lesson", label: "Science · Friction", courseId: "c-sci", itemId: "sci-l-3", positionSec: 760 }, createdAt: iso(-2, 18) },
  { id: "td-4", title: "Correct the mistakes in the Half Yearly Maths paper", notes: "Q14 and Q22", dueDate: ymd(5), dueTime: "", priority: "low", done: false, doneAt: null, link: { kind: "result", label: "Mathematics — Half Yearly", itemId: "hy-math" }, createdAt: iso(-4, 17) },
  { id: "td-5", title: "Return library book ‘Wings of Fire’", notes: "", dueDate: ymd(-2), dueTime: "", priority: "medium", done: true, doneAt: iso(-2, 13), link: null, createdAt: iso(-6, 10) },
  { id: "td-6", title: "Practise 10 tenses questions", notes: "", dueDate: "", dueTime: "", priority: "low", done: true, doneAt: iso(0, 7, 30), link: null, createdAt: iso(-2, 21) },
];

const RANK = { high: 0, medium: 1, low: 2 };
function byDue(a, b) {
  if (a.done !== b.done) return a.done ? 1 : -1;
  if (a.done) return String(b.doneAt || "").localeCompare(String(a.doneAt || ""));
  if ((a.dueDate || "") !== (b.dueDate || "")) return !a.dueDate ? 1 : !b.dueDate ? -1 : a.dueDate.localeCompare(b.dueDate);
  if ((a.dueTime || "") !== (b.dueTime || "")) return !a.dueTime ? 1 : !b.dueTime ? -1 : a.dueTime.localeCompare(b.dueTime);
  return (RANK[a.priority] ?? 1) - (RANK[b.priority] ?? 1) || String(b.createdAt).localeCompare(String(a.createdAt));
}

function applyTodo(t, body) {
  for (const k of ["title", "notes", "dueDate", "dueTime", "priority"]) if (body[k] !== undefined) t[k] = body[k];
  if (body.link !== undefined) t.link = body.link || null;
  if (body.done !== undefined) {
    t.done = !!body.done;
    t.doneAt = t.done ? t.doneAt || new Date().toISOString() : null;
  }
  if (!t.dueDate) t.dueTime = "";
  t.updatedAt = new Date().toISOString();
  return t;
}

/* =====================================================================================
 * DIARY (GET /users/me/updates)
 * ===================================================================================== */
const DIARY = [
  { id: "up-1", type: "remark", days: -1, by: TEACHERS.math.name, note: "Aarav solved the bonus problem on the board today and explained it to the class. Well done!" },
  { id: "up-2", type: "photo", days: -3, by: TEACHERS.sci.name, note: "Science lab — testing friction on the inclined plane.", attachments: [{ name: "Lab activity", url: MEDIA.img("lab-friction", 600, 600) }, { name: "Group work", url: MEDIA.img("lab-group", 600, 600) }] },
  { id: "up-3", type: "remark", days: -6, by: TEACHERS.eng.name, note: "Homework notebook not brought for the second time this week. Please check his bag the night before." },
  { id: "up-4", type: "attendance", days: -7, by: "Class teacher", note: "Absent" },
  { id: "up-5", type: "remark", days: -12, by: TEACHERS.comp.name, note: "Very creative Scratch project. Selected for the class showcase." },
  { id: "up-6", type: "photo", days: -20, by: TEACHERS.sst.name, note: "Annual Day rehearsal — Aarav as the narrator.", attachments: [{ name: "Rehearsal", url: MEDIA.img("annual-day", 600, 600) }] },
];

/* =====================================================================================
 * PRACTICE BANK
 * ===================================================================================== */
const BANK = [];
const pq = (subject, chapterNo, chapter, topic, q) => BANK.push({ id: `pq-${BANK.length + 1}`, subject, chapterNo, chapter, topic, difficulty: "medium", ...q });
const mcq = (text, options, correctIndex, solution, difficulty) => ({ type: "mcq", text, options, correctIndex, solution, difficulty });
const short = (text, answer, solution, difficulty) => ({ type: "short", text, answer, solution, difficulty });

// Mathematics
pq("Mathematics", 1, "Rational Numbers", "Properties of rational numbers", mcq("The additive inverse of $-\\frac{7}{19}$ is", ["$\\frac{7}{19}$", "$-\\frac{19}{7}$", "$\\frac{19}{7}$", "$0$"], 0, "A number plus its additive inverse is 0, so the inverse of $-\\frac{7}{19}$ is $\\frac{7}{19}$.", "easy"));
pq("Mathematics", 1, "Rational Numbers", "Properties of rational numbers", mcq("Which property is shown by $\\frac{2}{3} \\times \\left(\\frac{4}{5} + \\frac{1}{5}\\right) = \\frac{2}{3}\\times\\frac{4}{5} + \\frac{2}{3}\\times\\frac{1}{5}$?", ["Commutativity", "Associativity", "Distributivity", "Closure"], 2, "Multiplication is distributed over addition.", "medium"));
pq("Mathematics", 1, "Rational Numbers", "Rational numbers between two numbers", short("Write three rational numbers between $\\frac{1}{4}$ and $\\frac{1}{2}$.", "$\\frac{5}{16}, \\frac{3}{8}, \\frac{7}{16}$ (any three correct)", "Write both with denominator 16: $\\frac{4}{16}$ and $\\frac{8}{16}$. Anything strictly between works.", "easy"));
pq("Mathematics", 1, "Rational Numbers", "Rational numbers between two numbers", mcq("How many rational numbers lie between $0$ and $1$?", ["None", "One", "Ten", "Infinitely many"], 3, "Between any two rational numbers there are infinitely many rational numbers.", "easy"));
pq("Mathematics", 2, "Linear Equations in One Variable", "Solving equations", mcq("Solve: $\\frac{x}{2} - \\frac{1}{5} = \\frac{x}{3} + \\frac{1}{4}$", ["$x = \\frac{27}{10}$", "$x = 3$", "$x = \\frac{10}{27}$", "$x = 2$"], 0, "Multiply by 60: $30x - 12 = 20x + 15$, so $10x = 27$ and $x = \\frac{27}{10}$.", "medium"));
pq("Mathematics", 2, "Linear Equations in One Variable", "Solving equations", short("Solve $3(t - 3) = 5(2t + 1)$.", "$t = -2$", "$3t - 9 = 10t + 5 \\Rightarrow -7t = 14 \\Rightarrow t = -2$.", "medium"));
pq("Mathematics", 2, "Linear Equations in One Variable", "Word problems", mcq("The sum of two consecutive multiples of 8 is 888. The larger multiple is", ["440", "448", "444", "452"], 1, "Let them be $8x$ and $8x + 8$. Then $16x + 8 = 888$, $x = 55$, so the larger is $448$.", "hard"));
pq("Mathematics", 2, "Linear Equations in One Variable", "Word problems", short("Present ages of Rahul and Haroon are in the ratio 5 : 7. Four years later the sum of their ages will be 56. Find Rahul's present age.", "20 years", "$5x + 4 + 7x + 4 = 56 \\Rightarrow 12x = 48 \\Rightarrow x = 4$, so Rahul is $5 \\times 4 = 20$.", "hard"));
// Science
pq("Science", 1, "Crop Production and Management", "Agricultural practices", mcq("Which of these is a Rabi crop?", ["Paddy", "Maize", "Wheat", "Cotton"], 2, "Rabi crops are sown in winter (Oct–Nov): wheat, gram, pea, mustard.", "easy"));
pq("Science", 1, "Crop Production and Management", "Agricultural practices", mcq("The process of loosening and turning the soil is called", ["Sowing", "Tilling", "Weeding", "Threshing"], 1, "Tilling or ploughing loosens the soil so roots can breathe and go deep.", "easy"));
pq("Science", 1, "Crop Production and Management", "Storage of grains", short("Why should grains be dried before storage?", "To remove moisture so that pests, fungi and bacteria cannot grow.", "Freshly harvested grain has high moisture; dried grain is safe from microbes and insects.", "medium"));
pq("Science", 2, "Force and Pressure", "Pressure", mcq("Pressure is defined as", ["Force × Area", "Force ÷ Area", "Area ÷ Force", "Mass × Acceleration"], 1, "$P = \\frac{F}{A}$, measured in pascal (Pa).", "easy"));
pq("Science", 2, "Force and Pressure", "Pressure", mcq("A force of $500\\,\\text{N}$ acts on an area of $2\\,\\text{m}^2$. The pressure is", ["$1000\\,\\text{Pa}$", "$250\\,\\text{Pa}$", "$502\\,\\text{Pa}$", "$498\\,\\text{Pa}$"], 1, "$P = \\frac{500}{2} = 250\\,\\text{Pa}$.", "medium"));
pq("Science", 2, "Force and Pressure", "Contact and non-contact forces", mcq("Which of these is a non-contact force?", ["Muscular force", "Friction", "Magnetic force", "Push of a door"], 2, "Magnetic, electrostatic and gravitational forces act without contact.", "easy"));
pq("Science", 2, "Force and Pressure", "Contact and non-contact forces", short("Give one example where a force changes the shape of an object.", "Pressing a ball of dough / squeezing a rubber ball.", "Forces can change speed, direction or shape of an object.", "easy"));
// English
pq("English", 1, "Grammar — Tenses", "Present perfect", mcq("She ___ her homework already.", ["has finished", "have finished", "finished", "is finishing"], 0, "‘Already’ with a singular subject takes ‘has + past participle’.", "easy"));
pq("English", 1, "Grammar — Tenses", "Present perfect", mcq("They ___ in Indore since 2019.", ["live", "are living", "have been living", "lived"], 2, "‘Since’ with an action still going on takes the present perfect continuous.", "medium"));
pq("English", 1, "Grammar — Tenses", "Past continuous", short("Fill in: While I ___ (walk) home, it started to rain.", "was walking", "A longer action in the past interrupted by a shorter one takes the past continuous.", "easy"));
pq("English", 2, "Reported Speech", "Statements", mcq("He said, “I am tired.” In reported speech:", ["He said that he is tired.", "He said that he was tired.", "He said that I was tired.", "He says he was tired."], 1, "The present tense moves back to the past, and ‘I’ becomes ‘he’.", "medium"));
// Hindi
pq("Hindi", 1, "व्याकरण — संज्ञा", "संज्ञा के भेद", mcq("‘हिमालय’ कौन-सी संज्ञा है?", ["जातिवाचक", "व्यक्तिवाचक", "भाववाचक", "समूहवाचक"], 1, "किसी विशेष व्यक्ति, स्थान या वस्तु का नाम व्यक्तिवाचक संज्ञा होता है।", "easy"));
pq("Hindi", 1, "व्याकरण — संज्ञा", "संज्ञा के भेद", mcq("‘मिठास’ कौन-सी संज्ञा है?", ["भाववाचक", "द्रव्यवाचक", "व्यक्तिवाचक", "जातिवाचक"], 0, "गुण या भाव का बोध कराने वाले शब्द भाववाचक संज्ञा हैं।", "easy"));
pq("Hindi", 1, "व्याकरण — संज्ञा", "वचन", short("‘नदी’ का बहुवचन लिखिए।", "नदियाँ", "ई-कारांत स्त्रीलिंग शब्दों का बहुवचन ‘इयाँ’ लगाकर बनता है।", "easy"));
// Social Science
pq("Social Science", 1, "Resources", "Types of resources", mcq("Which of these is a renewable resource?", ["Coal", "Petroleum", "Solar energy", "Natural gas"], 2, "Solar energy is replenished continuously.", "easy"));
pq("Social Science", 1, "Resources", "Types of resources", mcq("Resources that are found everywhere are called", ["Localised", "Ubiquitous", "Potential", "Actual"], 1, "Air, for example, is a ubiquitous resource.", "medium"));
pq("Social Science", 1, "Resources", "Conserving resources", short("What is sustainable development?", "Using resources carefully so that the needs of the present are met and enough is left for future generations.", "Balance between using resources and conserving them for the future.", "medium"));
// Computer
pq("Computer", 1, "Introduction to HTML", "Tags", mcq("Which tag creates the largest heading?", ["<h6>", "<head>", "<h1>", "<heading>"], 2, "Headings go from <h1> (largest) to <h6> (smallest).", "easy"));
pq("Computer", 1, "Introduction to HTML", "Tags", mcq("Which tag inserts a line break?", ["<lb>", "<br>", "<break>", "<p>"], 1, "<br> is an empty tag that breaks the line.", "easy"));
pq("Computer", 1, "Introduction to HTML", "Lists and tables", short("Which tag makes a numbered list?", "<ol>", "<ol> is an ordered list; <ul> is unordered (bulleted).", "easy"));

function practiceOutline() {
  const subjects = new Map();
  for (const q of BANK) {
    const s = subjects.get(q.subject) || { subject: q.subject, count: 0, chapters: new Map() };
    s.count += 1;
    const c = s.chapters.get(q.chapterNo) || { chapterNo: q.chapterNo, chapter: q.chapter, count: 0, topics: new Map() };
    c.count += 1;
    const t = c.topics.get(q.topic) || { topic: q.topic, count: 0, ids: [] };
    t.count += 1;
    t.ids.push(q.id);
    c.topics.set(q.topic, t);
    s.chapters.set(q.chapterNo, c);
    subjects.set(q.subject, s);
  }
  return {
    subjects: [...subjects.values()]
      .sort((a, b) => a.subject.localeCompare(b.subject))
      .map((s) => ({ ...s, chapters: [...s.chapters.values()].map((c) => ({ ...c, topics: [...c.topics.values()] })) })),
  };
}

/* =====================================================================================
 * EXAM SCHEDULE
 * ===================================================================================== */
const ROOM = "Room 8A";
const paper = (id, s, days, startTime, durationMin, maxMarks) => ({ id, subject: S[s].subject, date: ymd(days), startTime, durationMin, maxMarks, room: ROOM, days });
const EXAMS = [
  {
    id: "ex-pt3", name: "Periodic Test 3",
    papers: [paper("pt3-math", "math", 5, "08:30", 90, 40), paper("pt3-sci", "sci", 6, "08:30", 90, 40), paper("pt3-eng", "eng", 8, "08:30", 90, 40), paper("pt3-hin", "hin", 9, "08:30", 90, 40), paper("pt3-sst", "sst", 10, "08:30", 90, 40), paper("pt3-comp", "comp", 12, "08:30", 60, 25)],
  },
  {
    id: "ex-hy", name: "Half Yearly",
    papers: [paper("hy-p-math", "math", -62, "09:00", 180, 80), paper("hy-p-sci", "sci", -60, "09:00", 180, 80), paper("hy-p-eng", "eng", -58, "09:00", 180, 80), paper("hy-p-hin", "hin", -56, "09:00", 180, 80), paper("hy-p-sst", "sst", -54, "09:00", 180, 80), paper("hy-p-comp", "comp", -52, "09:00", 120, 50)],
  },
  {
    id: "ex-ut1", name: "Unit Test 1",
    papers: [paper("ut1-p-math", "math", -110, "08:30", 60, 20), paper("ut1-p-sci", "sci", -109, "08:30", 60, 20), paper("ut1-p-eng", "eng", -108, "08:30", 60, 20), paper("ut1-p-hin", "hin", -107, "08:30", 60, 20), paper("ut1-p-sst", "sst", -106, "08:30", 60, 20), paper("ut1-p-comp", "comp", -105, "08:30", 45, 20)],
  },
];

/* =====================================================================================
 * RESULTS (released papers) + REPORT CARDS
 * ===================================================================================== */
const TOPICS = {
  math: [["Rational Numbers", "Properties of rational numbers"], ["Linear Equations", "Word problems"], ["Quadrilaterals", "Angle sum property"], ["Data Handling", "Pie charts"]],
  sci: [["Crop Production", "Agricultural practices"], ["Microorganisms", "Useful microbes"], ["Synthetic Fibres", "Plastics"], ["Metals and Non-metals", "Chemical properties"]],
  eng: [["Reading", "Unseen passage"], ["Writing", "Letter writing"], ["Grammar", "Tenses"], ["Literature", "Honeydew prose"]],
  hin: [["अपठित गद्यांश", "बोध प्रश्न"], ["व्याकरण", "संज्ञा और सर्वनाम"], ["रचना", "पत्र लेखन"], ["वसंत भाग 3", "पाठ आधारित प्रश्न"]],
  sst: [["History", "From Trade to Territory"], ["Geography", "Resources"], ["Civics", "The Indian Constitution"], ["Geography", "Land and soil"]],
  comp: [["Networking", "Types of networks"], ["HTML", "Tags and attributes"], ["Scratch", "Loops and variables"], ["Cyber safety", "Safe browsing"]],
};
const QTEXT = {
  math: ["Find the multiplicative inverse of $-\\frac{13}{19}$.", "The sum of three consecutive numbers is 51. Find the numbers.", "Find the measure of each exterior angle of a regular hexagon.", "Draw a pie chart for the given data on favourite sports."],
  sci: ["Differentiate between Kharif and Rabi crops with two examples each.", "Name two useful microorganisms and state their use.", "Why is plastic not environment friendly? Give two reasons.", "What happens when sodium reacts with water? Write the word equation."],
  eng: ["Read the passage and answer the questions that follow.", "Write a letter to your principal requesting a sports period.", "Fill in the blanks with the correct form of the verb.", "Why did Jim Macpherson write a letter to Connie?"],
  hin: ["गद्यांश पढ़कर प्रश्नों के उत्तर दीजिए।", "दिए गए वाक्यों में संज्ञा शब्द छाँटिए।", "अपने मित्र को जन्मदिन की बधाई देते हुए पत्र लिखिए।", "‘बस की यात्रा’ पाठ के आधार पर बस की दशा का वर्णन कीजिए।"],
  sst: ["How did the East India Company become a ruling power?", "Classify resources on the basis of their origin.", "Why does a country need a Constitution?", "Mention two methods of soil conservation."],
  comp: ["Differentiate between LAN and WAN.", "Write the HTML code to insert an image with a border.", "What is a variable in Scratch? Give an example.", "List three rules of safe browsing."],
};

// marks obtained per exam per subject
const MARKS = {
  ut1: { math: 17, sci: 16, eng: 18, hin: 15, sst: 14, comp: 19 },
  hy: { math: 66, sci: 61, eng: 70, hin: 58, sst: 55, comp: 46 },
};
const EXAM_META = {
  ut1: { exam: "unit-test-1", name: "Unit Test 1", termLabel: "Term 1 · 2026-27", sat: -110, released: -98, out: { math: 20, sci: 20, eng: 20, hin: 20, sst: 20, comp: 20 } },
  hy: { exam: "half-yearly", name: "Half Yearly Examination", termLabel: "Term 1 · 2026-27", sat: -62, released: -40, out: { math: 80, sci: 80, eng: 80, hin: 80, sst: 80, comp: 50 } },
};
const SUBJ_ORDER = ["math", "sci", "eng", "hin", "sst", "comp"];

const REPORTS = [];
for (const ek of ["ut1", "hy"]) {
  const m = EXAM_META[ek];
  SUBJ_ORDER.forEach((sk, i) => {
    const total = m.out[sk];
    const got = MARKS[ek][sk];
    REPORTS.push({
      examId: `${ek}-${sk}`, ek, sk,
      title: `${S[sk].subject} — ${ek === "hy" ? "Half Yearly" : "Unit Test 1"}`,
      subject: S[sk].subject, courseId: S[sk].id,
      sittingOn: iso(m.sat + i * (ek === "hy" ? 2 : 1), 9),
      releasedOn: iso(m.released, 14),
      marksObtained: got, totalMarks: total, percentage: Math.round((got / total) * 1000) / 10,
    });
  });
}
const reportRow = (r) => ({ examId: r.examId, title: r.title, subject: r.subject, courseId: r.courseId, sittingOn: r.sittingOn, releasedOn: r.releasedOn, marksObtained: r.marksObtained, totalMarks: r.totalMarks, percentage: r.percentage });

/* A paper marked question by question: marks split into questions, the lost marks spread over a few. */
function reportDoc(r) {
  const sizes = r.totalMarks <= 20 ? [1, 1, 1, 1, 2, 2, 3, 3, 3, 3] : null;
  const marks = [];
  if (sizes) marks.push(...sizes);
  else {
    const pattern = [1, 1, 1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 5, 5];
    let sum = 0;
    for (let i = 0; sum < r.totalMarks; i++) { const m = Math.min(pattern[i % pattern.length], r.totalMarks - sum); marks.push(m); sum += m; }
  }
  let lost = r.totalMarks - r.marksObtained;
  const awarded = marks.slice();
  // take marks off from the bigger questions first, every third one, then anywhere
  const order = marks.map((m, i) => i).sort((a, b) => marks[b] - marks[a] || a - b);
  for (let pass = 0; lost > 0 && pass < 3; pass++) {
    for (const i of order) {
      if (lost <= 0) break;
      if (pass === 0 && i % 3 !== 1) continue;
      const take = Math.min(lost, awarded[i], pass === 0 ? Math.ceil(marks[i] / 2) : awarded[i]);
      awarded[i] -= take;
      lost -= take;
    }
  }
  const topics = TOPICS[r.sk];
  const texts = QTEXT[r.sk];
  const questions = marks.map((max, i) => {
    const [chapterName, topicName] = topics[i % topics.length];
    const got = awarded[i];
    const blank = got === 0 && max >= 3 && i === marks.length - 1;
    const outcome = got === max ? "correct" : got === 0 ? (blank ? "unattempted" : "incorrect") : "partial";
    const q = {
      questionId: `${r.examId}-q${i + 1}`, number: i + 1, printedNumber: i + 1,
      question: texts[i % texts.length], topic: topicName, chapter: chapterName,
      maxMarks: max, marksAwarded: got, outcome, attempted: !blank, counted: true,
      photo: false, studentAnswer: "", correctAnswer: "", reasoningNeeded: max >= 3,
      classSat: 38, classCorrect: 20 + ((i * 7) % 15),
    };
    if (got < max && !blank) {
      q.studentAnswer = "Answer written in the answer sheet (partially complete).";
      q.correctAnswer = max >= 3 ? "All steps with the formula, working and the final answer with units." : "The correct option / one-word answer.";
      q.reasoning = [
        { kind: "deducted", marks: max - got, point: max >= 3 ? "Working incomplete" : "Wrong answer", why: max >= 3 ? "a step of the method was skipped" : "the option chosen was not correct" },
      ];
      q.feedback = max >= 3 ? "Write every step — marks are given for the method as well as the answer." : "Re-read the question carefully before answering.";
    }
    if (i === 3 && got < max) q.teacherMark = { summary: `${got} of ${max} after your teacher's review`, context: "The answer was re-checked by your subject teacher.", note: "Good attempt — revise this topic once more." };
    return q;
  });
  const byTopic = new Map();
  for (const q of questions) {
    const t = byTopic.get(q.topic) || { chapterName: q.chapter, topicName: q.topic, earned: 0, possible: 0 };
    t.earned += q.marksAwarded;
    t.possible += q.maxMarks;
    byTopic.set(q.topic, t);
  }
  const topicList = [...byTopic.values()].map((t) => ({ ...t, pct: Math.round((t.earned / t.possible) * 100) }));
  return {
    exam: { examId: r.examId, title: r.title, subject: r.subject, releasedOn: r.releasedOn, sittingOn: r.sittingOn },
    result: { marksObtained: r.marksObtained, totalMarks: r.totalMarks, percentage: r.percentage, markedAt: iso(EXAM_META[r.ek].released - 5, 16), teacherAdjusted: questions.some((q) => q.teacherMark) ? 1 : 0 },
    questions,
    topics: topicList,
    strengths: topicList.filter((t) => t.possible >= 3 && t.pct >= 80),
    gaps: topicList.filter((t) => t.possible >= 3 && t.pct < 50),
    markedCopy: false,
    hold: null,
  };
}

const gradeOf = (pct) => (pct >= 91 ? "A1" : pct >= 81 ? "A2" : pct >= 71 ? "B1" : pct >= 61 ? "B2" : pct >= 51 ? "C1" : pct >= 41 ? "C2" : pct >= 33 ? "D" : "E");
function reportCard(ek) {
  const rows = REPORTS.filter((r) => r.ek === ek);
  const got = rows.reduce((n, r) => n + r.marksObtained, 0);
  const outOf = rows.reduce((n, r) => n + r.totalMarks, 0);
  const percent = Math.round((got / outOf) * 1000) / 10;
  return {
    exam: EXAM_META[ek].exam, name: EXAM_META[ek].name, termLabel: EXAM_META[ek].termLabel,
    attendance: { percent: ek === "hy" ? 92 : 95, belowThreshold: false, present: ek === "hy" ? 104 : 57, total: ek === "hy" ? 113 : 60 },
    total: { got, outOf, percent, grade: gradeOf(percent) },
    subjects: rows.map((r) => ({ subject: r.subject, marksObtained: r.marksObtained, maxMarks: r.totalMarks, grade: gradeOf(r.percentage), failed: r.percentage < 33, isAbsent: false })),
    remarks: ek === "hy" ? "Aarav is attentive and participates well. Needs more practice in Social Science map work." : "A confident start to the year. Keep it up!",
    gradeScale: null,
  };
}

/* =====================================================================================
 * BADGES + POINTS
 * ===================================================================================== */
const monthLabel = (offsetMonths) => {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() + offsetMonths);
  return { key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`, label: d.toLocaleString("en-IN", { month: "long", year: "numeric" }) };
};
const m1 = monthLabel(-1);
const m2 = monthLabel(-2);
const m3 = monthLabel(-3);
const BADGES = [
  { code: "SCORE_TOPPER", name: "High Scorer", family: "score", type: "repeat", period: "exam", rule: "Score 85% or more in any subject paper.", earned: true, available: true, count: 3, progress: null, history: [{ periodKey: "hy-eng", label: "English — Half Yearly", earnedAt: iso(-40, 14) }, { periodKey: "ut1-comp", label: "Computer — Unit Test 1", earnedAt: iso(-98, 14) }, { periodKey: "ut1-eng", label: "English — Unit Test 1", earnedAt: iso(-98, 14) }] },
  { code: "SCORE_IMPROVER", name: "Climber", family: "score", type: "repeat", period: "exam", rule: "Improve your overall percentage by 5 points from one exam to the next.", earned: false, available: true, count: 0, progress: { current: 0, target: 1, label: "exam with a 5-point rise" }, history: [] },
  { code: "ATT_PERFECT_MONTH", name: "Perfect Month", family: "attendance", type: "repeat", period: "month", rule: "Be present on every school day of a calendar month.", earned: true, available: true, count: 2, progress: { current: 7, target: 22, label: "days present this month" }, history: [{ periodKey: m1.key, label: m1.label, earnedAt: iso(-10, 8) }, { periodKey: m3.key, label: m3.label, earnedAt: iso(-70, 8) }], checks: [{ periodKey: m2.key, label: m2.label, reason: "NOT_PRESENT", dates: [ymd(-45)] }] },
  { code: "ATT_PERFECT_TERM", name: "Perfect Term", family: "attendance", type: "repeat", period: "term", rule: "Be present on every school day of a term.", earned: false, available: true, count: 0, progress: null, history: [], checks: [{ periodKey: "T1", label: "Term 1", reason: "NOT_PRESENT", dates: [ymd(-45), ymd(-7)] }] },
  { code: "DISC_ON_TIME", name: "On Time", family: "discipline", type: "tier", period: "streak", tier: "silver", rule: "Hand in assignments on time, in a row. Bronze at 5, Silver at 10, Gold at 20.", earned: true, available: true, count: 1, progress: { current: 12, target: 20, label: "on-time submissions for Gold" }, streak: { current: 12, best: 12 }, history: [{ periodKey: "silver", label: "Silver tier", tier: "silver", earnedAt: iso(-11, 12) }, { periodKey: "bronze", label: "Bronze tier", tier: "bronze", earnedAt: iso(-35, 12) }] },
  { code: "DISC_PLANNED_LEAVE", name: "Planned Leave", family: "discipline", type: "repeat", period: "month", rule: "Every absence in a month has leave applied before the day.", earned: true, available: true, count: 1, history: [{ periodKey: m2.key, label: m2.label, earnedAt: iso(-40, 8) }], checks: [{ periodKey: m1.key, label: m1.label, reason: "SKIP_NO_ELIGIBLE_ITEMS" }] },
  { code: "LRN_STREAK", name: "Learning Streak", family: "learning", type: "tier", period: "streak", tier: "bronze", rule: "Learn something on the app on consecutive school days. Bronze at 5, Silver at 15, Gold at 30.", earned: true, available: true, count: 1, progress: { current: 6, target: 15, label: "days in a row for Silver" }, streak: { current: 6, best: 14 }, history: [{ periodKey: "bronze", label: "Bronze tier", tier: "bronze", earnedAt: iso(-20, 19) }] },
  { code: "LRN_PRACTICE", name: "Practice Pro", family: "learning", type: "repeat", period: "month", rule: "Finish 10 practice sets in a month.", earned: false, available: true, count: 0, progress: { current: 4, target: 10, label: "practice sets this month" }, history: [] },
  { code: "POS_CLASS_TOP3", name: "Top Three", family: "position", type: "repeat", period: "exam", rule: "Come in the top three of your class in an exam.", earned: false, available: false, unavailableReason: "Your school hasn’t turned on class positions.", count: 0, progress: null, history: [] },
];
const badgesPayload = () => {
  const earned = BADGES.filter((b) => b.earned);
  const recent = BADGES.flatMap((b) => b.history.map((h) => ({ code: b.code, ...h }))).sort((a, b) => b.earnedAt.localeCompare(a.earnedAt));
  return {
    badges: BADGES.map((b) => ({ checks: [], streak: null, caveat: null, unavailableReason: null, tier: null, ...b })),
    top: ["DISC_ON_TIME", "SCORE_TOPPER", "ATT_PERFECT_MONTH"],
    next: "LRN_STREAK",
    totalEarned: earned.reduce((n, b) => n + (b.type === "tier" ? 1 : b.count), 0),
    recent,
  };
};

/* =====================================================================================
 * ONLINE TESTS + ATTEMPTS
 * ===================================================================================== */
const opt = (qid, texts) => texts.map((text, i) => ({ id: `${qid}-o${i + 1}`, text }));
function makeQ(id, type, text, options, correctIdx, extra = {}) {
  return { id, type, text, options: options ? opt(id, options) : [], correct: (correctIdx || []).map((i) => `${id}-o${i + 1}`), marks: 2, negativeMarks: 0, explanation: "", section: null, imageUrl: "", acceptedAnswers: [], ...extra };
}

const TESTS = [
  {
    id: "t-math-ut", title: "Maths Online Test — Rational Numbers & Linear Equations", mode: "exam", course: "c-math",
    description: "Chapters 1 and 2. Five questions, 2 marks each.",
    instructions: "<p>Read every question carefully. <strong>There is no negative marking.</strong></p><ul><li>Each question carries 2 marks.</li><li>Use rough paper for working.</li></ul>",
    durationMin: 20, maxAttempts: 1, availableFrom: iso(-1, 8), availableTo: iso(3, 20), proctored: false, maxViolations: null, showResultsImmediately: true, passPercent: 40,
    tags: ["Mathematics", "Chapter 1–2"],
    questions: [
      makeQ("mq1", "single", "Which of the following is the value of $\\frac{3}{4} + \\left(-\\frac{5}{8}\\right)$?", ["$\\frac{1}{8}$", "$-\\frac{1}{8}$", "$\\frac{11}{8}$", "$\\frac{2}{4}$"], [0], { explanation: "$\\frac{6}{8} - \\frac{5}{8} = \\frac{1}{8}$." }),
      makeQ("mq2", "single", "Solve for $x$: $\\;2x + 7 = 3x - 5$", ["$x = 2$", "$x = 12$", "$x = -12$", "$x = \\frac{12}{5}$"], [1], { explanation: "Subtract $2x$ from both sides: $7 = x - 5$, so $x = 12$." }),
      makeQ("mq3", "single", "The multiplicative inverse of $-1\\frac{1}{3}$ is", ["$\\frac{3}{4}$", "$-\\frac{3}{4}$", "$-\\frac{4}{3}$", "$\\frac{4}{3}$"], [1], { explanation: "$-1\\frac{1}{3} = -\\frac{4}{3}$, whose reciprocal is $-\\frac{3}{4}$." }),
      makeQ("mq4", "multiple", "Which of these are rational numbers? (Choose all that apply.)", ["$\\frac{-2}{9}$", "$0$", "$\\sqrt{2}$", "$0.75$"], [0, 1, 3], { explanation: "$\\sqrt{2}$ cannot be written as $\\frac{p}{q}$; the rest can." }),
      makeQ("mq5", "single", "If $\\frac{x}{5} = \\frac{x - 1}{4}$, then $x$ equals", ["$4$", "$5$", "$-5$", "$1$"], [1], { explanation: "Cross-multiply: $4x = 5x - 5$, so $x = 5$." }),
    ],
  },
  {
    id: "t-sci-quiz", title: "Science Weekly Quiz — Crop Production", mode: "exam", course: "c-sci",
    description: "Quick check on Chapter 1.", instructions: "<p>Four questions. One attempt only.</p>",
    durationMin: 10, maxAttempts: 1, availableFrom: iso(-9, 8), availableTo: iso(-2, 20), proctored: false, maxViolations: null, showResultsImmediately: true, passPercent: 40,
    tags: ["Science"],
    questions: [
      makeQ("sq1", "single", "Which of these is a Kharif crop?", ["Wheat", "Gram", "Paddy", "Mustard"], [2], { explanation: "Kharif crops are sown in the rainy season — paddy, maize, soyabean." }),
      makeQ("sq2", "single", "The tool used for removing weeds is", ["Plough", "Khurpi", "Seed drill", "Combine"], [1], { explanation: "A khurpi (trowel) is used to remove weeds." }),
      makeQ("sq3", "single", "Rhizobium bacteria fix nitrogen in the roots of", ["Wheat", "Leguminous plants", "Paddy", "Maize"], [1], { explanation: "Rhizobium lives in root nodules of legumes." }),
      makeQ("sq4", "text", "Name the process of separating grain from chaff.", null, null, { acceptedAnswers: ["threshing", "winnowing"], explanation: "Threshing separates the grain; winnowing removes the chaff with wind." }),
    ],
  },
  {
    id: "t-eng-tenses", title: "English Grammar Test — Tenses", mode: "exam", course: "c-eng",
    description: "Present, past and future tenses.", instructions: "<p>Choose the correct form of the verb.</p>",
    durationMin: 15, maxAttempts: 1, availableFrom: iso(2, 10), availableTo: iso(4, 18), proctored: true, maxViolations: 3, showResultsImmediately: true, passPercent: 40,
    tags: ["English"],
    questions: [
      makeQ("eq1", "single", "She ___ to school every day.", ["go", "goes", "going", "gone"], [1]),
      makeQ("eq2", "single", "We ___ the match yesterday.", ["watch", "watched", "have watched", "watching"], [1]),
      makeQ("eq3", "single", "By next year, I ___ in Class 9.", ["will be", "am", "was", "have been"], [0]),
    ],
  },
  {
    id: "t-sst-quiz", title: "Social Science Quiz — Resources", mode: "exam", course: "c-sst",
    description: "Chapter 1 of Geography.", instructions: "",
    durationMin: 10, maxAttempts: 1, availableFrom: iso(-12, 8), availableTo: iso(-5, 20), proctored: false, maxViolations: null, showResultsImmediately: true, passPercent: null,
    tags: ["Social Science"],
    questions: [
      makeQ("ssq1", "single", "Which of these is a human-made resource?", ["River", "Bridge", "Forest", "Soil"], [1]),
      makeQ("ssq2", "single", "Resources whose quantity is known are called", ["Potential", "Actual", "Ubiquitous", "Abiotic"], [1]),
    ],
  },
  {
    id: "t-math-practice", title: "Mental Maths Practice Set", mode: "practice", course: "c-math",
    description: "Warm-up questions you can take as many times as you like.", instructions: "<p>No time limit. Try to do it without a calculator.</p>",
    durationMin: 0, maxAttempts: 0, availableFrom: null, availableTo: null, proctored: false, maxViolations: null, showResultsImmediately: true, passPercent: null,
    tags: ["Mathematics", "Practice"],
    questions: [
      makeQ("pp1", "single", "$25\\%$ of $360$ is", ["$80$", "$90$", "$72$", "$96$"], [1], { marks: 1, explanation: "$\\frac{1}{4} \\times 360 = 90$." }),
      makeQ("pp2", "single", "$(-3)^3$ equals", ["$9$", "$-9$", "$27$", "$-27$"], [3], { marks: 1 }),
      makeQ("pp3", "single", "$\\sqrt{144} + \\sqrt{81}$ is", ["$21$", "$15$", "$225$", "$23$"], [0], { marks: 1 }),
      makeQ("pp4", "multiple", "Which numbers are perfect squares?", ["$49$", "$50$", "$64$", "$90$"], [0, 2], { marks: 1 }),
      makeQ("pp5", "text", "Write $0.125$ as a fraction in lowest terms.", null, null, { marks: 1, acceptedAnswers: ["1/8"], explanation: "$0.125 = \\frac{125}{1000} = \\frac{1}{8}$." }),
    ],
  },
  {
    id: "t-olympiad", title: "Maths Olympiad Practice Series", mode: "practice", course: null, isSeries: true, priceType: "paid", price: 199,
    description: "Three Olympiad-level mock tests with full solutions.", instructions: "", durationMin: 0, maxAttempts: 0, availableFrom: null, availableTo: null,
    tags: ["Olympiad"], members: ["t-oly-1", "t-oly-2"], questions: [],
  },
  {
    id: "t-oly-1", title: "Olympiad Mock 1", mode: "practice", course: null, seriesParent: "t-olympiad", hidden: true, priceType: "paid", price: 199,
    description: "Logical reasoning and number sense.", instructions: "", durationMin: 45, maxAttempts: 2, availableFrom: null, availableTo: null, showResultsImmediately: true,
    questions: [makeQ("o1q1", "single", "What is the next number: $2, 6, 12, 20, \\ldots$?", ["$28$", "$30$", "$32$", "$26$"], [1])],
  },
  {
    id: "t-oly-2", title: "Olympiad Mock 2", mode: "practice", course: null, seriesParent: "t-olympiad", hidden: true, comingSoon: true, priceType: "paid", price: 199,
    description: "Geometry and mensuration.", instructions: "", durationMin: 45, maxAttempts: 2, availableFrom: null, availableTo: null, showResultsImmediately: true, questions: [],
  },
];
const testById = (id) => TESTS.find((t) => t.id === id);
const UNLOCKED = new Set(); // paid tests bought in this session
const BOOKMARKS = new Set(["t-math-practice"]);
const ATTEMPTS = [];

const maxScoreOf = (t) => t.questions.reduce((n, q) => n + q.marks, 0);
const isPaidLocked = (t) => t.priceType === "paid" && !UNLOCKED.has(t.seriesParent || t.id);
const isOpenNow = (t) => (!t.availableFrom || Date.parse(t.availableFrom) <= Date.now()) && (!t.availableTo || Date.parse(t.availableTo) >= Date.now()) && !t.comingSoon;
const attemptsOf = (testId) => ATTEMPTS.filter((a) => a.test === testId);

function grade(t, a) {
  let score = 0;
  let needsReview = false;
  const questions = t.questions.map((q, index) => {
    const ans = a.answers[index] || { selectedOptionIds: [], textAnswer: "", imageUrl: "" };
    let correct;
    let awarded = 0;
    let pendingReview = false;
    if (q.type === "text") {
      const txt = (ans.textAnswer || "").trim().toLowerCase();
      if (txt && q.acceptedAnswers.some((x) => x.toLowerCase() === txt)) { correct = true; awarded = q.marks; }
      else if (!txt && ans.imageUrl) { correct = null; pendingReview = true; needsReview = true; }
      else correct = false;
    } else {
      const picked = [...(ans.selectedOptionIds || [])].sort();
      const right = [...q.correct].sort();
      if (!picked.length) correct = false;
      else if (picked.join() === right.join()) { correct = true; awarded = q.marks; }
      else { correct = false; awarded = -(q.negativeMarks || 0); }
    }
    score += awarded;
    return {
      index, id: q.id, text: q.text, type: q.type, marks: q.marks, awarded, correct, section: q.section, imageUrl: q.imageUrl,
      options: q.options.map((o) => ({ ...o, isCorrect: q.correct.includes(o.id) })),
      yourSelectedOptionIds: ans.selectedOptionIds || [], yourTextAnswer: ans.textAnswer || "", yourImageUrl: ans.imageUrl || "",
      pendingReview, acceptedAnswers: q.acceptedAnswers, explanation: q.explanation,
    };
  });
  const maxScore = maxScoreOf(t);
  score = Math.max(0, score);
  const percent = maxScore ? Math.round((score / maxScore) * 1000) / 10 : 0;
  return { score, maxScore, percent, passed: t.passPercent != null ? percent >= t.passPercent : null, needsReview, questions };
}

function finalize(a, status = "submitted") {
  if (a.status !== "in_progress") return a;
  const t = testById(a.test);
  Object.assign(a, grade(t, a), { status, submittedAt: new Date().toISOString() });
  return a;
}

/* An attempt whose timer ran out is submitted for the pupil. */
function settle(a) {
  if (a.status === "in_progress" && a.expiresAt && Date.parse(a.expiresAt) < Date.now()) finalize(a, "auto_submitted");
  return a;
}

/* An exam shows marks only for the first attempt; a practice set shows them every time. */
const revealed = (t, a) => t.showResultsImmediately !== false && (t.mode === "practice" || a.attemptNo === 1);

function resultView(a) {
  const t = testById(a.test);
  const base = { id: a.id, test: a.test, attemptNo: a.attemptNo, status: a.status, startedAt: a.startedAt, submittedAt: a.submittedAt, violations: a.violations, sections: [], revealed: revealed(t, a) };
  if (!base.revealed) return base;
  return { ...base, score: a.score, maxScore: a.maxScore, percent: a.percent, passed: a.passed, needsReview: a.needsReview, questions: a.questions };
}

function takingView(a) {
  const t = testById(a.test);
  return {
    id: a.id, test: a.test, attemptNo: a.attemptNo, status: a.status, startedAt: a.startedAt, expiresAt: a.expiresAt,
    proctored: !!t.proctored, maxViolations: t.maxViolations ?? null, violations: a.violations, sections: [], minToAnswer: 0,
    questions: t.questions.map((q, index) => ({ index, id: q.id, text: q.text, type: q.type, marks: q.marks, negativeMarks: q.negativeMarks, section: q.section, imageUrl: q.imageUrl, options: q.options })),
    answers: t.questions.map((_, i) => a.answers[i] || { selectedOptionIds: [], textAnswer: "", imageUrl: "" }),
  };
}

function startAttempt(t) {
  const startedAt = new Date();
  const closes = t.availableTo ? Date.parse(t.availableTo) : null;
  let expires = t.durationMin ? startedAt.getTime() + t.durationMin * 60000 : null;
  if (closes && (!expires || closes < expires)) expires = closes;
  const a = { id: newId("att"), test: t.id, attemptNo: attemptsOf(t.id).length + 1, status: "in_progress", startedAt: startedAt.toISOString(), expiresAt: expires ? new Date(expires).toISOString() : null, answers: {}, violations: 0 };
  ATTEMPTS.push(a);
  return a;
}

// Seed: the science quiz was taken last week.
{
  const t = testById("t-sci-quiz");
  const a = { id: "att-sci-1", test: t.id, attemptNo: 1, status: "in_progress", startedAt: iso(-6, 17, 2), expiresAt: iso(-6, 17, 12), violations: 0, answers: {
    0: { selectedOptionIds: ["sq1-o3"], textAnswer: "", imageUrl: "" },
    1: { selectedOptionIds: ["sq2-o2"], textAnswer: "", imageUrl: "" },
    2: { selectedOptionIds: ["sq3-o1"], textAnswer: "", imageUrl: "" },
    3: { selectedOptionIds: [], textAnswer: "Threshing", imageUrl: "" },
  } };
  ATTEMPTS.push(a);
  finalize(a);
  a.submittedAt = iso(-6, 17, 9);
}
// Seed: two goes at the practice set.
{
  const t = testById("t-math-practice");
  for (const [n, days, picks] of [[1, -8, ["pp1-o2", "pp2-o2", "pp3-o1", "pp4-o1", ""]], [2, -3, ["pp1-o2", "pp2-o4", "pp3-o1", "pp4-o1|pp4-o3", "1/8"]]]) {
    const answers = {};
    picks.forEach((p, i) => { answers[i] = t.questions[i].type === "text" ? { selectedOptionIds: [], textAnswer: p, imageUrl: "" } : { selectedOptionIds: p ? p.split("|") : [], textAnswer: "", imageUrl: "" }; });
    const a = { id: `att-pp-${n}`, test: t.id, attemptNo: n, status: "in_progress", startedAt: iso(days, 18), expiresAt: null, violations: 0, answers };
    ATTEMPTS.push(a);
    finalize(a);
    a.submittedAt = iso(days, 18, 6);
  }
}

function testSummary(t) {
  const list = attemptsOf(t.id).map(settle);
  const done = list.filter((a) => a.status !== "in_progress").sort((a, b) => String(b.submittedAt).localeCompare(String(a.submittedAt)));
  const prog = list.find((a) => a.status === "in_progress");
  const locked = isPaidLocked(t);
  const open = isOpenNow(t);
  const used = list.length;
  const left = t.maxAttempts ? Math.max(0, t.maxAttempts - used) : null;
  const last = done[0];
  const members = (t.members || []).map(testById).filter(Boolean);
  return {
    id: t.id, title: t.title, description: t.description, mode: t.mode, course: t.course, courseName: subjectById(t.course)?.title || "",
    isSeries: !!t.isSeries, seriesCount: members.length, thumbnailUrl: "", tags: t.tags || [],
    questionCount: t.questions.length, poolCount: 0, totalMarks: maxScoreOf(t), durationMin: t.durationMin || 0,
    maxAttempts: t.maxAttempts || 0, attemptsUsed: used, attemptsLeft: left,
    availableFrom: t.availableFrom, availableTo: t.availableTo, isOpen: open, comingSoon: !!t.comingSoon,
    locked, lockReason: locked ? "paid" : null, canAccess: !locked,
    canStart: !locked && open && !prog && (left === null || left > 0) && t.questions.length > 0,
    hasInProgress: !!prog, inProgressId: prog ? prog.id : null,
    lastResult: last ? { id: last.id, score: last.score, maxScore: last.maxScore, percent: last.percent, passed: last.passed, status: last.status, submittedAt: last.submittedAt } : null,
    proctored: !!t.proctored, maxViolations: t.maxViolations ?? null, showResultsImmediately: t.showResultsImmediately !== false, passPercent: t.passPercent ?? null,
    sections: [], minToAnswer: 0, maxToAnswer: 0,
    instructions: t.instructions || "", priceType: t.priceType || "free", price: t.price || 0, paymentTerms: t.priceType === "paid" ? "One-time payment. Access for the whole academic session." : "",
    bookmarked: BOOKMARKS.has(t.id),
    rankingMode: "off",
  };
}

/* =====================================================================================
 * ROUTES
 * ===================================================================================== */
module.exports = [
  /* ---------- school posts, sample papers, diary ---------- */
  {
    method: "GET", path: "/users/me/school-posts",
    handler: ({ query }) => {
      if (query.kind === "sample_paper") {
        const posts = SAMPLE_PAPERS.map(samplePaperView);
        return { posts, overdue: 0, dueToday: 0, total: posts.length };
      }
      let posts = POSTS.map(postView);
      if (query.kind) posts = posts.filter((p) => p.kind === query.kind);
      return { posts, overdue: posts.filter((p) => p.overdue).length, dueToday: posts.filter((p) => p.dueToday).length, total: posts.length };
    },
  },
  {
    method: "GET", path: "/users/me/updates",
    handler: ({ query }) => DIARY.slice(0, Number(query.limit) || 50).map((d) => ({ id: d.id, type: d.type, date: ymd(d.days), by: d.by, note: d.note, attachments: d.attachments || [], createdAt: iso(d.days, 15) })),
  },

  /* ---------- assignments ---------- */
  {
    method: "GET", path: "/assignments",
    handler: ({ query }) => {
      if (query.item) return [];
      return ASSIGNMENTS.filter((a) => !query.course || a.course === query.course).map(assignmentView);
    },
  },
  {
    method: "GET", path: "/assignments/:id",
    handler: ({ params }) => { const a = ASSIGNMENTS.find((x) => x.id === params.id); return a ? { assignment: assignmentView(a) } : notFound("Assignment not found"); },
  },
  {
    method: "POST", path: "/assignments/:id/submit",
    handler: ({ params, body }) => {
      const a = ASSIGNMENTS.find((x) => x.id === params.id);
      if (!a) return notFound("Assignment not found");
      const text = a.allowText ? String(body.text || "").trim() : "";
      const links = a.allowLinks ? (Array.isArray(body.links) ? body.links : []).filter((l) => l && l.url).map((l) => ({ name: l.name || "", url: l.url })) : [];
      if (!text && !links.length) return bad("Write your answer or add a link.");
      a.mySubmission = { status: "submitted", text, links, submittedAt: new Date().toISOString(), marks: null, feedback: "", reviewedAt: null };
      return { submission: a.mySubmission };
    },
  },

  /* ---------- personal to-dos ---------- */
  {
    method: "GET", path: "/users/me/todos",
    handler: ({ query }) => {
      const status = query.status || "open";
      const items = TODOS.filter((t) => (status === "all" ? true : status === "done" ? t.done : !t.done)).sort(byDue);
      return { items, counts: { open: TODOS.filter((t) => !t.done).length, done: TODOS.filter((t) => t.done).length }, today: ymd(0) };
    },
  },
  {
    method: "POST", path: "/users/me/todos",
    handler: ({ body }) => {
      if (!String(body.title || "").trim()) return bad("Give the to-do a title.");
      const t = applyTodo({ id: newId("td"), title: "", notes: "", dueDate: "", dueTime: "", priority: "medium", done: false, doneAt: null, link: null, createdAt: new Date().toISOString() }, { ...body, title: String(body.title).trim() });
      TODOS.unshift(t);
      return { todo: t };
    },
  },
  {
    method: "PATCH", path: "/users/me/todos/:id",
    handler: ({ params, body }) => { const t = TODOS.find((x) => x.id === params.id); return t ? { todo: applyTodo(t, body) } : notFound("To-do not found"); },
  },
  {
    method: "PUT", path: "/users/me/todos/:id",
    handler: ({ params, body }) => { const t = TODOS.find((x) => x.id === params.id); return t ? { todo: applyTodo(t, body) } : notFound("To-do not found"); },
  },
  {
    method: "DELETE", path: "/users/me/todos/:id",
    handler: ({ params }) => { const i = TODOS.findIndex((x) => x.id === params.id); if (i < 0) return notFound("To-do not found"); TODOS.splice(i, 1); return null; },
  },

  /* ---------- practice ---------- */
  { method: "GET", path: "/users/me/practice/outline", handler: () => practiceOutline() },
  {
    method: "GET", path: "/users/me/practice/questions",
    handler: ({ query }) => {
      const items = BANK.filter((q) => (!query.subject || q.subject === query.subject) && (!query.chapterNo || q.chapterNo === Number(query.chapterNo)) && (!query.topic || q.topic === query.topic))
        .map((q) => ({ ...q, options: q.options || [] }));
      return { items, total: items.length };
    },
  },

  /* ---------- exam schedule ---------- */
  {
    method: "GET", path: "/users/me/exams",
    handler: () => ({
      exams: EXAMS.map((e) => ({ id: e.id, name: e.name, papers: e.papers.map(({ days, ...p }) => ({ ...p, past: days < 0 })) })),
      eligibility: { atRisk: false, percent: 92, threshold: 75, note: "" },
    }),
  },

  /* ---------- results ---------- */
  { method: "GET", path: "/users/me/reports", handler: () => REPORTS.map(reportRow) },
  {
    method: "GET", path: "/users/me/reports/:examId/answers/:questionId/photo",
    handler: () => notFound("No photo of this answer."),
  },
  { method: "GET", path: "/users/me/reports/:examId/marked-copy", handler: () => notFound("Your checked copy isn’t available for this paper.") },
  {
    method: "GET", path: "/users/me/reports/:examId",
    handler: ({ params }) => { const r = REPORTS.find((x) => x.examId === params.examId); return r ? reportDoc(r) : notFound("This result isn’t available yet."); },
  },
  {
    method: "GET", path: "/users/me/report-cards",
    handler: () => ({ cards: ["hy", "ut1"].map((ek) => ({ exam: EXAM_META[ek].exam, name: EXAM_META[ek].name, termLabel: EXAM_META[ek].termLabel, releasedOn: iso(EXAM_META[ek].released, 14) })) }),
  },
  {
    method: "GET", path: "/users/me/report-cards/:key",
    handler: ({ params }) => { const ek = Object.keys(EXAM_META).find((k) => EXAM_META[k].exam === params.key); return ek ? reportCard(ek) : notFound("Report card not found"); },
  },

  /* ---------- badges + points ---------- */
  { method: "GET", path: "/users/me/badges", handler: () => badgesPayload() },
  {
    method: "GET", path: "/users/me/gamification",
    handler: () => ({ points: 1240, level: 4, streak: { current: 6, best: 14, lastActiveDay: ymd(0) }, today: { points: 35 }, week: { points: 210 } }),
  },

  /* ---------- tests ---------- */
  {
    method: "GET", path: "/tests",
    handler: ({ query }) => {
      let list = TESTS.filter((t) => !t.hidden);
      if (query.mode) list = list.filter((t) => t.mode === query.mode);
      if (query.course) list = list.filter((t) => t.course === query.course);
      if (query.saved === "true" || query.saved === true) list = list.filter((t) => BOOKMARKS.has(t.id));
      return list.map(testSummary);
    },
  },
  {
    method: "GET", path: "/tests/:id/my-attempts",
    handler: ({ params }) => attemptsOf(params.id).map(settle).slice().reverse().map((a) => ({
      id: a.id, attemptNo: a.attemptNo, status: a.status, startedAt: a.startedAt, submittedAt: a.submittedAt || null,
      score: a.score ?? null, maxScore: a.maxScore ?? null, percent: a.percent ?? null, passed: a.passed ?? null,
    })),
  },
  {
    method: "GET", path: "/tests/:id/leaderboard",
    handler: ({ params }) => {
      const t = testById(params.id);
      const last = t && attemptsOf(t.id).find((a) => a.status !== "in_progress");
      return last ? { mode: "self", total: 38, you: { rank: 4, total: 38, score: last.score, maxScore: last.maxScore, percent: last.percent } } : { mode: "off" };
    },
  },
  {
    method: "POST", path: "/tests/:id/bookmark",
    handler: ({ params }) => { if (BOOKMARKS.has(params.id)) BOOKMARKS.delete(params.id); else BOOKMARKS.add(params.id); return { bookmarked: BOOKMARKS.has(params.id) }; },
  },
  {
    method: "POST", path: "/tests/:id/start",
    handler: ({ params }) => {
      const t = testById(params.id);
      if (!t) return notFound("Test not found");
      const s = testSummary(t);
      if (s.hasInProgress) return { attempt: { id: s.inProgressId } };
      if (!s.canStart) return bad(s.locked ? "This test is locked." : !s.isOpen ? "This test is not open right now." : "No attempts left for this test.");
      const a = startAttempt(t);
      return { attempt: takingView(a) };
    },
  },
  {
    method: "POST", path: "/tests/:id/coupon-preview",
    handler: ({ params, body }) => {
      const t = testById(params.id);
      const code = String(body.code || "").trim().toUpperCase();
      if (code !== "NITYAM20") return bad("This coupon code isn’t valid.");
      const price = t?.price || 0;
      const discount = Math.round(price * 0.2);
      return { code, discount, percentOff: 20, finalAmount: price - discount, amount: price - discount };
    },
  },
  {
    method: "POST", path: "/tests/:id/order",
    handler: ({ params, body }) => {
      const t = testById(params.id);
      if (!t) return notFound("Test not found");
      const discount = String(body.couponCode || "").toUpperCase() === "NITYAM20" ? Math.round((t.price || 0) * 0.2) : 0;
      const amount = (t.price || 0) - discount;
      if (amount <= 0) { UNLOCKED.add(t.id); return { free: true, unlocked: true, amount: 0 }; }
      return { orderId: newId("order_mock"), amount: amount * 100, amountRupees: amount, currency: "INR", keyId: "rzp_test_mock", name: "Nityam", description: t.title };
    },
  },
  { method: "POST", path: "/tests/:id/payment", handler: ({ params }) => { UNLOCKED.add(params.id); return { unlocked: true }; } },
  { method: "POST", path: "/tests/:id/payment/failed", handler: () => null },
  { method: "GET", path: "/tests/:id/payment/recover", handler: ({ params }) => ({ unlocked: UNLOCKED.has(params.id) }) },
  {
    method: "GET", path: "/tests/:id",
    handler: ({ params }) => {
      const t = testById(params.id);
      if (!t) return notFound("Test not found");
      const s = testSummary(t);
      const parent = t.seriesParent ? testById(t.seriesParent) : null;
      return {
        test: s, canAccess: s.canAccess, bookmarked: s.bookmarked, hasInProgress: s.hasInProgress, inProgressId: s.inProgressId,
        canStart: s.canStart, attemptsLeft: s.attemptsLeft, purchasable: s.locked && !parent, seriesParent: parent ? { id: parent.id, title: parent.title } : null,
        series: t.isSeries ? { count: t.members.length, items: t.members.map(testById).map(testSummary) } : null,
      };
    },
  },

  /* ---------- attempts ---------- */
  {
    method: "GET", path: "/attempts/:id",
    handler: ({ params }) => {
      const a = ATTEMPTS.find((x) => x.id === params.id);
      if (!a) return notFound("Attempt not found");
      settle(a);
      return a.status === "in_progress" ? { attempt: takingView(a), mode: "taking" } : { attempt: resultView(a), mode: "result" };
    },
  },
  {
    method: "PATCH", path: "/attempts/:id/answer",
    handler: ({ params, body }) => {
      const a = ATTEMPTS.find((x) => x.id === params.id);
      if (!a) return notFound("Attempt not found");
      settle(a);
      if (a.status !== "in_progress") return bad("This attempt has already been submitted.");
      const i = Number(body.index);
      const prev = a.answers[i] || { selectedOptionIds: [], textAnswer: "", imageUrl: "" };
      a.answers[i] = {
        selectedOptionIds: body.selectedOptionIds !== undefined ? body.selectedOptionIds : prev.selectedOptionIds,
        textAnswer: body.textAnswer !== undefined ? body.textAnswer : prev.textAnswer,
        imageUrl: body.imageUrl !== undefined ? body.imageUrl : prev.imageUrl,
      };
      return { saved: true, index: i, answer: a.answers[i] };
    },
  },
  {
    method: "POST", path: "/attempts/:id/submit",
    handler: ({ params }) => {
      const a = ATTEMPTS.find((x) => x.id === params.id);
      if (!a) return notFound("Attempt not found");
      const auto = settle(a).status === "auto_submitted";
      finalize(a);
      const t = testById(a.test);
      if (!revealed(t, a)) return { awaitingResults: true, attemptNo: a.attemptNo, id: a.id, test: a.test };
      return { attempt: resultView(a), autoSubmitted: auto };
    },
  },
  {
    method: "POST", path: "/attempts/:id/violations",
    handler: ({ params, body }) => {
      const a = ATTEMPTS.find((x) => x.id === params.id);
      if (!a) return notFound("Attempt not found");
      const t = testById(a.test);
      if (settle(a).status !== "in_progress") return { violations: a.violations || 0, remaining: 0, autoSubmitted: true };
      a.violations = (a.violations || 0) + 1;
      (a.violationLog = a.violationLog || []).push({ type: body.type || "blur", at: new Date().toISOString() });
      const max = t.maxViolations;
      if (max && a.violations > max) { finalize(a, "auto_submitted"); return { violations: a.violations, remaining: 0, autoSubmitted: true }; }
      return { violations: a.violations, remaining: max ? max - a.violations : null, autoSubmitted: false };
    },
  },
];
