import { createApp } from "./app.js";
import { initializeDatabase, openDatabase } from "./database.js";

const port = 3007;
const database = openDatabase();
initializeDatabase(database);
const app = createApp(database);

process.once("exit", () => database.close());

app.listen(port, "127.0.0.1", (error) => {
  if (error) {
    console.error(`Could not start the job tracker API: ${error.message}`);
    process.exitCode = 1;
    return;
  }

  console.log(`Job tracker API running at http://127.0.0.1:${port}`);
});
