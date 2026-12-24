/*
 * BASE: empties nityam_local (except the school itself), then creates the people and the class
 * every feature script builds on:
 *   - category "School", 6 teachers (Admin), class section 8-A
 *   - 6 subject courses for class 8 (+ Subject rows), and 3 optional courses
 *   - pupil Aarav Sharma (8-A, scholar no SCH1024) enrolled in his class's courses
 *   - parent account on 9876543210 with PIN 1234 (the student app's sign-in)
 *   - 3 classmates, so leaderboards and class pages are not empty
 * Writes .ids.json for the other scripts.
 */
import mongoose from 'mongoose';
import { connect, saveIds, MEDIA, isMain } from './_db.mjs';
import { User } from '../nityam-backend/src/models/User.js';
import { Admin } from '../nityam-backend/src/models/Admin.js';
import { Course } from '../nityam-backend/src/models/Course.js';
import { Category } from '../nityam-backend/src/models/Category.js';
import { ClassSection } from '../nityam-backend/src/models/ClassSection.js';
import { Subject } from '../nityam-backend/src/models/Subject.js';
import { Guardian } from '../nityam-backend/src/models/Guardian.js';
import { Enrollment } from '../nityam-backend/src/models/Enrollment.js';
import { enrolStudentByClassGroup } from '../nityam-backend/src/services/classEnrollmentService.js';
import { permissionsForRole, ROLES } from '../nityam-backend/src/utils/permissions.js';

const KEEP = new Set(['schools', 'schoolorganizations']);

export async function run() {
  const conn = await connect();

  // Fresh start: empty every collection of nityam_local except the school records.
  for (const c of await conn.db.listCollections().toArray()) {
    if (!KEEP.has(c.name) && !c.name.startsWith('system.')) await conn.db.collection(c.name).deleteMany({});
  }

  const category = await Category.create({ name: 'School', slug: 'school' });
  const extraCat = await Category.create({ name: 'Skills & Olympiad', slug: 'skills' });

  // ---- Teachers -----------------------------------------------------------------
  const T = {};
  const teacherRows = [
    ['math', 'Neha Verma', 'Mrs', 'neha.verma@school.test'],
    ['sci', 'Rajesh Gupta', 'Mr', 'rajesh.gupta@school.test'],
    ['eng', 'Priya Nair', 'Ms', 'priya.nair@school.test'],
    ['hin', 'Suresh Tiwari', 'Mr', 'suresh.tiwari@school.test'],
    ['sst', 'Kavita Joshi', 'Mrs', 'kavita.joshi@school.test'],
    ['comp', 'Amit Patel', 'Mr', 'amit.patel@school.test'],
  ];
  for (const [key, name, honorific, email] of teacherRows) {
    T[key] = await Admin.create({
      name, honorific, email, role: ROLES.TEACHER, roleName: 'Faculty', designation: 'Teacher',
      permissions: permissionsForRole(ROLES.TEACHER),
    });
  }
  const principal = await Admin.create({
    name: 'Dr. Meena Saxena', email: 'principal@school.test', role: ROLES.SUPER_ADMIN, roleName: 'Principal',
    designation: 'Principal', permissions: permissionsForRole(ROLES.SUPER_ADMIN),
  });

  const section = await ClassSection.create({ classGroup: '8', section: 'A', classTeacher: T.math._id, roomNo: '204' });

  // ---- Subject courses (class 8) --------------------------------------------------
  const SUBJECTS = [
    ['math', 'Mathematics', 'periwinkle'],
    ['sci', 'Science', 'mint'],
    ['eng', 'English', 'amber'],
    ['hin', 'Hindi', 'coral'],
    ['sst', 'Social Science', 'steel'],
    ['comp', 'Computer', 'sage'],
    ['ai', 'Artificial Intelligence', 'lime'],
  ];
  T.ai = T.comp; // the computer teacher also teaches AI
  const C = {}; const S = {};
  let order = 1;
  for (const [key, name, color] of SUBJECTS) {
    C[key] = await Course.create({
      name, description: `${name} for Class 8 — CBSE`, category: category._id, classGroups: ['8'],
      status: 'published', publishedAt: new Date(), order: order++, thumbnailUrl: MEDIA.img(`nityam-${key}`),
      createdBy: T[key]._id,
    });
    S[key] = await Subject.create({
      name, slug: key === 'math' ? 'mathematics' : name.toLowerCase().replace(/\s+/g, '-'), classGroups: ['8'],
      course: C[key]._id, color, order: order, aliases: key === 'math' ? ['Maths'] : key === 'sst' ? ['SST'] : key === 'ai' ? ['AI'] : [],
    });
    await Admin.updateOne({ _id: T[key]._id }, { $addToSet: { courses: C[key]._id } });
  }

  // Optional courses on the Courses page / Shop (not class subjects).
  const olympiad = await Course.create({
    name: 'Maths Olympiad Prep', description: 'Practice for IMO and NSTSE with weekly mock tests.', category: extraCat._id,
    status: 'published', publishedAt: new Date(), priceType: 'paid', price: 1499, thumbnailUrl: MEDIA.img('nityam-olympiad'),
    tags: ['olympiad', 'maths'],
  });
  const coding = await Course.create({
    name: 'Coding for Kids', description: 'Scratch and Python basics through small games.', category: extraCat._id,
    status: 'published', publishedAt: new Date(), priceType: 'free', thumbnailUrl: MEDIA.img('nityam-coding'),
    tags: ['coding'],
  });
  const videoLib = await Course.create({
    name: 'Class 8 Science — Video Library', description: 'Extra explainer videos for Class 8 Science.', category: category._id,
    classGroups: ['8'], coursesPageOnly: true, status: 'published', publishedAt: new Date(), thumbnailUrl: MEDIA.img('nityam-vsci'),
  });

  // ---- Pupils -----------------------------------------------------------------------
  const mkPupil = async (firstName, lastName, scholarNo, rollNo, gender, extra = {}) => {
    const u = new User({
      firstName, lastName, onboardingCompleted: true, profileCompleted: true, city: 'Indore', state: 'Madhya Pradesh',
      maxDevices: 10, // test school: several browsers/scripts may sign in at once
      academic: {
        scholarNo, rollNo, classGroup: '8', section: 'A', gender, admissionDate: new Date('2021-04-01'),
        dob: new Date('2012-05-14'), fatherName: `${extra.father || 'Rakesh'} ${lastName}`, motherName: `${extra.mother || 'Anita'} ${lastName}`,
        contact: '9876543210', mustChangePassword: false,
      },
    });
    await u.setPassword('Student@123');
    u.academic.mustChangePassword = false;
    await u.save();
    await enrolStudentByClassGroup(u);
    return u;
  };
  const aarav = await mkPupil('Aarav', 'Sharma', 'SCH1024', '17', 'M', { father: 'Rakesh', mother: 'Anita' });
  const classmates = [
    await mkPupil('Diya', 'Mehta', 'SCH1025', '9', 'F'),
    await mkPupil('Kabir', 'Singh', 'SCH1026', '21', 'M'),
    await mkPupil('Ananya', 'Iyer', 'SCH1027', '3', 'F'),
  ];

  // Aarav also took the free coding course (the class-8 video library is enrolled by class already).
  await Enrollment.create({ user: aarav._id, course: coding._id, priceType: 'free', amount: 0, paymentStatus: 'free' });
  // ...and bought the Olympiad course (40-community links its paid order to this enrolment).
  await Enrollment.create({ user: aarav._id, course: olympiad._id, priceType: 'paid', amount: 1499, paymentStatus: 'paid' });

  // ---- Parent account: the student app signs in with this number + PIN ----------------
  const parent = new User({ firstName: 'Rakesh', lastName: 'Sharma', mobile: '+919876543210', mobileVerified: true, isParentAccount: true, onboardingCompleted: true });
  await parent.setPassword('1234');
  await parent.save();
  await Guardian.create({ parent: parent._id, student: aarav._id, relation: 'father', status: 'active', addedBy: 'ops', confirmedAt: new Date(), primaryWhatsapp: true });

  const ids = {
    category: category._id, principal: principal._id, section: section._id,
    teachers: Object.fromEntries(Object.entries(T).filter(([k]) => k !== 'ai').map(([k, v]) => [k, v._id])),
    courses: Object.fromEntries(Object.entries(C).map(([k, v]) => [k, v._id])),
    subjects: Object.fromEntries(Object.entries(S).map(([k, v]) => [k, v._id])),
    extraCourses: { olympiad: olympiad._id, coding: coding._id, videoLib: videoLib._id },
    student: aarav._id, classmates: classmates.map((c) => c._id), parent: parent._id,
  };
  saveIds(JSON.parse(JSON.stringify(ids)));
  console.log('[base] school 8-A: 6 teachers, 7 subject courses + 3 optional, Aarav + 3 classmates, parent 9876543210 / PIN 1234');
  return ids;
}

if (isMain(import.meta.url)) {
  run().then(() => mongoose.disconnect()).catch((e) => { console.error(e); process.exit(1); });
}
