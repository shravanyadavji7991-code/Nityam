/* Sign-in, the signed-in pupil, and the school's brand config. */
const { raw, USER, iso } = require("../lib");

const SESSION_COOKIE = "mock_at=1; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000";
const CLEAR_COOKIE = "mock_at=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0";
const TOKENS = { accessToken: "mock-access", refreshToken: "mock-refresh" };

const signedIn = () =>
  raw({
    status: 200,
    headers: { "Set-Cookie": SESSION_COOKIE },
    body: { success: true, message: "Signed in", data: { user: USER, isNewUser: false, needsMobile: false, needsProfile: false, needsOnboarding: false, ...TOKENS } },
  });

module.exports = [
  { method: "POST", path: "/auth/family-login", handler: () => signedIn() },
  { method: "POST", path: "/auth/student-login", handler: () => signedIn() },
  { method: "POST", path: "/auth/device-limit/continue", handler: () => signedIn() },
  {
    method: "POST",
    path: "/auth/refresh",
    handler: ({ req, body }) =>
      /mock_at=1/.test(req.headers.cookie || "") || body.refreshToken
        ? raw({ status: 200, headers: { "Set-Cookie": SESSION_COOKIE }, body: { success: true, data: TOKENS } })
        : raw({ status: 401, body: { success: false, message: "Session expired" } }),
  },
  {
    method: "POST",
    path: "/auth/logout",
    handler: () => raw({ status: 200, headers: { "Set-Cookie": CLEAR_COOKIE }, body: { success: true, data: null } }),
  },
  {
    method: "GET",
    path: "/auth/sessions",
    handler: () => ({
      limit: 2,
      sessions: [
        { sid: "sess-1", current: true, device: "Chrome on macOS", ip: "127.0.0.1", lastSeenAt: iso(0), createdAt: iso(-3) },
        { sid: "sess-2", current: false, device: "Nityam app on Android", ip: "10.0.0.4", lastSeenAt: iso(-1), createdAt: iso(-20) },
      ],
    }),
  },
  { method: "POST", path: "/auth/sessions/:sid/revoke", handler: () => null },

  { method: "GET", path: "/users/me", handler: () => ({ user: USER }) },
  { method: "PATCH", path: "/users/me", handler: ({ body }) => ({ user: Object.assign(USER, body) }) },
  { method: "PUT", path: "/users/me/goal", handler: ({ body }) => ({ user: Object.assign(USER, { goal: body }) }) },
  { method: "POST", path: "/users/me/password", handler: () => ({ user: Object.assign(USER, { hasPassword: true, academic: { ...USER.academic, mustChangePassword: false } }) }) },
  { method: "POST", path: "/users/me/mobile/request-otp", handler: ({ body }) => ({ mobile: body.mobile, expiresAt: iso(0.01), devCode: "123456" }) },
  { method: "POST", path: "/users/me/mobile/verify-otp", handler: ({ body }) => ({ user: Object.assign(USER, { mobile: body.mobile, mobileVerified: true }) }) },
  { method: "POST", path: "/users/me/email/request-otp", handler: ({ body }) => ({ email: body.email, expiresAt: iso(0.01), devCode: "123456" }) },
  { method: "POST", path: "/users/me/email/verify-otp", handler: ({ body }) => ({ user: Object.assign(USER, { email: body.email, emailVerified: true }) }) },

  {
    method: "GET",
    path: "/config",
    handler: () => ({
      name: "Nityam",
      tagline: "Learn anything, anytime",
      logoUrl: "",
      faviconUrl: "",
      primaryColor: "",
      school: { name: "Nityam Public School", city: "Indore" },
      support: { email: "help@example.com", phone: "+91 90000 00000" },
      legal: { privacyUrl: "", termsUrl: "" },
      features: {},
    }),
  },
];
