# Point 2 + 3: Frontend/Backend Directories aur Student Dashboard ka Entry Point

## Point 2: Frontend aur Backend kahan hain

| | Frontend | Backend |
|---|---|---|
| Folder | `nityam-app-web/` | `nityam-backend/` |
| Kaam | Screen dikhana | Data dena, login check, rules |
| Tech | Next.js 16 + React 19 (JavaScript) | Node.js + Express + MongoDB (Mongoose) |
| Local chalane ki command | `npm run dev` → http://localhost:3000 | `npm run dev:nosync` → http://localhost:4000 |
| Entry file | `src/app/layout.js` | `src/server.js` |
| Production | app-nityam.yugam.co (pm2, port 3100) | Company ka API server |

⚠️ Backend mein `npm run dev` / `npm start` **mat chalana**. Ye pehle production ka data (bachchon ki asli jaankari) copy karte hain. Local par hamesha `dev:nosync` ya `start:nosync` chalao.

### Frontend ki libraries (`package.json`)

| Library | Kaam |
|---|---|
| `next`, `react`, `react-dom` | App ka dhaancha |
| `@reduxjs/toolkit`, `react-redux` | Login user ki state |
| `axios` | Backend ko API call |
| `socket.io-client` | Live chat |
| `@react-oauth/google` | Google se login |
| `hls.js` | Video chalana |
| `katex` | Maths ke formula dikhana |
| `framer-motion` | Animation |
| `sonner` | Toast (chhote popup message) |
| `tailwindcss` | Styling |

---

## Point 3: Student Dashboard ka Entry Point

Next.js mein `main.js` jaisi ek file nahi hoti. App **layouts** ki parton se shuru hoti hai, jo ek ke andar ek lipti rehti hain:

```
src/app/layout.js                  ← 1. ROOT LAYOUT (har page isi ke andar)
  │   fonts, SEO title, <html><body>
  │
  └── src/components/Providers.js  ← 2. PROVIDERS (sab pages ko shared cheezein)
        │   Redux store, Brand, Upload, Toaster
        │   AuthBootstrap → app khulte hi /me call karke dekhta hai: login hai ya nahi
        │
        ├── src/app/page.js         ← 3. "/" URL: login hai → /today, nahi → /login
        │
        └── src/app/(student)/layout.js   ← 4. STUDENT LAYOUT
              │   har student page ko <AppShell> (sidebar + header) mein lapet-ta hai
              │
              └── src/components/AppShell.js  ← 5. Sidebar menu (NAV) + login guard
                    │   login nahi hai → /login bhej deta hai
                    │
                    └── src/app/(student)/today/page.js  ← 6. TODAY: dashboard ka home page
```

### Har file ka kaam

| # | File | Kya karti hai |
|---|---|---|
| 1 | `src/app/layout.js` | Sabse bahar ka frame: fonts (Jakarta, Inter), website title/SEO, `<Providers>` lagati hai |
| 2 | `src/components/Providers.js` | Redux store deti hai. `AuthBootstrap` app khulte hi `fetchMe()` chalata hai (backend se "main kaun hoon?" puchta hai). Session khatam ho to logout |
| 3 | `src/app/page.js` | `/` khulne par spinner dikhata hai, phir login hai to `nextRoute(user)` (aksar `/today`), nahi to `/login` |
| 4 | `src/app/(student)/layout.js` | `(student)` folder ke saare pages ko `AppShell` ke andar daalta hai |
| 5 | `src/components/AppShell.js` | Sidebar ka `NAV` menu, header. Agar `status === "unauthenticated"` ho to `/login` par bhej deta hai |
| 6 | `src/app/(student)/today/page.js` | **Student Dashboard ka asli home**: aaj ke periods, homework, results, notices |

### `src/lib/flow.js`: login ke baad kahan jaana hai

`nextRoute(user)` ye faisla karta hai:
1. Password badalna zaroori hai (`mustChangePassword`) → `/change-password`. Family PIN se login kiya ho to ye nahi hota.
2. Student nahi hai aur mobile ya onboarding baaki hai → `/onboarding`.
3. Login se pehle koi page khola tha → wahi page.
4. Warna → **`/today`**.

---

## `(student)` folder ka raaz

Folder ka naam brackets mein hai, isliye **URL mein nahi aata**:
- `src/app/(student)/results/page.js` → URL **`/results`** (na ki `/student/results`)

Brackets ka bas itna faayda hai ki andar ke saare pages ek hi layout (AppShell) share karte hain.

`(student)` ke andar ke pages:
`today, timetable, attendance, leave, homework, exams, online-exams, results, report-cards, sample-papers, practice, progress, subjects, library, ai-library, live, my-courses, learn, todos, calendar, notices, policies, badges, diary, shop`

`(student)` ke bahar ke pages, jo AppShell mein nahi hain ya apna frame rakhte hain:
`login, student-login, onboarding, change-password, home, feed, profile, faqs, support, courses, orders, notifications, groups, bookmarks, children, tests, attempts, upcoming, continue, delete-account`

---

## Backend ka entry point (sirf jaankari ke liye)

`nityam-backend/src/server.js`:
1. `connectDB()` → MongoDB se judna
2. `createApp()` (`app.js`) → Express app, saare routes `/api/v1/...`
3. `initSocket()` → chat ke liye Socket.io
4. `startWorker()` → background kaam (notifications)
5. Port 4000 par sunna shuru

---

## Yaad rakhne wali baat

**Naya student page banana ho** → `src/app/(student)/naya-page/page.js` banao. Sidebar aur login guard apne-aap mil jayenge. Menu mein dikhana ho to `AppShell.js` ke `NAV` mein jodna padega.
