import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createApp } from "../app.js";
import { initializeDatabase, openDatabase } from "../database.js";

async function startTestApp(t) {
  const database = openDatabase(":memory:");
  initializeDatabase(database);
  const server = createApp(database).listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise((resolve, reject) => {
    server.close((error) => {
      database.close();
      error ? reject(error) : resolve();
    });
  }));
  return {
    database,
    url: `http://127.0.0.1:${server.address().port}/api/applications`,
  };
}

function post(url, body) {
  return fetch(url, {
    method: "POST",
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

test("POST saves an application, trims required fields, and returns the saved record", async (t) => {
  const { database, url } = await startTestApp(t);
  const response = await post(url, {
    company: "  Example Company  ",
    job_title: "  Web Intern  ",
    status: "interviewing",
    location: "Cincinnati, OH",
    job_url: "https://example.com/jobs/intern",
    salary_range: "$20 per hour",
    applied_date: "2026-12-01",
    deadline: "2026-12-18",
    interview_date: "2026-12-11",
    follow_up_date: "2026-12-12",
    notes: "Bring class project examples.",
  });
  assert.equal(response.status, 201);
  const saved = await response.json();
  assert.equal(typeof saved.id, "number");
  assert.ok(saved.id > 0);
  assert.equal(saved.company, "Example Company");
  assert.equal(saved.job_title, "Web Intern");
  assert.equal(saved.status, "interviewing");
  assert.equal(saved.location, "Cincinnati, OH");
  assert.equal(saved.job_url, "https://example.com/jobs/intern");
  assert.equal(saved.salary_range, "$20 per hour");
  assert.equal(saved.applied_date, "2026-12-01");
  assert.equal(saved.deadline, "2026-12-18");
  assert.equal(saved.interview_date, "2026-12-11");
  assert.equal(saved.follow_up_date, "2026-12-12");
  assert.equal(saved.notes, "Bring class project examples.");
  assert.equal(typeof saved.created_at, "string");
  assert.equal(typeof saved.updated_at, "string");
  assert.deepEqual(
    { ...database.prepare("SELECT * FROM applications WHERE id = ?").get(saved.id) },
    saved,
  );
  assert.deepEqual(await (await fetch(url)).json(), [saved]);
});

test("POST supplies defaults and treats quotes and SQL-looking text as ordinary values", async (t) => {
  const { database, url } = await startTestApp(t);
  const company = "O'Brien Studio'); DROP TABLE applications; --";
  const response = await post(url, {
    company,
    job_title: "Student's Assistant",
    applied_date: "",
    deadline: null,
    interview_date: "2028-02-29",
  });
  assert.equal(response.status, 201);
  const saved = await response.json();
  assert.equal(saved.company, company);
  assert.equal(saved.job_title, "Student's Assistant");
  assert.equal(saved.status, "interested");
  assert.equal(saved.location, "");
  assert.equal(saved.job_url, "");
  assert.equal(saved.salary_range, "");
  assert.equal(saved.notes, "");
  assert.equal(saved.applied_date, null);
  assert.equal(saved.deadline, null);
  assert.equal(saved.interview_date, "2028-02-29");
  assert.equal(saved.follow_up_date, null);
  assert.equal(database.prepare("SELECT COUNT(*) AS count FROM applications").get().count, 1);
});

test("invalid application data returns 400 without saving any records", async (t) => {
  const { database, url } = await startTestApp(t);
  const valid = { company: "Example Company", job_title: "Web Intern" };
  const invalid = [
    {},
    { ...valid, company: "  " },
    { ...valid, company: null },
    { ...valid, company: ["Example Company"] },
    { ...valid, company: "x".repeat(201) },
    { ...valid, job_title: "" },
    { ...valid, job_title: false },
    { ...valid, job_title: "x".repeat(201) },
    { ...valid, status: "unknown" },
    { ...valid, status: null },
    { ...valid, location: 123 },
    { ...valid, location: "x".repeat(201) },
    { ...valid, salary_range: {} },
    { ...valid, salary_range: "x".repeat(201) },
    { ...valid, notes: null },
    { ...valid, notes: "x".repeat(5001) },
    { ...valid, job_url: "javascript:alert(1)" },
    { ...valid, job_url: "/jobs/1" },
    { ...valid, job_url: "https://example.com/" + "x".repeat(2000) },
    { ...valid, applied_date: "2026-02-30" },
    { ...valid, deadline: "2026-13-01" },
    { ...valid, interview_date: "2026-2-03" },
    { ...valid, follow_up_date: 20261212 },
    { ...valid, id: 100 },
    { ...valid, created_at: "2020-01-01" },
    [],
    null,
  ];
  for (const body of invalid) {
    await expectError(await post(url, body), 400);
    assert.equal(database.prepare("SELECT COUNT(*) AS count FROM applications").get().count, 0);
  }
});

test("POST reports malformed, non-JSON, and oversized request bodies as JSON errors", async (t) => {
  const { database, url } = await startTestApp(t);
  await expectError(await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: '{"company":',
  }), 400);
  await expectError(await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "text/plain" },
    body: "Example Company",
  }), 415);
  await expectError(await post(url, {
    company: "Example Company",
    job_title: "Web Intern",
    notes: "x".repeat(34 * 1024),
  }), 413);
  assert.equal(database.prepare("SELECT COUNT(*) AS count FROM applications").get().count, 0);
});
