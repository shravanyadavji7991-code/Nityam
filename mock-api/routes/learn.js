/*
 * LEARN — subjects (courses), their chapters and lessons, the lesson player's progress / notes /
 * doubts / bookmarks / video checkpoints, the Courses page catalogue + checkout, the AI Library and
 * Live Classes. Everything is kept in memory, so changes last until the mock restarts.
 *
 * Shapes follow nityam-app-web:
 *  - /courses/:id/content  -> { course, folders, items, liveClasses, tests, progress, percent }
 *    (src/app/(student)/learn/_learn.js buildCourse, src/app/courses/[id]/_parts.js buildModules)
 *  - item.type is "video" | "pdf" | "note"; a video may carry `checkpoints` [{ at, question, options }]
 *  - a course on /users/me/courses with classGroups and no coursesPageOnly is a "subject"
 */
const { raw, iso, ymd, newId, MEDIA, TEACHERS, SUBJECTS, paginate } = require("../lib");

const MIN = 60 * 1000;
const NCERT = "https://ncert.nic.in/textbook.php";
const err = (status, message, errors) => raw({ status, body: { success: false, message, ...(errors ? { errors } : {}) } });

/* ------------------------------------------------------------------ the courses */

const CAT_CLASS = { id: "cat-class8", name: "Class 8 · CBSE" };
const CAT_SKILLS = { id: "cat-skills", name: "Skills & Olympiad" };
const CATEGORIES = [
  { id: CAT_CLASS.id, name: CAT_CLASS.name, parent: null, isGoal: true },
  { id: CAT_SKILLS.id, name: CAT_SKILLS.name, parent: null, isGoal: true },
];

const DESCRIPTIONS = {
  math: "Class 8 Mathematics as taught in Section A: rational numbers, linear equations, squares and square roots and algebraic identities — with recorded explanations, solved NCERT exercises and practice sheets.",
  sci: "Class 8 Science (NCERT): crops, microorganisms, coal and petroleum, combustion and force & pressure. Each chapter has a recorded explanation, notes and an activity sheet.",
  eng: "English — Honeydew and It So Happened. Chapter summaries, word meanings, recorded readings and question-answer notes.",
  hin: "हिंदी — वसंत भाग 3। हर पाठ का सार, शब्दार्थ, प्रश्न-उत्तर और कक्षा की रिकॉर्डिंग।",
  sst: "Social Science — History (Our Pasts III), Geography (Resources and Development) and Civics (Social and Political Life III).",
  comp: "Computer — networking basics, HTML, an introduction to Python and staying safe online.",
};

function subjectCourse(s, i) {
  return {
    id: s.id, name: s.subject, title: s.title, subject: s.subject, key: s.key, color: s.color,
    description: DESCRIPTIONS[s.key], thumbnailUrl: MEDIA.img(`nityam-${s.key}`),
    category: CAT_CLASS, classGroups: ["8-A"], order: i + 1, coursesPageOnly: false,
    classStarted: true, startDate: iso(-120), endDate: iso(110), courseType: "Regular",
    priceType: "free", price: 0, validityType: "none", dripMode: "none",
    teacher: s.teacher, tags: ["Class 8", "CBSE", s.subject],
    introVideoSourceType: "link", introVideoUrl: "", paymentTerms: "",
  };
}

const COURSES = [
  ...SUBJECTS.map(subjectCourse),
  {
    id: "c-vsci", name: "Class 8 Science — Video Library", subject: "Science", key: "vsci",
    description: "Short animated explainers for every Class 8 Science chapter. The school added this library for your class — watch at your own pace.",
    thumbnailUrl: MEDIA.img("nityam-vsci"), category: CAT_CLASS, classGroups: ["8-A"], order: 20, coursesPageOnly: true,
    classStarted: true, startDate: iso(-90), endDate: null, courseType: "Video library", priceType: "free", price: 0,
    validityType: "none", dripMode: "none", teacher: TEACHERS.sci, tags: ["Class 8", "Science", "Videos"],
  },
  {
    id: "c-spoken", name: "Spoken English Club", subject: "English", key: "spoken",
    description: "A weekly club to build confidence in speaking: pronunciation, everyday conversations, debates and short speeches. Open to Classes 6–8.",
    thumbnailUrl: MEDIA.img("nityam-spoken"), category: CAT_SKILLS, classGroups: [], order: 30, coursesPageOnly: false,
    classStarted: true, startDate: iso(-60), endDate: iso(60), courseType: "Club", priceType: "free", price: 0,
    validityType: "none", dripMode: "none", teacher: TEACHERS.eng, tags: ["English", "Speaking"],
  },
  {
    id: "c-olymp", name: "Maths Olympiad Prep — Class 8", subject: "Mathematics", key: "olymp",
    description: "Prepare for IMO / NSTSE level-1 with topic-wise videos, 600+ practice questions and 5 full mock papers. Taught by Mrs. Neha Verma.",
    thumbnailUrl: MEDIA.img("nityam-olymp"), category: CAT_SKILLS, classGroups: [], order: 40, coursesPageOnly: false,
    classStarted: true, startDate: iso(-10), endDate: iso(150), courseType: "Olympiad", priceType: "paid", price: 1499,
    validityType: "days", validityDays: 180, dripMode: "none", teacher: TEACHERS.math, tags: ["Olympiad", "Mathematics"],
    enrollEndsAt: iso(25),
    paymentTerms: "<p>Fees once paid are not refundable. Access lasts 180 days from the date of enrolment.</p>",
  },
  {
    id: "c-code", name: "Coding for Kids — Scratch to Python", subject: "Computer", key: "code",
    description: "Make games and animations in Scratch, then write your first Python programs. Twelve short projects, each with a video and a starter file.",
    thumbnailUrl: MEDIA.img("nityam-code"), category: CAT_SKILLS, classGroups: [], order: 50, coursesPageOnly: false,
    classStarted: true, startDate: iso(-30), endDate: null, courseType: "Regular", priceType: "free", price: 0,
    validityType: "none", dripMode: "none", teacher: TEACHERS.comp, tags: ["Coding", "Python", "Scratch"],
  },
  {
    id: "c-sci-quiz", name: "Science Quiz League", subject: "Science", key: "sciquiz",
    description: "Inter-house science quiz practice: weekly rounds, buzzer rounds and past questions.",
    thumbnailUrl: MEDIA.img("nityam-sciquiz"), category: CAT_SKILLS, classGroups: [], order: 60, coursesPageOnly: false,
    classStarted: false, startDate: iso(18), endDate: iso(120), courseType: "Club", priceType: "paid", price: 499,
    validityType: "date", validityUntil: iso(120), dripMode: "none", teacher: TEACHERS.sci, tags: ["Science", "Quiz"],
  },
];
const courseOf = (id) => COURSES.find((c) => c.id === id);

/* Who is in which course (subjects and the library come with the class; the club was joined). */
const ENROLLED = new Map([
  ...SUBJECTS.map((s) => [s.id, { enrolledAt: iso(-120), expiresAt: null, paymentStatus: "free", completedAt: null }]),
  ["c-vsci", { enrolledAt: iso(-90), expiresAt: null, paymentStatus: "free", completedAt: null }],
  ["c-spoken", { enrolledAt: iso(-40), expiresAt: null, paymentStatus: "free", completedAt: null }],
]);

/* ------------------------------------------------------------------ chapters and lessons */

/*
 * Compact spec: per course, chapters of lessons. A lesson is
 *   [type, title, { min, notes, pdfs, links, new, cp, mp4, locked }]
 * type: "video" | "pdf" | "note".
 */
const P = (name) => ({ url: MEDIA.pdf, name });
const L = (name, url) => ({ url, name });

const SPEC = {
  "c-math": [
    { name: "Rational Numbers", items: [
      ["video", "Rational numbers on the number line", { mp4: true, notes: "<h3>Key ideas</h3><ul><li>Every rational number can be written as <b>p/q</b>, where q ≠ 0.</li><li>Between any two rational numbers there are infinitely many rational numbers.</li><li>To place −3/4 on the number line, split each unit into 4 equal parts and count 3 parts to the left of 0.</li></ul>",
        cp: [
          { at: 2, question: "Which of these is NOT a rational number?", options: ["−3/4", "0", "√2", "7"], answer: 2, explain: "√2 cannot be written as p/q with integers p and q — it is irrational." },
          { at: 4, question: "How many rational numbers lie between 1/3 and 1/2?", options: ["None", "Exactly one", "Exactly five", "Infinitely many"], answer: 3, explain: "Between any two rational numbers you can always find another, so there are infinitely many." },
        ] }],
      ["video", "Properties: closure, commutativity and associativity", { min: 14, pdfs: [P("Properties summary table.pdf")],
        cp: [
          { at: 30, question: "Is subtraction commutative for rational numbers?", options: ["Yes", "No", "Only for positive numbers"], answer: 1, explain: "2/3 − 1/3 = 1/3 but 1/3 − 2/3 = −1/3, so the order matters." },
          { at: 120, question: "What is the additive inverse of −5/9?", options: ["5/9", "−9/5", "9/5", "0"], answer: 0, explain: "−5/9 + 5/9 = 0, so 5/9 is its additive inverse." },
        ] }],
      ["pdf", "Exercise 1.1 — solved (NCERT)", {}],
      ["note", "Quick revision: reciprocal and distributivity", { notes: "<h2>Reciprocal</h2><p>The reciprocal (multiplicative inverse) of <b>a/b</b> is <b>b/a</b>, because a/b × b/a = 1. Zero has no reciprocal.</p><h2>Distributivity</h2><p>a × (b + c) = a × b + a × c. Example: 3/5 × (2/3 + 1/2) = 3/5 × 2/3 + 3/5 × 1/2 = 2/5 + 3/10 = <mark>7/10</mark>.</p>" }],
    ] },
    { name: "Linear Equations in One Variable", items: [
      ["video", "Solving equations with the variable on both sides", { min: 18, links: [L("NCERT textbook chapter", `${NCERT}?hemh1=2-8`)] }],
      ["video", "Word problems: ages, digits and money", { min: 21, pdfs: [P("Word problems worksheet.pdf")], new: true }],
      ["pdf", "Exercise 2.2 — practice sheet", { new: true }],
    ] },
    { name: "Squares and Square Roots", items: [
      ["video", "Perfect squares and their patterns", { min: 16, new: true }],
      ["note", "Finding square roots by prime factorisation", { new: true, notes: "<p>Write the number as a product of primes and pair equal factors.</p><p>Example: 324 = 2 × 2 × 3 × 3 × 3 × 3 = (2 × 3 × 3)<sup>2</sup>, so √324 = <b>18</b>.</p><p>If a prime is left without a pair, the number is not a perfect square.</p>" }],
      ["video", "Square root by long division", { min: 19, locked: 3 }],
    ] },
    { name: "Algebraic Expressions and Identities", locked: 12, items: [
      ["video", "Monomials, binomials and polynomials", { min: 15 }],
      ["note", "Standard identities", { notes: "<p>(a + b)<sup>2</sup> = a<sup>2</sup> + 2ab + b<sup>2</sup></p>" }],
    ] },
  ],
  "c-sci": [
    { name: "Crop Production and Management", items: [
      ["video", "Agricultural practices: from soil to harvest", { min: 17, notes: "<p>The seven steps: preparing soil, sowing, adding manure and fertilisers, irrigation, protecting from weeds, harvesting and storage.</p>" }],
      ["pdf", "Kharif and rabi crops — chart", {}],
      ["note", "Manure vs fertiliser", { notes: "<ul><li><b>Manure</b> — natural, made from plant and animal waste; adds humus.</li><li><b>Fertiliser</b> — chemical, rich in a particular nutrient (N, P, K); no humus.</li></ul>" }],
    ] },
    { name: "Microorganisms: Friend and Foe", items: [
      ["video", "Bacteria, fungi, protozoa, algae and viruses", { min: 20, pdfs: [P("Microorganisms diagram sheet.pdf")] }],
      ["video", "Food preservation and the nitrogen cycle", { min: 16, new: true }],
      ["pdf", "Activity: growing bread mould", { new: true }],
    ] },
    { name: "Coal and Petroleum", items: [
      ["video", "Exhaustible and inexhaustible resources", { min: 12 }],
      ["note", "Products of coal and petroleum refining", { notes: "<p>Coal → coke, coal tar, coal gas. Petroleum → LPG, petrol, diesel, kerosene, paraffin wax, lubricating oil, bitumen.</p>" }],
    ] },
    { name: "Combustion and Flame", items: [
      ["video", "Conditions needed for combustion", { min: 14 }],
      ["pdf", "Zones of a candle flame — labelled diagram", {}],
    ] },
  ],
  "c-eng": [
    { name: "The Best Christmas Present in the World", items: [
      ["video", "Reading and explanation", { min: 22, notes: "<p>A letter found in an old desk tells the story of the 1914 Christmas truce between British and German soldiers.</p>" }],
      ["note", "Word meanings and question-answers", { notes: "<ul><li><b>truce</b> — an agreement to stop fighting for a time</li><li><b>spruced up</b> — made neat and smart</li></ul><p><b>Q.</b> Why did Jim and Hans play football? <b>A.</b> To celebrate the Christmas truce and share goodwill.</p>" }],
    ] },
    { name: "The Tsunami", items: [
      ["video", "Reading and explanation", { min: 18 }],
      ["pdf", "Chapter summary and extra questions", {}],
      ["note", "Grammar in context: reported speech", { new: true, notes: "<p>Direct: Ignesious said, “My wife is missing.”<br/>Reported: Ignesious said that his wife was missing.</p>" }],
    ] },
    { name: "Poem: The Ant and the Cricket", items: [
      ["video", "Recitation and meaning", { min: 9, new: true }],
      ["pdf", "Poem — rhyme scheme and figures of speech", {}],
    ] },
  ],
  "c-hin": [
    { name: "पाठ 1 · ध्वनि", items: [
      ["video", "कविता का पाठ और भावार्थ", { min: 12 }],
      ["note", "शब्दार्थ और प्रश्न-उत्तर", { notes: "<p><b>वसंत</b> — बहार का मौसम। <b>अनंत</b> — जिसका अंत न हो।</p><p><b>प्रश्न:</b> कवि को ऐसा विश्वास क्यों है कि उसका अंत अभी नहीं होगा?<br/><b>उत्तर:</b> क्योंकि उसके जीवन में अभी वसंत आया है और वह बहुत कुछ करना चाहता है।</p>" }],
    ] },
    { name: "पाठ 2 · लाख की चूड़ियाँ", items: [
      ["video", "कहानी का वाचन और व्याख्या", { min: 19 }],
      ["pdf", "पाठ का सार", { new: true }],
    ] },
    { name: "पाठ 3 · बस की यात्रा", items: [
      ["video", "व्यंग्य को समझें", { min: 15, new: true }],
      ["note", "अभ्यास प्रश्न", { notes: "<p>लेखक ने बस को 'वयोवृद्ध' क्यों कहा? पाठ के आधार पर लिखिए।</p>" }],
    ] },
  ],
  "c-sst": [
    { name: "History · How, When and Where", items: [
      ["video", "Why dates matter, and how the British saw history", { min: 16 }],
      ["pdf", "Timeline of the colonial period", {}],
    ] },
    { name: "History · From Trade to Territory", items: [
      ["video", "The East India Company comes east", { min: 20, links: [L("NCERT textbook chapter", `${NCERT}?hess2=2-8`)] }],
      ["note", "Battle of Plassey and Buxar — key points", { notes: "<ul><li><b>1757 Plassey</b> — Robert Clive defeats Sirajuddaulah.</li><li><b>1764 Buxar</b> — Company defeats Mir Qasim, the Nawab of Awadh and Shah Alam II.</li><li><b>1765</b> — Company gets the Diwani of Bengal.</li></ul>" }],
    ] },
    { name: "Geography · Resources", items: [
      ["video", "Types of resources and sustainable development", { min: 13, new: true }],
      ["pdf", "Map work: resources of India", { new: true }],
    ] },
    { name: "Civics · The Indian Constitution", items: [
      ["video", "Key features of the Constitution", { min: 18 }],
      ["note", "Fundamental Rights at a glance", { notes: "<ol><li>Right to Equality</li><li>Right to Freedom</li><li>Right against Exploitation</li><li>Right to Freedom of Religion</li><li>Cultural and Educational Rights</li><li>Right to Constitutional Remedies</li></ol>" }],
    ] },
  ],
  "c-comp": [
    { name: "Computer Networks", items: [
      ["video", "LAN, MAN, WAN and network devices", { min: 14 }],
      ["pdf", "Network topologies — diagram sheet", {}],
    ] },
    { name: "HTML Basics", items: [
      ["video", "Your first web page", { min: 17, links: [L("Try it: W3Schools editor", "https://www.w3schools.com/html/tryit.asp?filename=tryhtml_default")] }],
      ["note", "Common tags cheat sheet", { notes: "<p><code>&lt;h1&gt;</code> heading, <code>&lt;p&gt;</code> paragraph, <code>&lt;a href&gt;</code> link, <code>&lt;img src&gt;</code> image, <code>&lt;ul&gt;/&lt;li&gt;</code> list.</p>" }],
      ["pdf", "Lab activity: a page about your school", { new: true }],
    ] },
    { name: "Introduction to Python", items: [
      ["video", "Variables, input and print", { min: 16, new: true }],
      ["video", "If–else: making decisions", { min: 15, locked: 5 }],
    ] },
  ],
  "c-vsci": [
    { name: "Force and Pressure", items: [
      ["video", "What is a force? (animated)", { min: 6 }],
      ["video", "Pressure in liquids and gases (animated)", { min: 7 }],
    ] },
    { name: "Friction", items: [
      ["video", "Why friction is a necessary evil (animated)", { min: 6 }],
      ["video", "Fluid friction (animated)", { min: 5, new: true }],
    ] },
  ],
  "c-spoken": [
    { name: "Week 1 · Introducing yourself", items: [
      ["video", "Speaking about yourself in one minute", { min: 10 }],
      ["pdf", "Useful phrases", {}],
    ] },
    { name: "Week 2 · Everyday conversations", items: [
      ["video", "At the shop, at the doctor's, on the phone", { min: 12 }],
      ["note", "Practice dialogues", { notes: "<p><b>A:</b> Excuse me, how much is this notebook?<br/><b>B:</b> It's forty rupees.<br/><b>A:</b> I'll take two, please.</p>" }],
    ] },
  ],
  "c-olymp": [
    { name: "Number Systems", items: [
      ["video", "Divisibility tricks", { min: 18 }],
      ["pdf", "Practice set 1 — 50 questions", {}],
    ] },
    { name: "Geometry", items: [
      ["video", "Angles and triangles — olympiad problems", { min: 22 }],
      ["pdf", "Practice set 2", {}],
    ] },
    { name: "Mock papers", items: [["pdf", "Mock paper 1", {}], ["pdf", "Mock paper 2", {}]] },
  ],
  "c-code": [
    { name: "Scratch projects", items: [
      ["video", "Make a cat chase game", { min: 15 }],
      ["video", "Animate your name", { min: 11 }],
    ] },
    { name: "Python projects", items: [
      ["video", "A number guessing game", { min: 17 }],
      ["pdf", "Starter code", {}],
    ] },
  ],
  "c-sci-quiz": [
    { name: "Round 1 · Physics", items: [["pdf", "Past questions — physics", {}]] },
    { name: "Round 2 · Biology", items: [["pdf", "Past questions — biology", {}]] },
  ],
};

/* Build folders + items for each course from the spec. */
const FOLDERS = {}; // courseId -> [folder]
const ITEMS = {}; // courseId -> [item]
const ITEM_INDEX = new Map(); // itemId -> { courseId, item }
for (const [courseId, chapters] of Object.entries(SPEC)) {
  const key = courseOf(courseId).key;
  FOLDERS[courseId] = [];
  ITEMS[courseId] = [];
  chapters.forEach((ch, ci) => {
    const fid = `f-${key}-${ci + 1}`;
    FOLDERS[courseId].push({
      id: fid, name: ch.name, parent: null, order: ci + 1,
      locked: !!ch.locked, availableFrom: ch.locked ? iso(ch.locked, 9) : null,
    });
    ch.items.forEach(([type, title, o], ii) => {
      const id = `it-${key}-${ci + 1}-${ii + 1}`;
      const lockDays = o.locked || ch.locked || 0;
      const created = o.new ? iso(-(1 + ((ci + ii) % 5)), 16) : iso(-(100 - ci * 15 - ii * 2), 15);
      const it = {
        id, course: courseId, folder: fid, order: ii + 1, type, title,
        description: o.description || "",
        createdAt: created, updatedAt: created,
        locked: lockDays > 0, lockReason: lockDays > 0 ? "scheduled" : null,
        availableFrom: lockDays > 0 ? iso(lockDays, 9) : null, availableTo: null,
        videoSourceType: null, videoUrl: "", thumbnailUrl: "", hlsStatus: "none",
        notes: o.notes || "", pdfUrl: "", pdfs: o.pdfs || [], links: o.links || [],
        _duration: type === "video" ? (o.mp4 ? 5 : 596) : 0,
        _cp: o.cp || [],
      };
      if (type === "video") {
        it.videoSourceType = "link";
        it.videoUrl = o.mp4 ? MEDIA.mp4 : MEDIA.video;
        it.thumbnailUrl = MEDIA.img(`${id}`, 640, 360);
      }
      if (type === "pdf") it.pdfUrl = MEDIA.pdf;
      ITEMS[courseId].push(it);
      ITEM_INDEX.set(id, { courseId, item: it });
    });
  });
}

/* What a pupil is shown of an item: locked lessons come without their files; checkpoints without answers. */
function publicItem(it) {
  const { _duration, _cp, ...rest } = it;
  const out = { ...rest };
  if (_cp.length) out.checkpoints = _cp.map(({ at, question, options }) => ({ at, question, options }));
  if (it.locked) Object.assign(out, { videoUrl: "", pdfUrl: "", pdfs: [], links: [], notes: "", checkpoints: undefined });
  return out;
}

/* ------------------------------------------------------------------ progress */

/* courseId -> { itemId: { completed, positionSec, durationSec, lastWatchedAt, completedAt } } */
const PROGRESS = {};
for (const id of Object.keys(SPEC)) PROGRESS[id] = {};
function seedDone(courseId, ids) {
  for (const id of ids) {
    const it = ITEM_INDEX.get(id)?.item;
    PROGRESS[courseId][id] = { completed: true, positionSec: it?._duration || 0, durationSec: it?._duration || 0, completedAt: iso(-20), lastWatchedAt: iso(-20) };
  }
}
function seedPart(courseId, id, positionSec, hoursAgo) {
  const it = ITEM_INDEX.get(id).item;
  PROGRESS[courseId][id] = { completed: false, positionSec, durationSec: it._duration, lastWatchedAt: new Date(Date.now() - hoursAgo * 3600000).toISOString() };
}
seedDone("c-math", ["it-math-1-1", "it-math-1-2", "it-math-1-3", "it-math-1-4", "it-math-2-1"]);
seedPart("c-math", "it-math-2-2", 214, 3);
seedDone("c-sci", ["it-sci-1-1", "it-sci-1-2", "it-sci-1-3", "it-sci-2-1"]);
seedPart("c-sci", "it-sci-2-2", 95, 26);
seedDone("c-eng", ["it-eng-1-1", "it-eng-1-2", "it-eng-2-1", "it-eng-2-2"]);
PROGRESS["c-eng"]["it-eng-2-3"] = { completed: false, positionSec: 0, durationSec: 0, lastWatchedAt: iso(-2, 18) };
seedDone("c-hin", ["it-hin-1-1"]);
seedPart("c-hin", "it-hin-1-2", 0, 50);
PROGRESS["c-hin"]["it-hin-1-2"].durationSec = 0;
seedDone("c-sst", ["it-sst-1-1", "it-sst-1-2", "it-sst-2-1"]);
seedPart("c-sst", "it-sst-3-1", 260, 30);
seedDone("c-comp", ["it-comp-1-1", "it-comp-1-2", "it-comp-2-1"]);
seedPart("c-comp", "it-comp-2-2", 0, 5);
PROGRESS["c-comp"]["it-comp-2-2"].durationSec = 0;
seedDone("c-vsci", ["it-vsci-1-1"]);
seedPart("c-vsci", "it-vsci-1-2", 310, 72);
seedDone("c-spoken", ["it-spoken-1-1", "it-spoken-1-2"]);

function percentOf(courseId) {
  const items = ITEMS[courseId] || [];
  if (!items.length) return 0;
  const done = items.filter((i) => PROGRESS[courseId]?.[i.id]?.completed).length;
  return Math.round((done / items.length) * 100);
}

/* ------------------------------------------------------------------ live classes */

const LIVE_SPEC = [
  // [id, courseId, folderId, title, startOffsetMin, durationMin, provider, extra]
  ["lc-1", "c-math", "f-math-2", "Linear equations — doubt clearing", -10, 45, "meet", { description: "Bring your Exercise 2.2 doubts." }],
  ["lc-2", "c-sci", "f-sci-2", "Microorganisms — useful and harmful", 150, 40, "zoom", { joinPassword: "sci8A" }],
  ["lc-3", "c-eng", "f-eng-2", "The Tsunami — reading circle", 24 * 60 + 60, 40, "meet", {}],
  ["lc-4", "c-comp", "f-comp-3", "Python lab: your first program", 2 * 24 * 60 + 30, 50, "zoom", { joinPassword: "py2026" }],
  ["lc-5", "c-math", "f-math-1", "Rational numbers — revision class", -2 * 24 * 60, 45, "meet", { recordingUrl: MEDIA.mp4, attachments: [{ type: "file", url: MEDIA.pdf, name: "Revision sheet.pdf" }] }],
  ["lc-6", "c-sci", "f-sci-1", "Crop production — kharif vs rabi", -4 * 24 * 60, 40, "zoom", { recordingUrl: MEDIA.mp4 }],
  ["lc-7", "c-sst", "f-sst-2", "From Trade to Territory — map work", -6 * 24 * 60, 45, "meet", { attachments: [{ type: "file", url: MEDIA.pdf, name: "Map of 18th-century India.pdf" }] }],
  ["lc-8", "c-hin", "f-hin-1", "ध्वनि — कविता पाठ", -9 * 24 * 60, 35, "meet", {}],
  ["lc-9", "c-spoken", null, "Club meet: one-minute speeches", 3 * 24 * 60 + 120, 60, "zoom", {}],
];
const LIVE_FEEDBACK = new Map();

function liveClasses() {
  const now = Date.now();
  return LIVE_SPEC.map(([id, courseId, folder, title, off, durationMin, provider, extra]) => {
    const c = courseOf(courseId);
    const starts = now + off * MIN;
    const state = now < starts ? "scheduled" : now <= starts + durationMin * MIN ? "live" : "ended";
    return {
      id, title, description: extra.description || "", course: { id: c.id, name: c.name }, folder,
      startsAt: new Date(starts).toISOString(), durationMin, provider, state,
      joinUrl: provider === "zoom" ? "https://zoom.us/j/1234567890" : "https://meet.google.com/abc-defg-hij",
      joinPassword: extra.joinPassword || "",
      recordingUrl: state === "ended" ? extra.recordingUrl || "" : "",
      attachments: state === "ended" ? extra.attachments || [] : [],
      notes: "", teacherName: c.teacher?.name || "",
    };
  });
}

/* ------------------------------------------------------------------ notes, bookmarks, doubts */

const NOTES = [
  { id: "note-1", item: "it-math-1-2", course: "c-math", positionSec: 48, text: "Closure: rationals are closed under +, −, × but NOT ÷ (because of 0).", createdAt: iso(-12, 19), updatedAt: iso(-12, 19) },
  { id: "note-2", item: "it-math-1-2", course: "c-math", positionSec: 205, text: "Ask ma'am why 0 has no reciprocal — check example 4.", createdAt: iso(-12, 19, 20), updatedAt: iso(-12, 19, 20) },
  { id: "note-3", item: "it-math-2-2", course: "c-math", positionSec: 130, text: "Age problems: let the present age be x and write both conditions.", createdAt: iso(0, 7), updatedAt: iso(0, 7) },
  { id: "note-4", item: "it-sci-2-1", course: "c-sci", positionSec: null, text: "Lactobacillus → curd. Yeast → bread & alcohol. Rhizobium → nitrogen fixation.", createdAt: iso(-6, 20), updatedAt: iso(-6, 20) },
];

const BOOKMARKS = [
  { id: "bm-1", item: "it-math-1-4", createdAt: iso(-8, 20) },
  { id: "bm-2", item: "it-sci-1-2", createdAt: iso(-3, 18) },
  { id: "bm-3", item: "it-eng-1-2", createdAt: iso(-1, 21) },
];
function bookmarkView(b) {
  const hit = ITEM_INDEX.get(b.item);
  const c = hit ? courseOf(hit.courseId) : null;
  return { id: b.id, item: b.item, course: hit?.courseId || null, courseName: c?.name || "", itemTitle: hit?.item.title || "", itemType: hit?.item.type || "", createdAt: b.createdAt };
}

const DOUBTS = [
  { id: "db-1", course: "c-math", item: "it-math-1-2", mine: true, timestampSec: 160, question: "Why is division not closed for rational numbers?", status: "answered", createdAt: iso(-11, 18),
    answers: [{ id: "ans-1", byName: TEACHERS.math.name, text: "Because division by zero is not defined. 5 ÷ 0 is not a rational number, so the set is not closed under division.", createdAt: iso(-10, 9) }] },
  { id: "db-2", course: "c-math", item: "it-math-1-2", mine: true, timestampSec: 300, question: "Is −0 a different number from 0?", status: "open", createdAt: iso(-1, 20), answers: [] },
  { id: "db-3", course: "c-math", item: "it-math-1-2", mine: false, timestampSec: 75, question: "Is associativity true for subtraction?", status: "answered", createdAt: iso(-9, 17),
    answers: [{ id: "ans-2", byName: TEACHERS.math.name, text: "No. (1/2 − 1/3) − 1/4 is not equal to 1/2 − (1/3 − 1/4). Try it!", createdAt: iso(-9, 19) }] },
  { id: "db-4", course: "c-sci", item: "it-sci-2-1", mine: false, timestampSec: 210, question: "Are viruses living or non-living?", status: "answered", createdAt: iso(-5, 16),
    answers: [{ id: "ans-3", byName: TEACHERS.sci.name, text: "They show features of life only inside a host cell — outside a cell they behave like non-living particles.", createdAt: iso(-5, 18) }] },
];
const doubtView = (d) => { const { course, item, ...rest } = d; return { ...rest, item, course }; };

/* ------------------------------------------------------------------ course panels */

const ANNOUNCEMENTS = {
  "c-math": [
    { id: "an-m1", title: "Unit test on Chapters 1–2 next Monday", body: "Revise Exercise 1.1 and 2.2. Calculators are not allowed.", pinned: true, read: false, createdAt: iso(-1, 14), createdByName: TEACHERS.math.name },
    { id: "an-m2", title: "Practice sheet uploaded", body: "Word problems worksheet is now in Chapter 2.", pinned: false, read: true, createdAt: iso(-4, 15), createdByName: TEACHERS.math.name },
  ],
  "c-sci": [
    { id: "an-s1", title: "Bring a slice of bread on Thursday", body: "We will set up the bread mould activity in the lab.", pinned: false, read: false, createdAt: iso(-2, 13), createdByName: TEACHERS.sci.name },
  ],
};
for (const c of COURSES) ANNOUNCEMENTS[c.id] ||= [];

const SLOT_TIMES = { math: ["08:00", [1, 2, 3, 4, 5]], sci: ["08:45", [1, 2, 4, 5]], eng: ["09:30", [1, 3, 4, 5]], hin: ["10:30", [2, 3, 5]], sst: ["11:15", [1, 2, 4]], comp: ["12:00", [3, 6]], spoken: ["14:30", [6]] };
function slotsOf(course) {
  const s = SLOT_TIMES[course.key];
  if (!s) return [];
  return s[1].map((weekday) => ({ id: `sl-${course.key}-${weekday}`, weekday, subject: course.name, startTime: s[0], endTime: s[0].replace(/:(\d\d)/, (_, m) => `:${String((Number(m) + 40) % 60).padStart(2, "0")}`), facultyName: course.teacher?.name || "" }));
}

function schoolPostsOf(course) {
  if (!(course.classGroups || []).length) return [];
  const by = course.teacher?.name || "";
  return [
    { id: `sp-${course.key}-1`, kind: "homework", subject: course.name, title: `${course.name} homework — ${SPEC[course.id]?.[1]?.name || "this week"}`, description: "Complete the questions in your notebook and bring it to class.", dueDate: ymd(2), attachments: [{ url: MEDIA.pdf, name: "Questions.pdf" }], by, createdAt: iso(-1, 15) },
    { id: `sp-${course.key}-2`, kind: "note", subject: course.name, title: `Class notes — ${SPEC[course.id]?.[0]?.name || "chapter 1"}`, description: "Notes from today's class.", attachments: [{ url: MEDIA.pdf, name: "Class notes.pdf" }], by, createdAt: iso(-3, 16) },
  ];
}

const REVIEWS = {
  "c-olymp": [
    { id: "rv-1", user: { name: "Ishita Rao" }, rating: 5, comment: "The divisibility tricks helped me a lot in the IMO level 1.", createdAt: iso(-40), status: "approved" },
    { id: "rv-2", user: { name: "Kabir Mehta" }, rating: 4, comment: "Good mock papers. Wish there were more geometry videos.", createdAt: iso(-25), status: "approved" },
    { id: "rv-3", user: { name: "Ananya Singh" }, rating: 5, comment: "", createdAt: iso(-12), status: "approved" },
  ],
  "c-code": [
    { id: "rv-4", user: { name: "Vihaan Kapoor" }, rating: 5, comment: "Made my own game in Scratch!", createdAt: iso(-18), status: "approved" },
    { id: "rv-5", user: { name: "Myra Jain" }, rating: 4, comment: "Python part was fun.", createdAt: iso(-7), status: "approved" },
  ],
  "c-spoken": [{ id: "rv-6", user: { name: "Riya Das" }, rating: 4, comment: "I am less nervous on stage now.", createdAt: iso(-15), status: "approved" }],
};
const MY_REVIEWS = {};
const MY_FEEDBACK = {};
function ratingOf(id) {
  const list = REVIEWS[id] || [];
  if (!list.length) return { average: 0, count: 0 };
  return { average: Math.round((list.reduce((a, r) => a + r.rating, 0) / list.length) * 10) / 10, count: list.length };
}

const COUPONS = [
  { code: "NITYAM100", name: "Mock checkout — 100% off (enrols without payment)", discountLabel: "100% off", type: "percent", value: 100, appliesTo: "all", courses: [], reserved: true },
  { code: "OLY20", name: "Olympiad early bird", discountLabel: "20% off", type: "percent", value: 20, appliesTo: "courses", courses: ["c-olymp"], reserved: false },
  { code: "SCHOOL200", name: "School family discount", discountLabel: "₹200 off", type: "flat", value: 200, appliesTo: "all", courses: [], reserved: false },
];
function couponFor(code, course) {
  const c = COUPONS.find((x) => x.code === String(code || "").trim().toUpperCase());
  if (!c || (c.appliesTo !== "all" && !c.courses.includes(course.id))) return null;
  const original = course.price || 0;
  const discount = Math.min(original, c.type === "percent" ? Math.round((original * c.value) / 100) : c.value);
  return { code: c.code, originalAmount: original, discount, finalAmount: original - discount };
}

/* ------------------------------------------------------------------ views */

function courseView(c) {
  const enr = ENROLLED.get(c.id);
  const out = {
    ...c, enrolled: !!enr, granted: false,
    progressPercent: enr ? percentOf(c.id) : 0,
    enrollment: enr ? { ...enr, completedAt: percentOf(c.id) >= 100 ? iso(-1) : enr.completedAt } : null,
    rating: ratingOf(c.id),
    lessonCount: (ITEMS[c.id] || []).length,
  };
  return out;
}

function countsOf(id) {
  return {
    items: (ITEMS[id] || []).length,
    folders: (FOLDERS[id] || []).length,
    tests: 0,
    liveClasses: liveClasses().filter((l) => l.course.id === id).length,
  };
}

function outlineOf(id) {
  return {
    folders: FOLDERS[id] || [],
    items: (ITEMS[id] || []).map((i) => ({ id: i.id, folder: i.folder, order: i.order, type: i.type, title: i.title, locked: true, availableFrom: i.availableFrom })),
    tests: [],
    liveClasses: [],
  };
}

function contentOf(c) {
  const progress = {};
  for (const [k, v] of Object.entries(PROGRESS[c.id] || {})) progress[k] = { ...v };
  return {
    course: { id: c.id, name: c.name, description: c.description, thumbnailUrl: c.thumbnailUrl, dripMode: c.dripMode, classGroups: c.classGroups, startDate: c.startDate, endDate: c.endDate },
    folders: FOLDERS[c.id] || [],
    items: (ITEMS[c.id] || []).map(publicItem),
    liveClasses: liveClasses().filter((l) => l.course.id === c.id),
    tests: [],
    progress,
    percent: percentOf(c.id),
  };
}

function needCourse(id) {
  const c = courseOf(id);
  if (!c) return { error: err(404, "Course not found") };
  return { c };
}
function needEnrolled(id) {
  const r = needCourse(id);
  if (r.error) return r;
  if (!ENROLLED.has(id)) return { error: err(403, "You are not enrolled in this course", { reason: "not_enrolled" }) };
  return r;
}

function continueList() {
  const rows = [];
  for (const [courseId, map] of Object.entries(PROGRESS)) {
    if (!ENROLLED.has(courseId)) continue;
    const c = courseOf(courseId);
    for (const [itemId, p] of Object.entries(map)) {
      if (p.completed || !p.lastWatchedAt) continue;
      const it = ITEM_INDEX.get(itemId)?.item;
      if (!it) continue;
      rows.push({
        course: { id: c.id, name: c.name, thumbnailUrl: c.thumbnailUrl },
        item: { id: it.id, title: it.title, type: it.type },
        positionSec: p.positionSec || 0, durationSec: p.durationSec || 0, lastWatchedAt: p.lastWatchedAt,
      });
    }
  }
  return rows.sort((a, b) => String(b.lastWatchedAt).localeCompare(String(a.lastWatchedAt)));
}

/* ------------------------------------------------------------------ AI library */

const AI_SUBJECTS = SUBJECTS.map((s) => ({ subject: s.subject, chapters: (SPEC[s.id] || []).map((ch) => ch.name) }));

const AI_ITEMS = [
  {
    id: "ai-1", mine: false, status: "approved", format: "notes", subject: "Mathematics", chapter: "Squares and Square Roots", level: "standard", length: "medium",
    title: "Squares and square roots — a quick guide", minutes: 6, reviewerName: TEACHERS.math.name, reviewedAt: iso(-3, 17), readyAt: iso(-4, 12), createdAt: iso(-4, 12),
    content: "## What is a perfect square?\nA number is a **perfect square** if it equals $n^2$ for some whole number $n$. For example $49 = 7^2$.\n\n## Patterns to remember\n- A perfect square never ends in 2, 3, 7 or 8.\n- The square of an even number is even; of an odd number, odd.\n- $1 + 3 + 5 + \\dots + (2n-1) = n^2$\n\n## Finding a square root\n1. Write the number as a product of primes.\n2. Pair equal factors.\n3. Take one factor from each pair and multiply.\n\nExample: $324 = 2^2 \\times 3^4$, so $\\sqrt{324} = 2 \\times 3^2 = 18$.\n\n## Pythagorean triplets\nFor any $m > 1$, the numbers $2m$, $m^2 - 1$ and $m^2 + 1$ form a triplet: $(2m)^2 + (m^2-1)^2 = (m^2+1)^2$.",
  },
  {
    id: "ai-2", mine: false, status: "approved", format: "practice", subject: "Science", chapter: "Microorganisms: Friend and Foe", level: "standard", length: "short",
    title: "Microorganisms — 5 quick questions", questionCount: 5, reviewerName: TEACHERS.sci.name, reviewedAt: iso(-2, 16), readyAt: iso(-3, 11), createdAt: iso(-3, 11),
    content: { questions: [
      { text: "Which microorganism is used to make curd from milk?", options: ["Yeast", "Lactobacillus", "Rhizobium", "Penicillium"], correctIndex: 1, solution: "Lactobacillus bacteria convert milk into curd." },
      { text: "Rhizobium lives in the root nodules of which plants?", options: ["Wheat", "Maize", "Pulses (legumes)", "Rice"], correctIndex: 2, solution: "Rhizobium fixes nitrogen in the root nodules of leguminous plants." },
      { text: "Which disease is caused by a virus?", options: ["Typhoid", "Malaria", "Polio", "Tuberculosis"], correctIndex: 2, solution: "Polio is a viral disease; typhoid and TB are bacterial, malaria is protozoan." },
      { text: "Pasteurised milk is heated to about", options: ["$40^\\circ$C", "$70^\\circ$C", "$100^\\circ$C", "$120^\\circ$C"], correctIndex: 1, solution: "Milk is heated to about $70^\\circ$C for 15–30 seconds and then chilled." },
      { text: "Who discovered penicillin?", options: ["Louis Pasteur", "Edward Jenner", "Alexander Fleming", "Robert Koch"], correctIndex: 2, solution: "Alexander Fleming discovered penicillin in 1929." },
    ] },
  },
  {
    id: "ai-3", mine: false, status: "approved", format: "notes", subject: "Social Science", chapter: "History · From Trade to Territory", level: "basic", length: "short",
    title: "How the East India Company took power", minutes: 4, reviewerName: TEACHERS.sst.name, reviewedAt: iso(-6, 12), readyAt: iso(-7, 10), createdAt: iso(-7, 10),
    content: "## From traders to rulers\nThe East India Company came to India in **1600** to trade spices, cotton and silk.\n\n## Key battles\n- **1757 — Plassey:** Robert Clive defeated Sirajuddaulah.\n- **1764 — Buxar:** the Company defeated Mir Qasim and his allies.\n\n## The Diwani\nIn **1765** the Mughal emperor made the Company the *Diwan* of Bengal — it could now collect revenue, which paid for its army and trade.",
  },
  {
    id: "ai-4", mine: true, status: "ready", format: "practice", subject: "Mathematics", chapter: "Linear Equations in One Variable", level: "standard", length: "short",
    question: "Give me practice questions on solving equations with the variable on both sides",
    title: "Variable on both sides — practice", questionCount: 5, readyAt: iso(-1, 19), createdAt: iso(-1, 19),
    content: { questions: [
      { text: "Solve $3x + 5 = x + 13$.", options: ["$x = 3$", "$x = 4$", "$x = 9$", "$x = 2$"], correctIndex: 1, solution: "$3x - x = 13 - 5 \\Rightarrow 2x = 8 \\Rightarrow x = 4$." },
      { text: "Solve $5y - 7 = 2y + 8$.", options: ["$y = 5$", "$y = 3$", "$y = 1/3$", "$y = 15$"], correctIndex: 0, solution: "$3y = 15 \\Rightarrow y = 5$." },
      { text: "Solve $\\frac{x}{2} + 3 = \\frac{x}{3} + 5$.", options: ["$x = 6$", "$x = 8$", "$x = 12$", "$x = 18$"], correctIndex: 2, solution: "Multiply by 6: $3x + 18 = 2x + 30 \\Rightarrow x = 12$." },
      { text: "Solve $4(m - 2) = 2m + 6$.", options: ["$m = 7$", "$m = 4$", "$m = 1$", "$m = 2$"], correctIndex: 0, solution: "$4m - 8 = 2m + 6 \\Rightarrow 2m = 14 \\Rightarrow m = 7$." },
      { text: "Solve $0.6z + 0.8 = 0.28z + 1.16$.", options: ["$z = 1.125$", "$z = 2$", "$z = 0.5$", "$z = 1.5$"], correctIndex: 0, solution: "$0.32z = 0.36 \\Rightarrow z = 1.125$." },
    ] },
  },
  {
    id: "ai-5", mine: true, status: "approved", format: "notes", subject: "English", chapter: "The Tsunami", level: "basic", length: "short",
    question: "Explain the main events of The Tsunami chapter simply",
    title: "The Tsunami — the main events", minutes: 3, reviewerName: TEACHERS.eng.name, reviewedAt: iso(-5, 11), readyAt: iso(-6, 18), createdAt: iso(-6, 18),
    content: "## The story in short\n1. **Ignesious** loses his wife and children to the waves; later he finds them alive.\n2. **Meghna**, 13, floats on the sea for two days before being rescued.\n3. **Tilly Smith**, a 10-year-old from England, remembers her geography lesson and saves people on a beach in Thailand.\n4. Animals seemed to sense the tsunami and **moved to higher ground**.\n\n## Lesson\nKnowing the warning signs — the sea suddenly drawing back — can save lives.",
  },
  {
    id: "ai-6", mine: true, status: "failed", format: "notes", subject: "Hindi", chapter: "पाठ 3 · बस की यात्रा", level: "advanced", length: "long",
    question: "बस की यात्रा पाठ के सभी व्यंग्य समझाइए", title: "बस की यात्रा — व्यंग्य", createdAt: iso(-8, 20),
    failReason: "The AI couldn’t write reliable notes for this chapter yet. Try asking a shorter question, or ask your teacher.",
  },
];
let AI_QUOTA = { limit: 5, left: 3 };
const GEN_MS = 20 * 1000; // a new request is "generating" for 20 seconds, then ready

function aiView(it) {
  if ((it.status === "generating" || it.status === "queued") && Date.now() - new Date(it.createdAt).getTime() > GEN_MS) {
    it.status = "ready";
    it.readyAt = new Date().toISOString();
  }
  return it;
}
const aiCard = (it) => { const { content, ...rest } = aiView(it); return rest; };

/* ------------------------------------------------------------------ routes */

function listCourses(query) {
  let list = COURSES.map(courseView);
  if (query.category) list = list.filter((c) => c.category?.id === query.category);
  if (query.tag) list = list.filter((c) => (c.tags || []).includes(query.tag));
  if (query.priceType) list = list.filter((c) => (query.priceType === "paid" ? c.priceType === "paid" && c.price > 0 : !(c.priceType === "paid" && c.price > 0)));
  if (query.search) { const q = query.search.toLowerCase(); list = list.filter((c) => `${c.name} ${c.description}`.toLowerCase().includes(q)); }
  if (query.scope === "recommended") list = list.filter((c) => !c.enrolled);
  return list;
}

function enroll(id, paymentStatus = "free") {
  const c = courseOf(id);
  if (!ENROLLED.has(id)) {
    ENROLLED.set(id, { enrolledAt: new Date().toISOString(), expiresAt: c.validityType === "days" && c.validityDays ? iso(c.validityDays) : c.validityUntil || null, paymentStatus, completedAt: null });
    PROGRESS[id] ||= {};
  }
}

module.exports = [
  /* ---------- catalogue ---------- */
  { method: "GET", path: "/categories", handler: ({ query }) => (query.parent && query.parent !== "null" ? [] : CATEGORIES) },
  { method: "GET", path: "/tags", handler: () => ["Class 8", "CBSE", "Olympiad", "Coding", "Science", "Mathematics", "English"] },
  {
    method: "GET", path: "/courses",
    handler: ({ query }) => {
      const { items, meta } = paginate(listCourses(query), query);
      return raw({ body: { success: true, message: "OK", data: items, meta } });
    },
  },
  { method: "GET", path: "/users/me/courses", handler: () => COURSES.filter((c) => ENROLLED.has(c.id)).map(courseView) },
  { method: "GET", path: "/users/me/continue", handler: () => continueList() },
  { method: "GET", path: "/users/me/coupons", handler: () => COUPONS.map(({ type, value, ...c }) => c) },

  /* ---------- one course: lessons and their parts (most specific first) ---------- */
  {
    method: "GET", path: "/courses/:id/items/:itemId/media",
    handler: ({ params, query }) => {
      const r = needEnrolled(params.id);
      if (r.error) return r.error;
      const it = (ITEMS[params.id] || []).find((x) => x.id === params.itemId);
      if (!it) return err(404, "Lesson not found");
      if (it.locked) return err(403, "This lesson is not open yet");
      const field = query.field || "video";
      if (field === "pdf") return { url: it.pdfUrl || MEDIA.pdf };
      if (field === "pdfs") return { url: it.pdfs[Number(query.i) || 0]?.url || MEDIA.pdf };
      // A fresh playable link: the progressive MP4 plays in every browser (the HLS one doesn't everywhere).
      return { url: MEDIA.mp4 };
    },
  },
  {
    method: "POST", path: "/courses/:id/items/:itemId/checkpoints/:i/answer",
    handler: ({ params, body }) => {
      const it = ITEM_INDEX.get(params.itemId)?.item;
      const cp = it?._cp?.[Number(params.i)];
      if (!cp) return err(404, "Checkpoint not found");
      const choice = Number(body.choice);
      return { correct: choice === cp.answer, answer: cp.answer, explain: cp.explain };
    },
  },
  {
    method: "PUT", path: "/courses/:id/items/:itemId/progress",
    handler: ({ params, body }) => {
      const r = needEnrolled(params.id);
      if (r.error) return r.error;
      const it = (ITEMS[params.id] || []).find((x) => x.id === params.itemId);
      if (!it) return err(404, "Lesson not found");
      const map = (PROGRESS[params.id] ||= {});
      const prev = map[it.id] || { completed: false, positionSec: 0, durationSec: 0 };
      const next = { ...prev, lastWatchedAt: new Date().toISOString() };
      if (body.positionSec !== undefined) next.positionSec = Math.max(0, Math.floor(Number(body.positionSec) || 0));
      if (body.durationSec) next.durationSec = Math.floor(Number(body.durationSec));
      if (body.completed && !prev.completed) { next.completed = true; next.completedAt = new Date().toISOString(); }
      // Watching most of a video counts as finishing it.
      if (!next.completed && next.durationSec > 0 && next.positionSec >= next.durationSec * 0.9) { next.completed = true; next.completedAt = new Date().toISOString(); }
      map[it.id] = next;
      return { progress: next, percent: percentOf(params.id) };
    },
  },
  {
    method: "GET", path: "/courses/:id/items/:itemId/doubts",
    handler: ({ params }) => DOUBTS.filter((d) => d.item === params.itemId).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))).map(doubtView),
  },
  {
    method: "POST", path: "/courses/:id/items/:itemId/doubts",
    handler: ({ params, body }) => {
      const question = String(body.question || "").trim();
      if (!question) return err(400, "Write your doubt first");
      const d = { id: newId("db"), course: params.id, item: params.itemId, mine: true, timestampSec: body.timestampSec ?? null, question, status: "open", answers: [], createdAt: new Date().toISOString() };
      DOUBTS.unshift(d);
      return { doubt: doubtView(d) };
    },
  },
  {
    method: "GET", path: "/courses/:id/content",
    handler: ({ params }) => {
      const r = needEnrolled(params.id);
      if (r.error) return r.error;
      if (r.c.classStarted === false) return err(403, "Classes have not started yet", { reason: "class_not_started", startDate: r.c.startDate });
      return contentOf(r.c);
    },
  },
  {
    method: "GET", path: "/courses/:id/announcements",
    handler: ({ params }) => (ENROLLED.has(params.id) ? ANNOUNCEMENTS[params.id] || [] : []),
  },
  {
    method: "POST", path: "/courses/:id/announcements/:aid/read",
    handler: ({ params }) => { const a = (ANNOUNCEMENTS[params.id] || []).find((x) => x.id === params.aid); if (a) a.read = true; return { read: true }; },
  },
  { method: "GET", path: "/courses/:id/timetable.ics", handler: ({ params }) => ({ url: `data:text/calendar,BEGIN:VCALENDAR%0AEND:VCALENDAR`, course: params.id }) },
  {
    method: "GET", path: "/courses/:id/timetable",
    handler: ({ params }) => { const c = courseOf(params.id); return { slots: c && ENROLLED.has(c.id) ? slotsOf(c) : [] }; },
  },
  {
    method: "GET", path: "/courses/:id/school-posts",
    handler: ({ params }) => { const c = courseOf(params.id); return { posts: c ? schoolPostsOf(c) : [] }; },
  },
  { method: "GET", path: "/courses/:id/feedback/mine", handler: ({ params }) => ({ feedback: MY_FEEDBACK[params.id] || null }) },
  {
    method: "POST", path: "/courses/:id/feedback",
    handler: ({ params, body }) => {
      MY_FEEDBACK[params.id] = { rating: Number(body.rating) || 0, comment: body.comment || "", createdAt: new Date().toISOString() };
      return { feedback: MY_FEEDBACK[params.id] };
    },
  },
  {
    method: "GET", path: "/courses/:id/reviews",
    handler: ({ params, query }) => {
      const { items, meta } = paginate(REVIEWS[params.id] || [], query);
      return { reviews: items, myReview: MY_REVIEWS[params.id] || null, rating: ratingOf(params.id), meta };
    },
  },
  {
    method: "POST", path: "/courses/:id/reviews",
    handler: ({ params, body }) => {
      MY_REVIEWS[params.id] = { id: MY_REVIEWS[params.id]?.id || newId("rv"), rating: Number(body.rating) || 0, comment: body.comment || "", status: "pending", createdAt: new Date().toISOString() };
      return { review: MY_REVIEWS[params.id] };
    },
  },
  {
    method: "GET", path: "/courses/:id/receipt",
    handler: ({ params }) => {
      const e = ENROLLED.get(params.id);
      if (!e || e.paymentStatus !== "paid") return err(404, "No receipt for this course");
      return { url: MEDIA.pdf, courseId: params.id };
    },
  },

  /* ---------- enrolling and paying ---------- */
  {
    method: "POST", path: "/courses/:id/enroll",
    handler: ({ params }) => {
      const r = needCourse(params.id);
      if (r.error) return r.error;
      if (r.c.priceType === "paid" && r.c.price > 0) return err(402, "This is a paid course — use Buy");
      enroll(r.c.id);
      return { enrolled: true, enrollment: ENROLLED.get(r.c.id) };
    },
  },
  {
    method: "POST", path: "/courses/:id/coupon-preview",
    handler: ({ params, body }) => {
      const r = needCourse(params.id);
      if (r.error) return r.error;
      const out = couponFor(body.code, r.c);
      return out || err(400, "This coupon isn’t valid for this course");
    },
  },
  {
    method: "POST", path: "/courses/:id/order",
    handler: ({ params, body }) => {
      const r = needCourse(params.id);
      if (r.error) return r.error;
      const cp = body.couponCode ? couponFor(body.couponCode, r.c) : null;
      const amount = cp ? cp.finalAmount : r.c.price || 0;
      if (amount <= 0) { enroll(r.c.id, "free"); return { free: true, enrolled: true }; }
      // Razorpay will not open with this mock key — use coupon NITYAM100 to enrol in the mock.
      return { free: false, orderId: newId("order_mock"), keyId: "rzp_test_mockkey", amount: amount * 100, currency: "INR", courseName: r.c.name };
    },
  },
  {
    method: "POST", path: "/courses/:id/payment",
    handler: ({ params }) => { const r = needCourse(params.id); if (r.error) return r.error; enroll(r.c.id, "paid"); return { enrolled: true }; },
  },
  { method: "POST", path: "/courses/:id/payment/failed", handler: () => ({ recorded: true }) },
  { method: "GET", path: "/courses/:id/payment/recover", handler: ({ params }) => ({ enrolled: ENROLLED.has(params.id) }) },

  /* ---------- the course itself (after every /courses/:id/... path) ---------- */
  {
    method: "GET", path: "/courses/:id",
    handler: ({ params }) => {
      const r = needCourse(params.id);
      if (r.error) return r.error;
      const view = courseView(r.c);
      return {
        course: view, enrolled: view.enrolled, enrollment: view.enrollment,
        counts: countsOf(r.c.id), rating: ratingOf(r.c.id), outline: outlineOf(r.c.id),
        enrollment_window: { state: "open", open: true, seatsLeft: r.c.priceType === "paid" ? 18 : null },
      };
    },
  },

  /* ---------- notes to self ---------- */
  {
    method: "GET", path: "/notes",
    handler: ({ query }) => NOTES.filter((n) => (!query.item || n.item === query.item) && (!query.course || n.course === query.course))
      .sort((a, b) => (a.positionSec ?? 1e12) - (b.positionSec ?? 1e12) || String(a.createdAt).localeCompare(String(b.createdAt))),
  },
  {
    method: "POST", path: "/notes",
    handler: ({ body }) => {
      const text = String(body.text || "").trim();
      if (!text) return err(400, "Write something first");
      const hit = ITEM_INDEX.get(body.itemId);
      const now = new Date().toISOString();
      const note = { id: newId("note"), item: body.itemId, course: hit?.courseId || null, positionSec: body.positionSec ?? null, text, createdAt: now, updatedAt: now };
      NOTES.push(note);
      return { note };
    },
  },
  {
    method: "GET", path: "/notes/:id",
    handler: ({ params }) => { const n = NOTES.find((x) => x.id === params.id); return n ? { note: n } : err(404, "Note not found"); },
  },
  {
    method: "PATCH", path: "/notes/:id",
    handler: ({ params, body }) => {
      const n = NOTES.find((x) => x.id === params.id);
      if (!n) return err(404, "Note not found");
      if (body.text !== undefined) n.text = String(body.text);
      n.updatedAt = new Date().toISOString();
      return { note: n };
    },
  },
  {
    method: "DELETE", path: "/notes/:id",
    handler: ({ params }) => { const i = NOTES.findIndex((x) => x.id === params.id); if (i >= 0) NOTES.splice(i, 1); return { deleted: true }; },
  },

  /* ---------- bookmarks ---------- */
  { method: "GET", path: "/bookmarks/ids", handler: () => BOOKMARKS.map((b) => b.item) },
  {
    method: "GET", path: "/bookmarks",
    handler: () => [...BOOKMARKS].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))).map(bookmarkView),
  },
  {
    method: "POST", path: "/bookmarks",
    handler: ({ body }) => {
      const itemId = String(body.itemId || "");
      const i = BOOKMARKS.findIndex((b) => b.item === itemId);
      if (i >= 0) { BOOKMARKS.splice(i, 1); return { bookmarked: false }; }
      BOOKMARKS.push({ id: newId("bm"), item: itemId, createdAt: new Date().toISOString() });
      return { bookmarked: true };
    },
  },
  {
    method: "DELETE", path: "/bookmarks/:item",
    handler: ({ params }) => { const i = BOOKMARKS.findIndex((b) => b.item === params.item || b.id === params.item); if (i >= 0) BOOKMARKS.splice(i, 1); return { bookmarked: false }; },
  },

  /* ---------- doubts ---------- */
  {
    method: "POST", path: "/users/me/doubts/:id/resolve",
    handler: ({ params }) => { const d = DOUBTS.find((x) => x.id === params.id); if (!d) return err(404, "Doubt not found"); d.status = "resolved"; return { doubt: doubtView(d) }; },
  },

  /* ---------- live classes ---------- */
  { method: "GET", path: "/users/me/live-classes", handler: () => liveClasses().filter((l) => ENROLLED.has(l.course.id)) },
  {
    method: "POST", path: "/users/me/live-classes/:id/join",
    handler: ({ params }) => {
      const lc = liveClasses().find((l) => l.id === params.id);
      if (!lc) return err(404, "Live class not found");
      return { joinUrl: lc.joinUrl, status: "present" };
    },
  },
  {
    method: "GET", path: "/users/me/live-classes/:id",
    handler: ({ params }) => { const lc = liveClasses().find((l) => l.id === params.id); return lc ? { liveClass: lc, ...lc } : err(404, "Live class not found"); },
  },
  {
    method: "POST", path: "/users/me/live-classes/:liveClassId/feedback",
    handler: ({ params, body }) => { LIVE_FEEDBACK.set(params.liveClassId, { rating: Number(body.rating) || 0, comment: body.comment || "" }); return { saved: true }; },
  },
  {
    method: "GET", path: "/users/me/feedback/pending",
    handler: () => {
      const lc = liveClasses().find((l) => l.id === "lc-5");
      if (!lc || LIVE_FEEDBACK.has(lc.id)) return { pending: null };
      return { pending: { liveClassId: lc.id, title: lc.title, courseName: lc.course.name, startsAt: lc.startsAt } };
    },
  },

  /* ---------- AI library ---------- */
  {
    method: "GET", path: "/users/me/ai-library",
    handler: () => ({
      enabled: true, setUp: true, quota: AI_QUOTA, subjects: AI_SUBJECTS,
      forClass: AI_ITEMS.filter((i) => !i.mine).map(aiCard),
      mine: AI_ITEMS.filter((i) => i.mine).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))).map(aiCard),
    }),
  },
  {
    method: "POST", path: "/users/me/ai-library/requests",
    handler: ({ body }) => {
      if (AI_QUOTA.left <= 0) return err(429, "You’ve used today’s requests — try again tomorrow");
      const question = String(body.question || "").trim();
      if (question.length < 8) return err(400, "Ask a slightly longer question");
      const format = body.format === "practice" ? "practice" : "notes";
      const n = { short: 5, medium: 7, long: 10 }[body.length] || 7;
      const item = {
        id: newId("ai"), mine: true, status: "generating", format, subject: body.subject || "Mathematics", chapter: body.chapter || "",
        level: body.level || "standard", length: body.length || "medium", question,
        title: question.length > 70 ? `${question.slice(0, 67)}…` : question,
        createdAt: new Date().toISOString(),
        ...(format === "practice"
          ? { questionCount: n, content: { questions: Array.from({ length: n }, (_, k) => ({ text: `Practice question ${k + 1}: what is $${k + 2} \\times ${k + 3}$?`, options: [`${(k + 2) * (k + 3)}`, `${(k + 2) + (k + 3)}`, `${(k + 2) * (k + 3) + 1}`, `${(k + 3) * (k + 3)}`], correctIndex: 0, solution: `$${k + 2} \\times ${k + 3} = ${(k + 2) * (k + 3)}$.` })) } }
          : { minutes: { short: 3, medium: 5, long: 8 }[body.length] || 5, content: `## ${question}\n\nThis is a sample explainer made by the mock server.\n\n- Read the chapter **${body.chapter || "in your textbook"}** once.\n- Note down the key terms.\n- Try one example yourself, e.g. $a^2 - b^2 = (a-b)(a+b)$.` }),
      };
      AI_ITEMS.push(item);
      AI_QUOTA = { ...AI_QUOTA, left: AI_QUOTA.left - 1 };
      return { item: aiCard(item), quota: AI_QUOTA };
    },
  },
  {
    method: "GET", path: "/users/me/ai-library/:id",
    handler: ({ params }) => { const it = AI_ITEMS.find((x) => x.id === params.id); return it ? { item: aiView(it) } : err(404, "Not found"); },
  },
];
