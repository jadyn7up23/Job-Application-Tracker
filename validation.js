export const applicationFields = [
  "company", "job_title", "status", "location", "job_url", "salary_range",
  "applied_date", "deadline", "interview_date", "follow_up_date", "notes",
];

export const applicationStatuses = [
  "interested", "applied", "interviewing", "offered", "rejected", "withdrawn",
];

const textLimits = {
  company: 200,
  job_title: 200,
  location: 200,
  job_url: 2000,
  salary_range: 200,
  notes: 5000,
};

const dateFields = ["applied_date", "deadline", "interview_date", "follow_up_date"];
const labels = {
  company: "Company",
  job_title: "Job title",
  location: "Location",
  job_url: "Job link",
  salary_range: "Salary range",
  notes: "Notes",
  applied_date: "Date applied",
  deadline: "Deadline",
  interview_date: "Interview date",
  follow_up_date: "Follow-up date",
};

export function validateApplication(body, { partial = false } = {}) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { error: "Send an application as a JSON object." };
  }
  if (Object.keys(body).some((key) => !applicationFields.includes(key))) {
    return { error: "The request contains an unknown application field." };
  }
  if (partial && Object.keys(body).length === 0) {
    return { error: "Provide at least one field to update." };
  }

  const application = {};
  for (const [field, limit] of Object.entries(textLimits)) {
    if (partial && !Object.hasOwn(body, field)) continue;
    const value = body[field] === undefined ? "" : body[field];
    if (typeof value !== "string") {
      return { error: `${labels[field]} must be text.` };
    }
    application[field] = value.trim();
    if ((field === "company" || field === "job_title") && !application[field]) {
      return { error: `${labels[field]} is required.` };
    }
    if (application[field].length > limit) {
      return { error: `${labels[field]} must be ${limit} characters or fewer.` };
    }
  }

  if (!partial || Object.hasOwn(body, "status")) {
    application.status = body.status === undefined ? "interested" : body.status;
    if (!applicationStatuses.includes(application.status)) {
      return { error: "Choose a valid application status." };
    }
  }

  if (application.job_url) {
    try {
      const url = new URL(application.job_url);
      if (!/^https?:\/\//i.test(application.job_url) || !url.hostname) {
        return { error: "Job link must be a full HTTP or HTTPS address." };
      }
    } catch {
      return { error: "Job link must be a full HTTP or HTTPS address." };
    }
  }

  for (const field of dateFields) {
    if (partial && !Object.hasOwn(body, field)) continue;
    const value = body[field];
    if (value === undefined || value === null || value === "") {
      application[field] = null;
      continue;
    }
    const date = typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)
      ? new Date(`${value}T00:00:00.000Z`)
      : new Date(NaN);
    if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
      return { error: `${labels[field]} must be a real date in YYYY-MM-DD format.` };
    }
    application[field] = value;
  }

  return { application };
}
