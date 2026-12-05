import express from "express";
import { applicationFields, validateApplication } from "./validation.js";

export function createApp(database) {
  const app = express();
  app.use(express.json({ limit: "32kb", strict: false }));

  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  app.get("/api/applications", (req, res) => {
    try {
      const applications = database
        .prepare("SELECT * FROM applications ORDER BY id DESC")
        .all();
      res.json(applications);
    } catch (error) {
      console.error("Could not load applications:", error);
      res.status(500).json({
        error: "Could not load applications. Please try again.",
      });
    }
  });

  app.post("/api/applications", (req, res) => {
    if (!req.is("application/json")) {
      return res.status(415).json({ error: "Send application data as JSON." });
    }
    const result = validateApplication(req.body);
    if (result.error) {
      return res.status(400).json({ error: result.error });
    }

    try {
      const insert = database.prepare(`
        INSERT INTO applications (
          company, job_title, status, location, job_url, salary_range,
          applied_date, deadline, interview_date, follow_up_date, notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      const saved = insert.run(...applicationFields.map((field) => result.application[field]));
      const application = database.prepare("SELECT * FROM applications WHERE id = ?")
        .get(Number(saved.lastInsertRowid));
      res.status(201).json(application);
    } catch (error) {
      console.error("Could not save application:", error);
      res.status(500).json({ error: "Could not save the application. Please try again." });
    }
  });

  app.use("/api", (req, res) => {
    res.status(404).json({ error: "API route not found" });
  });

  app.use((error, req, res, next) => {
    if (error.type === "entity.parse.failed") {
      return res.status(400).json({ error: "The request body must be valid JSON." });
    }
    if (error.type === "entity.too.large") {
      return res.status(413).json({ error: "The application request is too large." });
    }
    console.error("Request failed:", error);
    res.status(500).json({ error: "Something went wrong. Please try again." });
  });

  return app;
}
