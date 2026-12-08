import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { getLocalDate, getUpcomingDates, getVisibleApplications } from "../src/application-view.js";

function application(id, changes = {}) {
  return {
    id,
    company: "Example Company",
    job_title: "Web Intern",
    status: "interested",
    applied_date: null,
    deadline: null,
    interview_date: null,
    follow_up_date: null,
    ...changes,
  };
}

const ids = (applications) => applications.map(({ id }) => id);

test("the default view returns a new array with newest applications first", () => {
  const applications = [application(2), application(8), application(1), application(5)];
  const result = getVisibleApplications(applications);
  assert.deepEqual(ids(result), [8, 5, 2, 1]);
  assert.notEqual(result, applications);
  assert.equal(result[0], applications[1]);
  assert.deepEqual(ids(applications), [2, 8, 1, 5]);
});

test("search matches company or job title without case or surrounding spaces", () => {
  const applications = [
    application(1, { company: "Campus Desk", job_title: "Office Assistant" }),
    application(2, { company: "Book Shop", job_title: "Campus Guide" }),
    application(3, { company: "Cafe", notes: "Campus contact", location: "Campus" }),
  ];
  assert.deepEqual(ids(getVisibleApplications(applications, { query: "  CAMPUS  " })), [2, 1]);
  assert.deepEqual(ids(getVisibleApplications(applications, { query: "assistant" })), [1]);
  assert.deepEqual(ids(getVisibleApplications(applications, { query: "   " })), [3, 2, 1]);
});

test("search, status, and sorting work together and can return no matches", () => {
  const applications = [
    application(1, { company: "Zebra Studio", status: "applied" }),
    application(2, { company: "Alpha Studio", status: "interviewing" }),
    application(3, { company: "Beta Studio", status: "applied" }),
    application(4, { company: "Other Office", job_title: "Assistant", status: "applied" }),
  ];
  const options = Object.freeze({ query: " studio ", status: "applied", sort: "company" });
  assert.deepEqual(ids(getVisibleApplications(applications, options)), [3, 1]);
  assert.deepEqual(getVisibleApplications(applications, { query: "missing" }), []);
  assert.deepEqual(getVisibleApplications(applications, { query: "studio", status: "offered" }), []);
  assert.deepEqual(getVisibleApplications(applications, { status: "Applied" }), []);
});

test("company sorting ignores case and puts newer IDs first when names match", () => {
  const applications = [
    application(4, { company: "beta" }),
    application(2, { company: "Alpha" }),
    application(9, { company: "ALPHA" }),
    application(1, { company: "Zebra" }),
    application(3, { company: "alpha" }),
  ];
  assert.deepEqual(ids(getVisibleApplications(applications, { sort: "company" })), [9, 3, 2, 4, 1]);
});

test("applied sorting shows the latest dates first and missing dates last", () => {
  const applications = [
    application(1, { applied_date: "2026-12-01" }),
    application(2, { applied_date: "2025-12-31" }),
    application(3, { applied_date: "" }),
    application(4, { applied_date: "2026-12-01" }),
    application(5, { applied_date: undefined }),
    application(6),
    application(7, { applied_date: "2026-02-30" }),
  ];
  assert.deepEqual(ids(getVisibleApplications(applications, { sort: "applied" })), [4, 1, 2, 7, 6, 5, 3]);
});

test("filtering and sorting do not change frozen application records or their array", () => {
  const applications = Object.freeze([
    Object.freeze(application(1, { company: "Zebra", status: "applied", applied_date: "2026-12-01" })),
    Object.freeze(application(2, { company: "Alpha", status: "applied", applied_date: "2026-12-02" })),
  ]);
  const before = structuredClone(applications);
  for (const sort of ["newest", "company", "applied"]) {
    assert.deepEqual(ids(getVisibleApplications(applications, { status: "applied", sort })), [2, 1]);
  }
  assert.deepEqual(applications, before);
  assert.deepEqual(getVisibleApplications([], { query: "anything" }), []);
});

test("local dates use padded calendar values", () => {
  assert.equal(getLocalDate(new Date(2026, 0, 2, 12, 30)), "2026-01-02");
  assert.equal(getLocalDate(new Date(2026, 10, 15, 0, 0)), "2026-11-15");
  const before = new Date();
  const value = getLocalDate();
  const after = new Date();
  assert.ok([getLocalDate(before), getLocalDate(after)].includes(value));
});

test("local dates stay on the user's day on either side of a UTC year boundary", () => {
  const moduleUrl = new URL("../src/application-view.js", import.meta.url).href;
  const cases = [
    { zone: "America/Los_Angeles", instant: "2026-01-01T00:30:00Z", expected: "2025-12-31" },
    { zone: "Asia/Tokyo", instant: "2026-12-31T23:30:00Z", expected: "2027-01-01" },
  ];
  for (const { zone, instant, expected } of cases) {
    const script = `import { getLocalDate } from ${JSON.stringify(moduleUrl)}; console.log(getLocalDate(new Date(${JSON.stringify(instant)})));`;
    const output = execFileSync(process.execPath, ["--input-type=module", "-e", script], {
      env: { ...process.env, TZ: zone },
      encoding: "utf8",
    });
    assert.equal(output.trim(), expected);
  }
});

test("upcoming dates include all three events for one application with the correct labels", () => {
  const record = application(1, {
    deadline: "2026-12-09", interview_date: "2026-12-08", follow_up_date: "2026-12-10",
  });
  assert.deepEqual(getUpcomingDates([record], "2026-12-07"), [
    { application: record, field: "interview_date", label: "Interview", date: "2026-12-08" },
    { application: record, field: "deadline", label: "Deadline", date: "2026-12-09" },
    { application: record, field: "follow_up_date", label: "Follow-up", date: "2026-12-10" },
  ]);
});

test("upcoming dates include today but leave out past dates and closed applications", () => {
  const applications = [
    application(1, { interview_date: "2026-12-06", deadline: "2026-12-07", follow_up_date: "2026-12-08" }),
    application(2, { status: "rejected", deadline: "2026-12-09", interview_date: "2026-12-09", follow_up_date: "2026-12-09" }),
    application(3, { status: "withdrawn", deadline: "2026-12-09", interview_date: "2026-12-09", follow_up_date: "2026-12-09" }),
    application(4, { status: "offered", interview_date: "2026-12-09" }),
    application(5, { status: "applied", deadline: "2026-12-10" }),
    application(6, { status: "interviewing", follow_up_date: "2026-12-11" }),
  ];
  const result = getUpcomingDates(applications, "2026-12-07");
  assert.deepEqual(result.map(({ application, field, date }) => [application.id, field, date]), [
    [1, "deadline", "2026-12-07"],
    [1, "follow_up_date", "2026-12-08"],
    [4, "interview_date", "2026-12-09"],
    [5, "deadline", "2026-12-10"],
    [6, "follow_up_date", "2026-12-11"],
  ]);
});

test("same-day events sort by event type and then newest ID", () => {
  const sameDay = { interview_date: "2026-12-07", deadline: "2026-12-07", follow_up_date: "2026-12-07" };
  const applications = [application(1, sameDay), application(9, sameDay), application(5, sameDay)];
  const result = getUpcomingDates(applications, "2026-12-07");
  assert.deepEqual(result.map(({ application, field }) => [application.id, field]), [
    [9, "interview_date"], [5, "interview_date"], [1, "interview_date"],
    [9, "deadline"], [5, "deadline"], [1, "deadline"],
    [9, "follow_up_date"], [5, "follow_up_date"], [1, "follow_up_date"],
  ]);
});

test("upcoming dates skip invalid calendar dates, wrong formats, and non-string values", () => {
  const invalidDates = [
    "2026-02-29", "2026-02-30", "2026-04-31", "2026-00-01", "2026-13-01",
    "2026-12-00", "2026-12-32", "2026-2-01", "2026-02-1", "2026-12-07T00:00:00Z",
    " 2026-12-07", "2026-12-07 ", "not a date", "", null, undefined, 20261207, new Date(),
  ];
  const applications = invalidDates.map((deadline, index) => application(index + 1, { deadline }));
  applications.push(
    application(30, { deadline: "2024-02-29" }),
    application(31, { deadline: "2026-02-28" }),
    application(32, { deadline: "2028-02-29" }),
  );
  assert.deepEqual(getUpcomingDates(applications, "2024-02-01").map(({ date }) => date), [
    "2024-02-29", "2026-02-28", "2028-02-29",
  ]);
});

test("upcoming dates leave input data untouched and retain the original application reference", () => {
  const applications = Object.freeze([
    Object.freeze(application(1, { deadline: "2026-12-09" })),
    Object.freeze(application(2, { interview_date: "2026-12-08" })),
  ]);
  const before = structuredClone(applications);
  const result = getUpcomingDates(applications, "2026-12-07");
  assert.deepEqual(applications, before);
  assert.equal(result[0].application, applications[1]);
  assert.equal(result[1].application, applications[0]);
  assert.deepEqual(getUpcomingDates([], "2026-12-07"), []);
  assert.deepEqual(getUpcomingDates(applications, "2026-12-10"), []);
});
