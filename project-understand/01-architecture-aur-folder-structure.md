# Point 1: Architecture aur Folder Structure

## Poora project ek nazar mein

```
                    ┌────────────────────────────┐
   Student/Parent → │  nityam-app-web (Frontend) │  Browser/phone par dikhne wali screen
   (browser)        │  Next.js + React           │
                    └─────────────┬──────────────┘
                                  │  HTTP (Axios) + Socket.io (chat)
                                  ▼
                    ┌────────────────────────────┐
                    │  nityam-backend (Backend)  │  Logic, login, rules
                    │  Node.js + Express         │
                    └─────────────┬──────────────┘
                                  │  Mongoose
                                  ▼
                    ┌────────────────────────────┐
                    │  MongoDB (Database)        │  Saara data
                    └────────────────────────────┘
```

Seedhi baat: **frontend dikhata hai, backend sochta hai, database yaad rakhta hai.**

---

## `Lms nityam/` ke folders

| Folder | Kya hai | Kisne banaya |
|---|---|---|
| `nityam-app-web/` | **Frontend**: student dashboard | Company (GitLab repo) |
| `nityam-backend/` | **Backend**: API server | Company |
| `mock-api/` | Nakli backend, sirf UI dekhne ke liye | Humne banaya, sirf local |
| `local-seed/` | Local DB `nityam_local` mein test data daalne wali scripts | Humne banaya, sirf local |
| `project-understand/` | Ye notes | Aapke apne notes |

Aapka roz ka kaam zyadatar `nityam-app-web/` mein hoga.

---

## Frontend: `nityam-app-web/`

```
nityam-app-web/
├── src/
│   ├── app/          ← PAGES: har folder = ek URL (jaise app/(student)/results → /results)
│   ├── components/   ← UI ke tukde (sidebar AppShell, cards, buttons)
│   ├── lib/          ← Helper code: api.js (backend ko call karna), dusre utils
│   ├── store/        ← Redux: login user ki jaankari
│   └── fonts/        ← Font files
├── public/           ← Images, icons (seedhe URL se milte hain)
├── package.json      ← Kaunsi libraries hain + scripts (npm run dev/build)
├── next.config.mjs   ← Next.js ki settings
├── ecosystem.config.cjs ← pm2 config: server par app kaise chalegi (port 3100)
├── CLAUDE.md / AGENTS.md ← Team ke niyam (jaise har page mobile responsive ho)
└── .gitlab-ci.yml    ← Pipeline: build → approval → deploy
```

---

## Backend: `nityam-backend/src/`

```
src/
├── server.js / app.js  ← Server shuru yahan se hota hai
├── routes/        ← URL → kaunsa controller (jaise /api/v1/users/me/...)
├── controllers/   ← Request aane par kya karna hai
├── services/      ← Bada business logic (ranking, enrollment...)
├── models/        ← MongoDB collections ka dhaancha (149 models)
├── middleware/    ← Har request se pehle check (login hai? permission hai?)
├── tenancy/       ← Kai schools ek DB mein (schoolId se alag)
├── socket/        ← Live chat (Socket.io)
├── queue/ + worker.js ← Background kaam (notifications waghairah)
├── notifications/ ← SMS/WhatsApp/push
├── config/        ← Settings (.env padhna)
└── utils/, cache/, plugins/, data/, assets/, scripts/
```

Backend ko sirf samajhna hai. Badlav frontend mein hi karne hain, jab tak team na kahe.

---

## Yaad rakhne wali baat

**Har page `src/app/` mein ek folder hai.**
Agar `/homework` page badalna hai, to file milegi `src/app/(student)/homework/page.js`.
Results page ka scrollbar bhi isi tarah dhoondha gaya tha.
