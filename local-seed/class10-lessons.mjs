/*
 * LESSONS IN THE CLASS 10 SCIENCE LIBRARY — for Today's "Pick up where you left off".
 *
 * The six Class 10 courses from 50-class10.mjs have no lessons. This adds one chapter
 * ("Matter in our surroundings") with three video lessons to "Class 10 Science", tagged so it can
 * be taken away again, together with every pupil's progress on them.
 *
 *   cd "../nityam-backend"
 *   node ../local-seed/class10-lessons.mjs on    # add the chapter and its three lessons
 *   node ../local-seed/class10-lessons.mjs off   # remove them and the progress on them
 *
 * Not numbered, so run-all.mjs does not run it. Only touches nityam_local (see _db.mjs).
 */
import mongoose from 'mongoose';
import { connect, MEDIA } from './_db.mjs';
import { Course } from '../nityam-backend/src/models/Course.js';
import { Folder } from '../nityam-backend/src/models/Folder.js';
import { ContentItem } from '../nityam-backend/src/models/ContentItem.js';
import { Progress } from '../nityam-backend/src/models/Progress.js';

const TAG = '[seed:class10-lessons]';
const LESSONS = [
  'States of matter',
  'Evaporation and cooling',
  'Particles are always moving',
];

await connect();
const mode = process.argv[2];

const course = await Course.findOne({ name: 'Class 10 Science', description: /\[seed:class10\]/ });
if (!course) throw new Error('No seeded "Class 10 Science" — run 50-class10.mjs first');

const old = await ContentItem.find({ course: course._id, description: TAG }).select('_id');
await Progress.deleteMany({ item: { $in: old.map((i) => i._id) } });
await ContentItem.deleteMany({ _id: { $in: old.map((i) => i._id) } });
await Folder.deleteMany({ course: course._id, name: 'Matter in our surroundings', dripOffsetDays: 0, order: 900 });

if (mode === 'on') {
  const folder = await Folder.create({ course: course._id, name: 'Matter in our surroundings', order: 900 });
  const items = await ContentItem.insertMany(LESSONS.map((title, i) => ({
    course: course._id, folder: folder._id, type: 'video', title, description: TAG, order: i,
    videoSourceType: 'link', videoUrl: MEDIA.mp4, thumbnailUrl: MEDIA.img(`sci-${i}`),
  })));
  console.log(`[class10-lessons] added to ${course._id}:`);
  for (const it of items) console.log(`  ${it._id}  ${it.title}`);
} else if (mode === 'off') {
  console.log(`[class10-lessons] removed ${old.length} lesson(s) and their progress`);
} else {
  console.log('Usage: class10-lessons.mjs on | off');
}
await mongoose.disconnect();
