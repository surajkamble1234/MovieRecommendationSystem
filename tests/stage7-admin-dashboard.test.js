const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs");
const ejs = require("ejs");

const modelPath = require.resolve("../src/models/adminmodel.js");
const mockModel = {};
require.cache[modelPath] = {
  id: modelPath,
  filename: modelPath,
  loaded: true,
  exports: mockModel
};

const controller = require("../src/controller/adminctrl.js");
const viewPath = path.join(__dirname, "..", "views", "admindashboard.ejs");

const createResponse = () => {
  let finish;
  const res = {
    statusCode: 200,
    done: new Promise((resolve) => {
      finish = resolve;
    }),
    status(code) {
      this.statusCode = code;
      return this;
    },
    render(view, locals) {
      this.view = view;
      this.locals = locals;
      finish();
      return this;
    },
    redirect(url) {
      this.redirectedTo = url;
      finish();
      return this;
    },
    json(payload) {
      this.payload = payload;
      finish();
      return this;
    },
    send(payload) {
      this.payload = payload;
      finish();
      return this;
    }
  };
  return res;
};

const awaitResponse = (res, label) => new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error("Timed out waiting for response: " + label)), 1000);
  res.done.then(() => {
    clearTimeout(timer);
    resolve();
  });
});

const captureConsoleError = async (fn) => {
  const original = console.error;
  const calls = [];
  console.error = (...args) => calls.push(args);
  try {
    const value = await fn();
    return { value, calls };
  } finally {
    console.error = original;
  }
};

const mockDashboardQueries = (overrides = {}) => {
  mockModel.viewalluser = overrides.viewalluser || (() => Promise.resolve([]));
  mockModel.allmovies = overrides.allmovies || (() => Promise.resolve([{ "count(*)": 0 }]));
  mockModel.viewreview = overrides.viewreview || (() => Promise.resolve([]));
  mockModel.viewrecommended = overrides.viewrecommended || (() => Promise.resolve([]));
};

const renderDashboard = (locals = {}) => ejs.renderFile(viewPath, {
  viewuserdata: [],
  stats: { users: 0, movies: 0, reviews: 0, recommendations: 0 },
  statErrors: { users: false, movies: false, reviews: false, recommendations: false },
  usersError: false,
  hasDashboardError: false,
  ...locals
});

const privateUsers = [
  {
    uid: 1,
    username: "admin",
    password: "plain-password-one",
    confirmpassword: "plain-password-one",
    email: "admin@example.com",
    contact: "1111111111",
    city: "Pune",
    role: "admin"
  },
  {
    uid: 2,
    username: "asha",
    password: "plain-password-two",
    confirmpassword: "plain-password-two",
    email: "asha@example.com",
    contact: "2222222222",
    city: "Mumbai",
    role: "user"
  }
];

test("Admin dashboard: unauthenticated request is not rendered and does not query the model", async () => {
  let called = false;
  mockDashboardQueries({
    viewalluser: () => {
      called = true;
      return Promise.resolve([]);
    }
  });

  const req = { session: {}, query: {}, params: {}, body: {} };
  const res = createResponse();
  controller.viewuseradmin(req, res);
  await new Promise((resolve) => setTimeout(resolve, 30));

  assert.equal(called, false);
  assert.equal(res.view, undefined);
});

test("Admin dashboard: populated data renders real statistics and safe users", async () => {
  mockDashboardQueries({
    viewalluser: () => Promise.resolve(privateUsers),
    allmovies: () => Promise.resolve([{ "count(*)": 12 }]),
    viewreview: () => Promise.resolve([{}, {}, {}]),
    viewrecommended: () => Promise.resolve([{}])
  });

  const req = { session: { isadmin: true }, query: {}, params: {}, body: {} };
  const res = createResponse();

  const { calls } = await captureConsoleError(async () => {
    controller.viewuseradmin(req, res);
    await awaitResponse(res, "admin dashboard populated");
  });

  assert.equal(res.statusCode, 200);
  assert.equal(res.view, "admindashboard.ejs");
  assert.deepEqual(res.locals.stats, { users: 2, movies: 12, reviews: 3, recommendations: 1 });
  assert.deepEqual(res.locals.statErrors, { users: false, movies: false, reviews: false, recommendations: false });
  assert.equal(res.locals.usersError, false);
  assert.equal(res.locals.hasDashboardError, false);
  assert.equal(res.locals.viewuserdata.length, 2);
  res.locals.viewuserdata.forEach((user) => {
    assert.deepEqual(Object.keys(user).sort(), ["city", "contact", "email", "role", "uid", "username"]);
  });
  assert.equal(JSON.stringify(res.locals).includes("plain-password"), false);
  assert.equal(calls.length, 0);

  const html = await renderDashboard(res.locals);
  assert.match(html, /Total Users/);
  assert.match(html, /Total Movies/);
  assert.match(html, /Total Reviews/);
  assert.match(html, /Popular Recommendations/);
  assert.match(html, /Welcome back, Administrator/);
  assert.match(html, />12</);
  assert.match(html, /admin@example\.com/);
  assert.match(html, /\/updateadmin\?userid=1/);
  assert.match(html, /\/delbyuser\?userid=1/);
  assert.equal(html.includes("plain-password"), false);
  assert.equal(/password/i.test(html.replace(/Update|Delete/g, "")), false);
});

test("Admin dashboard: legitimate empty results render zeros and empty-user state", async () => {
  mockDashboardQueries({
    viewalluser: () => Promise.resolve([]),
    allmovies: () => Promise.resolve([{ "count(*)": 0 }]),
    viewreview: () => Promise.resolve([]),
    viewrecommended: () => Promise.resolve([])
  });

  const req = { session: { isadmin: true }, query: {}, params: {}, body: {} };
  const res = createResponse();

  const { calls } = await captureConsoleError(async () => {
    controller.viewuseradmin(req, res);
    await awaitResponse(res, "admin dashboard empty");
  });

  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.locals.stats, { users: 0, movies: 0, reviews: 0, recommendations: 0 });
  assert.equal(res.locals.usersError, false);
  assert.equal(calls.length, 0);

  const html = await renderDashboard(res.locals);
  assert.match(html, /No users found/);
  assert.doesNotMatch(html, /User list unavailable/);
  assert.doesNotMatch(html, /Unavailable/);
});

test("Admin dashboard: failed movie statistic is reported separately from genuine zero values", async () => {
  const secret = "ER_PARSE_ERROR movies table internal detail";
  mockDashboardQueries({
    viewalluser: () => Promise.resolve([privateUsers[1]]),
    allmovies: () => Promise.reject(new Error(secret)),
    viewreview: () => Promise.resolve([]),
    viewrecommended: () => Promise.resolve([])
  });

  const req = { session: { isadmin: true }, query: {}, params: {}, body: {} };
  const res = createResponse();

  const { calls } = await captureConsoleError(async () => {
    controller.viewuseradmin(req, res);
    await awaitResponse(res, "admin dashboard partial failure");
  });

  assert.equal(res.statusCode, 500);
  assert.equal(res.view, "admindashboard.ejs");
  assert.equal(res.locals.stats.users, 1);
  assert.equal(res.locals.stats.movies, null);
  assert.equal(res.locals.stats.reviews, 0);
  assert.equal(res.locals.stats.recommendations, 0);
  assert.deepEqual(res.locals.statErrors, { users: false, movies: true, reviews: false, recommendations: false });
  assert.equal(res.locals.hasDashboardError, true);
  assert.equal(calls.length, 1);
  assert.match(String(calls[0][0]), /Admin dashboard movies lookup failed/);
  assert.equal(JSON.stringify(res.locals).includes(secret), false);

  const html = await renderDashboard(res.locals);
  assert.match(html, /Some dashboard data couldn't be loaded right now/);
  assert.match(html, /Unavailable/);
  assert.match(html, /asha@example\.com/);
  assert.equal(html.includes(secret), false);
});

test("Admin dashboard: failed users query shows distinct error state and logs context", async () => {
  const secret = "ER_ACCESS_DENIED userregister internal detail";
  mockDashboardQueries({
    viewalluser: () => Promise.reject(new Error(secret)),
    allmovies: () => Promise.resolve([{ "count(*)": 0 }]),
    viewreview: () => Promise.resolve([]),
    viewrecommended: () => Promise.resolve([])
  });

  const req = { session: { isadmin: true }, query: {}, params: {}, body: {} };
  const res = createResponse();

  const { calls } = await captureConsoleError(async () => {
    controller.viewuseradmin(req, res);
    await awaitResponse(res, "admin dashboard users failure");
  });

  assert.equal(res.statusCode, 500);
  assert.equal(res.locals.usersError, true);
  assert.equal(res.locals.statErrors.users, true);
  assert.equal(res.locals.stats.users, null);
  assert.equal(calls.length, 1);
  assert.match(String(calls[0][0]), /Admin dashboard users lookup failed/);
  assert.equal(JSON.stringify(res.locals).includes(secret), false);

  const html = await renderDashboard(res.locals);
  assert.match(html, /User list unavailable/);
  assert.doesNotMatch(html, /No users found/);
  assert.equal(html.includes(secret), false);
});

test("Admin dashboard: all rejected queries log each failed operation and return safe 500 page", async () => {
  const secrets = {
    users: "users-private-db-detail",
    movies: "movies-private-db-detail",
    reviews: "reviews-private-db-detail",
    recommendations: "recommendations-private-db-detail"
  };
  mockDashboardQueries({
    viewalluser: () => Promise.reject(new Error(secrets.users)),
    allmovies: () => Promise.reject(new Error(secrets.movies)),
    viewreview: () => Promise.reject(new Error(secrets.reviews)),
    viewrecommended: () => Promise.reject(new Error(secrets.recommendations))
  });

  const req = { session: { isadmin: true }, query: {}, params: {}, body: {} };
  const res = createResponse();

  const { calls } = await captureConsoleError(async () => {
    controller.viewuseradmin(req, res);
    await awaitResponse(res, "admin dashboard all failure");
  });

  assert.equal(res.statusCode, 500);
  assert.equal(calls.length, 4);
  const logText = calls.map((call) => String(call[0])).join(" | ");
  assert.match(logText, /Admin dashboard users lookup failed/);
  assert.match(logText, /Admin dashboard movies lookup failed/);
  assert.match(logText, /Admin dashboard reviews lookup failed/);
  assert.match(logText, /Admin dashboard recommendations lookup failed/);
  assert.deepEqual(res.locals.stats, { users: null, movies: null, reviews: null, recommendations: null });

  const html = await renderDashboard(res.locals);
  assert.equal(Object.values(secrets).some((secret) => html.includes(secret)), false);
  assert.equal(JSON.stringify(res.locals).includes("private-db-detail"), false);
});

test("Admin dashboard: template navigation, initial visibility, and responsive styles are correct", async () => {
  const html = await renderDashboard();
  assert.match(html, /href="\/useradminview"/);
  assert.match(html, /href="\/moviee"/);
  assert.match(html, /href="\/viewmovie"/);
  assert.match(html, /href="\/adminusers"/);
  assert.match(html, /href="\/reviewmovie"/);
  assert.equal(html.includes('href="/validadminn"'), false);
  assert.equal(html.includes("content-section"), false);
  assert.match(html, /id="users"/);
  assert.match(html, /\/moviegyan\.css/);
  assert.match(html, /\/admin\.css/);
  assert.equal(html.includes("bootstrap"), false);
  assert.equal(html.includes("cdn.jsdelivr.net"), false);
  assert.equal(html.includes("flaticon"), false);

  const css = fs.readFileSync(path.join(__dirname, "..", "public", "admin.css"), "utf8");
  assert.match(css, /@media \(max-width: 1100px\)/);
  assert.match(css, /@media \(max-width: 900px\)/);
  assert.match(css, /@media \(max-width: 767px\)/);
  assert.match(css, /@media \(max-width: 576px\)/);
  assert.match(css, /\.admin-sidebar\.is-open/);
  assert.match(css, /var\(--mg-gold\)/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
});

test("Admin dashboard: successful admin login renders dashboard with statistics", async () => {
  mockDashboardQueries({
    viewalluser: () => Promise.resolve([privateUsers[1]]),
    allmovies: () => Promise.resolve([{ "count(*)": 7 }]),
    viewreview: () => Promise.resolve([{}]),
    viewrecommended: () => Promise.resolve([])
  });
  mockModel.validadmindata = () => Promise.resolve([{ role: "admin" }]);

  const previousKey = process.env.adminkey;
  process.env.adminkey = "test-admin-key";
  const req = {
    session: {},
    query: {},
    params: {},
    body: { username: "admin", password: "x", adminkey: "test-admin-key" }
  };
  const res = createResponse();

  try {
    controller.validadmin(req, res);
    await awaitResponse(res, "admin login dashboard");
  } finally {
    if (previousKey === undefined) {
      delete process.env.adminkey;
    } else {
      process.env.adminkey = previousKey;
    }
  }

  assert.equal(req.session.isadmin, true);
  assert.equal(res.view, "admindashboard.ejs");
  assert.deepEqual(res.locals.stats, { users: 1, movies: 7, reviews: 1, recommendations: 0 });
  assert.equal(JSON.stringify(res.locals).includes("plain-password"), false);
});
