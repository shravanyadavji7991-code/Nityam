/*
 * Shared helpers and seed data for the mock API. Every route file uses these so ids and dates
 * agree across pages (the same subjects show on Today, Homework, Subjects, Results...).
 * Dates are always relative to "now", so the mock never goes stale.
 */

const DAY = 24 * 60 * 60 * 1000;

/** ISO timestamp `days` from now (negative = past), optionally at a given hour:minute (local). */
function iso(days = 0, hour, minute = 0) {
  const d = new Date(Date.now() + days * DAY);
  if (hour !== undefined) d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

/** "YYYY-MM-DD" (local) `days` from today. */
function ymd(days = 0) {
  const d = new Date(Date.now() + days * DAY);
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Simple id generator for things created at runtime (POST). */
let seq = 1000;
const newId = (prefix = "id") => `${prefix}-${++seq}`;

/** Free sample media so images/videos render. */
const MEDIA = {
  video: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8",
  mp4: "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
  pdf: "https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf",
  img: (seed, w = 640, h = 360) => `https://picsum.photos/seed/${seed}/${w}/${h}`,
  avatar: (n) => `https://i.pravatar.cc/150?img=${n}`,
};

/** The pupil everyone sees. */
const USER = {
  id: "stu-1",
  _id: "stu-1",
  firstName: "Aarav",
  lastName: "Sharma",
  name: "Aarav Sharma",
  email: "",
  emailVerified: false,
  mobile: "9876543210",
  countryCode: "+91",
  mobileVerified: true,
  onboardingCompleted: true,
  hasPassword: true,
  avatarUrl: "",
  role: "student",
  roles: ["student"],
  gender: "male",
  dob: "2012-05-14",
  state: "Madhya Pradesh",
  city: "Indore",
  goal: { label: "Class 8" },
  academic: {
    scholarNo: "SCH1024",
    rollNo: "17",
    classGroup: "8",
    section: "A",
    batch: "Class 8 - A",
    session: "2026-27",
    mustChangePassword: false,
  },
  createdAt: iso(-200),
};

/*
 * The pupil's subjects. In this LMS each subject of the class is a "course" (batch) the pupil is
 * enrolled in. Use these ids everywhere a course/subject id is needed.
 */
const TEACHERS = {
  math: { id: "t-1", name: "Mrs. Neha Verma", firstName: "Neha", lastName: "Verma", avatarUrl: MEDIA.avatar(47) },
  sci: { id: "t-2", name: "Mr. Rajesh Gupta", firstName: "Rajesh", lastName: "Gupta", avatarUrl: MEDIA.avatar(12) },
  eng: { id: "t-3", name: "Ms. Priya Nair", firstName: "Priya", lastName: "Nair", avatarUrl: MEDIA.avatar(45) },
  hin: { id: "t-4", name: "Mr. Suresh Tiwari", firstName: "Suresh", lastName: "Tiwari", avatarUrl: MEDIA.avatar(15) },
  sst: { id: "t-5", name: "Mrs. Kavita Joshi", firstName: "Kavita", lastName: "Joshi", avatarUrl: MEDIA.avatar(44) },
  comp: { id: "t-6", name: "Mr. Amit Patel", firstName: "Amit", lastName: "Patel", avatarUrl: MEDIA.avatar(13) },
};

const SUBJECTS = [
  { id: "c-math", key: "math", subject: "Mathematics", title: "Mathematics — Class 8", color: "periwinkle", teacher: TEACHERS.math },
  { id: "c-sci", key: "sci", subject: "Science", title: "Science — Class 8", color: "mint", teacher: TEACHERS.sci },
  { id: "c-eng", key: "eng", subject: "English", title: "English — Class 8", color: "amber", teacher: TEACHERS.eng },
  { id: "c-hin", key: "hin", subject: "Hindi", title: "Hindi — Class 8", color: "coral", teacher: TEACHERS.hin },
  { id: "c-sst", key: "sst", subject: "Social Science", title: "Social Science — Class 8", color: "steel", teacher: TEACHERS.sst },
  { id: "c-comp", key: "comp", subject: "Computer", title: "Computer — Class 8", color: "sage", teacher: TEACHERS.comp },
];
const subjectById = (id) => SUBJECTS.find((s) => s.id === id);

/** Page a list the way list endpoints do: { items, meta } helpers for routes that paginate. */
function paginate(list, query = {}) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.max(1, Number(query.limit) || 20);
  const items = list.slice((page - 1) * limit, page * limit);
  return { items, meta: { page, limit, total: list.length, totalPages: Math.ceil(list.length / limit) || 1, hasMore: page * limit < list.length } };
}

/** Return raw({ status, body, headers }) from a handler to skip the { success, data } envelope. */
const RAW = Symbol.for("mock.raw");
const raw = ({ status = 200, body, headers = {} }) => ({ [RAW]: true, status, body, headers });

module.exports = { RAW, raw, DAY, iso, ymd, newId, MEDIA, USER, TEACHERS, SUBJECTS, subjectById, paginate };
