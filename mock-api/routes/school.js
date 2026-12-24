/*
 * Today page + School pages + global chrome:
 * timetable, class register, leave, notices & holidays, school posts (homework / notes / date
 * sheets / sample papers), conduct policies, notifications, search, upcoming, diary, family,
 * children (parent view), gamification.
 *
 * Times of day are the school's (IST). Dates use lib's ymd()/iso() so nothing goes stale.
 */
const { raw, iso, ymd, newId, MEDIA, USER, TEACHERS, SUBJECTS, subjectById, paginate } = require("../lib");

const IST = 5.5 * 60 * 60 * 1000;
const istNow = () => new Date(Date.now() + IST);
const pad = (n) => String(n).padStart(2, "0");
const hhmm = (min) => `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;
const toMin = (s) => { const [h, m] = s.split(":").map(Number); return h * 60 + m; };
/** Weekday (0 = Sunday) of a "YYYY-MM-DD". */
const weekdayOf = (s) => new Date(`${s}T00:00:00Z`).getUTCDay();
const addDaysYmd = (s, n) => new Date(Date.parse(`${s}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const daysBetween = (a, b) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);

const S = Object.fromEntries(SUBJECTS.map((s) => [s.key, s]));
const OFFICE = "Mrs. Anjali Mehta (School office)";
const PRINCIPAL = "Dr. Meena Kapoor, Principal";
const CLASS_TEACHER = TEACHERS.math;

/* =====================================================================================
 * TIMETABLE
 * ===================================================================================== */

/* The bell: 8 periods, a short break after the 3rd and lunch after the 5th. */
const BELL = [
  { period: 1, start: "08:00" },
  { period: 2, start: "08:40" },
  { period: 3, start: "09:20" },
  // break 10:00–10:15
  { period: 4, start: "10:15" },
  { period: 5, start: "10:55" },
  // lunch 11:35–12:10
  { period: 6, start: "12:10" },
  { period: 7, start: "12:50" },
  { period: 8, start: "13:30" },
];
const DUR = 40;

const EXTRA = {
  pe: { subject: "Physical Education", teacher: "Mr. Vikram Singh", room: "Playground" },
  lib: { subject: "Library", teacher: "Mrs. Rekha Saxena", room: "Library" },
  art: { subject: "Art & Craft", teacher: "Ms. Pooja Malhotra", room: "Art Room" },
  skt: { subject: "Sanskrit", teacher: "Mr. Harish Dwivedi", room: "Room 8A" },
};
const ROOM = { math: "Room 8A", sci: "Science Lab", eng: "Room 8A", hin: "Room 8A", sst: "Room 8A", comp: "Computer Lab" };

/* Subject keys for each day, Mon (1) to Sat (6). Saturday is a half day of 5 periods. */
const PLAN = {
  1: ["math", "sci", "eng", "hin", "sst", "comp", "skt", "pe"],
  2: ["eng", "math", "sci", "sst", "hin", "math", "lib", "art"],
  3: ["math", "hin", "eng", "sci", "comp", "sst", "skt", "pe"],
  4: ["sci", "math", "sst", "eng", "hin", "sci", "art", "comp"],
  5: ["math", "eng", "hin", "sci", "sst", "comp", "lib", "pe"],
  6: ["eng", "math", "sci", "sst", "hin"],
};

function periodOf(key, b, dayIdx) {
  const s = S[key];
  const x = EXTRA[key];
  const teacher = s ? s.teacher.name : x.teacher;
  return {
    id: `tt-${dayIdx}-${b.period}`,
    period: b.period,
    weekday: dayIdx,
    startTime: b.start,
    endTime: hhmm(toMin(b.start) + DUR),
    durationMin: DUR,
    subject: s ? s.subject : x.subject,
    teacher,
    facultyName: teacher,
    faculty: { id: s ? s.teacher.id : `t-x-${key}`, name: teacher },
    room: s ? ROOM[key] : x.room,
    course: s ? { id: s.id, name: s.title } : null,
    folder: null,
  };
}

const WEEK = [0, 1, 2, 3, 4, 5, 6].map((d) => (PLAN[d] || []).map((k, i) => periodOf(k, BELL[i], d)));

/*
 * Today's periods. Inside school hours they are the real bell. Outside them (evenings, weekends
 * when someone is looking at the mock) the day is slid along the clock so one period is on "now",
 * which is what the Today page is designed around. Sunday shows Monday's subjects.
 */
function todayPeriods() {
  const now = istNow();
  const dow = now.getUTCDay();
  const day = WEEK[dow].length ? WEEK[dow] : WEEK[1];
  const nowMin = now.getUTCHours() * 60 + now.getUTCMinutes();
  const first = toMin(day[0].startTime);
  const last = toMin(day[day.length - 1].startTime) + DUR;
  if (nowMin >= first && nowMin < last) return day;
  const span = last - first;
  const k = Math.min(3, day.length - 1);
  const want = nowMin - (toMin(day[k].startTime) - first) - 10;
  const start = Math.max(0, Math.min(1439 - span, want));
  const shift = start - first;
  return day.map((p) => {
    const st = toMin(p.startTime) + shift;
    return { ...p, startTime: hhmm(st), endTime: hhmm(st + DUR) };
  });
}

/* =====================================================================================
 * HOLIDAYS (from today to 60 days on)
 * ===================================================================================== */

/* Fixed dates each year (MM-DD), plus a PTM half day kept a few days ahead so there is always one. */
const ANNUAL = [
  { md: "01-01", name: "New Year's Day", kind: "holiday" },
  { md: "01-14", name: "Makar Sankranti", kind: "holiday" },
  { md: "01-26", name: "Republic Day", kind: "holiday", note: "Flag hoisting at 8:00 am — attendance expected" },
  { md: "03-04", to: "03-04", name: "Holi", kind: "holiday" },
  { md: "03-20", to: "03-31", name: "Annual exam study leave", kind: "preparatory_leave", note: "Doubt-clearing classes on request" },
  { md: "04-14", name: "Ambedkar Jayanti", kind: "holiday" },
  { md: "05-16", to: "06-30", name: "Summer vacation", kind: "vacation", note: "School reopens 1 July" },
  { md: "08-15", name: "Independence Day", kind: "holiday", note: "Flag hoisting at 8:00 am — attendance expected" },
  { md: "08-28", name: "Raksha Bandhan", kind: "holiday" },
  { md: "10-02", name: "Gandhi Jayanti", kind: "holiday" },
  { md: "10-20", name: "Dussehra", kind: "holiday" },
  { md: "11-07", to: "11-11", name: "Diwali vacation", kind: "vacation" },
  { md: "11-24", name: "Guru Nanak Jayanti", kind: "holiday" },
  { md: "12-25", name: "Christmas", kind: "holiday" },
  { md: "12-26", to: "12-31", name: "Winter vacation", kind: "vacation", note: "School reopens 2 January" },
];

function upcomingHolidays() {
  const today = ymd(0);
  const end = ymd(60);
  const y = Number(today.slice(0, 4));
  const out = [];
  for (const year of [y, y + 1]) {
    for (const h of ANNUAL) {
      const from = `${year}-${h.md}`;
      const to = `${year}-${h.to || h.md}`;
      if (to >= today && from <= end) out.push({ from: from < today ? today : from, to, name: h.name, kind: h.kind, note: h.note || "" });
    }
  }
  // Parent–teacher meeting: a half day, always a few days ahead (moved off a Sunday).
  let ptm = ymd(6);
  if (weekdayOf(ptm) === 0) ptm = ymd(7);
  out.push({ from: ptm, to: ptm, name: "Parent–Teacher Meeting (half day)", kind: "half_day", note: "Classes end at 11:30 am; PTM 12:00–3:00 pm" });
  return out.sort((a, b) => a.from.localeCompare(b.from));
}

/* =====================================================================================
 * CLASS REGISTER (about two months) + LEAVE
 * ===================================================================================== */

const REGISTER_DAYS = 62;

/* School days newest first: Mon–Sat, minus today if it is Sunday. */
function schoolDays() {
  const out = [];
  for (let i = 0; i <= REGISTER_DAYS; i += 1) {
    const d = ymd(-i);
    if (weekdayOf(d) !== 0) out.push(d);
  }
  return out;
}

/* Two consecutive school days (no Sunday between) about three weeks back, for the approved leave. */
function leaveDays(days) {
  for (let i = 15; i < days.length - 1; i += 1) {
    if (daysBetween(days[i + 1], days[i]) === 1) return [days[i + 1], days[i]];
  }
  return [days[16], days[16]];
}

const SCHOOL_DAYS = schoolDays();
const [LEAVE_FROM, LEAVE_TO] = leaveDays(SCHOOL_DAYS);

function buildRegister() {
  const LATE = new Set([3, 11, 24, 37]);
  const ABSENT = new Map([[8, "unexplained"], [29, "reason"], [44, "unexplained"]]);
  return SCHOOL_DAYS.map((date, i) => {
    let status = "present";
    if (date >= LEAVE_FROM && date <= LEAVE_TO) status = "leave";
    else if (ABSENT.has(i)) status = "absent";
    else if (LATE.has(i)) status = "late";
    const row = { date, status, period: null, markedBy: { id: CLASS_TEACHER.id, name: CLASS_TEACHER.name }, markedAt: `${date}T03:05:00.000Z` };
    if (status === "late") row.checkInTime = "08:18";
    if (status === "present") row.checkInTime = "07:52";
    if (status === "absent") row.reason = ABSENT.get(i) === "reason" ? "Unwell — parent informed by phone" : "";
    return row;
  });
}
const REGISTER = buildRegister();

function classAttendance() {
  const count = (s) => REGISTER.filter((r) => r.status === s).length;
  const present = count("present") + count("late");
  const late = count("late");
  const absent = count("absent");
  const leave = count("leave");
  const absentWithReason = REGISTER.filter((r) => r.status === "absent" && r.reason).length;
  const daysCounted = present + absent;
  const percent = daysCounted ? Math.round((present / daysCounted) * 1000) / 10 : null;
  return {
    hasRegister: true,
    classGroup: "8",
    section: USER.academic.section,
    from: ymd(-REGISTER_DAYS),
    to: ymd(0),
    percent,
    daysCounted,
    present,
    late,
    absent,
    leave,
    absentUnexplained: absent - absentWithReason,
    absentWithReason,
    threshold: 75,
    belowThreshold: percent !== null && percent < 75,
    days: REGISTER,
  };
}

const LEAVE = [
  {
    id: "lv-2",
    fromDate: ymd(9),
    toDate: ymd(10),
    title: "Cousin's wedding in Jaipur",
    reason: "My cousin's wedding is in Jaipur and the whole family is travelling. We leave on the morning of the first day and return late on the second. I will collect the class notes from Kabir.",
    kind: "family",
    status: "pending",
    appliedByType: "student",
    appliedByName: USER.name,
    createdAt: iso(-1, 19, 10),
    decidedByName: "",
    decidedAt: null,
    decisionNote: "",
    hasProof: false,
    correctedDays: 0,
  },
  {
    id: "lv-1",
    fromDate: LEAVE_FROM,
    toDate: LEAVE_TO,
    title: "Fever",
    reason: "Aarav has had a high fever since last night. The doctor has advised two days of rest. Medical certificate attached.",
    kind: "medical",
    status: "approved",
    appliedByType: "parent",
    appliedByName: "Mr. Rakesh Sharma",
    createdAt: `${LEAVE_FROM}T02:30:00.000Z`,
    decidedByName: OFFICE,
    decidedAt: `${LEAVE_FROM}T06:45:00.000Z`,
    decisionNote: "Approved. Get well soon — please catch up on the Science practical with Mr. Gupta.",
    hasProof: true,
    correctedDays: 1,
  },
];
const daysOf = (r) => daysBetween(r.fromDate, r.toDate || r.fromDate) + 1;
const leaveList = (list) => ({ requests: list.map((r) => ({ ...r, days: daysOf(r) })).sort((a, b) => b.createdAt.localeCompare(a.createdAt)) });

function newLeave(body, appliedByType, appliedByName) {
  if (!body.fromDate || !body.title || !body.reason) {
    return raw({ status: 400, body: { success: false, message: "From date, title and reason are required." } });
  }
  const r = {
    id: newId("lv"),
    fromDate: body.fromDate,
    toDate: body.toDate || body.fromDate,
    title: String(body.title).slice(0, 120),
    reason: String(body.reason).slice(0, 2000),
    kind: body.kind || "other",
    status: "pending",
    appliedByType,
    appliedByName,
    createdAt: new Date().toISOString(),
    decidedByName: "",
    decidedAt: null,
    decisionNote: "",
    hasProof: false,
    correctedDays: 0,
  };
  return r;
}

/* =====================================================================================
 * NOTIFICATIONS (notices are notification rows too, so read state is shared)
 * ===================================================================================== */

const NOTICE_SEED = [
  {
    hours: 3, read: false, from: PRINCIPAL, audience: "Classes 6–10",
    title: "Winter vacation and revised school timings",
    message: "Dear parents and students,\n\nThe school will remain closed for winter vacation from 26 December to 31 December. Classes resume on 2 January.\n\nFrom 2 January to 31 January, school will start at 8:30 am instead of 8:00 am because of the fog. Buses will run 30 minutes later on every route.\n\nPlease make sure children come in full winter uniform (navy blazer and grey pullover).\n\nRegards,\nDr. Meena Kapoor\nPrincipal",
  },
  {
    hours: 20, read: false, from: "Mrs. Neha Verma, Class teacher 8-A", audience: "Class 8 · A",
    title: "Parent–Teacher Meeting this week",
    message: "The Parent–Teacher Meeting for Class 8-A will be held on the half day this week, from 12:00 pm to 3:00 pm in Room 8A.\n\nHalf-yearly answer sheets will be shown to parents. Please bring the student diary. Parents who cannot attend may send a message through the app to fix another time.",
  },
  {
    hours: 46, read: false, from: "Sports department", audience: "All classes",
    title: "Annual Sports Day — house practice schedule",
    message: "Annual Sports Day will be held on the school ground in the second week of January. House-wise practice will take place in the PE periods and from 2:15 pm to 3:00 pm on Tuesdays and Thursdays.\n\nEvents for Class 8: 100 m, 400 m relay, long jump, shot put, tug of war and the march-past. Names must be given to your house captain by Friday.",
  },
  {
    hours: 76, read: true, from: "Exam cell", audience: "Classes 6–10",
    title: "Half-yearly results and report cards",
    message: "Half-yearly report cards have been released on the app. Printed copies will be handed over at the Parent–Teacher Meeting.\n\nStudents who were absent for any paper because of illness must submit a medical certificate to the exam cell to be considered for the re-test.",
  },
  {
    hours: 5 * 24, read: true, from: "Mr. Rajesh Gupta, Science", audience: "Class 8",
    title: "Science exhibition — submit project topics",
    message: "The Inter-house Science Exhibition will be held in January. Groups of up to four students may participate. Submit your project topic and the names in your group to your Science teacher by the end of next week.\n\nSuggested themes: water conservation, renewable energy, waste management, and health and hygiene.",
  },
  {
    hours: 8 * 24, read: true, from: "School office", audience: "All classes",
    title: "Fee reminder — third quarter",
    message: "This is a reminder that the third-quarter tuition and transport fee is due by the 15th of this month. Fees can be paid at the school office (9:00 am – 1:00 pm) or online through the parent portal. A late fee of ₹100 applies after the due date.",
  },
  {
    hours: 12 * 24, read: true, from: PRINCIPAL, audience: "All classes",
    title: "Republic Day celebration — cultural programme auditions",
    message: "Auditions for the Republic Day cultural programme (patriotic songs, group dance and a short play) will be held in the auditorium during the lunch break next week. Interested students should give their names to Ms. Pooja Malhotra.",
  },
  {
    hours: 16 * 24, read: true, from: "Transport in-charge", audience: "Bus routes 4, 7 and 9",
    title: "Change in bus timings on routes 4, 7 and 9",
    message: "Because of road work on AB Road, buses on routes 4, 7 and 9 will pick up students 10 minutes earlier than usual until further notice. The drop timings are unchanged.",
  },
];

const minsAgo = (m) => new Date(Date.now() - m * 60000).toISOString();

const NOTIFS = [
  ...NOTICE_SEED.map((n, i) => ({
    id: `ntc-${i + 1}`,
    type: "notice.direct",
    title: n.title,
    body: n.message.split("\n").find((l) => l.trim() && !/^Dear/.test(l)) || n.message,
    message: n.message,
    from: n.from,
    audience: n.audience,
    link: `/notices?id=ntc-${i + 1}`,
    read: n.read,
    createdAt: minsAgo(n.hours * 60),
    meta: {},
  })),
  { id: "nf-1", type: "schoolpost.posted", title: "Homework: Exercise 6.2 — Squares and square roots", body: "Mrs. Neha Verma posted homework for Mathematics, due today.", link: "/homework", read: false, createdAt: minsAgo(25), meta: {} },
  { id: "nf-2", type: "liveclass.scheduled", title: "Live class at 5:00 pm — Doubt session: Force and pressure", body: "Mr. Rajesh Gupta scheduled a live class for Science.", link: "/live", read: false, createdAt: minsAgo(90), meta: {} },
  { id: "nf-3", type: "holiday.declared", title: "Winter vacation declared", body: "School will be closed from 26 to 31 December.", link: "/calendar", read: true, createdAt: minsAgo(4 * 60), meta: {} },
  { id: "nf-4", type: "badge.earned", title: "You earned the ‘7-day streak’ badge", body: "Seven days of learning in a row — keep it going!", link: "/badges", read: false, createdAt: minsAgo(26 * 60), meta: {} },
  { id: "nf-5", type: "test.published", title: "New test: Chapter 4 — Practical Geometry", body: "A practice test is open for Mathematics. 20 questions · 30 min.", link: "/online-exams", read: true, createdAt: minsAgo(2 * 24 * 60), meta: {} },
  { id: "nf-6", type: "schoolpost.posted", title: "Date sheet: Unit Test 3", body: "The exam cell posted the date sheet for Unit Test 3.", link: "/exams", read: true, createdAt: minsAgo(3 * 24 * 60), meta: {} },
  { id: "nf-7", type: "leave.approved", title: "Leave approved", body: "Your leave for fever was approved by the school office.", link: "/attendance", read: true, createdAt: `${LEAVE_FROM}T06:45:00.000Z`, meta: {} },
  { id: "nf-8", type: "attendance.late", title: "Marked late today", body: "You reached school at 8:18 am. Classes start at 8:00 am.", link: "/attendance", read: true, createdAt: minsAgo(4 * 24 * 60), meta: {} },
  { id: "nf-9", type: "test.result", title: "Result out: English Grammar Quiz 3", body: "You scored 17/20 (85%).", link: "/online-exams", read: true, createdAt: minsAgo(6 * 24 * 60), meta: {} },
  { id: "nf-10", type: "schoolpost.posted", title: "Notes: Chapter 5 — Coal and Petroleum", body: "Mr. Rajesh Gupta shared class notes for Science.", link: "/homework?kind=note", read: true, createdAt: minsAgo(7 * 24 * 60), meta: {} },
].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

const unreadCount = () => NOTIFS.filter((n) => !n.read).length;
const noticeRows = () =>
  NOTIFS.filter((n) => n.type === "notice.direct").map((n) => ({
    id: n.id, title: n.title, message: n.message, from: n.from, audience: n.audience, createdAt: n.createdAt, read: n.read,
  }));

/* =====================================================================================
 * SCHOOL POSTS (homework, notes, date sheets, sample papers)
 * ===================================================================================== */

const pdf = (name) => ({ url: MEDIA.pdf, name, type: "file" });

const POST_SEED = [
  { id: "sp-1", kind: "homework", s: "math", title: "Exercise 6.2 — Squares and square roots", description: "Do questions 1 to 8 in the homework notebook. Show the long-division steps for Q6–Q8.", due: 0, created: -1 },
  { id: "sp-2", kind: "homework", s: "sci", title: "Diagram of the human ear", description: "Draw and label the human ear on an A4 sheet. Write two lines on how sound reaches the brain.", due: -1, created: -4 },
  { id: "sp-3", kind: "homework", s: "eng", title: "Letter to the editor — stray animals", description: "Write a letter to the editor of a newspaper about the problem of stray animals in your locality (120–150 words).", due: 2, created: -1 },
  { id: "sp-4", kind: "homework", s: "hin", title: "पाठ 9 — प्रश्न-उत्तर लिखें", description: "‘कबीर की साखियाँ’ के प्रश्न 1 से 5 के उत्तर अपनी कॉपी में लिखें।", due: 3, created: -2 },
  { id: "sp-5", kind: "homework", s: "sst", title: "Map work — major rivers of India", description: "On the political outline map of India, mark the Ganga, Yamuna, Narmada, Godavari, Krishna and Kaveri.", due: 5, created: -2, files: [pdf("India outline map.pdf")] },
  { id: "sp-6", kind: "homework", s: "comp", title: "HTML page about your favourite festival", description: "Make a simple HTML page with a heading, a paragraph and an image about your favourite festival. Bring it on a pen drive.", due: 8, created: -3 },
  { id: "sp-7", kind: "note", s: "sci", title: "Chapter 5 — Coal and Petroleum (class notes)", description: "Notes from today's class, with the flow chart of petroleum refining.", created: -7, files: [pdf("Coal and Petroleum - notes.pdf")] },
  { id: "sp-8", kind: "note", s: "math", title: "Formula sheet — Mensuration", description: "Area and perimeter formulas for trapezium, rhombus and general quadrilateral. Keep it in your file.", created: -5, files: [pdf("Mensuration formula sheet.pdf")] },
  { id: "sp-9", kind: "note", s: "eng", title: "Grammar — Reported speech rules", description: "Rules for changing tenses, pronouns and time words when converting direct speech to reported speech. Learn them for Friday's quiz.", created: -3 },
  { id: "sp-10", kind: "datesheet", s: null, title: "Unit Test 3 — date sheet", description: "Unit Test 3 will be held in the first week after winter vacation. Syllabus: chapters taught from November onwards.", created: -3, files: [pdf("Unit Test 3 - Class 8 date sheet.pdf")] },
];

const SAMPLE_SEED = [
  { id: "spp-1", s: "math", title: "Mathematics — Half-yearly sample paper", paperYear: 2025, paperSource: "school", created: -30, solutions: true },
  { id: "spp-2", s: "sci", title: "Science — CBSE sample paper (Class 8)", paperYear: 2025, paperSource: "cbse_sample", created: -25, solutions: true },
  { id: "spp-3", s: "eng", title: "English — Annual exam paper", paperYear: 2024, paperSource: "school", created: -20, solutions: false },
  { id: "spp-4", s: "sst", title: "Social Science — Practice paper 1", paperYear: 2025, paperSource: "school", created: -12, solutions: false },
  { id: "spp-5", s: "math", title: "Mathematics — Olympiad level paper", paperYear: 2024, paperSource: "other", created: -9, solutions: true },
  { id: "spp-6", s: "hin", title: "Hindi — CBSE sample paper", paperYear: 2025, paperSource: "cbse_sample", created: -6, solutions: false },
];

function postOf(p) {
  const s = p.s ? S[p.s] : null;
  const dueDate = p.due === undefined ? null : ymd(p.due);
  const today = ymd(0);
  return {
    id: p.id,
    kind: p.kind,
    title: p.title,
    description: p.description || "",
    subject: s ? s.subject : "",
    course: s ? { id: s.id, name: s.title } : null,
    by: s ? s.teacher.name : "Exam cell",
    from: `Class 8 · ${USER.academic.section}`,
    attachments: p.files || [],
    dueDate,
    overdue: p.kind === "homework" && !!dueDate && dueDate < today,
    dueToday: p.kind === "homework" && dueDate === today,
    createdAt: iso(p.created, 15, 30),
  };
}

function samplePostOf(p) {
  const s = S[p.s];
  return {
    id: p.id,
    kind: "sample_paper",
    title: p.title,
    description: "",
    subject: s.subject,
    course: { id: s.id, name: s.title },
    by: s.teacher.name,
    from: `Class 8 · ${USER.academic.section}`,
    paperYear: p.paperYear,
    paperSource: p.paperSource,
    attachments: [pdf(`${p.title}.pdf`)],
    solutions: p.solutions ? [pdf(`${p.title} - solutions.pdf`)] : [],
    dueDate: null,
    overdue: false,
    dueToday: false,
    createdAt: iso(p.created, 14, 0),
  };
}

function schoolPosts(query) {
  let posts;
  if (query.kind === "sample_paper") posts = SAMPLE_SEED.map(samplePostOf);
  else {
    posts = POST_SEED.map(postOf);
    if (query.kind) posts = posts.filter((p) => p.kind === query.kind);
  }
  if (query.course) posts = posts.filter((p) => p.course?.id === query.course);
  posts.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return {
    posts,
    overdue: posts.filter((p) => p.overdue).length,
    dueToday: posts.filter((p) => p.dueToday).length,
  };
}

/* =====================================================================================
 * CONDUCT POLICIES
 * ===================================================================================== */

const POLICIES = [
  {
    id: "pol-phone",
    title: "Mobile Phone & Devices",
    summary: "Phones, smartwatches and earphones on campus and in online exams",
    category: "Devices",
    version: 2,
    updatedAt: iso(-4, 11, 0),
    changeNote: "Smartwatches are now treated like phones. Online exams must be taken with the camera on, and no second device may be in the room.",
    requiresAck: true,
    myAck: { version: 1, at: iso(-120, 9, 30) },
    changedSections: [1, 3],
    sections: [
      { heading: "1. Why this policy exists", body: "Phones are useful, but in class they distract and in exams they make cheating easy. This policy keeps lessons focused and exams fair for everyone." },
      { heading: "2. Phones and smartwatches at school", body: "Students may bring a phone or smartwatch only if a parent has given written permission. It must be switched off and handed to the class teacher at assembly, and collected at dismissal.\nSmartwatches are treated exactly like phones." },
      { heading: "3. Earphones and other devices", body: "Earphones, Bluetooth speakers and gaming devices are not allowed on campus. Calculators are allowed only when a teacher asks for them." },
      { heading: "4. Online exams and tests", body: "Online tests must be taken alone, with the camera on for the whole test. No second phone, tablet or laptop may be in the room. Leaving the test window is recorded and may cancel the attempt." },
      { heading: "5. If the policy is broken", body: "A device used in class will be kept by the office and returned only to a parent. Using a device in an exam is treated as unfair means under the exam rules." },
    ],
  },
  {
    id: "pol-conduct",
    title: "Student Code of Conduct",
    summary: "Behaviour, uniform, punctuality and respect for others",
    category: "Conduct",
    version: 1,
    updatedAt: iso(-160, 10, 0),
    changeNote: "",
    requiresAck: true,
    myAck: { version: 1, at: iso(-150, 18, 20) },
    changedSections: [],
    sections: [
      { heading: "Punctuality", body: "The gate closes at 7:55 am. Students arriving after the bell are marked late; three late marks in a month are reported to parents." },
      { heading: "Uniform", body: "Full school uniform must be worn every day, with the house T-shirt on PE days. Hair must be neatly tied; no jewellery except small studs and a watch." },
      { heading: "Respect", body: "Treat classmates, teachers and staff with respect. Bullying, name-calling and teasing — in person or online — will not be tolerated." },
      { heading: "School property", body: "Take care of classrooms, labs, library books and buses. Damage must be paid for by the student's family." },
    ],
  },
  {
    id: "pol-antibully",
    title: "Anti-Bullying & Cyber Safety",
    summary: "What bullying is, how to report it, and staying safe online",
    category: "Safety",
    version: 1,
    updatedAt: iso(-60, 10, 0),
    changeNote: "",
    requiresAck: false,
    myAck: null,
    changedSections: [],
    sections: [
      { heading: "What counts as bullying", body: "Repeated hurtful behaviour — hitting, threats, name-calling, leaving someone out on purpose, or sharing hurtful messages, photos or videos online." },
      { heading: "How to report it", body: "Tell any teacher, your class teacher or the school counsellor (Ms. Farah Khan, Room 12). You can also drop a note in the box outside the counsellor's room. Every report is taken seriously and kept private." },
      { heading: "Staying safe online", body: "Never share your password, address or photos with people you do not know. Do not join unknown groups. Tell a parent or teacher if anything online makes you uncomfortable." },
    ],
  },
];

function ackStateOf(p) {
  if (!p.requiresAck) return "not_required";
  if (!p.myAck) return "unread";
  return p.myAck.version === p.version ? "acknowledged" : "reread";
}
function policyRow(p) {
  const ackState = ackStateOf(p);
  const { sections, changedSections, ...rest } = p;
  return { ...rest, ackState, needsAck: ackState === "unread" || ackState === "reread" };
}
const policyFull = (p) => ({ ...policyRow(p), sections: p.sections, changedSections: p.changedSections });

/* =====================================================================================
 * FAMILY, DIARY, CHILDREN
 * ===================================================================================== */

const PARENTS = [
  { id: "par-1", name: "Rakesh Sharma", relation: "father", mobile: "9826012345", status: "active" },
  { id: "par-2", name: "Sunita Sharma", relation: "mother", mobile: "9826054321", status: "active" },
];

const DIARY = [
  { id: "dy-1", type: "remark", date: ymd(-1), by: TEACHERS.math.name, note: "Aarav solved the square-root problems on the board confidently today. Well done!", attachments: [] },
  { id: "dy-2", type: "photo", date: ymd(-3), by: "Mr. Vikram Singh", note: "House practice for Sports Day — Aarav in the 400 m relay team.", attachments: [{ url: MEDIA.img("sportsday", 400, 400), name: "Relay practice" }, { url: MEDIA.img("relay2", 400, 400), name: "Team" }] },
  { id: "dy-3", type: "attendance", date: ymd(-4), by: CLASS_TEACHER.name, note: "Reached at 8:18 am.", attendance: "present", checkInTime: "08:18", attachments: [] },
  { id: "dy-4", type: "remark", date: ymd(-6), by: TEACHERS.sci.name, note: "Science diagram homework was incomplete. Please complete the labelling and resubmit by Monday.", attachments: [] },
  { id: "dy-5", type: "remark", date: ymd(-10), by: TEACHERS.eng.name, note: "Excellent recitation of ‘The Daffodils’ in class. Clear voice and good expression.", attachments: [] },
  { id: "dy-6", type: "photo", date: ymd(-14), by: TEACHERS.comp.name, note: "Computer lab — first HTML page project.", attachments: [{ url: MEDIA.img("complab", 400, 400), name: "Computer lab" }] },
  { id: "dy-7", type: "remark", date: ymd(-21), by: TEACHERS.hin.name, note: "हिंदी लेखन में सुधार हुआ है। सुलेख पर और ध्यान दें।", attachments: [] },
];

const CHILD_MESSAGES = {};
const childMessages = (id) =>
  (CHILD_MESSAGES[id] ||= [
    { id: "msg-1", sender: "parent", senderName: "Rakesh Sharma", text: "Good morning. Aarav will be leaving at 12 noon on Friday for a doctor's appointment.", attachments: [], createdAt: iso(-5, 8, 10) },
    { id: "msg-2", sender: "ops", senderName: OFFICE, text: "Noted, thank you. Please sign the gate pass at the reception when you collect him.", attachments: [], createdAt: iso(-5, 9, 2) },
  ]);
const CHILD_LEAVE = {};

function childSummary(childId) {
  return {
    student: { id: childId, name: USER.name, avatarUrl: USER.avatarUrl || MEDIA.avatar(8), managed: false, lastLoginAt: iso(0, 7, 40), classGroup: "8", section: USER.academic.section },
    streak: { current: 9, best: 21 },
    points: 2340,
    counts: { lessons: 86, tests: 14, classes: 23 },
    recentResults: [
      { id: "rr-1", test: "Mathematics — Chapter 6 practice test", percent: 82 },
      { id: "rr-2", test: "English Grammar Quiz 3", percent: 85 },
      { id: "rr-3", test: "Science — Light and Sound", percent: 64 },
    ],
  };
}

function childActivity() {
  const att = classAttendance();
  const activityDays = [];
  for (let i = 29; i >= 0; i -= 1) activityDays.push({ day: ymd(-i), points: (i * 37 + 11) % 9 === 0 ? 0 : 20 + ((i * 53) % 90) });
  return {
    schoolAttendance: {
      present: att.present,
      absent: att.absent,
      leave: att.leave,
      recent: REGISTER.slice(0, 7).map((r) => ({ date: r.date, status: r.status === "late" ? "present" : r.status, checkInTime: r.checkInTime || null })),
    },
    logins: {
      lastLoginAt: iso(0, 7, 40),
      loginCount: 148,
      devices: [
        { device: "Chrome on Windows", lastSeenAt: iso(0, 7, 40), active: true },
        { device: "Nityam app on Android", lastSeenAt: iso(-1, 20, 15), active: true },
      ],
    },
    activityDays,
    lessons: [
      { id: "ls-1", type: "video", title: "Squares and square roots — part 2", course: S.math.title, watchedPct: 100, completed: true, lastWatchedAt: iso(-1, 18, 0) },
      { id: "ls-2", type: "video", title: "Coal and Petroleum — refining", course: S.sci.title, watchedPct: 62, completed: false, lastWatchedAt: iso(-2, 19, 30) },
      { id: "ls-3", type: "pdf", title: "Reported speech — worksheet", course: S.eng.title, watchedPct: null, completed: false, lastWatchedAt: iso(-3, 17, 10) },
    ],
    tests: [
      { id: "ta-1", title: "Mathematics — Chapter 6 practice test", attemptNo: 1, submittedAt: iso(-2, 18, 40), score: 41, maxScore: 50, percent: 82, passed: true },
      { id: "ta-2", title: "English Grammar Quiz 3", attemptNo: 1, submittedAt: iso(-6, 17, 0), score: 17, maxScore: 20, percent: 85, passed: true },
      { id: "ta-3", title: "Science — Light and Sound", attemptNo: 2, submittedAt: iso(-9, 19, 5), score: 32, maxScore: 50, percent: 64, passed: true },
    ],
  };
}

function childBatch(courseId) {
  const s = subjectById(courseId) || S.math;
  return {
    course: { id: s.id, name: s.title, progressPercent: 58 },
    schoolPosts: POST_SEED.filter((p) => p.s === s.key).map(postOf),
    announcements: [{ id: `an-${s.key}`, title: `${s.subject}: revision plan for Unit Test 3`, body: "We will revise one chapter a day in the week after the vacation.", pinned: true, createdAt: iso(-2, 12, 0) }],
    timetable: WEEK.flat().filter((p) => p.course?.id === s.id).map((p) => ({ id: p.id, weekday: p.weekday, subject: p.subject, startTime: p.startTime, durationMin: p.durationMin, facultyName: p.facultyName })),
    upcomingClasses: [{ id: `uc-${s.key}`, title: `${s.subject} — doubt session`, startsAt: iso(1, 17, 0) }],
    folders: [{ id: "f-1", name: "Chapter 1" }, { id: "f-2", name: "Chapter 2" }],
    items: [
      { id: "it-1", folder: "f-1", type: "video", title: "Introduction", childCompleted: true, childWatchedPct: 100 },
      { id: "it-2", folder: "f-1", type: "pdf", title: "Chapter notes", pdfUrl: MEDIA.pdf, childCompleted: false, childWatchedPct: 0 },
      { id: "it-3", folder: "f-2", type: "video", title: "Worked examples", childCompleted: false, childWatchedPct: 45 },
    ],
  };
}

/* =====================================================================================
 * SEARCH
 * ===================================================================================== */

const CHAPTERS = {
  math: ["Rational Numbers", "Linear Equations in One Variable", "Understanding Quadrilaterals", "Practical Geometry", "Data Handling", "Squares and Square Roots", "Cubes and Cube Roots", "Mensuration"],
  sci: ["Crop Production and Management", "Microorganisms", "Synthetic Fibres and Plastics", "Materials: Metals and Non-Metals", "Coal and Petroleum", "Force and Pressure", "Sound", "Light"],
  eng: ["The Best Christmas Present in the World", "The Tsunami", "Glimpses of the Past", "Bepin Choudhury's Lapse of Memory", "The Daffodils"],
  hin: ["ध्वनि", "लाख की चूड़ियाँ", "बस की यात्रा", "कबीर की साखियाँ"],
  sst: ["Resources", "Land, Soil, Water", "Agriculture", "The Indian Constitution", "From Trade to Territory"],
  comp: ["Introduction to HTML", "Spreadsheets", "Networking basics", "Scratch programming"],
};

function searchIndex() {
  const lessons = [];
  for (const s of SUBJECTS) {
    (CHAPTERS[s.key] || []).forEach((ch, i) => {
      lessons.push({ id: `chapter:${s.id}:${i + 1}`, title: `Chapter ${i + 1} — ${ch}`, sub: s.subject, href: `/courses/${s.id}` });
      lessons.push({ id: `lesson:${s.id}:${i + 1}`, title: `${ch} — video lesson`, sub: `${s.subject} · Chapter ${i + 1}`, href: `/courses/${s.id}` });
    });
  }
  const notices = noticeRows().map((n) => ({ id: n.id, title: n.title, sub: `${n.from}`, href: `/notices?id=${n.id}` }));
  const files = POST_SEED.map(postOf).map((p) => ({ id: p.id, title: p.title, sub: [p.subject || "School", p.kind === "note" ? "Notes" : p.kind === "datesheet" ? "Date sheet" : "Homework"].join(" · "), href: p.kind === "note" ? "/homework?kind=note" : p.kind === "datesheet" ? "/exams" : "/homework" }))
    .concat(SAMPLE_SEED.map((p) => ({ id: p.id, title: p.title, sub: "Sample paper", href: "/sample-papers" })));
  const policies = POLICIES.map((p) => ({ id: p.id, title: p.title, sub: p.summary, href: `/policies?id=${p.id}` }));
  const results = [
    { id: "res-hy", title: "Half-yearly Examination — report card", sub: "Released", href: "/results" },
    { id: "res-ut2", title: "Unit Test 2 — report card", sub: "Released", href: "/results" },
  ];
  const notes = [
    { id: "nt-1", title: "Square roots by prime factorisation — my notes", sub: "Mathematics", href: "/notes" },
    { id: "nt-2", title: "Petroleum products and their uses", sub: "Science", href: "/notes" },
  ];
  const todos = [
    { id: "td-1", title: "Revise reported speech rules", sub: "My to-do", href: "/todos" },
    { id: "td-2", title: "Buy chart paper for Science exhibition", sub: "My to-do", href: "/todos" },
  ];
  return [
    ["lessons", "Lessons", lessons], ["notes", "My notes", notes], ["notices", "Notices", notices], ["results", "Results", results],
    ["files", "Files", files], ["todos", "To-dos", todos], ["policies", "Policies", policies],
  ];
}

function search(q) {
  const words = String(q || "").toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return { q: "", groups: [] };
  const hit = (it) => words.every((w) => `${it.title} ${it.sub}`.toLowerCase().includes(w));
  const groups = searchIndex()
    .map(([type, label, items]) => ({ type, label, items: items.filter(hit).slice(0, 5) }))
    .filter((g) => g.items.length);
  return { q, groups };
}

/* =====================================================================================
 * UPCOMING
 * ===================================================================================== */

function upcoming() {
  const liveAt = (d, h, m) => iso(d, h, m);
  return {
    liveClasses: [
      { id: "up-lc-1", title: "Doubt session — Squares and square roots", state: "live", startsAt: new Date(Date.now() - 10 * 60000).toISOString(), durationMin: 45, provider: "meet", joinUrl: "https://meet.google.com/", course: { id: S.math.id, name: S.math.title } },
      { id: "up-lc-2", title: "Force and pressure — revision", state: "scheduled", startsAt: liveAt(1, 17, 0), durationMin: 60, provider: "zoom", joinUrl: "https://zoom.us/", course: { id: S.sci.id, name: S.sci.title } },
      { id: "up-lc-3", title: "Reported speech practice", state: "scheduled", startsAt: liveAt(2, 16, 30), durationMin: 40, provider: "meet", joinUrl: "https://meet.google.com/", course: { id: S.eng.id, name: S.eng.title } },
    ],
    tests: [
      { id: "test-1", title: "Chapter 4 — Practical Geometry", state: "open", questionCount: 20, durationMin: 30, courseName: S.math.title, standalone: false },
      { id: "test-2", title: "Science weekly quiz — Sound", state: "scheduled", availableFrom: liveAt(2, 9, 0), questionCount: 15, durationMin: 20, courseName: S.sci.title, standalone: false },
    ],
    nextUp: [
      { course: { id: S.math.id, name: S.math.title, thumbnailUrl: MEDIA.img("math8", 160, 160) }, item: { id: "ni-1", type: "video", title: "Cubes and cube roots — introduction" } },
      { course: { id: S.sci.id, name: S.sci.title, thumbnailUrl: MEDIA.img("sci8", 160, 160) }, item: { id: "ni-2", type: "pdf", title: "Coal and Petroleum — worksheet" } },
      { course: { id: S.eng.id, name: S.eng.title, thumbnailUrl: MEDIA.img("eng8", 160, 160) }, item: { id: "ni-3", type: "note", title: "The Tsunami — summary" } },
    ],
    unlockingSoon: [
      { course: { id: S.math.id, name: S.math.title }, section: "Chapter 8 — Mensuration", at: iso(3, 8, 0) },
      { course: { id: S.sst.id, name: S.sst.title }, section: "From Trade to Territory", at: iso(6, 8, 0) },
    ],
  };
}

/* =====================================================================================
 * ROUTES
 * ===================================================================================== */

const notFound = (what) => raw({ status: 404, body: { success: false, message: `${what} not found` } });

module.exports = [
  /* ---- timetable ---- */
  {
    method: "GET",
    path: "/learner/timetable/today",
    handler: () => {
      const now = istNow();
      return { date: ymd(0), weekday: now.getUTCDay(), classGroup: "8", section: USER.academic.section, periods: todayPeriods() };
    },
  },
  {
    method: "GET",
    path: "/learner/timetable/week",
    handler: () => ({ classGroup: "8", section: USER.academic.section, week: WEEK }),
  },

  /* ---- attendance ---- */
  { method: "GET", path: "/users/me/class-attendance", handler: () => classAttendance() },
  {
    method: "GET",
    path: "/users/me/attendance",
    handler: ({ query }) => {
      const rows = [
        { course: S.math.id, totalHeld: 8, attended: 7 },
        { course: S.sci.id, totalHeld: 6, attended: 5 },
        { course: S.eng.id, totalHeld: 4, attended: 4 },
      ].map((r) => ({ ...r, missed: r.totalHeld - r.attended, percent: Math.round((r.attended / r.totalHeld) * 100), classes: [] }));
      return { courses: query.course ? rows.filter((r) => r.course === query.course) : rows };
    },
  },

  /* ---- leave ---- */
  { method: "GET", path: "/users/me/leave", handler: () => leaveList(LEAVE) },
  {
    method: "POST",
    path: "/users/me/leave",
    handler: ({ body }) => {
      const r = newLeave(body, "student", USER.name);
      if (r[Symbol.for("mock.raw")]) return r;
      LEAVE.unshift(r);
      return raw({ status: 201, body: { success: true, message: "Sent to the school office for approval.", data: { request: { ...r, days: daysOf(r) } } } });
    },
  },
  {
    method: "GET",
    path: "/users/me/leave/:id",
    handler: ({ params }) => {
      const r = LEAVE.find((x) => x.id === params.id);
      return r ? { request: { ...r, days: daysOf(r) } } : notFound("Leave request");
    },
  },
  {
    method: "DELETE",
    path: "/users/me/leave/:id",
    handler: ({ params }) => {
      const r = LEAVE.find((x) => x.id === params.id);
      if (!r) return notFound("Leave request");
      if (r.status !== "pending") return raw({ status: 400, body: { success: false, message: "Only a pending request can be withdrawn." } });
      r.status = "cancelled";
      return { request: { ...r, days: daysOf(r) } };
    },
  },

  /* ---- notices, posts, gamification ---- */
  { method: "GET", path: "/users/me/notices", handler: () => ({ notices: noticeRows(), holidays: upcomingHolidays() }) },
  { method: "GET", path: "/users/me/school-posts", handler: ({ query }) => schoolPosts(query) },
  {
    method: "GET",
    path: "/users/me/gamification",
    handler: () => ({ streak: { current: 9, best: 21, lastActiveDate: ymd(0) }, points: 2340, level: 7, badges: 6 }),
  },

  /* ---- policies ---- */
  {
    method: "GET",
    path: "/users/me/policies",
    handler: () => {
      const policies = POLICIES.map(policyRow);
      return { policies, needsAck: policies.filter((p) => p.needsAck).length };
    },
  },
  {
    method: "GET",
    path: "/users/me/policies/:id",
    handler: ({ params }) => {
      const p = POLICIES.find((x) => x.id === params.id);
      return p ? { policy: policyFull(p) } : notFound("Policy");
    },
  },
  {
    method: "POST",
    path: "/users/me/policies/:id/ack",
    handler: ({ params }) => {
      const p = POLICIES.find((x) => x.id === params.id);
      if (!p) return notFound("Policy");
      p.myAck = { version: p.version, at: new Date().toISOString() };
      const row = policyRow(p);
      return { myAck: row.myAck, ackState: row.ackState, needsAck: row.needsAck };
    },
  },

  /* ---- notifications ---- */
  {
    method: "GET",
    path: "/notifications",
    handler: ({ query }) => {
      const unread = query.unread === "true" || query.unread === "1";
      const list = unread ? NOTIFS.filter((n) => !n.read) : NOTIFS;
      const { items, meta } = paginate(list, query);
      return raw({ status: 200, body: { success: true, message: "OK", data: items, meta: { ...meta, unreadCount: unreadCount() } } });
    },
  },
  { method: "GET", path: "/notifications/unread-count", handler: () => ({ count: unreadCount() }) },
  {
    method: "PATCH",
    path: "/notifications/read-all",
    handler: () => {
      NOTIFS.forEach((n) => { n.read = true; });
      return { count: 0 };
    },
  },
  {
    method: "PATCH",
    path: "/notifications/:id/read",
    handler: ({ params }) => {
      const n = NOTIFS.find((x) => x.id === params.id);
      if (!n) return notFound("Notification");
      n.read = true;
      return { id: n.id, read: true, unreadCount: unreadCount() };
    },
  },

  /* ---- search, upcoming, diary, family ---- */
  { method: "GET", path: "/users/me/search", handler: ({ query }) => search(query.q) },
  { method: "GET", path: "/users/me/upcoming", handler: () => upcoming() },
  {
    method: "GET",
    path: "/users/me/updates",
    handler: ({ query }) => DIARY.slice(0, Math.max(1, Number(query.limit) || 50)),
  },
  { method: "GET", path: "/users/me/family", handler: () => ({ parents: PARENTS }) },
  {
    method: "POST",
    path: "/users/me/guardians",
    handler: ({ body }) => {
      const mobile = String(body.mobile || "").replace(/\D/g, "").slice(-10);
      if (mobile.length !== 10) return raw({ status: 400, body: { success: false, message: "Enter a 10-digit mobile number." } });
      const existing = PARENTS.find((p) => p.mobile === mobile);
      if (existing) return { parent: existing };
      const p = { id: newId("par"), name: "", relation: body.relation || "guardian", mobile, status: "pending" };
      PARENTS.push(p);
      return { parent: p };
    },
  },

  /* ---- children (parent view). The pupil has none; the detail routes answer for any id. ---- */
  { method: "GET", path: "/users/me/children", handler: () => ({ children: [], pending: [] }) },
  { method: "POST", path: "/users/me/children/:childId/decline", handler: () => null },
  { method: "GET", path: "/users/me/children/:childId/summary", handler: ({ params }) => childSummary(params.childId) },
  { method: "GET", path: "/users/me/children/:childId/updates", handler: () => DIARY },
  { method: "GET", path: "/users/me/children/:childId/activity", handler: () => childActivity() },
  {
    method: "GET",
    path: "/users/me/children/:childId/batches",
    handler: () => SUBJECTS.map((s) => ({ id: s.id, name: s.title, subject: s.subject })),
  },
  { method: "GET", path: "/users/me/children/:childId/batches/:batchId", handler: ({ params }) => childBatch(params.batchId) },
  { method: "GET", path: "/users/me/children/:childId/messages", handler: ({ params }) => childMessages(params.childId) },
  {
    method: "POST",
    path: "/users/me/children/:childId/messages",
    handler: ({ params, body }) => {
      const m = { id: newId("msg"), sender: "parent", senderName: "Rakesh Sharma", text: String(body.text || ""), attachments: body.attachments || [], createdAt: new Date().toISOString() };
      childMessages(params.childId).push(m);
      return { message: m };
    },
  },
  {
    method: "GET",
    path: "/users/me/children/:childId/leave",
    handler: ({ params }) => leaveList(CHILD_LEAVE[params.childId] || []),
  },
  {
    method: "POST",
    path: "/users/me/children/:childId/leave",
    handler: ({ params, body }) => {
      const r = newLeave(body, "parent", "Rakesh Sharma");
      if (r[Symbol.for("mock.raw")]) return r;
      (CHILD_LEAVE[params.childId] ||= []).unshift(r);
      return raw({ status: 201, body: { success: true, message: "Sent to the school office for approval.", data: { request: { ...r, days: daysOf(r) } } } });
    },
  },
];
