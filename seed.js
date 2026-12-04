import { databasePath, initializeDatabase, openDatabase } from "./database.js";

// These are fictional records for trying out the app.
const sampleApplications = [
  {
    company: "Cedar Tech",
    job_title: "Web Developer Intern",
    status: "interested",
    location: "Cincinnati, OH",
    job_url: "https://example.com/jobs/web-intern",
    salary_range: "$20–$24 per hour",
    deadline: "2026-12-18",
    notes: "Review the listing before applying.",
  },
  {
    company: "Maple Street Library",
    job_title: "IT Assistant",
    status: "applied",
    location: "Cincinnati, OH",
    applied_date: "2026-12-01",
    follow_up_date: "2026-12-10",
    notes: "Application submitted. Waiting for a response.",
  },
  {
    company: "Northside Community Center",
    job_title: "Web Assistant",
    status: "interviewing",
    location: "Hybrid",
    applied_date: "2026-11-28",
    interview_date: "2026-12-11",
    notes: "Prepare examples of class projects for the interview.",
  },
  {
    company: "Summit Design Studio",
    job_title: "Junior Frontend Developer",
    status: "offered",
    location: "Remote",
    salary_range: "$48,000–$52,000 per year",
    applied_date: "2026-11-20",
    follow_up_date: "2026-12-12",
    notes: "Review the offer details.",
  },
  {
    company: "Riverbank Credit Union",
    job_title: "Support Analyst",
    status: "rejected",
    location: "Cincinnati, OH",
    applied_date: "2026-11-18",
    notes: "The company chose another candidate.",
  },
  {
    company: "Oak Grove Foods",
    job_title: "IT Intern",
    status: "withdrawn",
    location: "Cincinnati, OH",
    applied_date: "2026-11-22",
    notes: "The work schedule did not fit the class schedule.",
  },
];

const database = openDatabase(process.argv[2] ?? databasePath);

try {
  initializeDatabase(database);
  database.exec("BEGIN IMMEDIATE;");

  try {
    const { count } = database
      .prepare("SELECT COUNT(*) AS count FROM applications")
      .get();

    if (count === 0) {
      const insert = database.prepare(`
        INSERT INTO applications (
          company, job_title, status, location, job_url, salary_range,
          applied_date, deadline, interview_date, follow_up_date, notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      for (const application of sampleApplications) {
        insert.run(
          application.company,
          application.job_title,
          application.status,
          application.location ?? "",
          application.job_url ?? "",
          application.salary_range ?? "",
          application.applied_date ?? null,
          application.deadline ?? null,
          application.interview_date ?? null,
          application.follow_up_date ?? null,
          application.notes ?? "",
        );
      }

      database.exec("COMMIT;");
      console.log(`Added ${sampleApplications.length} sample applications.`);
    } else {
      database.exec("COMMIT;");
      console.log(`Kept the ${count} existing applications. No samples added.`);
    }
  } catch (error) {
    database.exec("ROLLBACK;");
    throw error;
  }
} finally {
  database.close();
}
