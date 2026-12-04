import express from "express";
import { initializeDatabase, openDatabase } from "./database.js";

const app = express();
const port = 3007;
const database = openDatabase();
initializeDatabase(database);

process.once("exit", () => database.close());

app.use(express.json());

app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});

app.use("/api", (req, res) => {
  res.status(404).json({ error: "API route not found" });
});

app.listen(port, "127.0.0.1", (error) => {
  if (error) {
    console.error(`Could not start the job tracker API: ${error.message}`);
    process.exitCode = 1;
    return;
  }

  console.log(`Job tracker API running at http://127.0.0.1:${port}`);
});
