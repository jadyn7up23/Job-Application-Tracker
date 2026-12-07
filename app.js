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

  app.patch("/api/applications/:id", (req, res) => {
    if (!req.is("application/json")) {
      return res.status(415).json({ error: "Send application data as JSON." });
    }
    const id = Number(req.params.id);
    if (!/^[1-9]\d*$/.test(req.params.id) || !Number.isSafeInteger(id)) {
      return res.status(404).json({ error: "Application not found." });
    }

    try {
      const existing = database.prepare("SELECT * FROM applications WHERE id = ?").get(id);
      if (!existing) {
        return res.status(404).json({ error: "Application not found." });
      }
      const result = validateApplication(req.body, { partial: true });
      if (result.error) {
        return res.status(400).json({ error: result.error });
      }

      // Keep any fields that were not included in this edit.
      const application = { ...existing, ...result.application };
      database.prepare(`
        UPDATE applications SET
          company = ?, job_title = ?, status = ?, location = ?,
          job_url = ?, salary_range = ?, applied_date = ?, deadline = ?,
          interview_date = ?, follow_up_date = ?, notes = ?,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(...applicationFields.map((field) => application[field]), id);
      res.json(database.prepare("SELECT * FROM applications WHERE id = ?").get(id));
    } catch (error) {
      console.error("Could not update application:", error);
      res.status(500).json({ error: "Could not update the application. Please try again." });
    }
  });

  app.delete("/api/applications/:id", (req, res) => {
    const id = Number(req.params.id);
    if (!/^[1-9]\d*$/.test(req.params.id) || !Number.isSafeInteger(id)) {
      return res.status(404).json({ error: "Application not found." });
    }

    try {
      // The ID picks just one saved application to remove.
      const result = database.prepare("DELETE FROM applications WHERE id = ?").run(id);
      if (result.changes === 0) {
        return res.status(404).json({ error: "Application not found." });
      }
      res.json({ message: "Application deleted." });
    } catch (error) {
      console.error("Could not delete application:", error);
      res.status(500).json({ error: "Could not delete the application. Please try again." });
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
