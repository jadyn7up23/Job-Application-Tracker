const eventFields = [
  { field: "interview_date", label: "Interview" },
  { field: "deadline", label: "Deadline" },
  { field: "follow_up_date", label: "Follow-up" },
];

function isDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function getVisibleApplications(applications, {
  query = "", status = "all", sort = "newest",
} = {}) {
  const search = query.trim().toLowerCase();
  const visible = applications.filter((application) => {
    const matchesSearch = application.company.toLowerCase().includes(search)
      || application.job_title.toLowerCase().includes(search);
    return matchesSearch && (status === "all" || application.status === status);
  });

  return visible.sort((first, second) => {
    if (sort === "company") {
      const companyOrder = first.company.localeCompare(second.company, "en", { sensitivity: "accent" });
      if (companyOrder) return companyOrder;
    }
    if (sort === "applied") {
      const firstDate = isDate(first.applied_date) ? first.applied_date : "";
      const secondDate = isDate(second.applied_date) ? second.applied_date : "";
      const dateOrder = secondDate.localeCompare(firstDate);
      if (dateOrder) return dateOrder;
    }
    return second.id - first.id;
  });
}

export function getLocalDate(date = new Date()) {
  const year = String(date.getFullYear()).padStart(4, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getUpcomingDates(applications, today) {
  const events = [];
  for (const application of applications) {
    if (application.status === "rejected" || application.status === "withdrawn") continue;
    for (const { field, label } of eventFields) {
      const date = application[field];
      if (isDate(date) && date >= today) {
        events.push({ application, field, label, date });
      }
    }
  }

  return events.sort((first, second) => {
    const dateOrder = first.date.localeCompare(second.date);
    if (dateOrder) return dateOrder;
    const firstPriority = eventFields.findIndex(({ field }) => field === first.field);
    const secondPriority = eventFields.findIndex(({ field }) => field === second.field);
    return firstPriority - secondPriority || second.application.id - first.application.id;
  });
}
