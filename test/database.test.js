import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { initializeDatabase, openDatabase } from "../database.js";

const seedScript = fileURLToPath(new URL("../seed.js", import.meta.url));

function testDatabase(t) {
  const directory = mkdtempSync(join(tmpdir(), "job-tracker-test-"));
  const filePath = join(directory, "test.db");
  const database = openDatabase(filePath);
  initializeDatabase(database);
  t.after(() => {
    database.close();
    rmSync(directory, { recursive: true, force: true });
  });
  return { database, filePath };
}

function seed(filePath) {
  return execFileSync(process.execPath, [seedScript, filePath], {
    cwd: tmpdir(),
    encoding: "utf8",
    stdio: "pipe",
  });
}

test("the schema sets defaults and rejects missing details or invalid statuses", (t) => {
  const { database } = testDatabase(t);
  const insert = database.prepare(
    "INSERT INTO applications (company, job_title) VALUES (?, ?)",
  );
  insert.run("Example Company", "Web Intern");
  const application = database.prepare("SELECT * FROM applications").get();
  assert.equal(application.status, "interested");
  assert.equal(application.notes, "");
  assert.equal(application.interview_date, null);
  assert.ok(application.created_at);
  assert.throws(() => insert.run("", "Web Intern"), /CHECK constraint/);
  assert.throws(() => insert.run("Example Company", "   "), /CHECK constraint/);
  assert.throws(
    () => database.prepare(
      "INSERT INTO applications (company, job_title, status) VALUES (?, ?, ?)",
    ).run("Example Company", "Web Intern", "unknown"),
    /CHECK constraint/,
  );
  initializeDatabase(database);
  assert.equal(database.prepare("SELECT COUNT(*) AS count FROM applications").get().count, 1);
});

test("seeding creates examples once and keeps later edits and new records", (t) => {
  const { database, filePath } = testDatabase(t);
  assert.match(seed(filePath), /Added 6 sample applications/);
  assert.equal(database.prepare("SELECT COUNT(*) AS count FROM applications").get().count, 6);
  assert.equal(database.prepare("SELECT COUNT(DISTINCT status) AS count FROM applications").get().count, 6);
  database.prepare("UPDATE applications SET notes = ? WHERE id = ?").run("My changed note", 1);
  database.prepare("INSERT INTO applications (company, job_title) VALUES (?, ?)").run(
    "Student's Company", "Part-time Assistant",
  );
  assert.match(seed(filePath), /Kept the 7 existing applications/);
  assert.equal(database.prepare("SELECT COUNT(*) AS count FROM applications").get().count, 7);
  assert.equal(database.prepare("SELECT notes FROM applications WHERE id = ?").get(1).notes, "My changed note");
});

test("records remain on disk and can be read by a separate Node process", (t) => {
  const { database, filePath } = testDatabase(t);
  database.prepare("INSERT INTO applications (company, job_title, notes) VALUES (?, ?, ?)").run(
    "O'Brien Studio", "Developer", "Saved before reopening",
  );
  const output = execFileSync(process.execPath, [
    "--input-type=module",
    "-e",
    'import { DatabaseSync } from "node:sqlite"; const db = new DatabaseSync(process.argv[1]); console.log(JSON.stringify(db.prepare("SELECT company, notes FROM applications").get())); db.close();',
    filePath,
  ], { encoding: "utf8" });
  assert.deepEqual(JSON.parse(output), {
    company: "O'Brien Studio",
    notes: "Saved before reopening",
  });
});

test("a seed failure rolls back the whole batch instead of leaving partial records", (t) => {
  const { database, filePath } = testDatabase(t);
  database.exec(`
    CREATE TRIGGER reject_sample BEFORE INSERT ON applications
    WHEN NEW.status = 'interviewing'
    BEGIN
      SELECT RAISE(ABORT, 'Test insert failure');
    END;
  `);
  assert.throws(() => seed(filePath), /Test insert failure/);
  assert.equal(database.prepare("SELECT COUNT(*) AS count FROM applications").get().count, 0);
});
