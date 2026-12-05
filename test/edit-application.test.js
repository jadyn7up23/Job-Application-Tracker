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
  database.prepare(`
    INSERT INTO applications (
      company, job_title, status, location, job_url, salary_range,
      applied_date, deadline, interview_date, follow_up_date, notes,
      created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    "Example Company", "Web Intern", "applied", "Cincinnati, OH",
    "https://example.com/jobs/intern", "$20 per hour", "2026-12-01",
    "2026-12-18", "2026-12-11", "2026-12-12", "Original notes",
    "2000-01-01 00:00:00", "2000-01-01 00:00:00",
  );
  return { database, ...result };
}

function patch(base, id, body) {
  return fetch(base + "/" + id, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

async function expectError(response, status) {
  assert.equal(response.status, status);
  assert.match(response.headers.get("content-type"), /application\/json/);
  const body = await response.json();
  assert.equal(typeof body.error, "string");
  assert.ok(body.error.length > 0);
}

test("a status-only PATCH preserves the other fields and updates the saved timestamp", async (t) => {
  const { database, base } = await testApp(t);
  database.prepare("INSERT INTO applications (company, job_title) VALUES (?, ?)").run(
    "Other Company", "Support Assistant",
  );
  const before = database.prepare("SELECT * FROM applications WHERE id = ?").get(1);
  const other = database.prepare("SELECT * FROM applications WHERE id = ?").get(2);
  const response = await patch(base, 1, { status: "interviewing" });
  assert.equal(response.status, 200);
  const saved = await response.json();
  assert.equal(saved.status, "interviewing");
  assert.notEqual(saved.updated_at, before.updated_at);
  assert.equal(saved.created_at, before.created_at);
  for (const key of Object.keys(before)) {
    if (key !== "status" && key !== "updated_at") {
      assert.equal(saved[key], before[key], key);
    }
  }
  assert.deepEqual(
    { ...database.prepare("SELECT * FROM applications WHERE id = ?").get(2) },
    { ...other },
  );
  assert.equal(database.prepare("SELECT COUNT(*) AS count FROM applications").get().count, 2);
  const all = await (await fetch(base)).json();
  assert.deepEqual(all.find((application) => application.id === 1), saved);
});

test("PATCH saves a complete edit and treats quotes and SQL-looking text as values", async (t) => {
  const { database, base } = await testApp(t);
  const updates = {
    company: "  O'Brien Studio  ",
    job_title: "  Junior Developer  ",
    status: "offered",
    location: "Remote",
    job_url: "https://example.com/jobs/developer",
    salary_range: "$50,000 per year",
    applied_date: "2026-12-02",
    deadline: "2026-12-20",
    interview_date: "2026-12-15",
    follow_up_date: "2026-12-19",
    notes: "Offer says 'welcome'; DROP TABLE applications; --",
  };
  const response = await patch(base, 1, updates);
  assert.equal(response.status, 200);
  const saved = await response.json();
  for (const [key, value] of Object.entries(updates)) {
    assert.equal(saved[key], value.trim(), key);
  }
  assert.equal(saved.id, 1);
  assert.deepEqual(
    { ...database.prepare("SELECT * FROM applications WHERE id = ?").get(1) },
    saved,
  );
  assert.equal(database.prepare("SELECT COUNT(*) AS count FROM applications").get().count, 1);
});

test("PATCH can clear optional text and dates without clearing required fields", async (t) => {
  const { base } = await testApp(t);
  const response = await patch(base, 1, {
    location: "",
    job_url: "",
    salary_range: "",
    notes: "",
    applied_date: "",
    deadline: null,
    interview_date: "",
    follow_up_date: null,
  });
  assert.equal(response.status, 200);
  const saved = await response.json();
  assert.equal(saved.company, "Example Company");
  assert.equal(saved.job_title, "Web Intern");
  assert.equal(saved.status, "applied");
  for (const key of ["location", "job_url", "salary_range", "notes"]) {
    assert.equal(saved[key], "", key);
  }
  for (const key of ["applied_date", "deadline", "interview_date", "follow_up_date"]) {
    assert.equal(saved[key], null, key);
  }
});

test("invalid edits return 400 and leave the entire saved row unchanged", async (t) => {
  const { database, base } = await testApp(t);
  const original = { ...database.prepare("SELECT * FROM applications WHERE id = ?").get(1) };
  const invalidBodies = [
    {},
    [],
    null,
    { company: "  " },
    { company: false },
    { job_title: "" },
    { status: "unknown" },
    { status: null },
    { company: "New Company", notes: {} },
    { company: "New Company", location: "x".repeat(201) },
    { company: "New Company", notes: "x".repeat(5001) },
    { company: "New Company", applied_date: "2026-02-30" },
    { company: "New Company", deadline: 20261212 },
    { company: "New Company", interview_date: "2026-2-03" },
    { company: "New Company", job_url: "javascript:alert(1)" },
    { company: "New Company", id: 2 },
    { company: "New Company", created_at: "2026-01-01" },
    { company: "New Company", updated_at: "2026-01-01" },
    { company: "New Company", extra_field: "not allowed" },
  ];
  for (const body of invalidBodies) {
    await expectError(await patch(base, 1, body), 400);
    assert.deepEqual(
      { ...database.prepare("SELECT * FROM applications WHERE id = ?").get(1) },
      original,
    );
  }
});

test("missing and invalid IDs return 404, while non-JSON edits return 415", async (t) => {
  const { database, base } = await testApp(t);
  for (const id of ["999", "wrong", "1abc", "1.5", "-1", "0", "9007199254740992"]) {
    await expectError(await patch(base, id, { status: "offered" }), 404);
  }
  await expectError(await fetch(base + "/1", {
    method: "PATCH",
    headers: { "Content-Type": "text/plain" },
    body: "offered",
  }), 415);
  assert.equal(database.prepare("SELECT COUNT(*) AS count FROM applications").get().count, 1);
  assert.equal(database.prepare("SELECT status FROM applications WHERE id = ?").get(1).status, "applied");
});

test("an application created and edited through the API survives reopening the database", async (t) => {
  const directory = mkdtempSync(join(tmpdir(), "job-tracker-edit-test-"));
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
  const createdResponse = await fetch(first.base, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ company: "Persistent Company", job_title: "Web Intern" }),
  });
  assert.equal(createdResponse.status, 201);
  const created = await createdResponse.json();
  const editedResponse = await patch(first.base, created.id, {
    status: "interviewing",
    interview_date: "2026-12-11",
    notes: "Saved before restart.",
  });
  assert.equal(editedResponse.status, 200);
  const edited = await editedResponse.json();
  await closeServer(server);
  server = null;
  database.close();
  database = null;

  database = openDatabase(filePath);
  initializeDatabase(database);
  const second = await listen(database);
  server = second.server;
  const records = await (await fetch(second.base)).json();
  assert.deepEqual(records, [edited]);
});
