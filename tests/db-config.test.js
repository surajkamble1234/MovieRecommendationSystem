const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const projectRoot = path.join(__dirname, "..");
const dbPath = path.join(projectRoot, "db.js");
const envPath = path.join(projectRoot, ".env");

const readEnvValue = (name) => {
  const line = fs.readFileSync(envPath, "utf8").split(/\r?\n/).find((l) => l.startsWith(name + "="));
  return line ? line.slice(name.length + 1) : "";
};

const loadDb = ({ nodeEnv, injected }) => {
  const dbModulePath = require.resolve("../db.js");
  delete require.cache[dbModulePath];
  const saved = {};
  const keys = ["NODE_ENV", "MOVIEGYAN_SKIP_DB_CONNECT", "DB_NAME", "DB_HOST", "DB_PORT", "DB_USERNAME", "DB_PASSWORD", "DB_SSL"];
  for (const key of keys) {
    saved[key] = process.env[key];
    if (Object.prototype.hasOwnProperty.call(injected, key)) {
      process.env[key] = injected[key];
    } else {
      delete process.env[key];
    }
  }
  if (nodeEnv === undefined) delete process.env.NODE_ENV;
  else process.env.NODE_ENV = nodeEnv;
  process.env.MOVIEGYAN_SKIP_DB_CONNECT = "true";
  try {
    const mod = require("../db.js");
    return { dbConfig: { ...mod.dbConfig } };
  } finally {
    delete require.cache[dbModulePath];
    for (const key of keys) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
  }
};

test("db.js loads project .env and prefers it in local development over inherited DB_NAME", () => {
  const expected = readEnvValue("DB_NAME");
  assert.equal(expected, "movierecommendation");
  const { dbConfig } = loadDb({
    nodeEnv: "development",
    injected: { DB_NAME: "SpendLend", DB_HOST: "localhost" }
  });
  assert.equal(dbConfig.database, "movierecommendation");
  assert.equal(dbConfig.host, "localhost");
});

test("db.js keeps externally supplied DB config authoritative in production (Render)", () => {
  const { dbConfig } = loadDb({
    nodeEnv: "production",
    injected: { DB_NAME: "render_db", DB_HOST: "render-host", DB_PORT: "6543", DB_SSL: "true" }
  });
  assert.equal(dbConfig.database, "render_db");
  assert.equal(dbConfig.host, "render-host");
  assert.equal(dbConfig.port, 6543);
});
