import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createApp } from "../app.js";
import { initializeDatabase, openDatabase } from "../database.js";

async function listen(database) {
  const server = createApp(database).listen(0, "127.0.0.1");
  await once(server, "listening");
  return {
    server,
    base: `http://127.0.0.1:${server.address().port}/api/applications`,
  };
}

function closeServer(server) {
  return new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  });
}

async function testApp(t) {
  const database = openDatabase(":memory:");
  initializeDatabase(database);
  const result = await listen(database);
  t.after(async () => {
    await closeServer(result.server);
    database.close();
  });
  const insert = database.prepare(
    "INSERT INTO applications (company, job_title, notes) VALUES (?, ?, ?)",
  );
  insert.run("First Company", "Web Intern", "Delete this record.");
  insert.run("O'Brien Studio", "Support Assistant", "Keep this record.");
  return { database, ...result };
}

function remove(base, id) {
  return fetch(base + "/" + encodeURIComponent(id), { method: "DELETE" });
}

async function expectNotFound(response) {
  assert.equal(response.status, 404);
  assert.match(response.headers.get("content-type"), /application\/json/);
  assert.deepEqual(await response.json(), { error: "Application not found." });
}

test("DELETE removes only the selected application and the list reflects it", async (t) => {
  const { database, base } = await testApp(t);
  const kept = { ...database.prepare("SELECT * FROM applications WHERE id = ?").get(2) };
  const response = await remove(base, 1);
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type"), /application\/json/);
  assert.deepEqual(await response.json(), { message: "Application deleted." });
  assert.equal(database.prepare("SELECT * FROM applications WHERE id = ?").get(1), undefined);
  assert.deepEqual(
    { ...database.prepare("SELECT * FROM applications WHERE id = ?").get(2) },
    kept,
  );
  assert.equal(database.prepare("SELECT COUNT(*) AS count FROM applications").get().count, 1);
  assert.deepEqual(await (await fetch(base)).json(), [kept]);
});

test("deleting the same application twice returns 404 the second time", async (t) => {
  const { database, base } = await testApp(t);
  assert.equal((await remove(base, 1)).status, 200);
  await expectNotFound(await remove(base, 1));
  assert.equal(database.prepare("SELECT COUNT(*) AS count FROM applications").get().count, 1);
  assert.equal(database.prepare("SELECT company FROM applications WHERE id = ?").get(2).company, "O'Brien Studio");
});

test("nonexistent and invalid IDs return 404 without changing any records", async (t) => {
  const { database, base } = await testApp(t);
  const before = database.prepare("SELECT * FROM applications ORDER BY id").all().map((row) => ({ ...row }));
  const invalidIds = [
    "999", "wrong", "1abc", "1.5", "-1", "0", "01", "1e0",
    "+1", " 1", "0x1", "Infinity", "NaN", "9007199254740992",
    "1 OR 1=1", "1; DROP TABLE applications; --",
  ];
  for (const id of invalidIds) {
    await expectNotFound(await remove(base, id));
    assert.deepEqual(
      database.prepare("SELECT * FROM applications ORDER BY id").all().map((row) => ({ ...row })),
      before,
    );
  }
});

test("database failures produce a generic JSON 500 instead of exposing internal details", async (t) => {
  t.mock.method(console, "error", () => {});
  const database = {
    prepare() {
      throw new Error("Private SQLite file path and query details");
    },
  };
  const { server, base } = await listen(database);
  t.after(() => closeServer(server));
  const response = await remove(base, 1);
  assert.equal(response.status, 500);
  assert.match(response.headers.get("content-type"), /application\/json/);
  const body = await response.json();
  assert.equal(typeof body.error, "string");
  assert.ok(body.error.length > 0);
  assert.doesNotMatch(body.error, /Private|SQLite|file path|query details/);
});

test("a deleted application stays deleted after reopening the file database", async (t) => {
  const directory = mkdtempSync(join(tmpdir(), "job-tracker-delete-test-"));
  const filePath = join(directory, "test.db");
  let database;
  let server;
  t.after(async () => {
    if (server) await closeServer(server);
    if (database) database.close();
    rmSync(directory, { recursive: true, force: true });
  });

  database = openDatabase(filePath);
  initializeDatabase(database);
  const first = await listen(database);
  server = first.server;
  const saved = [];
  for (const company of ["Delete Company", "Keep Company"]) {
    const response = await fetch(first.base, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ company, job_title: "Web Intern" }),
    });
    assert.equal(response.status, 201);
    saved.push(await response.json());
  }
  assert.equal((await remove(first.base, saved[0].id)).status, 200);
  await closeServer(server);
  server = null;
  database.close();
  database = null;

  database = openDatabase(filePath);
  initializeDatabase(database);
  const second = await listen(database);
  server = second.server;
  assert.deepEqual(await (await fetch(second.base)).json(), [saved[1]]);
  await expectNotFound(await remove(second.base, saved[0].id));
  assert.equal(database.prepare("SELECT COUNT(*) AS count FROM applications").get().count, 1);
});
