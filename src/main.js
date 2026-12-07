import "./style.css";

const connectionStatus = document.querySelector("#connection-status");
const checkButton = document.querySelector("#check-connection");
const applicationList = document.querySelector("#application-list");
const applicationsStatus = document.querySelector("#applications-status");
const actionStatus = document.querySelector("#application-action-status");
const reloadButton = document.querySelector("#reload-applications");
const applicationForm = document.querySelector("#application-form");
const formFields = applicationForm.querySelector("fieldset");
const saveButton = document.querySelector("#save-application");
const formStatus = document.querySelector("#form-status");
const formHeading = document.querySelector("#form-heading");
const cancelEditButton = document.querySelector("#cancel-edit");
const fieldNames = [...applicationForm.querySelectorAll("[name]")].map((field) => field.name);
let saving = false;
let deleting = false;
let listLoading = false;
let editingId = null;
let formChanged = false;
let listRequest = 0;

const statusLabels = {
  interested: "Interested",
  applied: "Applied",
  interviewing: "Interviewing",
  offered: "Offered",
  rejected: "Rejected",
  withdrawn: "Withdrawn",
};

const dateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
});

function formatDate(value) {
  if (!value) return "Not added";
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? "Not added" : dateFormatter.format(date);
}

function addDetail(list, label, value) {
  const term = document.createElement("dt");
  term.textContent = label;
  const description = document.createElement("dd");
  description.textContent = value || "Not added";
  list.append(term, description);
}

function createApplicationCard(application) {
  const card = document.createElement("article");
  card.classList.add("application-card");
  card.dataset.applicationId = application.id;

  const header = document.createElement("div");
  header.classList.add("application-heading");
  const title = document.createElement("h3");
  title.textContent = application.job_title;
  const status = document.createElement("span");
  status.classList.add("status-label");
  status.dataset.status = application.status;
  status.textContent = statusLabels[application.status] ?? application.status;
  header.append(title, status);

  const company = document.createElement("p");
  company.classList.add("company");
  company.textContent = application.company;
  const location = document.createElement("p");
  location.classList.add("location");
  location.textContent = application.location || "Location not added";

  const details = document.createElement("details");
  const summary = document.createElement("summary");
  summary.textContent = "View application details";
  const detailList = document.createElement("dl");
  addDetail(detailList, "Salary", application.salary_range);
  addDetail(detailList, "Applied", formatDate(application.applied_date));
  addDetail(detailList, "Deadline", formatDate(application.deadline));
  addDetail(detailList, "Interview", formatDate(application.interview_date));
  addDetail(detailList, "Follow-up", formatDate(application.follow_up_date));

  const notes = document.createElement("p");
  notes.classList.add("application-notes");
  notes.textContent = application.notes || "No notes added.";
  const posting = document.createElement("p");
  posting.textContent = "Job posting not saved.";

  // Only make links for normal web addresses.
  try {
    const url = new URL(application.job_url);
    if (url.protocol === "https:" || url.protocol === "http:") {
      const link = document.createElement("a");
      link.href = url.href;
      link.textContent = "Open job posting";
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      posting.replaceChildren(link);
    }
  } catch {
    // A missing or invalid link leaves the plain message above.
  }

  details.append(summary, detailList, notes, posting);
  const editButton = document.createElement("button");
  editButton.type = "button";
  editButton.classList.add("edit-application", "secondary-button");
  editButton.textContent = "Edit application";
  editButton.setAttribute("aria-label", `Edit ${application.job_title} at ${application.company}`);
  editButton.disabled = saving || deleting;
  editButton.addEventListener("click", () => editApplication(application));
  const deleteButton = document.createElement("button");
  deleteButton.type = "button";
  deleteButton.classList.add("delete-application", "danger-button");
  deleteButton.textContent = "Delete application";
  deleteButton.setAttribute("aria-label", `Delete ${application.job_title} at ${application.company}`);
  deleteButton.disabled = saving || deleting;
  deleteButton.addEventListener("click", () => deleteApplication(application));
  const actions = document.createElement("div");
  actions.classList.add("application-actions");
  actions.append(editButton, deleteButton);
  card.append(header, company, location, details, actions);
  return card;
}

function updateControls() {
  const busy = saving || deleting;
  formFields.disabled = busy;
  saveButton.disabled = busy;
  cancelEditButton.disabled = busy;
  reloadButton.disabled = busy || listLoading;
  applicationList.querySelectorAll(".edit-application, .delete-application").forEach((button) => {
    button.disabled = busy;
  });
}

async function loadApplications() {
  const request = ++listRequest;
  listLoading = true;
  updateControls();
  applicationList.setAttribute("aria-busy", "true");
  applicationList.replaceChildren();
  applicationsStatus.dataset.state = "loading";
  applicationsStatus.textContent = "Loading applications…";

  try {
    const response = await fetch("/api/applications", { cache: "no-store" });
    if (!response.ok) {
      throw new Error(`Could not load applications: ${response.status}`);
    }
    const applications = await response.json();
    if (request !== listRequest) return false;
    if (!Array.isArray(applications)) {
      throw new Error("Expected an application list.");
    }

    const cards = document.createDocumentFragment();
    for (const application of applications) {
      cards.append(createApplicationCard(application));
    }
    applicationList.replaceChildren(cards);
    applicationsStatus.dataset.state = "success";
    applicationsStatus.textContent = applications.length === 0
      ? "No saved applications yet."
      : `${applications.length} saved application${applications.length === 1 ? "" : "s"}.`;
    return true;
  } catch {
    if (request !== listRequest) return false;
    applicationsStatus.dataset.state = "error";
    applicationsStatus.textContent = "Couldn’t load your applications. Try again.";
    return false;
  } finally {
    if (request === listRequest) {
      listLoading = false;
      applicationList.setAttribute("aria-busy", "false");
      updateControls();
    }
  }
}

function resetApplicationForm() {
  editingId = null;
  formChanged = false;
  applicationForm.reset();
  applicationForm.querySelector(".form-extra").open = false;
  formHeading.textContent = "New application";
  saveButton.textContent = "Save application";
  cancelEditButton.hidden = true;
}

function editApplication(application) {
  if (saving || deleting) return;
  if (formChanged && !window.confirm("Replace the unsaved changes in the form?")) return;
  for (const name of fieldNames) {
    applicationForm.elements.namedItem(name).value = application[name] ?? "";
  }
  editingId = application.id;
  formChanged = false;
  formHeading.textContent = "Edit application";
  saveButton.textContent = "Save changes";
  cancelEditButton.hidden = false;
  applicationForm.querySelector(".form-extra").open = true;
  formStatus.dataset.state = "";
  formStatus.textContent = "";
  applicationForm.scrollIntoView({ behavior: "smooth", block: "start" });
  applicationForm.elements.namedItem("company").focus();
}

async function saveApplication(event) {
  event.preventDefault();
  if (saving || deleting || !applicationForm.reportValidity()) return;
  const application = Object.fromEntries(new FormData(applicationForm));
  const savedId = editingId;
  let saved = false;
  saving = true;
  updateControls();
  actionStatus.textContent = "";
  saveButton.textContent = "Saving…";
  formStatus.dataset.state = "loading";
  formStatus.textContent = "Saving application…";

  try {
    const response = await fetch(savedId === null ? "/api/applications" : `/api/applications/${savedId}`, {
      method: savedId === null ? "POST" : "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(application),
    });
    const result = await response.json().catch(() => null);
    if (!response.ok) {
      throw new Error(result?.error || "Couldn’t save the application. Try again.");
    }

    saved = true;
    resetApplicationForm();
    formStatus.dataset.state = "success";
    formStatus.textContent = savedId === null ? "Application saved." : "Changes saved.";
    // Saving and reloading are separate: a reload failure does not undo a save.
    await loadApplications();
  } catch (error) {
    formStatus.dataset.state = "error";
    formStatus.textContent = error instanceof TypeError
      ? "Couldn’t reach the server. Your form is still here. Try again."
      : error.message;
  } finally {
    saving = false;
    updateControls();
    saveButton.textContent = editingId === null ? "Save application" : "Save changes";
    if (saved && savedId !== null) {
      applicationList.querySelector(`[data-application-id="${savedId}"] .edit-application`)?.focus();
    }
  }
}

async function deleteApplication(application) {
  if (saving || deleting) return;
  const confirmed = window.confirm(
    `Delete "${application.job_title}" at ${application.company}?\n\nThis permanently removes the saved application.`,
  );
  if (!confirmed) return;

  deleting = true;
  updateControls();
  actionStatus.dataset.state = "loading";
  actionStatus.textContent = "Deleting application…";
  let deleted = false;

  try {
    const response = await fetch(`/api/applications/${application.id}`, { method: "DELETE" });
    const result = await response.json().catch(() => null);
    if (!response.ok) {
      throw new Error(result?.error || "Couldn’t delete the application. Try again.");
    }

    deleted = true;
    // Clear the form only if it belongs to the application we deleted.
    if (editingId === application.id) {
      resetApplicationForm();
      formStatus.textContent = "";
      formStatus.dataset.state = "";
    }
    applicationList.querySelector(`[data-application-id="${application.id}"]`)?.remove();
    actionStatus.dataset.state = "success";
    actionStatus.textContent = `Deleted ${application.job_title} at ${application.company}.`;
    // A failed reload does not mean the deletion failed.
    await loadApplications();
  } catch (error) {
    actionStatus.dataset.state = "error";
    actionStatus.textContent = error instanceof TypeError
      ? "Couldn’t reach the server. Try deleting again."
      : error.message;
  } finally {
    deleting = false;
    updateControls();
    const focusTarget = deleted
      ? applicationList.querySelector(".delete-application") ?? reloadButton
      : applicationList.querySelector(`[data-application-id="${application.id}"] .delete-application`);
    focusTarget?.focus();
  }
}

async function checkConnection() {
  checkButton.disabled = true;
  connectionStatus.dataset.state = "loading";
  connectionStatus.textContent = "Checking server connection…";

  try {
    // Vite forwards this request to Express while we develop the app.
    const response = await fetch("/api/health", { cache: "no-store" });
    if (!response.ok) {
      throw new Error(`Connection check failed with status ${response.status}`);
    }

    const result = await response.json();
    if (result.status !== "ok") {
      throw new Error("The server returned an unexpected response.");
    }

    connectionStatus.dataset.state = "success";
    connectionStatus.textContent = "Connected to the job tracker server.";
  } catch {
    connectionStatus.dataset.state = "error";
    connectionStatus.textContent =
      "The server isn’t reachable. Check that it is running, then try again.";
  } finally {
    checkButton.disabled = false;
  }
}

checkButton.addEventListener("click", checkConnection);
reloadButton.addEventListener("click", loadApplications);
applicationForm.addEventListener("submit", saveApplication);
applicationForm.addEventListener("input", () => { formChanged = true; });
applicationForm.addEventListener("change", () => { formChanged = true; });
cancelEditButton.addEventListener("click", () => {
  if (saving || deleting) return;
  if (formChanged && !window.confirm("Discard the unsaved changes?")) return;
  resetApplicationForm();
  formStatus.dataset.state = "";
  formStatus.textContent = "Edit canceled.";
  applicationForm.elements.namedItem("company").focus();
});
checkConnection();
loadApplications();
