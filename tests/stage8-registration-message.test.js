const test = require("node:test");
const assert = require("node:assert/strict");

const modelPath = require.resolve("../src/models/adminmodel.js");
const mockModel = {};
require.cache[modelPath] = {
  id: modelPath,
  filename: modelPath,
  loaded: true,
  exports: mockModel
};

const controller = require("../src/controller/adminctrl.js");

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

test("User registration: successful signup shows friendly login success message", async () => {
  mockModel.addregisterdata = () => Promise.resolve({ affectedRows: 1 });

  const req = {
    body: {
      username: "asha",
      password: "secret123",
      confirmpassword: "secret123",
      email: "asha@example.com",
      contact: "1234567890",
      city: "Pune",
      role: "user"
    }
  };
  const res = createResponse();
  controller.userregister(req, res);
  await awaitResponse(res, "userregister success");

  assert.equal(res.view, "userlogin.ejs");
  assert.equal(res.locals.msg, "Registration successful! You can now log in.");
});

test("User registration: failed signup keeps existing error flow", async () => {
  mockModel.addregisterdata = () => Promise.reject(new Error("db error"));

  const req = {
    body: {
      username: "asha",
      password: "secret123",
      confirmpassword: "secret123",
      email: "asha@example.com",
      contact: "1234567890",
      city: "Pune",
      role: "user"
    }
  };
  const res = createResponse();
  controller.userregister(req, res);
  await awaitResponse(res, "userregister failure");

  assert.equal(res.view, "usersignup.ejs");
  assert.equal(res.locals.msg, "data not store successfully...");
});
