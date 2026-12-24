/*
 * LEARN: chapters + lessons for the 6 class-8 subjects and the optional courses, Aarav's progress,
 * checkpoint answers, notes, doubts, bookmarks, live classes (+ attendance, feedback), AI library,
 * reviews and coupons. Re-runnable: wipes only the collections it owns, then re-inserts.
 *
 * Videos are plain link sources (MEDIA.mp4 is ~5 s long, so checkpoints sit at 1–4 s and progress is
 * recorded against a 5 s duration). MEDIA.hls is a raw .m3u8 link: the web player hands it to <video>,
 * which only Safari plays natively.
 */
import mongoose from 'mongoose';
import { connect, at, MEDIA, wipe, loadIds, isMain } from './_db.mjs';
import { Folder } from '../nityam-backend/src/models/Folder.js';
import { ContentItem } from '../nityam-backend/src/models/ContentItem.js';
import { Progress } from '../nityam-backend/src/models/Progress.js';
import { CheckpointAnswer } from '../nityam-backend/src/models/CheckpointAnswer.js';
import { PersonalNote } from '../nityam-backend/src/models/PersonalNote.js';
import { Doubt } from '../nityam-backend/src/models/Doubt.js';
import { Bookmark } from '../nityam-backend/src/models/Bookmark.js';
import { LiveClass } from '../nityam-backend/src/models/LiveClass.js';
import { AttendanceRecord } from '../nityam-backend/src/models/AttendanceRecord.js';
import { Feedback } from '../nityam-backend/src/models/Feedback.js';
import { AiExplainer } from '../nityam-backend/src/models/AiExplainer.js';
import { Review } from '../nityam-backend/src/models/Review.js';
import { Coupon } from '../nityam-backend/src/models/Coupon.js';
import { Campaign } from '../nityam-backend/src/models/Campaign.js';

const DUR = 5; // MEDIA.mp4 length in seconds

const notesHtml = (title, points) =>
  `<h3>${title}</h3><ul>${points.map((p) => `<li>${p}</li>`).join('')}</ul>`;

/*
 * Chapters per subject. Each lesson: [type, title, extra]. type v = mp4 video, h = HLS video,
 * p = PDF, n = notes page. extra may carry checkpoints / description / availableFrom.
 */
const CURRICULUM = {
  math: [
    ['Rational Numbers', [
      ['v', 'Introduction to Rational Numbers', { checkpoints: [
        { at: 1, question: 'Which of these is NOT a rational number?', options: ['3/4', '-2', '√2', '0'], answer: 2, explain: '√2 cannot be written as p/q with integers p, q (q ≠ 0).' },
        { at: 3, question: 'The additive inverse of -5/7 is…', options: ['5/7', '-7/5', '7/5', '-5/7'], answer: 0, explain: '-5/7 + 5/7 = 0, so the additive inverse is 5/7.' },
      ] }],
      ['v', 'Properties: Closure, Commutativity, Associativity'],
      ['p', 'Rational Numbers — Worksheet 1'],
      ['n', 'Key Points: Rational Numbers', { points: ['Every integer is a rational number.', 'Between any two rational numbers there are infinitely many rational numbers.', '0 is the additive identity, 1 is the multiplicative identity.'] }],
    ]],
    ['Linear Equations in One Variable', [
      ['v', 'Solving Equations with Variables on Both Sides', { checkpoints: [
        { at: 2, question: 'Solve: 2x + 3 = 11', options: ['x = 3', 'x = 4', 'x = 7', 'x = 5'], answer: 1, explain: '2x = 8, so x = 4.' },
        { at: 4, question: 'If 3x - 5 = x + 9, then x = ?', options: ['7', '2', '4', '14'], answer: 0, explain: '2x = 14, so x = 7.' },
      ] }],
      ['v', 'Word Problems on Linear Equations'],
      ['p', 'Exercise 2.2 — Solutions'],
    ]],
    ['Understanding Quadrilaterals', [
      ['v', 'Polygons and the Angle-Sum Property'],
      ['v', 'Kinds of Quadrilaterals'],
      ['p', 'Quadrilaterals — Summary Sheet'],
    ]],
    ['Squares and Square Roots', [
      ['v', 'Properties of Square Numbers'],
      ['v', 'Finding Square Roots by Prime Factorisation'],
      ['p', 'Square Roots — Practice Set', { availableFrom: at(3, 8) }],
    ]],
  ],
  sci: [
    ['Crop Production and Management', [
      ['v', 'Agricultural Practices'],
      ['p', 'Kharif and Rabi Crops — Chart'],
      ['n', 'Key Points: Crop Production', { points: ['Kharif crops are sown in June–July (paddy, maize).', 'Rabi crops are sown in October–November (wheat, gram).', 'Manure is organic; fertilisers are inorganic salts.'] }],
    ]],
    ['Microorganisms: Friend and Foe', [
      ['v', 'Types of Microorganisms', { checkpoints: [
        { at: 2, question: 'Which microorganism is used to make curd?', options: ['Yeast', 'Lactobacillus', 'Rhizobium', 'Plasmodium'], answer: 1, explain: 'Lactobacillus bacteria turn milk into curd.' },
      ] }],
      ['v', 'Harmful Microorganisms and Food Preservation'],
      ['p', 'Microorganisms — NCERT Exercise Answers'],
    ]],
    ['Coal and Petroleum', [
      ['v', 'Exhaustible and Inexhaustible Resources'],
      ['p', 'Products of Petroleum Refining'],
    ]],
    ['Combustion and Flame', [
      ['v', 'What is Combustion?'],
      ['v', 'Zones of a Candle Flame'],
    ]],
  ],
  eng: [
    ['The Best Christmas Present in the World', [
      ['v', 'Story Reading and Explanation'],
      ['p', 'Question Answers — Chapter 1'],
    ]],
    ['The Tsunami', [
      ['v', 'The Tsunami — Explained'],
      ['n', 'Vocabulary: The Tsunami', { points: ['Tsunami — a huge sea wave caused by an earthquake.', 'Trashing — moving violently.', 'Relief — help given to people in need.'] }],
    ]],
    ['Glimpses of the Past', [
      ['v', 'Glimpses of the Past — Summary'],
      ['p', 'Glimpses of the Past — Worksheet'],
      ['v', 'Grammar: Reported Speech'],
    ]],
  ],
  hin: [
    ['ध्वनि (Dhwani)', [
      ['v', 'Dhwani — Poem Explanation'],
      ['p', 'Dhwani — Prashn Uttar'],
    ]],
    ['लाख की चूड़ियाँ (Laakh ki Chudiyan)', [
      ['v', 'Laakh ki Chudiyan — Path Vyakhya'],
      ['n', 'Shabdarth: Laakh ki Chudiyan', { points: ['Laakh — a natural resin used for bangles.', 'Bachpan — childhood.', 'Machine yug — the machine age.'] }],
    ]],
    ['बस की यात्रा (Bus ki Yatra)', [
      ['v', 'Bus ki Yatra — Path Vyakhya'],
      ['p', 'Bus ki Yatra — Abhyas'],
    ]],
  ],
  sst: [
    ['How, When and Where', [
      ['v', 'Dates and Periodisation in History'],
      ['p', 'How, When and Where — Notes'],
    ]],
    ['Resources', [
      ['v', 'Types of Resources'],
      ['v', 'Conserving Resources'],
      ['p', 'Resources — Map Work'],
    ]],
    ['The Indian Constitution', [
      ['v', 'Why Does a Country Need a Constitution?'],
      ['n', 'Key Features of the Constitution', { points: ['Federalism', 'Parliamentary form of government', 'Separation of powers', 'Fundamental Rights', 'Secularism'] }],
    ]],
  ],
  comp: [
    ['Exception Handling in Python', [
      ['v', 'try, except and finally'],
      ['p', 'Exception Handling — Practice'],
    ]],
    ['Introduction to HTML', [
      ['v', 'HTML Tags and Structure', { checkpoints: [
        { at: 2, question: 'Which tag creates a hyperlink?', options: ['<link>', '<a>', '<href>', '<url>'], answer: 1, explain: 'The anchor tag <a href="…"> creates a hyperlink.' },
      ] }],
      ['v', 'Lists and Tables in HTML'],
    ]],
    ['Microsoft Access Basics', [
      ['v', 'Creating a Database Table'],
      ['p', 'Access — Lab Activity Sheet'],
    ]],
  ],
  ai: [
    ['Introduction to Artificial Intelligence', [
      ['v', 'What is AI? Smart Machines Around Us', { checkpoints: [
        { at: 2, question: 'Which of these uses AI?', options: ['A light switch', 'A voice assistant like Alexa', 'A pencil', 'A wall clock'], answer: 1, explain: 'A voice assistant understands speech and answers — that needs AI.' },
      ] }],
      ['p', 'AI in Daily Life — Worksheet'],
    ]],
    ['AI Project Cycle', [
      ['v', 'Problem Scoping and the 4Ws Canvas'],
      ['v', 'Data Acquisition and Exploration'],
      ['p', 'AI Project Cycle — Notes'],
    ]],
    ['Data Literacy', [
      ['v', 'Data, Information and Visualisation'],
      ['p', 'Data Literacy — Practice Sheet'],
    ]],
  ],
  videoLib: [
    ['Force and Pressure — Explainers', [
      ['h', 'Contact and Non-contact Forces (HD stream)'],
      ['v', 'Atmospheric Pressure — Experiment'],
    ]],
    ['Friction — Explainers', [
      ['v', 'Friction: A Necessary Evil'],
      ['h', 'Fluid Friction (HD stream)'],
    ]],
  ],
  coding: [
    ['Getting Started with Scratch', [
      ['v', 'Your First Scratch Project'],
      ['v', 'Loops and Events'],
      ['p', 'Scratch Cheat Sheet'],
    ]],
    ['Python Basics', [
      ['v', 'Variables and print()', { checkpoints: [
        { at: 2, question: 'What does print(2 + 3) show?', options: ['2 + 3', '5', '23', 'Error'], answer: 1, explain: 'Python evaluates 2 + 3 and prints 5.' },
      ] }],
      ['v', 'Making a Guessing Game'],
    ]],
  ],
  olympiad: [
    ['Number Systems — Olympiad Level', [
      ['v', 'Divisibility Tricks'],
      ['p', 'IMO Practice Paper 1'],
    ]],
  ],
};

export async function run() {
  await connect();
  const ids = loadIds();
  const aarav = new mongoose.Types.ObjectId(ids.student);
  const [diya, kabir, ananya] = ids.classmates.map((x) => new mongoose.Types.ObjectId(x));
  const T = ids.teachers;
  const courseIds = { ...ids.courses, ...ids.extraCourses };
  const teacherFor = { math: T.math, sci: T.sci, eng: T.eng, hin: T.hin, sst: T.sst, comp: T.comp, ai: T.comp, videoLib: T.sci, coding: T.comp, olympiad: T.math };
  const courseName = {
    math: 'Mathematics', sci: 'Science', eng: 'English', hin: 'Hindi', sst: 'Social Science', comp: 'Computer', ai: 'Artificial Intelligence',
    videoLib: 'Class 8 Science — Video Library', coding: 'Coding for Kids', olympiad: 'Maths Olympiad Prep',
  };

  await wipe(Folder, ContentItem, Progress, CheckpointAnswer, PersonalNote, Doubt, Bookmark, LiveClass,
    AttendanceRecord, Feedback, AiExplainer, Review, Coupon, Campaign);

  // ---- Chapters + lessons -------------------------------------------------------
  const F = {}; // F[key] = [folderDoc]
  const L = {}; // L[key] = [[itemDoc,...] per chapter]
  for (const [key, chapters] of Object.entries(CURRICULUM)) {
    const course = courseIds[key];
    F[key] = []; L[key] = [];
    for (const [ci, [chName, lessons]] of chapters.entries()) {
      const folder = await Folder.create({ course, name: chName, order: ci + 1, createdBy: teacherFor[key] });
      F[key].push(folder);
      const docs = [];
      for (const [li, [t, title, extra = {}]] of lessons.entries()) {
        // Older chapters were added weeks ago; the last chapter's lessons this week ("new").
        const created = ci === chapters.length - 1 ? at(-(li + 1)) : at(-(40 - ci * 10 - li));
        const base = {
          course, folder: folder._id, title, order: li + 1, createdBy: teacherFor[key],
          description: extra.description || `${chName} — ${title}`,
          availableFrom: extra.availableFrom || null, createdAt: created, updatedAt: created,
        };
        let doc;
        if (t === 'v' || t === 'h') {
          doc = {
            ...base, type: 'video', videoSourceType: 'link', videoUrl: t === 'h' ? MEDIA.hls : MEDIA.mp4,
            thumbnailUrl: MEDIA.img(`nityam-${key}-${ci}-${li}`),
            notes: notesHtml(`Notes: ${title}`, [`Watch the full video on ${title.toLowerCase()}.`, 'Write the key terms in your notebook.', 'Try the textbook exercise after this lesson.']),
            pdfs: li === 0 ? [{ name: `${chName} — Handout`, url: MEDIA.pdf }] : [],
            links: li === 0 ? [{ name: 'NCERT textbook (ncert.nic.in)', url: 'https://ncert.nic.in/textbook.php' }] : [],
            checkpoints: extra.checkpoints || [],
          };
        } else if (t === 'p') {
          doc = { ...base, type: 'pdf', pdfUrl: MEDIA.pdf };
        } else {
          doc = { ...base, type: 'note', notes: notesHtml(title, extra.points || []) };
        }
        // insertMany keeps our createdAt (create() would overwrite it with now).
        const [saved] = await ContentItem.insertMany([doc], { timestamps: false });
        docs.push(saved);
      }
      L[key].push(docs);
    }
  }
  const allItems = Object.values(L).flat(2);

  // ---- Aarav's progress -----------------------------------------------------------
  const prog = [];
  const done = (key, ch, li, daysAgo) => prog.push({ key, it: L[key][ch][li], completed: true, pos: DUR, last: at(-daysAgo) });
  const part = (key, ch, li, pos, hoursAgo) => prog.push({ key, it: L[key][ch][li], completed: false, pos, last: new Date(Date.now() - hoursAgo * 3600000) });
  // Maths: chapter 1 finished, chapter 2 under way.
  done('math', 0, 0, 12); done('math', 0, 1, 11); done('math', 0, 2, 10); done('math', 0, 3, 10);
  done('math', 1, 0, 4); part('math', 1, 1, 2, 3);
  // Science: a few done, one part-watched.
  done('sci', 0, 0, 9); done('sci', 0, 1, 9); done('sci', 0, 2, 8); done('sci', 1, 0, 2); part('sci', 1, 1, 3, 20);
  // English, Hindi, SST, Computer.
  done('eng', 0, 0, 7); done('eng', 0, 1, 7); part('eng', 1, 0, 2, 30);
  done('hin', 0, 0, 6); part('hin', 1, 0, 1, 50);
  done('sst', 0, 0, 5); done('sst', 0, 1, 5); done('sst', 1, 0, 3);
  done('comp', 0, 0, 6); part('comp', 1, 0, 4, 1);
  // Optional courses.
  done('coding', 0, 0, 14); part('coding', 0, 1, 3, 26);
  part('videoLib', 0, 1, 2, 5);
  await Progress.insertMany(prog.map((p) => ({
    user: aarav, course: courseIds[p.key], item: p.it._id,
    positionSec: p.pos, durationSec: p.it.type === 'video' ? DUR : 0, completed: p.completed, lastWatchedAt: p.last,
  })));

  // Checkpoints Aarav already answered (on the finished "Introduction to Rational Numbers" video).
  const ratIntro = L.math[0][0];
  await CheckpointAnswer.insertMany([
    { user: aarav, course: courseIds.math, item: ratIntro._id, index: 0, choice: 2, correct: true, attempts: 1 },
    { user: aarav, course: courseIds.math, item: ratIntro._id, index: 1, choice: 3, correct: false, attempts: 2 },
    { user: diya, course: courseIds.math, item: ratIntro._id, index: 0, choice: 2, correct: true, attempts: 1 },
  ]);

  // ---- Personal notes -------------------------------------------------------------
  const linEq = L.math[1][0];
  await PersonalNote.insertMany([
    { user: aarav, course: courseIds.math, item: ratIntro._id, text: 'p/q form — q can never be 0. √2 and π are NOT rational.', positionSec: 1 },
    { user: aarav, course: courseIds.math, item: ratIntro._id, text: 'Additive inverse of a/b is -a/b. Revise before the unit test.', positionSec: 3 },
    { user: aarav, course: courseIds.math, item: linEq._id, text: 'Move all x terms to the left side first, then constants to the right.', positionSec: 2 },
    { user: aarav, course: courseIds.sci, item: L.sci[1][0]._id, text: 'Lactobacillus → curd. Yeast → bread & alcohol. Rhizobium → nitrogen fixation.', positionSec: 2 },
    { user: aarav, course: courseIds.eng, item: L.eng[1][0]._id, text: 'Tilak helped his father; Meghna survived 2 days on a tree trunk.', positionSec: null },
  ]);

  // ---- Doubts -----------------------------------------------------------------------
  const ans = (adminId, byName, text, daysAgo) => ({ byAdmin: adminId, byName, text, createdAt: at(-daysAgo) });
  await Doubt.insertMany([
    { course: courseIds.math, item: linEq._id, user: aarav, userName: 'Aarav Sharma', question: 'Why do we change the sign when moving a term to the other side?', timestampSec: 2, status: 'answered',
      answers: [ans(T.math, 'Mrs Neha Verma', 'We are really subtracting (or adding) the same number on both sides to keep the equation balanced — that is why the sign appears to change.', 3)], createdAt: at(-4) },
    { course: courseIds.math, item: linEq._id, user: diya, userName: 'Diya Mehta', question: 'Can a linear equation have no solution?', timestampSec: 4, status: 'answered',
      answers: [ans(T.math, 'Mrs Neha Verma', 'Yes — for example x + 1 = x + 2 has no solution, because the x terms cancel and 1 ≠ 2.', 2)], createdAt: at(-3) },
    { course: courseIds.math, item: ratIntro._id, user: aarav, userName: 'Aarav Sharma', question: 'Is 0 a rational number? It is 0/1 but can it be 1/0?', timestampSec: 1, status: 'open', answers: [], createdAt: at(-1) },
    { course: courseIds.sci, item: L.sci[1][0]._id, user: aarav, userName: 'Aarav Sharma', question: 'Are viruses living or non-living?', timestampSec: 3, status: 'resolved',
      answers: [ans(T.sci, 'Mr Rajesh Gupta', 'Viruses show features of living things only inside a host cell; outside it they behave like non-living particles.', 5)], createdAt: at(-6) },
    { course: courseIds.sci, item: L.sci[1][0]._id, user: kabir, userName: 'Kabir Singh', question: 'Why does bread become spongy?', timestampSec: 2, status: 'answered',
      answers: [ans(T.sci, 'Mr Rajesh Gupta', 'Yeast releases carbon dioxide during fermentation; the gas bubbles make the dough rise.', 4)], createdAt: at(-5) },
  ]);

  // ---- Bookmarks ----------------------------------------------------------------------
  const bm = [
    ['math', L.math[1][0]], ['math', L.math[0][2]], ['sci', L.sci[1][0]], ['eng', L.eng[2][0]], ['comp', L.comp[1][0]],
  ];
  await Bookmark.insertMany(bm.map(([k, it], i) => ({
    user: aarav, item: it._id, course: courseIds[k], itemType: it.type, itemTitle: it.title, courseName: courseName[k],
    createdAt: at(-(i + 1)), updatedAt: at(-(i + 1)),
  })), { timestamps: false });

  // ---- Live classes -----------------------------------------------------------------
  const now = Date.now();
  const lc = (o) => ({ provider: 'meet', joinUrl: 'https://meet.google.com/abc-defg-hij', durationMin: 45, ...o });
  const [liveNow, up1, up2, up3, past1, past2] = await LiveClass.insertMany([
    lc({ title: 'Linear Equations — Doubt Clearing', description: 'Bring your Exercise 2.3 doubts.', course: courseIds.math, folder: F.math[1]._id,
      startsAt: new Date(now - 15 * 60000), durationMin: 60, createdBy: T.math }),
    lc({ title: 'Combustion and Flame — Live Demo', description: 'Candle flame zones, shown live.', course: courseIds.sci, folder: F.sci[3]._id,
      startsAt: new Date(now + 3 * 3600000), provider: 'zoom', joinUrl: 'https://zoom.us/j/1234567890', joinPassword: 'sci8a', createdBy: T.sci }),
    lc({ title: 'Squares and Square Roots — Introduction', course: courseIds.math, folder: F.math[3]._id, startsAt: at(1, 10, 0), createdBy: T.math }),
    lc({ title: 'Reported Speech Practice', course: courseIds.eng, folder: F.eng[2]._id, startsAt: at(2, 11, 30), durationMin: 40, createdBy: T.eng }),
    lc({ title: 'Rational Numbers — Revision Class', description: 'Revision of properties and number line.', course: courseIds.math, folder: F.math[0]._id,
      startsAt: new Date(now - 24 * 3600000), recordingUrl: MEDIA.mp4,
      notes: notesHtml('Class summary', ['Closure, commutativity and associativity for + and ×.', 'Representing -3/4 on the number line.']),
      attachments: [{ url: MEDIA.pdf, name: 'Revision sheet', type: 'file' }], createdBy: T.math }),
    lc({ title: 'Microorganisms — Q&A Session', course: courseIds.sci, folder: F.sci[1]._id,
      startsAt: new Date(now - 3 * 24 * 3600000), recordingUrl: MEDIA.mp4,
      notes: notesHtml('Class summary', ['Useful microbes: curd, bread, antibiotics.', 'Harmful microbes: diseases in humans, plants and animals.']),
      attachments: [{ url: MEDIA.pdf, name: 'Microbes handout', type: 'file' }], createdBy: T.sci }),
  ]);

  // Attendance: Aarav joined both past classes (late to the science one) and is in the live one.
  await AttendanceRecord.insertMany([
    { user: aarav, course: courseIds.math, liveClass: past1._id, status: 'present', source: 'auto', joinedAt: new Date(past1.startsAt.getTime() + 60000) },
    { user: aarav, course: courseIds.sci, liveClass: past2._id, status: 'late', source: 'auto', joinedAt: new Date(past2.startsAt.getTime() + 12 * 60000) },
    { user: aarav, course: courseIds.math, liveClass: liveNow._id, status: 'present', source: 'auto', joinedAt: new Date(now - 13 * 60000) },
    { user: diya, course: courseIds.math, liveClass: past1._id, status: 'present', source: 'auto', joinedAt: past1.startsAt },
    { user: kabir, course: courseIds.math, liveClass: past1._id, status: 'present', source: 'manual', markedBy: T.math },
    { user: ananya, course: courseIds.sci, liveClass: past2._id, status: 'present', source: 'auto', joinedAt: past2.startsAt },
  ]);

  // Feedback: the science class is rated; yesterday's maths class is left for the "How was the class?" prompt.
  await Feedback.insertMany([
    { user: aarav, course: courseIds.sci, target: 'live_class', liveClass: past2._id, rating: 4, comment: 'The bread example was really clear.' },
    { user: diya, course: courseIds.math, target: 'live_class', liveClass: past1._id, rating: 5, comment: '' },
    { user: aarav, course: courseIds.math, target: 'course', rating: 9, comment: 'Videos with questions in between help a lot.' },
  ]);

  // ---- AI library ---------------------------------------------------------------------
  const practiceQs = [
    ['A rational number between 1/2 and 3/4 is…', ['5/8', '1/4', '7/8', '1'], 0, '(1/2 + 3/4) ÷ 2 = 5/8.'],
    ['The multiplicative inverse of -3/5 is…', ['3/5', '-5/3', '5/3', '-3/5'], 1, '(-3/5) × (-5/3) = 1.'],
    ['Which property: a/b + c/d = c/d + a/b?', ['Closure', 'Associative', 'Commutative', 'Distributive'], 2, 'Changing the order does not change the sum — commutative.'],
    ['0 divided by any non-zero rational number is…', ['1', 'Not defined', '0', 'The number itself'], 2, '0 ÷ x = 0 for x ≠ 0.'],
    ['Reciprocal of 0 is…', ['0', '1', 'Not defined', '-1'], 2, 'There is no number that multiplied by 0 gives 1.'],
  ].map(([text, options, correctIndex, solution]) => ({ text, options, correctIndex, solution }));
  const notesMd = [
    'Fermentation is the process in which microorganisms such as yeast break down sugar into alcohol and carbon dioxide without using oxygen.',
    '## How it works',
    'Yeast feeds on the sugar in dough or fruit juice. As it respires, it releases carbon dioxide gas and a little alcohol. In bread, the gas forms bubbles that make the dough rise and turn spongy.',
    '- Louis Pasteur discovered fermentation in 1857.',
    '- Yeast is a single-celled fungus.',
    '## Uses in daily life',
    'Fermentation is used to make bread, cakes, idli and dosa batter, and on a large scale to produce alcohol and vinegar.',
    '- Curd is made by Lactobacillus bacteria, a related process.',
    '## Remember',
    '- Fermentation = sugar → alcohol + carbon dioxide (by yeast).',
    '- It happens without oxygen.',
  ].join('\n\n');
  const constNotes = [
    'A constitution is the set of basic rules that says how a country is governed and protects the rights of its citizens.',
    '## Why we need one',
    'It lays down the ideals the country stands for, defines the powers of the government, and prevents the misuse of power by those in charge.',
    '- It protects minorities from the tyranny of the majority.',
    '- It saves us from ourselves — decisions taken in anger can be checked.',
    '## Key features of the Indian Constitution',
    'Federalism, a parliamentary form of government, separation of powers, Fundamental Rights and secularism.',
    '## Remember',
    '- Dr B. R. Ambedkar chaired the Drafting Committee.',
    '- The Constitution came into force on 26 January 1950.',
  ].join('\n\n');
  const ai = (o) => ({ classGroup: '8', level: 'standard', length: 'medium', model: 'seed', ...o });
  await AiExplainer.insertMany([
    ai({ subject: 'Mathematics', chapter: 'Rational Numbers', question: 'Practice questions on properties of rational numbers', title: 'Rational Numbers — Properties Practice',
      format: 'practice', length: 'short', content: { questions: practiceQs }, status: 'approved', createdByStaff: T.math,
      reviewedBy: T.math, reviewedAt: at(-5), sharedWithClass: true, readyAt: at(-6), createdAt: at(-6), updatedAt: at(-5) }),
    ai({ subject: 'Science', chapter: 'Microorganisms: Friend and Foe', question: 'What is fermentation and how does yeast make bread rise?', title: 'Fermentation and Yeast',
      format: 'notes', content: notesMd, status: 'approved', requestedBy: diya, reviewedBy: T.sci, reviewedAt: at(-3), sharedWithClass: true,
      readyAt: at(-4), createdAt: at(-4), updatedAt: at(-3) }),
    ai({ subject: 'Social Science', chapter: 'The Indian Constitution', question: 'Why does a country need a constitution? Explain simply.', title: 'Why We Need a Constitution',
      format: 'notes', level: 'basic', content: constNotes, status: 'ready', requestedBy: aarav, readyAt: at(-1), createdAt: at(-1), updatedAt: at(-1) }),
    ai({ subject: 'Mathematics', chapter: 'Linear Equations in One Variable', question: 'Give me hard practice questions on linear equations with fractions',
      format: 'practice', level: 'advanced', status: 'generating', requestedBy: aarav, createdAt: new Date(), updatedAt: new Date() }),
    ai({ subject: 'English', chapter: 'The Tsunami', question: 'Summarise The Tsunami chapter in short notes', title: 'The Tsunami — Quick Summary',
      format: 'notes', length: 'short', content: 'The Tsunami tells true stories of survival from the 2004 tsunami.\n\n## Remember\n\n- Animals sensed the danger early.',
      status: 'rejected', requestedBy: aarav, reviewedBy: T.eng, reviewedAt: at(-2), reviewNote: 'Too short and misses the stories of Tilak and Meghna. Please ask again for medium length.',
      readyAt: at(-3), createdAt: at(-3), updatedAt: at(-2) }),
    ai({ subject: 'Mathematics', chapter: '', question: 'Tell me the answers to tomorrow’s exam paper', format: 'notes', status: 'failed', requestedBy: aarav,
      errorKind: 'refused', error: 'I can only explain topics from your subjects — try asking about a chapter you are studying.', createdAt: at(-2), updatedAt: at(-2) }),
  ], { timestamps: false });

  // ---- Reviews (optional courses) -----------------------------------------------------
  await Review.insertMany([
    { user: diya, userName: 'Diya Mehta', course: courseIds.olympiad, courseName: courseName.olympiad, rating: 5, comment: 'The mock tests are exactly like the real IMO paper. Loved the divisibility tricks!', status: 'approved', moderatedBy: ids.principal, moderatedAt: at(-8), createdAt: at(-10), updatedAt: at(-8) },
    { user: kabir, userName: 'Kabir Singh', course: courseIds.olympiad, courseName: courseName.olympiad, rating: 4, comment: 'Good practice papers, but I wish there were more video solutions.', status: 'approved', moderatedBy: ids.principal, moderatedAt: at(-5), createdAt: at(-6), updatedAt: at(-5) },
    { user: ananya, userName: 'Ananya Iyer', course: courseIds.coding, courseName: courseName.coding, rating: 5, comment: 'Made my first game in Scratch in one week!', status: 'approved', moderatedBy: ids.principal, moderatedAt: at(-4), createdAt: at(-7), updatedAt: at(-4) },
    { user: aarav, userName: 'Aarav Sharma', course: courseIds.coding, courseName: courseName.coding, rating: 4, comment: 'Fun lessons. The guessing game was the best part.', status: 'approved', moderatedBy: ids.principal, moderatedAt: at(-2), createdAt: at(-3), updatedAt: at(-2) },
  ], { timestamps: false });

  // ---- Coupons ------------------------------------------------------------------------
  const [winter, merit] = await Campaign.insertMany([
    { name: 'Winter Learning Sale', description: '20% off the Maths Olympiad Prep course this winter.', discountType: 'percent', value: 20, maxDiscount: 400,
      appliesTo: 'specific', courses: [courseIds.olympiad], audience: 'public', startsAt: at(-7), expiresAt: at(30), perUserLimit: 1, createdBy: ids.principal },
    { name: 'Merit Scholarship', description: '₹300 off any course — for top scorers of the half-yearly exam.', discountType: 'flat', value: 300,
      appliesTo: 'all', audience: 'reserved', startsAt: at(-3), expiresAt: at(45), reservationValidityDays: 30, createdBy: ids.principal },
  ]);
  await Coupon.insertMany([
    { campaign: winter._id, code: 'WINTER20', maxRedemptions: 500, redeemedCount: 12 },
    { campaign: merit._id, code: 'MERIT-AARAV', assignedUser: aarav, assignedMobile: '+919876543210', allocatedAt: at(-3), maxRedemptions: 1 },
  ]);

  const counts = {
    folders: Object.values(F).flat().length, items: allItems.length, progress: prog.length,
    liveClasses: 6, ai: 6, reviews: 4, coupons: 2,
  };
  console.log('[learn]', JSON.stringify(counts));
  return { checkpointItem: L.math[1][0]._id, mathCourse: courseIds.math };
}

if (isMain(import.meta.url)) {
  run().then(() => mongoose.disconnect()).catch((e) => { console.error(e); process.exit(1); });
}
