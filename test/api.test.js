import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createApp } from "../app.js";
import { initializeDatabase, openDatabase } from "../database.js";

async function startTestServer(t, database) {
  const server = createApp(database).listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  }));
  return `http://127.0.0.1:${server.address().port}`;
}

test("an empty database returns an empty application list", async (t) => {
  const database = openDatabase(":memory:");
  initializeDatabase(database);
  t.after(() => database.close());
  const base = await startTestServer(t, database);
  const response = await fetch(base + "/api/applications");
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type"), /application\/json/);
  assert.deepEqual(await response.json(), []);
});

test("the API reads current records from SQLite, newest IDs first", async (t) => {
  const database = openDatabase(":memory:");
  initializeDatabase(database);
  t.after(() => database.close());
  const base = await startTestServer(t, database);
  const insert = database.prepare(
    "INSERT INTO applications (company, job_title, status, notes) VALUES (?, ?, ?, ?)",
  );
  insert.run("First Company", "IT Assistant", "applied", "");
  insert.run("O'Brien Studio", "Web Intern", "interested", "Saved notes");

  const response = await fetch(base + "/api/applications");
  assert.equal(response.status, 200);
  const applications = await response.json();
  assert.deepEqual(applications.map((application) => application.company), [
    "O'Brien Studio", "First Company",
  ]);
  assert.equal(applications[0].notes, "Saved notes");
  assert.equal(applications[0].deadline, null);

  database.prepare("UPDATE applications SET status = ? WHERE id = ?").run("offered", 2);
  const updated = await (await fetch(base + "/api/applications")).json();
  assert.equal(updated[0].status, "offered");
});

test("database failures return a helpful JSON error without exposing internals", async (t) => {
  t.mock.method(console, "error", () => {});
  const database = {
    prepare() {
      throw new Error("Private database information");
    },
  };
  const base = await startTestServer(t, database);
  const response = await fetch(base + "/api/applications");
  assert.equal(response.status, 500);
  assert.deepEqual(await response.json(), {
    error: "Could not load applications. Please try again.",
  });
});

test("the health check and unknown-route response still work", async (t) => {
  const database = openDatabase(":memory:");
  initializeDatabase(database);
  t.after(() => database.close());
  const base = await startTestServer(t, database);
  assert.deepEqual(await (await fetch(base + "/api/health")).json(), { status: "ok" });
  const missing = await fetch(base + "/api/not-a-route");
  assert.equal(missing.status, 404);
  assert.deepEqual(await missing.json(), { error: "API route not found" });
});
