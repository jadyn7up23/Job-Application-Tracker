import "./style.css";

const connectionStatus = document.querySelector("#connection-status");
const checkButton = document.querySelector("#check-connection");
const applicationList = document.querySelector("#application-list");
const applicationsStatus = document.querySelector("#applications-status");
const reloadButton = document.querySelector("#reload-applications");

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
  card.append(header, company, location, details);
  return card;
}

async function loadApplications() {
  reloadButton.disabled = true;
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
  } catch {
    applicationsStatus.dataset.state = "error";
    applicationsStatus.textContent = "Couldn’t load your applications. Try again.";
  } finally {
    reloadButton.disabled = false;
    applicationList.setAttribute("aria-busy", "false");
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
checkConnection();
loadApplications();
