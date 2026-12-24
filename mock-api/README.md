# Nityam Mock API (nakli backend)

Asli backend ke bina **nityam-app-web** ko dekhne ke liye ek fake (mock) server.
Isme koi package install nahi karna padta, ye sirf Node se chalta hai.
Asli frontend code mein **koi badlav nahi** hai.

## Kaise chalayein

**Terminal 1 (mock backend):**
```bash
cd "/Users/shravanyadav1972/Desktop/Lms nityam/mock-api"
node server.js
```

**Terminal 2 (frontend):**
```bash
cd "/Users/shravanyadav1972/Desktop/Lms nityam/nityam-app-web"
npm run dev
```

Phir browser mein http://localhost:3000 kholiye.
Login ke liye **koi bhi 10 digit number** aur **koi bhi 4 digit PIN** daaliye (jaise 9876543210 / 1234).

## Frontend ko mock se kaise joda hai

`nityam-app-web/.env` mein bas ye ek line hai:
```
NEXT_PUBLIC_API_URL=http://localhost:4100/api/v1
```
`.env` Git mein nahi jaati, isliye GitLab par kuch nahi jayega.
Asli backend par wapas jaana ho to ye line badal dijiye aur `npm run dev` dobara chalaiye.

## Files

- `server.js`: server, login cookie, CORS, routes load karta hai
- `lib.js`: saajha data (student "Aarav Sharma", subjects, teachers) aur dates ke helpers
- `routes/core.js`: login, user, brand config
- `routes/school.js`: Today, timetable, attendance, leave, notices, policies, notifications, search
- `routes/learn.js`: subjects, lessons, videos, library, live classes, courses, shop
- `routes/exams.js`: homework, to-dos, exams, online tests, results, report cards, badges
- `routes/misc.js`: profile, help/support, FAQs, orders, feed, groups

Saari dates "aaj" ke hisaab se banti hain, to data kabhi purana nahi lagega.
Server band karke chalane par sab data reset ho jata hai.

## Naya feature banate waqt

Naye page ke liye nayi API chahiye to kisi `routes/*.js` file mein ek line jodiye:
```js
{ method: "GET", path: "/users/me/my-feature", handler: () => ({ items: [ ... ] }) },
```
Terminal mein laal **MISSING** dikhe to samjhiye frontend ne koi aisi API maangi jo mock mein abhi nahi hai.
