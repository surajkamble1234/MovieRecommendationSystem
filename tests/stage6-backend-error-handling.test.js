const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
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

const viewsDir = path.join(__dirname, "..", "views");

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

const renderView = (file, locals) => ejs.renderFile(path.join(viewsDir, file), locals);

const assertNoLeak = (value, secret) => {
  assert.equal(JSON.stringify(value).includes(secret), false, "response details leaked internal error");
};

test("Dashboard: unauthenticated user is redirected to /user without querying the model", async () => {
  let called = false;
  mockModel.findUserProfileById = () => {
    called = true;
    return Promise.resolve([]);
  };

  const req = { session: {}, query: {}, params: {}, body: {} };
  const res = createResponse();
  controller.userdashboard(req, res);
  await awaitResponse(res, "dashboard unauthenticated");

  assert.equal(res.redirectedTo, "/user");
  assert.equal(called, false);
});

test("Dashboard: genuinely missing profile redirects safely to /user", async () => {
  mockModel.findUserProfileById = () => Promise.resolve([]);

  const req = { session: { user_id: 42 }, query: {}, params: {}, body: {} };
  const res = createResponse();
  controller.userdashboard(req, res);
  await awaitResponse(res, "dashboard missing profile");

  assert.equal(res.redirectedTo, "/user");
});

test("Dashboard: rejected profile lookup logs server-side and returns HTTP 500", async () => {
  const secret = "connect ECONNREFUSED 127.0.0.1:3306 internal-sql-detail";
  mockModel.findUserProfileById = () => Promise.reject(new Error(secret));

  const req = { session: { user_id: 42 }, query: {}, params: {}, body: {} };
  const res = createResponse();

  const { calls } = await captureConsoleError(async () => {
    controller.userdashboard(req, res);
    await awaitResponse(res, "dashboard rejected lookup");
  });

  assert.equal(res.statusCode, 500);
  assert.equal(res.view, "userdashboard.ejs");
  assert.equal(res.locals.loadError, true);
  assert.deepEqual(res.locals.viewprof, []);
  assert.equal(res.redirectedTo, undefined);
  assert.equal(calls.length, 1);
  assert.match(String(calls[0][0]), /Dashboard profile lookup failed/);
  assertNoLeak(res.locals, secret);
});

test("Dashboard template: error state renders friendly message and hides profile details", async () => {
  const html = await renderView("userdashboard.ejs", { viewprof: [], loadError: true });
  assert.match(html, /We couldn't load your dashboard/);
  assert.match(html, /Please try again later/);
  assert.match(html, /user-movies-error/);
  assert.doesNotMatch(html, /Your profile details/);
  assert.doesNotMatch(html, /ECONNREFUSED|internal-sql-detail/);
});

test("Dashboard template: successful layout remains unchanged", async () => {
  const html = await renderView("userdashboard.ejs", {
    viewprof: [{ uid: 7, username: "Asha", email: "asha@example.com", contact: "12345", city: "Pune", role: "user" }]
  });
  assert.match(html, /Welcome back, Asha/);
  assert.match(html, /Your profile details/);
  assert.doesNotMatch(html, /We couldn't load your dashboard/);
});

test("View Movies: populated result renders movie library", async () => {
  const movies = [{ mid: 1, title: "Inception" }];
  mockModel.viewmovie = () => Promise.resolve(movies);

  const req = { session: {}, query: {}, params: {}, body: {} };
  const res = createResponse();

  const { calls } = await captureConsoleError(async () => {
    controller.userviewmovie(req, res);
    await awaitResponse(res, "movies populated");
  });

  assert.equal(res.statusCode, 200);
  assert.equal(res.view, "usermovieview.ejs");
  assert.deepEqual(res.locals.viewm, movies);
  assert.notEqual(res.locals.loadError, true);
  assert.equal(calls.length, 0);
});

test("View Movies: successful empty result stays on normal empty-library state", async () => {
  mockModel.viewmovie = () => Promise.resolve([]);

  const req = { session: {}, query: {}, params: {}, body: {} };
  const res = createResponse();

  const { calls } = await captureConsoleError(async () => {
    controller.userviewmovie(req, res);
    await awaitResponse(res, "movies empty");
  });

  assert.equal(res.statusCode, 200);
  assert.equal(res.view, "usermovieview.ejs");
  assert.deepEqual(res.locals.viewm, []);
  assert.notEqual(res.locals.loadError, true);
  assert.equal(calls.length, 0);

  const html = await renderView("usermovieview.ejs", res.locals);
  assert.match(html, /No movies available yet/);
  assert.doesNotMatch(html, /Movie library unavailable/);
});

test("View Movies: rejected lookup logs server-side and returns HTTP 500 with distinct error state", async () => {
  const secret = "SQL_ERROR movies table missing";
  mockModel.viewmovie = () => Promise.reject(new Error(secret));

  const req = { session: {}, query: {}, params: {}, body: {} };
  const res = createResponse();

  const { calls } = await captureConsoleError(async () => {
    controller.userviewmovie(req, res);
    await awaitResponse(res, "movies rejected");
  });

  assert.equal(res.statusCode, 500);
  assert.equal(res.view, "usermovieview.ejs");
  assert.equal(res.locals.loadError, true);
  assert.deepEqual(res.locals.viewm, []);
  assert.equal(calls.length, 1);
  assert.match(String(calls[0][0]), /Movie library lookup failed/);
  assertNoLeak(res.locals, secret);

  const html = await renderView("usermovieview.ejs", res.locals);
  assert.match(html, /Movie library unavailable/);
  assert.match(html, /Please try again shortly/);
  assert.match(html, /user-movies-error/);
  assert.doesNotMatch(html, /No movies available yet/);
  assert.doesNotMatch(html, /SQL_ERROR/);
});

test("My Watchlist: populated result renders saved movies", async () => {
  const items = [{ mid: 2, title: "Interstellar" }];
  let requestedUid = null;
  mockModel.viewwatchlist = (uid) => {
    requestedUid = uid;
    return Promise.resolve(items);
  };

  const req = { session: { user_id: 9 }, query: {}, params: {}, body: {} };
  const res = createResponse();

  const { calls } = await captureConsoleError(async () => {
    controller.viewwatchlist(req, res);
    await awaitResponse(res, "watchlist populated");
  });

  assert.equal(requestedUid, 9);
  assert.equal(res.statusCode, 200);
  assert.equal(res.view, "viewuserwatch.ejs");
  assert.deepEqual(res.locals.viewatch, items);
  assert.notEqual(res.locals.loadError, true);
  assert.equal(calls.length, 0);
});

test("My Watchlist: successful empty result stays on normal empty-watchlist state", async () => {
  mockModel.viewwatchlist = () => Promise.resolve([]);

  const req = { session: { user_id: 9 }, query: {}, params: {}, body: {} };
  const res = createResponse();

  const { calls } = await captureConsoleError(async () => {
    controller.viewwatchlist(req, res);
    await awaitResponse(res, "watchlist empty");
  });

  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.locals.viewatch, []);
  assert.notEqual(res.locals.loadError, true);
  assert.equal(calls.length, 0);

  const html = await renderView("viewuserwatch.ejs", res.locals);
  assert.match(html, /Your watchlist is empty/);
  assert.doesNotMatch(html, /Watchlist unavailable/);
});

test("My Watchlist: rejected lookup logs server-side and returns HTTP 500 with distinct error state", async () => {
  const secret = "db password=supersecret";
  mockModel.viewwatchlist = () => Promise.reject(new Error(secret));

  const req = { session: { user_id: 9 }, query: {}, params: {}, body: {} };
  const res = createResponse();

  const { calls } = await captureConsoleError(async () => {
    controller.viewwatchlist(req, res);
    await awaitResponse(res, "watchlist rejected");
  });

  assert.equal(res.statusCode, 500);
  assert.equal(res.view, "viewuserwatch.ejs");
  assert.equal(res.locals.loadError, true);
  assert.deepEqual(res.locals.viewatch, []);
  assert.equal(calls.length, 1);
  assert.match(String(calls[0][0]), /Watchlist lookup failed/);
  assertNoLeak(res.locals, secret);

  const html = await renderView("viewuserwatch.ejs", res.locals);
  assert.match(html, /Watchlist unavailable/);
  assert.match(html, /user-movies-error/);
  assert.doesNotMatch(html, /Your watchlist is empty/);
  assert.doesNotMatch(html, /supersecret/);
});

test("Recommendations: populated result renders shared recommendations", async () => {
  const items = [{ title: "The Matrix", poster_url: "https://example.com/poster.jpg" }];
  mockModel.viewrecommended = () => Promise.resolve(items);

  const req = { session: {}, query: {}, params: {}, body: {} };
  const res = createResponse();

  const { calls } = await captureConsoleError(async () => {
    controller.viewreco(req, res);
    await awaitResponse(res, "recommendations populated");
  });

  assert.equal(res.statusCode, 200);
  assert.equal(res.view, "viewrecommendedmovie.ejs");
  assert.deepEqual(res.locals.viewreco, items);
  assert.notEqual(res.locals.loadError, true);
  assert.equal(calls.length, 0);
});

test("Recommendations: successful empty result stays on normal empty-recommendations state", async () => {
  mockModel.viewrecommended = () => Promise.resolve([]);

  const req = { session: {}, query: {}, params: {}, body: {} };
  const res = createResponse();

  const { calls } = await captureConsoleError(async () => {
    controller.viewreco(req, res);
    await awaitResponse(res, "recommendations empty");
  });

  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.locals.viewreco, []);
  assert.notEqual(res.locals.loadError, true);
  assert.equal(calls.length, 0);

  const html = await renderView("viewrecommendedmovie.ejs", res.locals);
  assert.match(html, /No popular recommendations yet/);
  assert.doesNotMatch(html, /Recommendations unavailable/);
});

test("Recommendations: rejected lookup logs server-side and returns HTTP 500 with distinct error state", async () => {
  const secret = "ER_BAD_FIELD_ERROR ratings.review missing";
  mockModel.viewrecommended = () => Promise.reject(new Error(secret));

  const req = { session: {}, query: {}, params: {}, body: {} };
  const res = createResponse();

  const { calls } = await captureConsoleError(async () => {
    controller.viewreco(req, res);
    await awaitResponse(res, "recommendations rejected");
  });

  assert.equal(res.statusCode, 500);
  assert.equal(res.view, "viewrecommendedmovie.ejs");
  assert.equal(res.locals.loadError, true);
  assert.deepEqual(res.locals.viewreco, []);
  assert.equal(calls.length, 1);
  assert.match(String(calls[0][0]), /Recommendations lookup failed/);
  assertNoLeak(res.locals, secret);

  const html = await renderView("viewrecommendedmovie.ejs", res.locals);
  assert.match(html, /Recommendations unavailable/);
  assert.match(html, /user-movies-error/);
  assert.doesNotMatch(html, /No popular recommendations yet/);
  assert.doesNotMatch(html, /ER_BAD_FIELD_ERROR/);
});

test("Movie Search: successful search response format is unchanged", async () => {
  const results = [{ mid: 3, title: "The Matrix" }];
  let searchedFor = null;
  mockModel.searchmovie = (term) => {
    searchedFor = term;
    return Promise.resolve(results);
  };

  const req = { session: {}, query: { sm: "matrix" }, params: {}, body: {} };
  const res = createResponse();

  const { calls } = await captureConsoleError(async () => {
    controller.moviesearch(req, res);
    await awaitResponse(res, "search success");
  });

  assert.equal(searchedFor, "matrix");
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.payload, results);
  assert.equal(calls.length, 0);
});

test("Movie Search: failed search logs server-side and keeps existing HTTP 500 JSON contract", async () => {
  const secret = "search query failed: internal db constraint";
  mockModel.searchmovie = () => Promise.reject(new Error(secret));

  const req = { session: {}, query: { sm: "matrix" }, params: {}, body: {} };
  const res = createResponse();

  const { calls } = await captureConsoleError(async () => {
    controller.moviesearch(req, res);
    await awaitResponse(res, "search rejected");
  });

  assert.equal(res.statusCode, 500);
  assert.deepEqual(res.payload, { error: "Error searching movies" });
  assert.equal(calls.length, 1);
  assert.match(String(calls[0][0]), /Movie search failed/);
  assertNoLeak(res.payload, secret);
});
