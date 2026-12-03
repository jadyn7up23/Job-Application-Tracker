import "./style.css";

const connectionStatus = document.querySelector("#connection-status");
const checkButton = document.querySelector("#check-connection");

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
checkConnection();
