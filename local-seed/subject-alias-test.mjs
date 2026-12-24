/*
 * Sample Papers subject aliases test: a copy of "Class 10 Mathematics" named "Class 10 Maths",
 * with the same enrollments, so the page has two courses for one subject.
 *   node ../local-seed/subject-alias-test.mjs on | off      (only nityam_local, see _db.mjs)
 */
import mongoose from 'mongoose';
import { connect } from './_db.mjs';
import { Course } from '../nityam-backend/src/models/Course.js';
import { Enrollment } from '../nityam-backend/src/models/Enrollment.js';
const TAG = '[seed:subject-alias-test]';
await connect();
if (mongoose.connection.name !== 'nityam_local') throw new Error('not nityam_local');
const old = await Course.find({ description: new RegExp(TAG.replace(/[[\]]/g, '\\$&')) }).select('_id');
await Enrollment.collection.deleteMany({ course: { $in: old.map((c) => c._id) } });
await Course.collection.deleteMany({ _id: { $in: old.map((c) => c._id) } });
if (process.argv[2] === 'on') {
  const src = await Course.collection.findOne({ _id: new mongoose.Types.ObjectId('6b23947eb9636ff08567ad57') });
  const { _id, slug, ...rest } = src;
  const copy = { ...rest, name: 'Class 10 Maths', description: `${TAG} copy`, order: 2 };
  if (slug !== undefined) copy.slug = `${slug}-alias-test`;
  const { insertedId } = await Course.collection.insertOne(copy);
  const ens = await Enrollment.collection.find({ course: _id }).toArray();
  if (ens.length) await Enrollment.collection.insertMany(ens.map(({ _id: x, ...e }) => ({ ...e, course: insertedId })));
  console.log('added', String(insertedId), 'enrollments', ens.length);
} else console.log('removed', old.length);
await mongoose.disconnect();
