/*
 * CLASS 10 AS IT IS ON PRODUCTION — the six Class 10 courses there are video libraries
 * ("Courses page only"), with no school-subject course beside them. Use this to see what the
 * Sample Papers page does in that case, and when a real subject course arrives later.
 *
 *   cd "../nityam-backend"
 *   node ../local-seed/class10-libraries.mjs on               # six courses become libraries (like production)
 *   node ../local-seed/class10-libraries.mjs off              # back to six plain subject courses
 *   node ../local-seed/class10-libraries.mjs real-science     # add a real "Class 10 Science" beside the library
 *   node ../local-seed/class10-libraries.mjs no-real-science  # take it away again (with its enrolments and reminders)
 *
 * Not numbered, so run-all.mjs does not run it. Only touches nityam_local (see _db.mjs).
 */
import mongoose from 'mongoose';
import { connect } from './_db.mjs';
import { Category } from '../nityam-backend/src/models/Category.js';
import { Course } from '../nityam-backend/src/models/Course.js';
import { Enrollment } from '../nityam-backend/src/models/Enrollment.js';
import { SamplePaperReminder } from '../nityam-backend/src/models/SamplePaperReminder.js';
import { SchoolPost } from '../nityam-backend/src/models/SchoolPost.js';
import { enrolClassGroupsIntoCourse } from '../nityam-backend/src/services/classEnrollmentService.js';

const SEEDED = /\[seed:class10\]/;          // the six from 50-class10.mjs
const REAL = '[seed:class10-real]';         // the extra real Science course from this script

await connect();
const mode = process.argv[2];

if (mode === 'on' || mode === 'off') {
  const r = await Course.updateMany({ description: SEEDED }, { $set: { coursesPageOnly: mode === 'on' } });
  console.log(`[class10] ${r.modifiedCount} course(s) now ${mode === 'on' ? 'video libraries (Courses page only)' : 'plain subject courses'}`);
} else if (mode === 'real-science' || mode === 'no-real-science') {
  const old = await Course.find({ description: { $regex: REAL.replace(/[[\]]/g, '\\$&') } }).select('_id');
  const ids = old.map((c) => c._id);
  if (ids.length) {
    await Promise.all([
      Enrollment.deleteMany({ course: { $in: ids } }),
      SamplePaperReminder.deleteMany({ course: { $in: ids } }),
      SchoolPost.collection.deleteMany({ course: { $in: ids } }),
    ]);
    await Course.deleteMany({ _id: { $in: ids } });
  }
  if (mode === 'real-science') {
    const category = await Category.findOne({ slug: 'school' });
    const course = await Course.create({
      name: 'Class 10 Science', description: `Science for Class 10, the school subject ${REAL}`, category: category._id,
      classGroups: ['10'], status: 'published', publishedAt: new Date(), order: 3,
    });
    const r = await enrolClassGroupsIntoCourse(course);
    console.log(`[class10] real "Class 10 Science" added (${course._id}), ${r.created} pupil(s) enrolled`);
  } else {
    console.log(`[class10] real "Class 10 Science" removed (${ids.length} course(s))`);
  }
} else {
  console.log('Usage: class10-libraries.mjs on | off | real-science | no-real-science');
}
await mongoose.disconnect();
