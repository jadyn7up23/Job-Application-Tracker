import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { once } from "node:events";
import { JSDOM, VirtualConsole } from "jsdom";
import { createApp } from "../app.js";
import { openDatabase, initializeDatabase } from "../database.js";
import * as view from "../src/application-view.js";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const script = readFileSync(new URL("../src/main.js", import.meta.url), "utf8")
  .replace(/^import[^\n]*;\r?\n/gm, "");

async function waitFor(check) {
  for (let attempt = 0; attempt < 300; attempt++) {
    if (check()) return;
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  assert.fail("The page did not finish the expected action.");
}

async function startUI(t, rows = []) {
  const database = openDatabase(":memory:");
  initializeDatabase(database);
  const insert = database.prepare(`INSERT INTO applications
    (company, job_title, status, deadline, interview_date) VALUES (?, ?, ?, ?, ?)`);
  for (const row of rows) {
    insert.run(row.company, "Web Intern", row.status ?? "interested", row.deadline ?? null, row.interview_date ?? null);
  }
  const errors = [];
  let dom;
  const server = createApp(database).listen(0, "127.0.0.1");
  t.after(async () => {
    dom?.window.close();
    if (server.listening) await new Promise((resolve) => server.close(resolve));
    database.close();
    assert.deepEqual(errors, []);
  });
  await once(server, "listening");
  const base = `http://127.0.0.1:${server.address().port}`;
  const virtualConsole = new VirtualConsole();
  virtualConsole.on("jsdomError", (error) => errors.push(error.message));
  dom = new JSDOM(html, { url: base, runScripts: "outside-only", virtualConsole });
  const { window } = dom;
  const document = window.document;
  window.HTMLElement.prototype.scrollIntoView = () => {};
  window.confirm = () => true;
  Object.assign(window, view, { getLocalDate: () => "2026-12-08" });
  const requests = [];
  const realFetch = (url, options) => {
    requests.push({ url, method: options?.method ?? "GET" });
    return fetch(new URL(url, base), options);
  };
  window.fetch = realFetch;
  window.eval(script);
  const $ = (id) => document.getElementById(id);
  const form = $("application-form");
  const field = (name) => form.elements.namedItem(name);
  const change = (id, value, type = "change") => {
    $(id).value = value;
    $(id).dispatchEvent(new window.Event(type, { bubbles: true }));
  };
  const card = (id) => document.querySelector(`[data-application-id="${id}"]`);
  const idle = () => !$("save-application").disabled && !$("reload-applications").disabled;
  const loaded = () => idle() && $("applications-status").dataset.state === "success";
  const saved = () => idle() && $("form-status").dataset.state === "success";
  await waitFor(() => loaded() && $("connection-status").dataset.state === "success");
  return {
    window, document, database, $, field, change, card, requests, realFetch, idle, loaded, saved,
    count: () => database.prepare("SELECT COUNT(*) AS count FROM applications").get().count,
    submit: () => form.dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true })),
    edit: (id) => card(id).querySelector(".edit-application").click(),
    ids: () => [...document.querySelectorAll(".application-card")].map((card) => Number(card.dataset.applicationId)),
  };
}

test("the page creates, edits, filters, and deletes a saved application while respecting cancellation", async (t) => {
  const ui = await startUI(t, [{ company: "Other Company" }]);
  const { $, field, submit, edit, card, window } = ui;
  field("company").value = "Test Studio";
  field("job_title").value = "Support Intern";
  field("status").value = "interviewing";
  field("interview_date").value = "2026-12-10";
  submit();
  await waitFor(ui.saved);
  assert.equal(ui.count(), 2);
  assert.equal(field("company").value, "");
  assert.match(card(2).textContent, /Support Intern/);
  assert.match($("upcoming-list").textContent, /Test Studio/);
  const requestsBeforeFiltering = ui.requests.length;
  ui.change("application-search", "  STUDIO ", "input");
  ui.change("status-filter", "interviewing");
  assert.deepEqual(ui.ids(), [2]);
  assert.equal(ui.requests.length, requestsBeforeFiltering);
  edit(2);
  field("notes").value = "Keep this unsaved note.";
  $("application-form").dispatchEvent(new window.Event("input", { bubbles: true }));
  window.confirm = () => false;
  $("cancel-edit").click();
  const requestsBeforeCancel = ui.requests.length;
  card(2).querySelector(".delete-application").click();
  assert.equal(ui.requests.length, requestsBeforeCancel);
  assert.equal(field("notes").value, "Keep this unsaved note.");
  assert.equal($("cancel-edit").hidden, false);
  window.confirm = () => true;
  $("cancel-edit").click();
  assert.equal(field("company").value, "");
  edit(2);
  field("status").value = "rejected";
  submit();
  await waitFor(ui.saved);
  assert.equal(ui.count(), 2);
  assert.equal(card(2), null);
  assert.match($("form-status").textContent, /hidden by your current search or status filter/);
  assert.doesNotMatch($("upcoming-list").textContent, /Test Studio/);
  $("clear-filters").click();
  edit(2);
  const deletion = card(2).querySelector(".delete-application");
  deletion.click();
  deletion.dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  await waitFor(() => ui.loaded() && $("application-action-status").dataset.state === "success");
  assert.equal(ui.requests.filter(({ method }) => method === "DELETE").length, 1);
  assert.equal(ui.count(), 1);
  assert.deepEqual(ui.ids(), [1]);
  assert.equal(field("company").value, "");
  assert.equal($("cancel-edit").hidden, true);
});

test("save failures keep the form, duplicate submits are blocked, and reload failure does not undo a save", async (t) => {
  const ui = await startUI(t);
  const { $, field, submit, window, realFetch } = ui;
  field("company").value = "   ";
  field("job_title").value = "Web Intern";
  submit();
  await waitFor(() => ui.idle() && $("form-status").dataset.state === "error");
  assert.match($("form-status").textContent, /Company is required/);
  assert.equal(ui.count(), 0);
  assert.equal(field("job_title").value, "Web Intern");
  field("company").value = "Retry Company";
  field("notes").value = "Keep my draft.";
  const failures = [
    () => Promise.resolve(new Response(JSON.stringify({ error: "Test server rejection" }), { status: 500 })),
    () => Promise.reject(new window.TypeError("Network failure")),
  ];
  for (const failure of failures) {
    window.fetch = (url, options) => options?.method === "POST" ? failure() : realFetch(url, options);
    submit();
    await waitFor(() => ui.idle() && $("form-status").dataset.state === "error");
    assert.equal(field("company").value, "Retry Company");
    assert.equal(field("notes").value, "Keep my draft.");
    assert.equal(ui.count(), 0);
  }
  let release;
  let posts = 0;
  window.fetch = async (url, options) => {
    if (options?.method === "POST") {
      posts++;
      await new Promise((resolve) => { release = resolve; });
    }
    return realFetch(url, options);
  };
  submit();
  submit();
  assert.equal(posts, 1);
  assert.equal($("save-application").disabled, true);
  assert.equal($("application-search").disabled, true);
  release();
  await waitFor(ui.saved);
  assert.equal(ui.count(), 1);
  field("company").value = "Saved Before Reload Failure";
  field("job_title").value = "Web Intern";
  window.fetch = (url, options) => url === "/api/applications" && options?.method !== "POST"
    ? Promise.resolve(new Response("{}", { status: 500 })) : realFetch(url, options);
  submit();
  await waitFor(ui.saved);
  assert.equal(ui.count(), 2);
  assert.equal($("form-status").textContent, "Application saved.");
  assert.equal($("applications-status").dataset.state, "error");
  assert.equal(field("company").value, "");
  window.fetch = realFetch;
  $("reload-applications").click();
  await waitFor(ui.loaded);
  assert.deepEqual(ui.ids(), [2, 1]);
});

test("view states preserve drafts, filtered saves explain hidden records, and stale loads are ignored", async (t) => {
  const ui = await startUI(t, [
    { company: "Alpha Studio", status: "applied", deadline: "2026-12-09" },
    { company: "Beta Office", status: "interviewing", interview_date: "2026-12-08" },
    { company: "Closed Company", status: "rejected", deadline: "2026-12-09" },
  ]);
  const { $, field, window, database, realFetch, document } = ui;
  ui.edit(1);
  field("notes").value = "Unsaved work";
  $("application-form").dispatchEvent(new window.Event("input", { bubbles: true }));
  ui.change("application-search", "missing", "input");
  assert.match($("applications-status").textContent, /No applications match/);
  assert.equal(field("notes").value, "Unsaved work");
  assert.match($("upcoming-list").textContent, /Alpha Studio/);
  assert.doesNotMatch($("upcoming-list").textContent, /Closed Company/);
  ui.change("application-search", "studio", "input");
  ui.change("status-filter", "applied");
  field("status").value = "rejected";
  ui.submit();
  await waitFor(ui.saved);
  assert.deepEqual(ui.ids(), []);
  assert.equal($("status-filter").value, "applied");
  assert.equal($("application-search").value, "studio");
  assert.match($("form-status").textContent, /Changes saved\..*hidden/);
  assert.equal(document.activeElement, $("form-status"));
  let releaseFailure;
  window.fetch = () => new Promise((resolve) => { releaseFailure = resolve; });
  $("reload-applications").click();
  ui.change("application-search", "office", "input");
  assert.equal($("applications-status").dataset.state, "loading");
  releaseFailure(new Response("{}", { status: 500 }));
  await waitFor(() => ui.idle() && $("applications-status").dataset.state === "error");
  ui.change("status-filter", "all");
  assert.equal($("applications-status").dataset.state, "error");
  assert.equal($("upcoming-status").dataset.state, "error");
  window.fetch = realFetch;
  $("reload-applications").click();
  await waitFor(ui.loaded);
  $("clear-filters").click();
  const oldRows = database.prepare("SELECT * FROM applications").all();
  database.prepare("INSERT INTO applications (company, job_title) VALUES (?, ?)").run("Fresh Company", "Assistant");
  for (const response of [new Response(JSON.stringify(oldRows)), new Response("{}", { status: 500 })]) {
    let releaseStale;
    let gets = 0;
    window.fetch = (url, options) => ++gets === 1
      ? new Promise((resolve) => { releaseStale = resolve; }) : realFetch(url, options);
    $("reload-applications").click();
    $("reload-applications").dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
    await waitFor(() => ui.loaded() && ui.card(4));
    releaseStale(response);
    await new Promise((resolve) => setTimeout(resolve, 20));
    assert.equal($("applications-status").dataset.state, "success");
    assert.ok(ui.card(4));
  }
  window.fetch = realFetch;
  database.exec("DELETE FROM applications");
  $("reload-applications").click();
  await waitFor(ui.loaded);
  assert.equal($("applications-status").textContent, "No saved applications yet.");
  assert.equal($("upcoming-status").textContent, "No upcoming dates for active applications.");
});
