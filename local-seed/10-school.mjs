/*
 * SCHOOL: the Today page and the School section for Aarav (8-A).
 *   - weekly timetable Mon–Sat on the school's default bell (8 periods weekdays, 5 on Saturday)
 *     + one substitution today
 *   - school calendar: past holidays (Dussehra, Diwali break, Guru Nanak Jayanti) and upcoming ones
 *     (PTM half day, Christmas, winter vacation, Republic Day), plus Sports Day / PTM events
 *   - ~2 months of the daily class register for Aarav and his classmates (absences, late, approved leave)
 *   - leave requests (one approved, one pending)
 *   - circulars: Notice + NoticeRecipient (parent inbox) + notice.direct / notice.parent notifications,
 *     and other in-app notifications for Aarav
 *   - conduct policies (one awaiting acknowledgement), course announcements, diary remarks
 *
 * Owns (and wipes) only: TimetableSlot, Substitution, Holiday, Event, EventOccurrence, ClassAttendance,
 * LeaveRequest, Notification, Notice, NoticeRecipient, SchoolPolicy, PolicyAck, Announcement, StudentUpdate.
 */
import mongoose from 'mongoose';
import { connect, at, ymd, loadIds, wipe, isMain, MEDIA } from './_db.mjs';
import { User } from '../nityam-backend/src/models/User.js';
import { Admin } from '../nityam-backend/src/models/Admin.js';
import { TimetableSlot } from '../nityam-backend/src/models/TimetableSlot.js';
import { Substitution } from '../nityam-backend/src/models/Substitution.js';
import { Holiday } from '../nityam-backend/src/models/Holiday.js';
import { Event } from '../nityam-backend/src/models/Event.js';
import { EventOccurrence } from '../nityam-backend/src/models/EventOccurrence.js';
import { ClassAttendance } from '../nityam-backend/src/models/ClassAttendance.js';
import { LeaveRequest } from '../nityam-backend/src/models/LeaveRequest.js';
import { Notification } from '../nityam-backend/src/models/Notification.js';
import { Notice } from '../nityam-backend/src/models/Notice.js';
import { NoticeRecipient } from '../nityam-backend/src/models/NoticeRecipient.js';
import { SchoolPolicy } from '../nityam-backend/src/models/SchoolPolicy.js';
import { PolicyAck } from '../nityam-backend/src/models/PolicyAck.js';
import { Announcement } from '../nityam-backend/src/models/Announcement.js';
import { StudentUpdate } from '../nityam-backend/src/models/StudentUpdate.js';
import { PERIODS } from '../nityam-backend/src/utils/periodSchedule.js';

const OWN = [TimetableSlot, Substitution, Holiday, Event, EventOccurrence, ClassAttendance, LeaveRequest,
  Notification, Notice, NoticeRecipient, SchoolPolicy, PolicyAck, Announcement, StudentUpdate];

/* Weekday (0=Sun) of a YYYY-MM-DD string. */
const dow = (s) => new Date(`${s}T00:00:00Z`).getUTCDay();
const minutes = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };

/* Set createdAt/updatedAt on rows written "now" — timestamps would otherwise all read today. */
async function backdate(Model, id, when) {
  await Model.collection.updateOne({ _id: id }, { $set: { createdAt: when, updatedAt: when } });
}

export async function run() {
  await connect();
  await wipe(...OWN);
  const ids = loadIds();
  const oid = (v) => new mongoose.Types.ObjectId(String(v));
  const T = Object.fromEntries(Object.entries(ids.teachers).map(([k, v]) => [k, oid(v)]));
  const C = Object.fromEntries(Object.entries(ids.courses).map(([k, v]) => [k, oid(v)]));
  const S = Object.fromEntries(Object.entries(ids.subjects).map(([k, v]) => [k, oid(v)]));
  const principal = await Admin.findById(ids.principal).select('name');
  const teachers = Object.fromEntries(await Promise.all(Object.entries(T).map(async ([k, id]) => [k, await Admin.findById(id).select('name honorific')])));
  const tName = (k) => `${teachers[k].honorific ? `${teachers[k].honorific} ` : ''}${teachers[k].name}`;
  const aarav = await User.findById(ids.student);
  const classmates = await User.find({ _id: { $in: ids.classmates } });
  const pupils = [aarav, ...classmates];
  const parentId = oid(ids.parent);
  const NAMES = { math: 'Mathematics', sci: 'Science', eng: 'English', hin: 'Hindi', sst: 'Social Science', comp: 'Computer' };

  /* ---------------- Timetable (8-A) ---------------- */
  const WEEK = {
    1: ['math', 'eng', 'sci', 'hin', 'sst', 'math', 'comp', 'eng'],
    2: ['sci', 'math', 'eng', 'sst', 'hin', 'sci', 'math', 'comp'],
    3: ['eng', 'hin', 'math', 'sci', 'sst', 'comp', 'eng', 'math'],
    4: ['math', 'sci', 'sst', 'eng', 'hin', 'math', 'sci', 'sst'],
    5: ['hin', 'eng', 'math', 'sst', 'sci', 'comp', 'hin', 'eng'],
    6: ['sst', 'math', 'sci', 'eng', 'comp'],
  };
  const lessons = PERIODS.filter((p) => /^p[1-8]$/.test(p.key));
  const roomFor = (k, wd, i) => (k === 'comp' ? 'Computer Lab' : k === 'sci' && (wd === 2 || wd === 4) && i >= 5 ? 'Science Lab 1' : 'Room 204');
  const slotRows = [];
  for (const [wd, subjects] of Object.entries(WEEK)) {
    subjects.forEach((k, i) => {
      const p = lessons[i];
      slotRows.push({
        course: C[k], subjectRef: S[k], classGroup: '8', section: 'A', weekday: Number(wd),
        startTime: p.start, durationMin: minutes(p.end) - minutes(p.start), period: p.key,
        subject: NAMES[k], faculty: T[k], room: roomFor(k, Number(wd), i),
      });
    });
  }
  const slots = await TimetableSlot.insertMany(slotRows);

  /* Today's Hindi period is covered by the SST teacher (Mr Tiwari is at a CBSE workshop). */
  const todayWd = dow(ymd(0));
  const hindiToday = slots.find((s) => s.weekday === todayWd && s.subject === 'Hindi');
  let subs = 0;
  if (hindiToday) {
    await Substitution.create({
      slot: hindiToday._id, date: ymd(0), classGroup: '8', section: 'A', period: hindiToday.period, subject: 'Hindi',
      originalTeacher: T.hin, originalTeacherName: teachers.hin.name, coverTeacher: T.sst, coverTeacherName: teachers.sst.name,
      reason: 'Attending CBSE capacity-building workshop', createdByAdmin: principal._id, notifiedAt: at(0, 7, 30),
    });
    subs = 1;
  }

  /* ---------------- Calendar ---------------- */
  const holidayRows = [
    { date: ymd(-55), name: 'Dussehra', kind: 'holiday' },
    ...[-37, -36, -35, -34, -33].map((d) => ({ date: ymd(d), name: 'Diwali Break', kind: 'vacation', note: 'School reopens after Bhai Dooj.' })),
    { date: ymd(-20), name: 'Guru Nanak Jayanti', kind: 'holiday' },
    { date: ymd(5), name: 'Parent-Teacher Meeting (half day)', kind: 'half_day', cutoffPeriod: 'p3', note: 'Classes end after period 3; PTM 10:30 am – 1:00 pm.' },
    { date: ymd(10), name: 'Annual Sports Day', kind: 'event', note: 'School open — sports events all morning.' },
    { date: ymd(11), name: 'Christmas', kind: 'holiday' },
    ...[14, 15, 16, 17, 18, 19].map((d) => ({ date: ymd(d), name: 'Winter Vacation', kind: 'vacation', note: 'School reopens on Monday after the break.' })),
    { date: ymd(43), name: 'Republic Day', kind: 'holiday', note: 'Flag hoisting at 8:00 am — attendance optional.' },
  ].map((h) => ({ classGroups: [], createdByAdmin: principal._id, ...h }));
  const holidays = await Holiday.insertMany(holidayRows);
  const closed = new Set(holidays.filter((h) => !['event', 'half_day', 'exam'].includes(h.kind)).map((h) => h.date));

  const ptm = await Event.create({
    title: 'Parent-Teacher Meeting — Half-Yearly', description: 'Discuss half-yearly results with class and subject teachers. Parents of Class 8 meet in their section rooms.',
    kind: 'other', venue: 'Section classrooms', classGroups: [], startDate: ymd(5), startTime: '10:30', endTime: '13:00',
    leaders: [T.math], leaderNames: [teachers.math.name], createdBy: principal._id,
  });
  const sports = await Event.create({
    title: 'Annual Sports Day', description: 'Track events, relay races and house march-past. Chief guest: District Sports Officer.',
    kind: 'sports', venue: 'School ground', classGroups: [], startDate: ymd(10), startTime: '08:00', endTime: '13:00',
    leaders: [T.sci], leaderNames: [teachers.sci.name], budget: { expected: 45000, note: 'Medals, tent, sound system' }, createdBy: principal._id,
  });
  await EventOccurrence.insertMany([
    { event: ptm._id, date: ymd(5), startTime: '10:30', endTime: '13:00', holiday: holidays.find((h) => h.date === ymd(5))._id },
    { event: sports._id, date: ymd(10), startTime: '08:00', endTime: '13:00', holiday: holidays.find((h) => h.date === ymd(10))._id },
  ]);

  /* ---------------- Leave ---------------- */
  // School days (Mon–Sat, not closed) from 60 days ago up to today.
  const schoolDays = [];
  for (let d = -60; d <= 0; d++) { const s = ymd(d); if (dow(s) !== 0 && !closed.has(s)) schoolDays.push(s); }
  // Two consecutive school days ~3 weeks ago (Tue+Wed etc.), for the approved medical leave.
  let li = schoolDays.findIndex((s) => s >= ymd(-24));
  while (dow(schoolDays[li]) === 6 || dow(schoolDays[li]) === 0) li++;
  const leaveDays = [schoolDays[li], schoolDays[li + 1]];
  const studentName = 'Aarav Sharma';
  const approved = await LeaveRequest.create({
    student: aarav._id, classGroup: '8', section: 'A', studentName, scholarNo: 'SCH1024',
    fromDate: leaveDays[0], toDate: leaveDays[1], title: 'Viral fever', kind: 'medical',
    reason: 'Aarav has viral fever (101°F) and the doctor has advised two days of rest. Prescription attached.',
    attachments: [{ url: MEDIA.pdf, name: 'prescription.pdf', type: 'application/pdf' }],
    appliedByType: 'parent', appliedBy: parentId, appliedByName: 'Rakesh Sharma',
    status: 'approved', decidedBy: T.math, decidedByName: teachers.math.name, decidedAt: at(-25, 9, 10),
    decisionNote: 'Get well soon, Aarav. Please collect the class notes from Diya.', correctedDays: 2,
  });
  await backdate(LeaveRequest, approved._id, at(-26, 20, 15));
  // Pending: the next two school days after tomorrow-ish (skip Sundays/closures).
  const future = [];
  for (let d = 2; future.length < 2 && d < 20; d++) { const s = ymd(d); if (dow(s) !== 0 && !closed.has(s) && s !== ymd(5)) future.push(s); }
  const pending = await LeaveRequest.create({
    student: aarav._id, classGroup: '8', section: 'A', studentName, scholarNo: 'SCH1024',
    fromDate: future[0], toDate: future[1], title: "Cousin's wedding in Jaipur", kind: 'family',
    reason: 'We are travelling to Jaipur for my cousin\'s wedding. I will complete the missed classwork on my return.',
    appliedByType: 'student', appliedBy: aarav._id, appliedByName: studentName, status: 'pending',
  });
  await backdate(LeaveRequest, pending._id, at(-1, 19, 40));

  /* ---------------- Class register (daily, period=null) ---------------- */
  const special = {
    // Aarav: 2 absences (one explained), 3 late arrivals, 2 days approved leave.
    [String(aarav._id)]: {
      [schoolDays[6]]: ['absent', ''],
      [schoolDays[schoolDays.length - 9]]: ['absent', 'Mother called — stomach upset'],
      [schoolDays[12]]: ['late', 'Reached 8:45 — school bus breakdown'],
      [schoolDays[30]]: ['late', ''],
      [schoolDays[schoolDays.length - 4]]: ['late', 'Reached 8:40'],
    },
    [String(classmates[0]._id)]: { [schoolDays[9]]: ['absent', ''], [schoolDays[20]]: ['late', ''] },
    [String(classmates[1]._id)]: { [schoolDays[3]]: ['absent', 'Family function'], [schoolDays[25]]: ['absent', ''], [schoolDays[33]]: ['late', ''] },
    [String(classmates[2]._id)]: { [schoolDays[15]]: ['late', ''] },
  };
  const attRows = [];
  for (const p of pupils) {
    for (const date of schoolDays) {
      let status = 'present'; let note = ''; let leaveRequest = null;
      const sp = special[String(p._id)]?.[date];
      if (sp) [status, note] = sp;
      if (String(p._id) === String(aarav._id) && leaveDays.includes(date)) { status = 'leave'; note = 'Approved leave — viral fever'; leaveRequest = approved._id; }
      const [y, m, d] = date.split('-').map(Number);
      const markedAt = new Date(y, m - 1, d, 8, 35);
      attRows.push({
        student: p._id, classGroup: '8', section: 'A', date, period: null, status, note, leaveRequest,
        markedBy: T.math, markedAt, firstMarkedBy: T.math, firstMarkedAt: markedAt, source: 'manual',
      });
    }
  }
  await ClassAttendance.insertMany(attRows);

  /* ---------------- Circulars (notices) ---------------- */
  const NOTICES = [
    { title: 'Library books due before winter vacation', from: tName('eng'), aud: 'Class 8-A', ago: [0, 8, 15], read: false,
      message: 'All library books issued to Class 8-A must be returned by Saturday. Students with pending books will not be issued new ones after the break.' },
    { title: 'Winter vacation from 28 December', from: principal.name, aud: 'Whole school', ago: [-1, 14, 0], read: false,
      message: 'The school will remain closed for winter vacation from 28 December to 2 January. Classes resume on Monday, 4 January. Holiday homework will be shared on the portal.' },
    { title: 'Parent-Teacher Meeting on Saturday', from: tName('math'), aud: 'Class 8-A', ago: [-2, 16, 30], read: false,
      message: 'PTM for the half-yearly results is on Saturday from 10:30 am to 1:00 pm. Classes end after period 3 that day. Parents are requested to bring the report card folder.' },
    { title: 'Annual Sports Day — house practice schedule', from: tName('sci'), aud: 'Whole school', ago: [-3, 12, 10], read: false,
      message: 'House practice for the march-past and relay races runs in the last period every day this week. Wear sports uniform and white canvas shoes.' },
    { title: 'Bring geometry box for Maths practical', from: tName('math'), aud: 'Class 8-A', ago: [-4, 13, 5], read: true,
      message: 'Practical on constructing quadrilaterals on Thursday. Bring compass, protractor, sharp pencil and a 15 cm ruler.' },
    { title: 'Half-yearly answer sheets shown in class', from: principal.name, aud: 'Class 8', ago: [-6, 11, 0], read: true,
      message: 'Subject teachers will show the half-yearly answer sheets in class this week. Any re-check request must reach the class teacher within three days.' },
    { title: 'Science exhibition — entries open', from: tName('sci'), aud: 'Classes 6–8', ago: [-8, 15, 20], read: true,
      message: 'Teams of up to three can register a working model on the theme "Sustainable Living". Last date for entries is Friday.' },
    { title: 'Winter uniform from 1 December', from: principal.name, aud: 'Whole school', ago: [-15, 10, 0], read: true,
      message: 'Students must wear the full winter uniform — navy blazer, grey trousers/skirt and school tie — from 1 December. Plain navy sweaters are allowed under the blazer.' },
  ];
  let noticeCount = 0;
  for (const n of NOTICES) {
    const when = at(n.ago[0], n.ago[1], n.ago[2]);
    const isSection = n.aud === 'Class 8-A';
    const notice = await Notice.create({
      title: n.title, body: n.message, kind: 'notice', status: 'sent', sentAt: when,
      audience: isSection ? { type: 'section', sections: [{ classGroup: '8', section: 'A' }] } : n.aud === 'Whole school' ? { type: 'school' } : { type: 'class', classGroups: ['8'] },
      audienceLabel: n.aud, createdByName: n.from, createdBy: principal._id, sentBy: principal._id,
      counts: { targeted: 4, delivered: 4, read: n.read ? 3 : 1 },
    });
    const rec = await NoticeRecipient.create({ notice: notice._id, parent: parentId, pupils: [aarav._id], sentAt: when, push: { status: 'not_sent' }, readAt: n.read ? when : null });
    const meta = { message: n.message, from: n.from, audience: n.aud };
    const body = `${n.message.slice(0, 140)} — ${n.from}, ${n.aud}`;
    const forPupil = await Notification.create({ recipientType: 'user', recipient: aarav._id, type: 'notice.direct', title: `📢 ${n.title}`, body, link: '/notices', meta, read: n.read, readAt: n.read ? when : null });
    const forParent = await Notification.create({ recipientType: 'user', recipient: parentId, type: 'notice.parent', title: `📢 ${n.title}`, body, link: '/home', meta, read: n.read, readAt: n.read ? when : null });
    for (const [M, d] of [[Notice, notice], [NoticeRecipient, rec], [Notification, forPupil], [Notification, forParent]]) await backdate(M, d._id, when);
    noticeCount++;
  }

  /* ---------------- Other in-app notifications for Aarav ---------------- */
  const OTHER = [
    { type: 'announcement.posted', title: '📣 Mathematics: Chapter 9 test on Friday', body: 'A new notice was posted for your batch.', link: `/courses/${C.math}`, ago: [0, 9, 20], read: false },
    { type: 'holiday.declared', title: '🏖️ Winter Vacation', body: `School closed ${ymd(14)} to ${ymd(19)}.`, link: '/notices', ago: [-1, 14, 5], read: false },
    { type: 'leave.updated', title: 'Leave request received', body: `Your leave for ${future[0]} to ${future[1]} is with your class teacher for approval.`, link: '/attendance', ago: [-1, 19, 41], read: true },
    { type: 'announcement.posted', title: '📣 Science: Lab coats needed on Thursday', body: 'A new notice was posted for your batch.', link: `/courses/${C.sci}`, ago: [-3, 10, 0], read: true },
    { type: 'policy.updated', title: 'Student Code of Conduct updated', body: 'The school has published version 2. Please read it and acknowledge.', link: '/policies', ago: [-5, 9, 0], read: false },
    { type: 'leave.approved', title: 'Leave approved', body: `Your leave for ${leaveDays[0]} to ${leaveDays[1]} (Viral fever) was approved by ${teachers.math.name}.`, link: '/attendance', ago: [-25, 9, 10], read: true },
  ];
  for (const o of OTHER) {
    const when = at(o.ago[0], o.ago[1], o.ago[2]);
    const row = await Notification.create({ recipientType: 'user', recipient: aarav._id, type: o.type, title: o.title, body: o.body, link: o.link, meta: {}, read: o.read, readAt: o.read ? when : null });
    await backdate(Notification, row._id, when);
  }

  /* ---------------- Conduct policies ---------------- */
  const conduct = await SchoolPolicy.create({
    title: 'Student Code of Conduct', summary: 'How we expect every student to behave in class, on the bus and online.', category: 'Conduct',
    sections: [
      { heading: 'Respect', body: 'Treat classmates, teachers and staff with courtesy. Bullying, name-calling or exclusion of any kind is not tolerated.' },
      { heading: 'Punctuality', body: 'Be in the assembly line by 7:20 am. Three late arrivals in a month are reported to parents.' },
      { heading: 'Online behaviour', body: 'The same rules apply on the school portal and class groups. Do not share classmates\' photos or personal details without permission.' },
    ],
    previousSections: [
      { heading: 'Respect', body: 'Treat classmates, teachers and staff with courtesy.' },
      { heading: 'Punctuality', body: 'Be in the assembly line by 7:20 am. Three late arrivals in a month are reported to parents.' },
    ],
    version: 2, changeNote: 'Added an "Online behaviour" section and made the anti-bullying rule explicit.',
    history: [{ version: 1, changeNote: '', at: at(-120, 10), by: principal._id }, { version: 2, changeNote: 'Added an "Online behaviour" section and made the anti-bullying rule explicit.', at: at(-5, 9), by: principal._id }],
    audience: { classGroups: [] }, requiresAck: true, status: 'published', publishedAt: at(-5, 9), createdBy: principal._id, updatedBy: principal._id,
  });
  const phone = await SchoolPolicy.create({
    title: 'Mobile Phone & Device Policy', summary: 'When phones and smart watches may be brought to school, and what happens if they are used in class.', category: 'Safety',
    sections: [
      { heading: 'Phones in school', body: 'Phones must be switched off and deposited with the class teacher at assembly. They are returned at dispersal.' },
      { heading: 'Confiscation', body: 'A phone used during school hours is confiscated and returned only to a parent.' },
    ],
    version: 1, history: [{ version: 1, changeNote: '', at: at(-70, 10), by: principal._id }],
    audience: { classGroups: ['6', '7', '8'] }, requiresAck: true, status: 'published', publishedAt: at(-70, 10), createdBy: principal._id, updatedBy: principal._id,
  });
  const uniform = await SchoolPolicy.create({
    title: 'Uniform & Grooming Guidelines', summary: 'The summer and winter uniform, and grooming rules.', category: 'Uniform',
    sections: [
      { heading: 'Summer uniform', body: 'White shirt with school monogram, grey trousers/skirt, black shoes. Wednesday and Saturday: house T-shirt.' },
      { heading: 'Winter uniform', body: 'Navy blazer and school tie from 1 December to 28 February.' },
      { heading: 'Grooming', body: 'Hair neatly tied; nails trimmed; no jewellery except small studs.' },
    ],
    version: 1, history: [{ version: 1, changeNote: '', at: at(-100, 10), by: principal._id }],
    audience: { classGroups: [] }, requiresAck: false, status: 'published', publishedAt: at(-100, 10), createdBy: principal._id, updatedBy: principal._id,
  });
  await PolicyAck.create({ policy: phone._id, user: aarav._id, version: 1, at: at(-68, 18, 30) });
  // Conduct v1 was acknowledged; v2 asks again.
  await PolicyAck.create({ policy: conduct._id, user: aarav._id, version: 1, at: at(-110, 19, 0) });

  /* ---------------- Course announcements ---------------- */
  const ANN = [
    ['math', 'Chapter 9 test on Friday', 'Test on Algebraic Expressions and Identities in period 3 on Friday. 25 marks, 40 minutes.', true, 0],
    ['math', 'Practice worksheet uploaded', 'Worksheet 8.2 (Comparing Quantities) is in the Resources folder. Solve questions 1–12 in your notebook.', false, -6],
    ['sci', 'Lab coats needed on Thursday', 'We start the Combustion and Flame experiments this week. Lab coats are compulsory.', true, -3],
    ['eng', 'Reading: "The Best Christmas Present in the World"', 'Read the chapter before Wednesday\'s class and note five new words with meanings.', false, -2],
    ['sst', 'Project: Our Parliament', 'Groups of four will prepare a chart on how a bill becomes a law. Due after the winter break.', false, -9],
  ];
  for (const [k, title, body, pinned, d] of ANN) {
    const a = await Announcement.create({ course: C[k], title, body, pinned, createdBy: T[k], createdByName: teachers[k].name, readBy: d < -5 ? [aarav._id] : [] });
    await backdate(Announcement, a._id, at(d, 9, 20));
  }

  /* ---------------- Diary (StudentUpdate) ---------------- */
  const DIARY = [
    { date: ymd(-1), type: 'remark', course: C.eng, by: 'eng', note: 'Aarav recited the poem "The Ant and the Cricket" with excellent expression. Well done!' },
    { date: ymd(-4), type: 'remark', course: C.math, by: 'math', note: 'Homework on linear equations was incomplete. Please ensure it is finished by tomorrow.' },
    { date: ymd(-9), type: 'photo', course: C.sci, by: 'sci', note: 'Aarav\'s team presenting their water-filter model at the science activity.', attachments: [{ url: MEDIA.img('nityam-diary-sci', 800, 600), name: 'science-model.jpg', type: 'image/jpeg' }] },
    { date: ymd(-12), type: 'remark', course: C.comp, by: 'comp', note: 'Helped classmates debug their Scratch projects — a good team player.' },
  ];
  for (const r of DIARY) {
    const u = await StudentUpdate.create({ student: aarav._id, course: r.course, date: r.date, type: r.type, note: r.note, attachments: r.attachments || [], createdByAdmin: T[r.by], createdByName: teachers[r.by].name });
    const [y, m, d] = r.date.split('-').map(Number);
    await backdate(StudentUpdate, u._id, new Date(y, m - 1, d, 13, 50));
  }

  const counts = {
    slots: slots.length, substitutions: subs, holidays: holidays.length, events: 2, attendance: attRows.length,
    leave: 2, notices: noticeCount, notifications: await Notification.countDocuments(), policies: 3, acks: 2, announcements: ANN.length, diary: DIARY.length,
  };
  console.log('[school]', JSON.stringify(counts));
  return counts;
}

if (isMain(import.meta.url)) {
  run().then(() => mongoose.disconnect()).catch((e) => { console.error(e); process.exit(1); });
}
