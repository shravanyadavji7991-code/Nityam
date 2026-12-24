/*
 * CLASS 10 (launch class): a pupil whose class has its six subjects and NO sample papers yet, so the
 * Sample Papers page shows every subject as a sealed packet — what production shows today.
 *   - 6 subject courses for class 10: Hindi, Mathematics, Science, Social Science, English,
 *     Artificial Intelligence (named "Class 10 …", like the school's own courses)
 *   - section 10-A, pupil Riya Verma (scholar no SCH2001) + classmate Arjun Mehra (SCH2002)
 *   - parent account on 9812345678 with PIN 2580
 *
 * Adds to the school built by 00-base without emptying anything, and can be run again on its own:
 * it first removes only what it made itself last time.
 *
 *   cd "../nityam-backend" && node ../local-seed/50-class10.mjs
 */
import mongoose from 'mongoose';
import { connect, MEDIA, isMain } from './_db.mjs';
import { User } from '../nityam-backend/src/models/User.js';
import { Admin } from '../nityam-backend/src/models/Admin.js';
import { Course } from '../nityam-backend/src/models/Course.js';
import { Category } from '../nityam-backend/src/models/Category.js';
import { ClassSection } from '../nityam-backend/src/models/ClassSection.js';
import { Subject } from '../nityam-backend/src/models/Subject.js';
import { Guardian } from '../nityam-backend/src/models/Guardian.js';
import { Enrollment } from '../nityam-backend/src/models/Enrollment.js';
import { enrolStudentByClassGroup } from '../nityam-backend/src/services/classEnrollmentService.js';

const CLASS = '10';
const TAG = '[seed:class10]';
const PUPILS = [
  ['Riya', 'Verma', 'SCH2001', '12', 'F'],
  ['Arjun', 'Mehra', 'SCH2002', '4', 'M'],
];
const PARENT_MOBILE = '+919812345678';

// [teacher email from 00-base, course name, Subject slug from 00-base]
const SUBJECTS = [
  ['suresh.tiwari@school.test', 'Hindi', 'hindi'],
  ['neha.verma@school.test', 'Mathematics', 'mathematics'],
  ['rajesh.gupta@school.test', 'Science', 'science'],
  ['kavita.joshi@school.test', 'Social Science', 'social-science'],
  ['priya.nair@school.test', 'English', 'english'],
  ['amit.patel@school.test', 'Artificial Intelligence', 'artificial-intelligence'],
];

export async function run() {
  await connect();

  // ---- Undo the last run of this script (only its own records) -----------------------
  const oldPupils = await User.find({ 'academic.scholarNo': { $in: PUPILS.map((p) => p[2]) } }).select('_id');
  const oldCourses = await Course.find({ description: { $regex: TAG.replace(/[[\]]/g, '\\$&') } }).select('_id');
  const oldParent = await User.findOne({ mobile: PARENT_MOBILE, isParentAccount: true }).select('_id');
  await Enrollment.deleteMany({ $or: [{ user: { $in: oldPupils.map((u) => u._id) } }, { course: { $in: oldCourses.map((c) => c._id) } }] });
  await Guardian.deleteMany({ student: { $in: oldPupils.map((u) => u._id) } });
  await mongoose.connection.db.collection('sessions').deleteMany({ user: { $in: [...oldPupils.map((u) => u._id), oldParent?._id].filter(Boolean) } });
  await User.deleteMany({ _id: { $in: [...oldPupils.map((u) => u._id), oldParent?._id].filter(Boolean) } });
  await Course.deleteMany({ _id: { $in: oldCourses.map((c) => c._id) } });
  await ClassSection.deleteMany({ classGroup: CLASS, section: 'A' });

  // ---- Courses: the class's six subjects ---------------------------------------------
  const category = await Category.findOne({ slug: 'school' });
  if (!category) throw new Error('Run 00-base first (or run-all.mjs): the "School" category is missing');

  let order = 1;
  let classTeacher = null;
  for (const [email, name, slug] of SUBJECTS) {
    const teacher = await Admin.findOne({ email });
    const course = await Course.create({
      name: `Class ${CLASS} ${name}`, description: `${name} for Class ${CLASS} — CBSE ${TAG}`, category: category._id,
      classGroups: [CLASS], status: 'published', publishedAt: new Date(), order: order++,
      thumbnailUrl: MEDIA.img(`nityam-10-${slug}`), createdBy: teacher?._id,
    });
    if (teacher) await Admin.updateOne({ _id: teacher._id }, { $addToSet: { courses: course._id } });
    // The school's subject list: the same subject, now also taught in class 10.
    await Subject.updateOne({ slug }, { $addToSet: { classGroups: CLASS } });
    if (name === 'Mathematics') classTeacher = teacher;
  }
  await ClassSection.create({ classGroup: CLASS, section: 'A', classTeacher: classTeacher?._id, roomNo: '310' });

  // ---- Pupils, enrolled in their class's courses --------------------------------------
  const pupils = [];
  for (const [firstName, lastName, scholarNo, rollNo, gender] of PUPILS) {
    const u = new User({
      firstName, lastName, onboardingCompleted: true, profileCompleted: true, city: 'Indore', state: 'Madhya Pradesh',
      maxDevices: 10,
      academic: {
        scholarNo, rollNo, classGroup: CLASS, section: 'A', gender, admissionDate: new Date('2019-04-01'),
        dob: new Date('2010-08-21'), fatherName: `Sanjay ${lastName}`, motherName: `Pooja ${lastName}`,
        contact: PARENT_MOBILE.slice(3), mustChangePassword: false,
      },
    });
    await u.setPassword('Student@123');
    u.academic.mustChangePassword = false;
    await u.save();
    await enrolStudentByClassGroup(u);
    pupils.push(u);
  }

  // ---- Parent: family sign-in with this number + PIN -----------------------------------
  const parent = new User({ firstName: 'Sanjay', lastName: 'Verma', mobile: PARENT_MOBILE, mobileVerified: true, isParentAccount: true, onboardingCompleted: true });
  await parent.setPassword('2580');
  await parent.save();
  await Guardian.create({ parent: parent._id, student: pupils[0]._id, relation: 'father', status: 'active', addedBy: 'ops', confirmedAt: new Date(), primaryWhatsapp: true });

  console.log(`[class10] 10-A: 6 subjects, no sample papers; Riya SCH2001 + Arjun SCH2002 (Student@123), parent ${PARENT_MOBILE.slice(3)} / PIN 2580`);
}

if (isMain(import.meta.url)) {
  run().then(() => mongoose.disconnect()).catch((e) => { console.error(e); process.exit(1); });
}
