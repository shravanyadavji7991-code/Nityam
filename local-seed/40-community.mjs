/*
 * COMMUNITY, HELP & PROFILE: what the pupil sees on /feed, /groups, /support, /faqs and /orders.
 *   - 10 FAQs in 4 topics
 *   - 2 support tickets with threads (one resolved, one being worked on)
 *   - 3 orders: failed + paid Maths Olympiad attempt, free Coding for Kids
 *   - community feed: 6 posts (school + pupils), comments, reactions
 *   - 2 discussion groups (Class 8 Science course group + a custom Olympiad circle) with messages
 *
 * Owns: FeedPost, FeedComment, FeedReaction, DiscussionGroup, GroupMembership, Message,
 *       SupportTicket, TicketMessage, Faq, PaymentOrder. Re-runnable (wipes only these).
 * No Session rows: the pupil's device limit is 1, so an extra active session would block sign-in.
 * Enrollments are not created here; orders link to an existing Enrollment when one is there.
 */
import mongoose from 'mongoose';
import { connect, at, wipe, loadIds, MEDIA, isMain } from './_db.mjs';
import { User } from '../nityam-backend/src/models/User.js';
import { Admin } from '../nityam-backend/src/models/Admin.js';
import { Course } from '../nityam-backend/src/models/Course.js';
import { Enrollment } from '../nityam-backend/src/models/Enrollment.js';
import { FeedPost } from '../nityam-backend/src/models/FeedPost.js';
import { FeedComment } from '../nityam-backend/src/models/FeedComment.js';
import { FeedReaction } from '../nityam-backend/src/models/FeedReaction.js';
import { DiscussionGroup } from '../nityam-backend/src/models/DiscussionGroup.js';
import { GroupMembership } from '../nityam-backend/src/models/GroupMembership.js';
import { Message } from '../nityam-backend/src/models/Message.js';
import { SupportTicket } from '../nityam-backend/src/models/SupportTicket.js';
import { TicketMessage } from '../nityam-backend/src/models/TicketMessage.js';
import { Faq } from '../nityam-backend/src/models/Faq.js';
import { PaymentOrder } from '../nityam-backend/src/models/PaymentOrder.js';
import { invalidate, NS } from '../nityam-backend/src/cache/index.js';

/** Save with our own createdAt/updatedAt (Mongoose would otherwise stamp "now"). */
async function ins(Model, doc) {
  const d = new Model({ updatedAt: doc.createdAt, ...doc });
  await d.save({ timestamps: false });
  return d;
}
const fullName = (u) => `${u.firstName} ${u.lastName}`.trim();

export async function run() {
  await connect();
  const ids = loadIds();
  await wipe(FeedPost, FeedComment, FeedReaction, DiscussionGroup, GroupMembership, Message, SupportTicket, TicketMessage, Faq, PaymentOrder);

  const aarav = await User.findById(ids.student);
  const [diya, kabir, ananya] = await Promise.all(ids.classmates.map((id) => User.findById(id)));
  const principal = await Admin.findById(ids.principal);
  const tSci = await Admin.findById(ids.teachers.sci);
  const tMath = await Admin.findById(ids.teachers.math);
  const office = principal; // replies on tickets come from the office
  const pupils = [aarav, diya, kabir, ananya];

  // ---- FAQs ------------------------------------------------------------------------
  const FAQS = [
    ['Account & Login', 'How do I sign in to the student app?', '<p>Use your parent\'s registered mobile number and the 4-digit PIN given by the school office. If you forget the PIN, ask the class teacher or the office to reset it.</p>'],
    ['Account & Login', 'Why was I logged out on another device?', '<p>Each student account can stay signed in on <strong>one device</strong> at a time. Signing in on a new phone or laptop logs out the older one. You can see your devices on the <em>Profile</em> page.</p>'],
    ['Account & Login', 'How can I change my profile photo?', '<p>Open <em>Profile</em>, tap your photo and pick a new picture. Please use a clear photo in school uniform.</p>'],
    ['Classes & Homework', 'Where do I find my homework and assignments?', '<p>Open <em>Assignments</em> from the menu. Each card shows the subject, the due date and whether it is submitted. Late submissions are marked in orange.</p>'],
    ['Classes & Homework', 'I missed a live class. Can I watch it later?', '<p>Yes. Recordings appear under the subject\'s <em>Lessons</em> tab within a few hours of the class ending.</p>'],
    ['Classes & Homework', 'How do I ask a teacher a doubt?', '<p>Open the lesson and tap <em>Ask a doubt</em>. Your subject teacher usually replies within one school day.</p>'],
    ['Fees & Payments', 'How do I pay for an optional course like the Maths Olympiad?', '<p>Open the course from <em>Courses</em> and tap <em>Buy</em>. You can pay by UPI, card or net banking through Razorpay. The course unlocks as soon as the payment is confirmed.</p>'],
    ['Fees & Payments', 'My payment failed but money was deducted. What now?', '<p>Failed payments are refunded by the bank automatically within 5–7 working days. If it does not come back, raise a ticket from <em>Help &amp; Support</em> with the order number.</p>'],
    ['Fees & Payments', 'Where can I download a receipt?', '<p>Go to <em>My orders</em>, open a successful order and tap <em>Download receipt</em>.</p>'],
    ['Exams & Results', 'When will half-yearly results be published?', '<p>Results are released class-wise about two weeks after the last paper. You will get a notification and the report card will appear under <em>Results</em>.</p>'],
  ];
  const catOrder = {};
  for (const [category, question, answer] of FAQS) {
    catOrder[category] = (catOrder[category] || 0) + 1;
    await Faq.create({ category, question, answer, order: catOrder[category], published: true, createdBy: principal._id });
  }
  await invalidate(NS.FAQS).catch(() => {});

  // ---- Support tickets ----------------------------------------------------------------
  const ticket = async ({ subject, category, status, priority, createdDays, thread, assigned }) => {
    const first = thread[0];
    const t = await ins(SupportTicket, {
      user: aarav._id, userName: fullName(aarav), subject, description: first.text, category, priority, status,
      assignedTo: assigned?._id || null, assignedToName: assigned?.name || '',
      createdAt: at(createdDays, first.h, first.m),
    });
    let last;
    for (const msg of thread) {
      const when = at(msg.d ?? createdDays, msg.h, msg.m);
      last = await ins(TicketMessage, {
        ticket: t._id, senderType: msg.by, sender: msg.by === 'admin' ? office._id : aarav._id,
        senderName: msg.by === 'admin' ? office.name : fullName(aarav), text: msg.text, createdAt: when,
      });
      if (msg.by === 'admin' && !t.firstActionAt) t.firstActionAt = when;
    }
    t.messageCount = thread.length;
    t.lastMessageAt = last.createdAt;
    t.lastMessageSnippet = last.text.slice(0, 120);
    t.lastMessageBy = thread[thread.length - 1].by;
    if (status === 'resolved') t.resolvedAt = last.createdAt;
    t.updatedAt = last.createdAt;
    await t.save({ timestamps: false });
    return t;
  };
  await ticket({
    subject: 'Science chapter 7 video does not play', category: 'technical', status: 'resolved', priority: 'medium', createdDays: -12, assigned: office,
    thread: [
      { by: 'user', h: 18, m: 5, text: 'The video for Science chapter 7 (Conservation of Plants and Animals) keeps loading and never starts. Other videos work fine.' },
      { by: 'admin', h: 19, m: 40, text: 'Thanks Aarav, we can see the problem. The video file is being re-uploaded and should work by tomorrow morning.' },
      { by: 'user', d: -11, h: 7, m: 50, text: 'It is working now. Thank you!' },
      { by: 'admin', d: -11, h: 9, m: 15, text: 'Glad it works. Marking this as resolved — happy learning!' },
    ],
  });
  await ticket({
    subject: 'Olympiad payment failed but money deducted', category: 'payments', status: 'in_progress', priority: 'high', createdDays: -2, assigned: office,
    thread: [
      { by: 'user', h: 20, m: 10, text: 'I tried to buy the Maths Olympiad Prep course with UPI. The app said payment failed but ₹1499 was deducted from my father\'s account. I paid again and that one worked.' },
      { by: 'admin', d: -1, h: 10, m: 30, text: 'Hello Aarav, we checked with Razorpay. The first payment was not captured, so the bank will refund ₹1499 automatically within 5–7 working days. We will keep this ticket open until the refund reaches you.' },
    ],
  });

  // ---- Orders -------------------------------------------------------------------------
  const olympiad = await Course.findById(ids.extraCourses.olympiad);
  const coding = await Course.findById(ids.extraCourses.coding);
  const olyEnr = await Enrollment.findOne({ user: aarav._id, course: olympiad._id });
  const codeEnr = await Enrollment.findOne({ user: aarav._id, course: coding._id });
  const order = (o) => ins(PaymentOrder, { user: aarav._id, itemType: 'course', currency: 'INR', ...o });
  await order({
    course: coding._id, courseName: coding.name, courseThumb: coding.thumbnailUrl, priceType: 'free', amount: 0,
    status: codeEnr ? 'enrolled' : 'paid', enrollment: codeEnr?._id || null, finalizedBy: 'free', createdAt: at(-40, 16, 20),
  });
  await order({
    course: olympiad._id, courseName: olympiad.name, courseThumb: olympiad.thumbnailUrl, priceType: 'paid', amount: 1499,
    razorpayOrderId: 'order_PqX81mLc2Tn4Vb', status: 'failed', createdAt: at(-2, 20, 2),
  });
  await order({
    course: olympiad._id, courseName: olympiad.name, courseThumb: olympiad.thumbnailUrl, priceType: 'paid', amount: 1499,
    razorpayOrderId: 'order_PqXA4nRt7Kw2Lm', paymentRef: 'pay_PqXB9sHd3Fy6Qe',
    status: olyEnr ? 'enrolled' : 'paid', enrollment: olyEnr?._id || null, finalizedBy: 'verify', createdAt: at(-2, 20, 14),
  });

  // ---- Community feed -------------------------------------------------------------------
  const posts = [];
  const post = async (author, isAdmin, text, createdAt, extra = {}) => {
    const p = await ins(FeedPost, {
      authorType: isAdmin ? 'admin' : 'user', author: author._id, authorName: isAdmin ? author.name : fullName(author),
      text, createdAt, ...extra,
    });
    posts.push(p);
    return p;
  };
  const pSports = await post(principal, true, 'Annual Sports Day is on Saturday, 19 December! 🏃‍♀️ Practice for the relay and 100 m races runs every day after school this week. Parents are welcome from 9 AM.', at(-3, 9, 0), { pinned: true, media: [{ url: MEDIA.img('nityam-sports', 800, 450), type: 'image', name: 'sports-day.jpg' }] });
  const pExpo = await post(tSci, true, 'Well done, Class 8! Our Science Exhibition had 42 models this year. Special mention for the rain-water harvesting model by 8-A.', at(-6, 15, 30), { media: [{ url: MEDIA.img('nityam-science-expo', 800, 450), type: 'image', name: 'exhibition.jpg' }] });
  const pAarav = await post(aarav, false, 'Our team\'s rain-water harvesting model at the exhibition 🌧️ Thanks Rajesh sir for helping us fix the pump!', at(-5, 18, 45), { media: [{ url: MEDIA.img('nityam-rainwater-model', 800, 600), type: 'image', name: 'model.jpg' }] });
  const pKabir = await post(kabir, false, 'Does anyone have a trick to remember the squares from 11 to 25? Maths test on Thursday 😅', at(-1, 19, 10));
  const pDiya = await post(diya, false, 'Finished reading "The Jungle Book" for the English book review. Highly recommend chapter 3!', at(-4, 20, 0));
  const pAnanya = await post(ananya, false, 'Practising for the inter-house quiz. Fun fact: the Indian national calendar is based on the Saka era 📅', at(-2, 17, 25));

  const comments = [
    [pSports, aarav, 'Can\'t wait! Our house is going to win the relay 💪', at(-3, 10, 5)],
    [pSports, diya, 'Is the march-past practice also after school?', at(-3, 11, 20)],
    [pSports, principal, 'Yes Diya, march-past practice is at 2:30 PM on Wednesday and Thursday.', at(-3, 12, 0), true],
    [pExpo, ananya, 'Thank you ma\'am! It was so much fun.', at(-6, 17, 0)],
    [pAarav, kabir, 'The pump looked amazing 👏', at(-5, 19, 10)],
    [pAarav, diya, 'Great work Aarav!', at(-5, 20, 2)],
    [pKabir, aarav, 'For 15², 25² etc: take the first digit n, do n × (n+1) and write 25 after it. 15² → 1×2 = 2 → 225!', at(-1, 19, 40)],
    [pKabir, ananya, 'I write them on flash cards and revise 5 every night.', at(-1, 20, 15)],
    [pDiya, aarav, 'Adding it to my list 📚', at(-4, 21, 0)],
  ];
  for (const [p, who, text, createdAt, isAdmin] of comments) {
    await ins(FeedComment, { post: p._id, authorType: isAdmin ? 'admin' : 'user', author: who._id, authorName: isAdmin ? who.name : fullName(who), text, createdAt });
  }

  const reactions = [
    [pSports, aarav, 'like'], [pSports, diya, 'emoji', '🔥'], [pSports, kabir, 'like'], [pSports, ananya, 'emoji', '🎉'],
    [pExpo, aarav, 'emoji', '👏'], [pExpo, diya, 'like'], [pExpo, ananya, 'like'],
    [pAarav, diya, 'like'], [pAarav, kabir, 'emoji', '👏'], [pAarav, ananya, 'like'],
    [pKabir, aarav, 'like'], [pKabir, ananya, 'like'],
    [pDiya, ananya, 'like'], [pDiya, aarav, 'emoji', '❤️'],
    [pAnanya, aarav, 'like'], [pAnanya, kabir, 'like'], [pAnanya, diya, 'dislike'],
  ];
  for (const [p, who, kind, emoji = ''] of reactions) {
    await FeedReaction.create({ post: p._id, user: who._id, userName: fullName(who), kind, emoji });
  }
  // Denormalised counters, as feedService.recountPost would compute them.
  for (const p of posts) {
    const rs = reactions.filter((r) => r[0] === p);
    const emoji = {};
    for (const r of rs) if (r[2] === 'emoji') emoji[r[3]] = (emoji[r[3]] || 0) + 1;
    await FeedPost.updateOne({ _id: p._id }, {
      $set: {
        likeCount: rs.filter((r) => r[2] === 'like').length,
        dislikeCount: rs.filter((r) => r[2] === 'dislike').length,
        emojiCounts: emoji,
        commentCount: comments.filter((c) => c[0] === p).length,
      },
    }, { timestamps: false });
  }

  // ---- Discussion groups -------------------------------------------------------------------
  const sciCourse = await Course.findById(ids.courses.sci);
  const groups = [
    {
      doc: { type: 'course', course: sciCourse._id, name: 'Class 8 Science', description: 'Doubts, notes and project talk for Class 8 Science.', createdAt: at(-30, 9, 0) },
      readUpTo: -1, // Aarav has read up to yesterday → today's messages show as unread
      msgs: [
        [diya, 'Has anyone finished the worksheet on microorganisms?', -3, 17, 5],
        [kabir, 'Almost. Q6 about yeast is confusing.', -3, 17, 12],
        [aarav, 'Yeast is a fungus that does fermentation — it turns sugar into alcohol and CO₂. That\'s why dough rises.', -3, 17, 20, { replyTo: 1 }],
        [kabir, 'Thanks Aarav, that makes sense now 🙌', -3, 17, 26],
        [tSci, 'Reminder: bring your lab notebooks tomorrow for the curd-setting activity.', -2, 8, 30, { admin: true }],
        [ananya, 'Which chapter is in Friday\'s unit test?', -1, 19, 0],
        [diya, 'Chapters 2 and 3 — microorganisms and synthetic fibres.', -1, 19, 4, { replyTo: 5 }],
        [aarav, 'I made short notes for synthetic fibres, sharing here 👇', 0, 7, 45, { media: [{ url: MEDIA.pdf, type: 'file', name: 'Synthetic-fibres-notes.pdf' }] }],
        [ananya, 'Life saver! Thank you 😄', 0, 8, 2],
      ],
    },
    {
      doc: { type: 'custom', course: null, name: 'Olympiad Circle — 8A', description: 'Maths Olympiad practice: daily puzzle and doubts.', createdBy: tMath._id, createdAt: at(-20, 10, 0) },
      readUpTo: 0,
      msgs: [
        [tMath, 'Puzzle of the day: what is the smallest number divisible by 1 to 10?', -2, 7, 0, { admin: true }],
        [kabir, '2520!', -2, 7, 35],
        [aarav, 'Yes 2520 — LCM of 8, 9, 5 and 7 = 8 × 9 × 5 × 7.', -2, 7, 41, { replyTo: 0 }],
        [ananya, 'Is the mock test on Sunday at 10 AM?', -1, 18, 20],
        [diya, 'Yes, 10 to 11 AM on the app.', -1, 18, 31, { replyTo: 3 }],
      ],
    },
  ];
  for (const g of groups) {
    const group = await ins(DiscussionGroup, { ...g.doc, memberCount: pupils.length });
    for (const p of pupils) {
      await GroupMembership.create({ group: group._id, user: p._id, joinedAt: g.doc.createdAt, lastReadAt: p === aarav ? at(g.readUpTo, 23, 59) : at(0) });
    }
    const made = [];
    for (const [who, text, d, h, m, opt = {}] of g.msgs) {
      const isAdmin = !!opt.admin;
      const parent = opt.replyTo != null ? made[opt.replyTo] : null;
      const msg = await ins(Message, {
        group: group._id, sender: who._id, senderType: isAdmin ? 'admin' : 'user', senderName: isAdmin ? who.name : fullName(who),
        text, media: opt.media || [], createdAt: at(d, h, m),
        ...(parent ? { replyTo: parent._id, replySnapshot: { messageId: parent._id, senderName: parent.senderName, senderType: parent.senderType, text: parent.text.slice(0, 160) } } : {}),
      });
      made.push(msg);
    }
    const last = made[made.length - 1];
    await DiscussionGroup.updateOne({ _id: group._id }, {
      $set: { messageCount: made.length, lastMessageAt: last.createdAt, lastMessagePreview: (last.text || '📎 Attachment').slice(0, 120), lastMessageSender: last.senderName },
    }, { timestamps: false });
  }

  const counts = {
    faqs: await Faq.countDocuments(), tickets: await SupportTicket.countDocuments(), ticketMessages: await TicketMessage.countDocuments(),
    orders: await PaymentOrder.countDocuments(), posts: await FeedPost.countDocuments(), comments: await FeedComment.countDocuments(),
    reactions: await FeedReaction.countDocuments(), groups: await DiscussionGroup.countDocuments(), memberships: await GroupMembership.countDocuments(),
    messages: await Message.countDocuments(),
  };
  console.log('[community]', JSON.stringify(counts), olyEnr ? '' : '(no olympiad Enrollment yet — paid order shows access "none")');
  return counts;
}

if (isMain(import.meta.url)) {
  run().then(() => mongoose.disconnect()).then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
}
