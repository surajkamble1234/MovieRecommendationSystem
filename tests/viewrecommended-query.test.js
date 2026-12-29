const test = require("node:test");
const assert = require("node:assert/strict");

const dbPath = require.resolve("../db.js");
const modelPath = require.resolve("../src/models/adminmodel.js");

const loadModelWithQueryCapture = () => {
  delete require.cache[modelPath];
  let capturedSql = null;
  require.cache[dbPath] = {
    id: dbPath,
    filename: dbPath,
    loaded: true,
    exports: {
      query(sql, cb) {
        capturedSql = sql;
        cb(null, []);
      }
    }
  };
  const model = require("../src/models/adminmodel.js");
  return { model, getSql: () => capturedSql };
};

test("viewrecommended uses aggregated rating subquery + EXISTS and returns expected fields", async () => {
  const { model, getSql } = loadModelWithQueryCapture();
  const result = await model.viewrecommended();
  assert.deepEqual(result, []);
  const sql = String(getSql()).toLowerCase().replace(/\s+/g, " ").trim();

  assert.match(sql, /select\s+m\.title,\s*m\.poster_url,\s*m\.trailer_url,\s*m\.movie_url\s+from\s+movies\s+m/);
  assert.match(sql, /join\s*\(select\s+mid,\s*count\(rating\)\s+as\s+rating_count,\s*avg\(rating\)\s+as\s+avg_rating\s+from\s+ratings\s+group\s+by\s+mid\s+having\s+count\(rating\)\s*>=\s*4\s+and\s+avg\(rating\)\s*>=\s*4\)\s*rr\s+on\s+rr\.mid\s*=\s*m\.mid/);
  assert.match(sql, /where\s+exists\s*\(select\s+1\s+from\s+recommendations\s+re\s+where\s+re\.mid\s*=\s*m\.mid\)/);

  // no unsafe non-aggregated group-by shape
  assert.doesNotMatch(sql, /join\s+recommendations\s+re\s+on/);
  assert.doesNotMatch(sql, /group\s+by\s+r\.mid/);

  // cleanup
  delete require.cache[modelPath];
  delete require.cache[dbPath];
});
