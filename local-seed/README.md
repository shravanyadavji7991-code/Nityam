# Local test school (asli backend + local MongoDB)

Ye folder aapke **local MongoDB** ke `nityam_local` database mein ek nakli school ka data daalta hai.
Data **asli backend ke models** se daala jata hai, isliye collections, field aur links bilkul waise hi
bante hain jaise production mein. Backend aur frontend ke code mein **koi badlav nahi** hai.

- Sirf `nityam_local` database ko chhoota hai (safety check `_db.mjs` mein hai).
  Aapke doosre databases ko kuch nahi hota.
- Koi asli student ka data nahi hai.

## Teen cheezein chalani hain

**1. Data daalo** (jab bhi naya ya fresh data chahiye, aur dates "aaj" ke hisaab se ho jaati hain):
```bash
cd "/Users/shravanyadav1972/Desktop/Lms nityam/nityam-backend"
node ../local-seed/run-all.mjs
```

**2. Backend chalao** (`dev:nosync` hi chalana, warna backend production se data kheenchne ki koshish karega):
```bash
cd "/Users/shravanyadav1972/Desktop/Lms nityam/nityam-backend"
npm run dev:nosync
```

**3. Website chalao:**
```bash
cd "/Users/shravanyadav1972/Desktop/Lms nityam/nityam-app-web"
npm run dev
```
Website ki `.env` mein ye line honi chahiye: `NEXT_PUBLIC_API_URL=http://localhost:4000/api/v1`
(mock par jaana ho to `4100`).

Phir http://localhost:3000 kholiye. Login: number **9876543210**, PIN **1234**.

## Database dekhna (MongoDB Compass)

Connection: `mongodb://admin:secretpassword@localhost:27017/` → database **nityam_local**.

## Files

| File | Kya daalti hai |
|---|---|
| `_db.mjs` | connection, safety check, date helpers |
| `00-base.mjs` | database khaali karke: teachers, Class 8-A, 6 subjects, student Aarav, parent login |
| `10-school.mjs` | timetable, attendance, leave, notices, policies, calendar |
| `20-learn.mjs` | chapters, lessons, videos, notes, doubts, live classes, AI library |
| `30-exams.mjs` | homework, to-dos, exams, results, online tests, practice, badges |
| `40-community.mjs` | FAQs, help tickets, orders, feed, groups |
| `run-all.mjs` | sab ek ke baad ek chalata hai |

`node_modules` sirf backend ke `node_modules` ka shortcut hai.

## Class 10 (launch class) — `50-class10.mjs`

Class 10-A ke 6 subject (Hindi, Mathematics, Science, Social Science, English, Artificial Intelligence) — **koi sample paper nahi**, taaki Sample Papers page production jaisa dikhe (sab sealed packets).

| Login | Value |
|---|---|
| Student | Scholar No `SCH2001` (Riya Verma), password `Student@123` |
| Classmate | `SCH2002` (Arjun Mehra), password `Student@123` |
| Family | Mobile `9812345678`, PIN `2580` |

Akele chalana: `cd ../nityam-backend && node ../local-seed/50-class10.mjs` (dobara chalana safe hai — sirf apna purana data hatata hai). `run-all.mjs` ise apne-aap chalata hai.

**Practice bank (Class 10, 506 sawaal):** `00-base` poora DB khaali karta hai, isliye `run-all.mjs` ke baad ye bhi chalana:
`cd ../nityam-backend && npm run practice:seed` (sirf local; remote DB par script khud mana karti hai).

**Ek sample paper daal kar dekhna (Class 10 Science):**
`node ../local-seed/class10-sample-paper.mjs` (daalo) · `node ../local-seed/class10-sample-paper.mjs remove` (hatao)
