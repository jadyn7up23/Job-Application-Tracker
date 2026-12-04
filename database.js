import { DatabaseSync } from "node:sqlite";
import { mkdirSync, readFileSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

export const databasePath = fileURLToPath(
  new URL("./data/job-tracker.db", import.meta.url),
);

export function openDatabase(filePath = databasePath) {
  mkdirSync(dirname(filePath), { recursive: true });
  const database = new DatabaseSync(filePath);
  database.exec("PRAGMA foreign_keys = ON;");
  database.exec("PRAGMA busy_timeout = 5000;");
  return database;
}

export function initializeDatabase(database) {
  // Read the schema from this project, even if the command runs elsewhere.
  const schema = readFileSync(new URL("./schema.sql", import.meta.url), "utf8");
  database.exec(schema);
}
