import express from "express";

export function createApp(database) {
  const app = express();
  app.use(express.json());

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

  app.use("/api", (req, res) => {
    res.status(404).json({ error: "API route not found" });
  });

  return app;
}
