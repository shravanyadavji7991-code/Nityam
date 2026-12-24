/*
 * ONE SAMPLE PAPER FOR CLASS 10 SCIENCE — to see the Sample Papers page change when a teacher posts
 * a paper: the Science packet goes, the source tabs appear, and the paper is listed.
 *
 *   cd "../nityam-backend"
 *   node ../local-seed/class10-sample-paper.mjs          # add it (again: replaces the old one)
 *   node ../local-seed/class10-sample-paper.mjs remove   # take it away: back to six sealed packets
 *
 * Not numbered, so run-all.mjs does not run it. Only touches nityam_local (see _db.mjs).
 */
import mongoose from 'mongoose';
import { connect, MEDIA } from './_db.mjs';
import { Admin } from '../nityam-backend/src/models/Admin.js';
import { Course } from '../nityam-backend/src/models/Course.js';
import { SchoolPost } from '../nityam-backend/src/models/SchoolPost.js';

const TITLE = 'Science — CBSE Board Paper 2024';

await connect();
const course = await Course.findOne({ name: 'Class 10 Science' });
if (!course) throw new Error('Class 10 Science is missing: run 50-class10.mjs first');

await SchoolPost.collection.deleteMany({ course: course._id, kind: 'sample_paper', title: TITLE });

if (process.argv[2] === 'remove') {
  console.log('[class10] Science sample paper removed: all six subjects are sealed again');
} else {
  const teacher = await Admin.findOne({ email: 'rajesh.gupta@school.test' });
  await SchoolPost.create({
    course: course._id, kind: 'sample_paper', title: TITLE, subject: 'Science',
    description: 'Last year’s board paper. Attempt it in 3 hours without the book, then check the marking scheme.',
    paperYear: 2024, paperSource: 'board',
    attachments: [{ url: MEDIA.pdf, name: `${TITLE}.pdf`, type: 'pdf' }],
    solutions: [{ url: MEDIA.pdf, name: 'Marking scheme.pdf', type: 'pdf' }],
    createdBy: teacher?._id, createdByName: teacher?.name || 'Science teacher',
  });
  console.log(`[class10] added "${TITLE}" (board paper, with marking scheme)`);
}
await mongoose.disconnect();
