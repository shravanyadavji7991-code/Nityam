/*
 * Account extras, help and the older community pages:
 * community feed, course discussion groups, support tickets, orders, FAQs and uploads.
 * All in-memory; posts/messages/tickets created at runtime live until the server restarts.
 */
const { raw, iso, newId, MEDIA, USER, TEACHERS, SUBJECTS } = require("../lib");

const ME = USER.id;
const notFound = (what) => raw({ status: 404, body: { success: false, message: `${what} not found` } });
const listEnvelope = (list, query, defLimit = 20) => {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.max(1, Number(query.limit) || defLimit);
  const items = list.slice((page - 1) * limit, page * limit);
  return raw({
    status: 200,
    body: { success: true, message: "OK", data: items, meta: { page, limit, total: list.length, totalPages: Math.ceil(list.length / limit) || 1, hasMore: page * limit < list.length } },
  });
};

/* ------------------------------------------------------------------ FEED */

const FEED = [
  {
    id: "post-1", author: "ops-1", authorName: "Nityam Public School", isOps: true, pinned: true,
    text: "Annual Sports Day is on Saturday! Reporting time 7:30 AM in house T-shirts. Parents are welcome from 9 AM. 🏃‍♀️🏆",
    media: [{ url: MEDIA.img("sportsday"), type: "image", name: "sports-day.jpg" }],
    likeCount: 42, dislikeCount: 0, emojiCounts: { "🔥": 12, "👏": 9 }, myReaction: { kind: "like" }, commentCount: 2, createdAt: iso(-1, 9),
  },
  {
    id: "post-2", author: "stu-7", authorName: "Diya Mehta", isOps: false, pinned: false,
    text: "Can someone explain why the angles of a quadrilateral add up to 360°? I get the triangle trick but not why we split it into two.",
    media: [], likeCount: 8, dislikeCount: 0, emojiCounts: { "🎯": 2 }, myReaction: null, commentCount: 2, createdAt: iso(-1, 18, 20),
  },
  {
    id: "post-3", author: ME, authorName: USER.name, isOps: false, pinned: false,
    text: "Made a working model of the water cycle for the Science exhibition 🌧️ Thanks Gupta sir for the idea!",
    media: [{ url: MEDIA.img("watercycle"), type: "image", name: "model.jpg" }, { url: MEDIA.img("watercycle2"), type: "image", name: "model-2.jpg" }],
    likeCount: 15, dislikeCount: 0, emojiCounts: { "❤️": 4, "👏": 3 }, myReaction: null, commentCount: 1, createdAt: iso(-3, 16),
  },
  {
    id: "post-4", author: "stu-12", authorName: "Kabir Singh", isOps: false, pinned: false,
    text: "Reminder: the Hindi poem recitation practice is in the library after lunch tomorrow.",
    media: [], likeCount: 5, dislikeCount: 1, emojiCounts: {}, myReaction: null, commentCount: 0, createdAt: iso(-5, 13),
  },
];

const COMMENTS = [
  { id: "cm-1", post: "post-1", author: "stu-7", authorName: "Diya Mehta", isOps: false, text: "Is the 4×100 relay final also on Saturday?", media: [], createdAt: iso(-1, 10) },
  { id: "cm-2", post: "post-1", author: "ops-1", authorName: "Nityam Public School", isOps: true, text: "Yes Diya, finals start at 11 AM.", media: [], createdAt: iso(-1, 11) },
  { id: "cm-3", post: "post-2", author: "stu-12", authorName: "Kabir Singh", isOps: false, text: "Draw one diagonal — you get two triangles, each 180°. 180 + 180 = 360!", media: [], createdAt: iso(-1, 19) },
  { id: "cm-4", post: "post-2", author: ME, authorName: USER.name, isOps: false, text: "Neha ma'am showed it in class with paper cut-outs too, try tearing the corners and joining them.", media: [], createdAt: iso(-1, 20) },
  { id: "cm-5", post: "post-3", author: "stu-7", authorName: "Diya Mehta", isOps: false, text: "This looks amazing 😍", media: [], createdAt: iso(-3, 17) },
];

const findPost = (id) => FEED.find((p) => p.id === id);
const sortedFeed = () => [...FEED].sort((a, b) => (b.pinned - a.pinned) || (new Date(b.createdAt) - new Date(a.createdAt)));

function react(post, kind, emoji) {
  const prev = post.myReaction;
  const undo = (r) => {
    if (!r) return;
    if (r.kind === "like") post.likeCount = Math.max(0, post.likeCount - 1);
    else if (r.kind === "dislike") post.dislikeCount = Math.max(0, post.dislikeCount - 1);
    else if (r.kind === "emoji") {
      post.emojiCounts[r.emoji] = (post.emojiCounts[r.emoji] || 1) - 1;
      if (post.emojiCounts[r.emoji] <= 0) delete post.emojiCounts[r.emoji];
    }
  };
  undo(prev);
  const same = prev && prev.kind === kind && (kind !== "emoji" || prev.emoji === emoji);
  if (same) { post.myReaction = null; return; }
  if (kind === "like") post.likeCount += 1;
  else if (kind === "dislike") post.dislikeCount += 1;
  else if (kind === "emoji" && emoji) post.emojiCounts[emoji] = (post.emojiCounts[emoji] || 0) + 1;
  post.myReaction = kind === "emoji" ? { kind, emoji } : { kind };
}

/* ---------------------------------------------------------------- GROUPS */

const subj = (key) => SUBJECTS.find((s) => s.key === key);
const GROUPS = [
  { id: "grp-math", name: "Class 8 A · Mathematics", course: { id: subj("math").id, title: subj("math").title, thumbnailUrl: MEDIA.img("grp-math", 200, 200) }, memberCount: 38, unread: true },
  { id: "grp-sci", name: "Class 8 A · Science", course: { id: subj("sci").id, title: subj("sci").title, thumbnailUrl: MEDIA.img("grp-sci", 200, 200) }, memberCount: 37, unread: false },
];

const gm = (group, id, sender, senderName, senderType, text, createdAt, extra = {}) => ({
  id, group, sender, senderName, senderType, text, media: [], pinned: false, replySnapshot: null, audio: null, createdAt, ...extra,
});
const T = TEACHERS;
const MESSAGES = [
  gm("grp-math", "gm-1", T.math.id, "Support team", "admin", "Chapter 6 worksheet (Squares & Square Roots) is uploaded in Notes. Submit by Friday.", iso(-2, 10), { pinned: true }),
  gm("grp-math", "gm-2", "stu-7", "Diya Mehta", "user", "Ma'am, is Q14 using the long-division method?", iso(-2, 17)),
  gm("grp-math", "gm-3", ME, USER.name, "user", "I think yes, the number is 7 digits so prime factorisation is too long.", iso(-2, 17, 12)),
  gm("grp-math", "gm-4", "stu-12", "Kabir Singh", "user", "Got 2,401 = 49² 👍", iso(-1, 19, 5)),
  gm("grp-math", "gm-5", "stu-7", "Diya Mehta", "user", "Thanks! Here's my rough work.", iso(0, 8, 40), {
    media: [{ url: MEDIA.img("roughwork", 600, 800), type: "image", name: "rough-work.jpg" }],
    replySnapshot: { id: "gm-4", senderName: "Kabir Singh", text: "Got 2,401 = 49² 👍" },
  }),
  gm("grp-sci", "gm-6", T.sci.id, "Support team", "admin", "Lab practical on Monday: bring your lab coat and the Combustion & Flame notebook.", iso(-4, 9), { pinned: true }),
  gm("grp-sci", "gm-7", "stu-21", "Ishaan Rao", "user", "Which zone of the candle flame is the hottest?", iso(-3, 18)),
  gm("grp-sci", "gm-8", ME, USER.name, "user", "The outer, blue zone — complete combustion happens there.", iso(-3, 18, 20)),
  gm("grp-sci", "gm-9", "stu-21", "Ishaan Rao", "user", "", iso(-3, 18, 30), { audio: { url: MEDIA.mp4, durationSec: 7 } }),
];

function groupView(g) {
  const msgs = MESSAGES.filter((m) => m.group === g.id);
  const last = msgs[msgs.length - 1];
  return {
    ...g,
    lastMessageAt: last ? last.createdAt : null,
    lastMessagePreview: last ? last.text || (last.audio ? "🎤 Voice note" : last.media.length ? "📷 Photo" : "") : "",
    lastMessageSender: last ? (last.sender === ME ? "You" : last.senderType === "admin" ? "Support team" : last.senderName) : "",
  };
}

/* --------------------------------------------------------------- SUPPORT */

const TICKETS = [
  {
    id: "tkt-1", subject: "Homework upload stuck at 90%", category: "technical", status: "resolved",
    description: "When I upload my Science homework PDF it stays at 90% and never finishes.", attachments: [], createdAt: iso(-9, 19),
  },
  {
    id: "tkt-2", subject: "Olympiad batch fee paid twice", category: "payments", status: "in_progress",
    description: "Money was debited twice for the Maths Olympiad batch on my father's card.", attachments: [], createdAt: iso(-2, 20),
  },
];
const TMSG = [
  { id: "tm-1", ticket: "tkt-1", senderType: "user", senderName: USER.name, text: "When I upload my Science homework PDF it stays at 90% and never finishes.", attachments: [{ url: MEDIA.img("tkt-shot", 800, 500), type: "image", name: "screenshot.png" }], createdAt: iso(-9, 19) },
  { id: "tm-2", ticket: "tkt-1", senderType: "admin", senderName: "Ritu (Support)", text: "Hi Aarav, the file is 38 MB — the limit for homework is 25 MB. Could you compress it or upload photos of the pages instead?", attachments: [], createdAt: iso(-8, 10) },
  { id: "tm-3", ticket: "tkt-1", senderType: "user", senderName: USER.name, text: "Uploaded as photos, it worked. Thank you!", attachments: [], createdAt: iso(-8, 18) },
  { id: "tm-4", ticket: "tkt-1", senderType: "admin", senderName: "Ritu (Support)", text: "Great! Marking this as resolved. 😊", attachments: [], createdAt: iso(-8, 18, 30) },
  { id: "tm-5", ticket: "tkt-2", senderType: "user", senderName: USER.name, text: "Money was debited twice for the Maths Olympiad batch on my father's card.", attachments: [], createdAt: iso(-2, 20) },
  { id: "tm-6", ticket: "tkt-2", senderType: "admin", senderName: "Accounts Office", text: "We can see one successful and one failed payment. The failed amount is auto-refunded by the bank in 5–7 working days. We'll confirm here once it's reversed.", attachments: [], createdAt: iso(-1, 11) },
];

function ticketView(t) {
  const msgs = TMSG.filter((m) => m.ticket === t.id);
  const last = msgs[msgs.length - 1];
  return { ...t, messageCount: msgs.length, lastMessageAt: last ? last.createdAt : t.createdAt, lastMessageSnippet: last ? last.text : t.description };
}
const sortedTickets = () => TICKETS.map(ticketView).sort((a, b) => new Date(b.lastMessageAt) - new Date(a.lastMessageAt));

/* ---------------------------------------------------------------- ORDERS */

const ORDERS = [
  {
    id: "ord-3", number: "NTY-2026-00418", itemType: "course", courseId: "co-coding", courseName: "Coding for Kids — Scratch to Python", itemLabel: "Coding for Kids",
    courseThumb: MEDIA.img("co-coding", 200, 200), amount: 1499, priceType: "paid", state: "failed", access: "none", addedByTeam: false,
    couponCode: null, razorpayOrderId: "order_Pq8xZmK2LwA1", paymentRef: null, createdAt: iso(-6, 21, 10),
  },
  {
    id: "ord-2", number: "NTY-2026-00391", itemType: "course", courseId: "co-olympiad", courseName: "Maths Olympiad Prep — Level 2", itemLabel: "Maths Olympiad",
    courseThumb: MEDIA.img("co-olympiad", 200, 200), amount: 2499, priceType: "paid", state: "successful", access: "active", addedByTeam: false,
    couponCode: "EARLYBIRD20", razorpayOrderId: "order_Pn3vYtQ9RkB7", paymentRef: "pay_Pn3wE1hJx6Ud", createdAt: iso(-12, 19, 45),
  },
  {
    id: "ord-1", number: "NTY-2026-00102", itemType: "course", courseId: SUBJECTS[0].id, courseName: SUBJECTS[0].title, itemLabel: SUBJECTS[0].subject,
    courseThumb: "", amount: 0, priceType: "free", state: "successful", access: "active", addedByTeam: true,
    couponCode: null, razorpayOrderId: null, paymentRef: null, createdAt: iso(-200, 10),
  },
];

/* ------------------------------------------------------------------ FAQS */

const FAQS = [
  {
    category: "Homework & assignments",
    items: [
      { id: "faq-1", question: "How do I submit my homework?", answer: "<p>Open <b>Homework</b>, choose the assignment and tap <b>Submit</b>. You can attach photos of your notebook or a PDF.</p>" },
      { id: "faq-2", question: "Can I resubmit after the teacher has checked it?", answer: "<p>Only if your teacher marks it as <b>Needs changes</b>. You will then see a <b>Resubmit</b> button on the assignment.</p>" },
    ],
  },
  {
    category: "Exams & results",
    items: [
      { id: "faq-3", question: "When will my half-yearly results appear?", answer: "<p>Results are published within 10 school days of the last paper. You'll get a notification when your report card is ready.</p>" },
      { id: "faq-4", question: "What happens if my internet drops during an online test?", answer: "<p>Your answers are saved as you go. Open the test again before the timer ends and continue from where you stopped.</p>" },
    ],
  },
  {
    category: "Attendance & leave",
    items: [
      { id: "faq-5", question: "How do I apply for leave?", answer: "<p>Your parent can apply from the <b>Leave</b> page in the family app. The class teacher approves it.</p>" },
    ],
  },
  {
    category: "Account & sign-in",
    items: [
      { id: "faq-6", question: "I forgot my password. What should I do?", answer: "<p>Ask your parent to sign in with their mobile number and PIN, or contact the school office to reset it.</p>" },
      { id: "faq-7", question: "Why was I signed out on another phone?", answer: "<p>Each pupil can stay signed in on a limited number of devices. Signing in on a new one signs out the oldest. See <b>Profile → Devices</b>.</p>" },
    ],
  },
  {
    category: "Fees & payments",
    items: [
      { id: "faq-8", question: "Money was debited but the payment failed. Will I get it back?", answer: "<p>Yes. Failed payments are reversed by the bank automatically within 5–7 working days. If not, raise a ticket with the order number.</p>" },
    ],
  },
];

/* --------------------------------------------------------------- UPLOADS */

const UPLOAD_LIMITS = { image: 10, video: 500, file: 25 };
const kindOf = (ct = "") => (ct.startsWith("image/") ? "image" : ct.startsWith("video/") ? "video" : "file");
const sampleUrl = (ct, key) => {
  const k = kindOf(ct);
  return k === "image" ? MEDIA.img(key.replace(/[^a-z0-9]/gi, "").slice(-12) || "up") : k === "video" ? MEDIA.mp4 : MEDIA.pdf;
};
// Uploads PUT the bytes to this mock sink. It lives under /auth/ only because that prefix is
// public in server.js (the browser's PUT carries no cookie); it just accepts and discards.
const sinkUrl = (req, key, part) =>
  `http://${req.headers.host}/api/v1/auth/mock-upload/${encodeURIComponent(key)}${part ? `?part=${part}` : ""}`;
const MULTIPART = {}; // uploadId -> { key, contentType, parts:Set }

/* ---------------------------------------------------------------- ROUTES */

module.exports = [
  /* Upload sink (public; see above). */
  { method: "PUT", path: "/auth/mock-upload/:key", handler: () => null },

  /* Feed — specific paths first. */
  {
    method: "DELETE", path: "/feed/comments/:cid", handler: ({ params }) => {
      const i = COMMENTS.findIndex((c) => c.id === params.cid);
      if (i < 0) return notFound("Comment");
      const [c] = COMMENTS.splice(i, 1);
      const p = findPost(c.post);
      if (p) p.commentCount = Math.max(0, p.commentCount - 1);
      return null;
    },
  },
  { method: "GET", path: "/feed", handler: ({ query }) => listEnvelope(sortedFeed(), query, 10) },
  {
    method: "POST", path: "/feed", handler: ({ body }) => {
      const post = {
        id: newId("post"), author: ME, authorName: USER.name, isOps: false, pinned: false, text: body.text || "", media: body.media || [],
        likeCount: 0, dislikeCount: 0, emojiCounts: {}, myReaction: null, commentCount: 0, createdAt: iso(0),
      };
      FEED.unshift(post);
      return { post };
    },
  },
  { method: "GET", path: "/feed/:id", handler: ({ params }) => findPost(params.id) || notFound("Post") },
  {
    method: "DELETE", path: "/feed/:id", handler: ({ params }) => {
      const i = FEED.findIndex((p) => p.id === params.id);
      if (i < 0) return notFound("Post");
      FEED.splice(i, 1);
      return null;
    },
  },
  {
    method: "GET", path: "/feed/:id/comments", handler: ({ params, query }) =>
      findPost(params.id) ? listEnvelope(COMMENTS.filter((c) => c.post === params.id), query, 20) : notFound("Post"),
  },
  {
    method: "POST", path: "/feed/:id/comments", handler: ({ params, body }) => {
      const p = findPost(params.id);
      if (!p) return notFound("Post");
      const comment = { id: newId("cm"), post: p.id, author: ME, authorName: USER.name, isOps: false, text: body.text || "", media: body.media || [], createdAt: iso(0) };
      COMMENTS.push(comment);
      p.commentCount += 1;
      return { comment };
    },
  },
  {
    method: "POST", path: "/feed/:id/react", handler: ({ params, body }) => {
      const p = findPost(params.id);
      if (!p) return notFound("Post");
      react(p, body.kind, body.emoji);
      return { post: p, myReaction: p.myReaction };
    },
  },

  /* Discussion groups. */
  { method: "GET", path: "/groups", handler: () => GROUPS.map(groupView).sort((a, b) => new Date(b.lastMessageAt || 0) - new Date(a.lastMessageAt || 0)) },
  {
    method: "GET", path: "/groups/:id", handler: ({ params }) => {
      const g = GROUPS.find((x) => x.id === params.id);
      return g ? { group: groupView(g) } : notFound("Group");
    },
  },
  {
    method: "PUT", path: "/groups/:id/read", handler: ({ params }) => {
      const g = GROUPS.find((x) => x.id === params.id);
      if (g) g.unread = false;
      return null;
    },
  },
  { method: "POST", path: "/groups/:id/messages/:mid/report", handler: () => ({ reported: true }) },
  {
    method: "GET", path: "/groups/:id/messages", handler: ({ params, query }) => {
      if (!GROUPS.some((x) => x.id === params.id)) return notFound("Group");
      const all = MESSAGES.filter((m) => m.group === params.id); // ascending
      const limit = Math.max(1, Number(query.limit) || 30);
      let list;
      let hasMore = false;
      if (query.after) {
        const i = all.findIndex((m) => m.id === query.after);
        list = i < 0 ? [] : all.slice(i + 1);
      } else {
        const end = query.before ? Math.max(0, all.findIndex((m) => m.id === query.before)) : all.length;
        const start = Math.max(0, end - limit);
        list = all.slice(start, end);
        hasMore = start > 0;
      }
      return raw({ status: 200, body: { success: true, message: "OK", data: list, meta: { limit, hasMore } } });
    },
  },
  {
    method: "POST", path: "/groups/:id/messages", handler: ({ params, body }) => {
      const g = GROUPS.find((x) => x.id === params.id);
      if (!g) return notFound("Group");
      const reply = body.replyTo ? MESSAGES.find((m) => m.id === body.replyTo) : null;
      const m = gm(g.id, newId("gm"), ME, USER.name, "user", body.text || "", iso(0), {
        media: body.media || [],
        audio: body.audioUrl ? { url: body.audioUrl, durationSec: body.audioDurationSec || 0 } : null,
        replySnapshot: reply ? { id: reply.id, senderName: reply.senderName, text: reply.text || (reply.audio ? "🎤 Voice note" : "📷 Photo") } : null,
      });
      MESSAGES.push(m);
      return m;
    },
  },

  /* Support tickets. */
  { method: "GET", path: "/support/tickets", handler: ({ query }) => listEnvelope(sortedTickets(), query, 12) },
  {
    method: "POST", path: "/support/tickets", handler: ({ body }) => {
      const t = {
        id: newId("tkt"), subject: body.subject || "Untitled", category: body.category || "other", status: "open",
        description: body.description || "", attachments: body.attachments || [], createdAt: iso(0),
      };
      TICKETS.push(t);
      TMSG.push({ id: newId("tm"), ticket: t.id, senderType: "user", senderName: USER.name, text: t.description, attachments: t.attachments, createdAt: t.createdAt });
      return { ticket: ticketView(t) };
    },
  },
  {
    method: "GET", path: "/support/tickets/:id", handler: ({ params }) => {
      const t = TICKETS.find((x) => x.id === params.id);
      return t ? { ticket: ticketView(t), messages: TMSG.filter((m) => m.ticket === t.id) } : notFound("Ticket");
    },
  },
  {
    method: "POST", path: "/support/tickets/:id/messages", handler: ({ params, body }) => {
      const t = TICKETS.find((x) => x.id === params.id);
      if (!t) return notFound("Ticket");
      if (["resolved", "closed", "rejected"].includes(t.status)) t.status = "open"; // replying reopens
      const m = { id: newId("tm"), ticket: t.id, senderType: "user", senderName: USER.name, text: body.text || "", attachments: body.attachments || [], createdAt: iso(0) };
      TMSG.push(m);
      return m;
    },
  },

  /* Orders. */
  { method: "GET", path: "/users/me/orders", handler: () => ORDERS },
  {
    method: "GET", path: "/users/me/orders/:id", handler: ({ params }) => {
      const o = ORDERS.find((x) => x.id === params.id);
      return o ? { order: o, receiptAvailable: o.state === "successful" && !o.addedByTeam } : notFound("Order");
    },
  },

  /* FAQs (public). */
  { method: "GET", path: "/faqs", handler: () => ({ groups: FAQS }) },

  /* Uploads: single PUT and resumable multipart. */
  {
    method: "POST", path: "/uploads/sign", handler: ({ body, req }) => {
      const group = kindOf(body.contentType);
      const key = `${body.folder || "misc"}/${Date.now()}-${(body.filename || "file").replace(/[^\w.-]/g, "_")}`;
      return {
        key, method: "PUT", uploadUrl: sinkUrl(req, key), headers: { "Content-Type": body.contentType || "application/octet-stream" },
        publicUrl: sampleUrl(body.contentType, key), group, maxBytes: UPLOAD_LIMITS[group] * 1024 * 1024, expiresIn: 600,
      };
    },
  },
  {
    method: "POST", path: "/uploads/multipart/create", handler: ({ body }) => {
      const key = `${body.folder || "misc"}/${Date.now()}-${(body.filename || "file").replace(/[^\w.-]/g, "_")}`;
      const uploadId = newId("mpu");
      MULTIPART[uploadId] = { key, contentType: body.contentType, parts: new Set() };
      return { key, uploadId, partSize: 8 * 1024 * 1024, publicUrl: sampleUrl(body.contentType, key), maxBytes: UPLOAD_LIMITS[kindOf(body.contentType)] * 1024 * 1024 };
    },
  },
  {
    method: "POST", path: "/uploads/multipart/sign-part", handler: ({ body, req }) => {
      const s = MULTIPART[body.uploadId];
      if (!s) return notFound("Upload");
      s.parts.add(Number(body.partNumber));
      return { url: sinkUrl(req, body.key, body.partNumber), partNumber: Number(body.partNumber) };
    },
  },
  {
    method: "POST", path: "/uploads/multipart/status", handler: ({ body }) => {
      const s = MULTIPART[body.uploadId];
      if (!s) return notFound("Upload");
      return { key: s.key, uploadId: body.uploadId, parts: [...s.parts].map((partNumber) => ({ partNumber, size: 8 * 1024 * 1024 })) };
    },
  },
  {
    method: "POST", path: "/uploads/multipart/complete", handler: ({ body }) => {
      const s = MULTIPART[body.uploadId];
      const url = sampleUrl(s?.contentType, body.key || "upload");
      delete MULTIPART[body.uploadId];
      return { url, key: body.key };
    },
  },
];
