const apiUrlOverride = new URLSearchParams(window.location.search).get("api");
const API_BASE_URL =
  apiUrlOverride || window.BRASALAND_API_URL || "http://localhost:8000";
const INVALID_LABELS = {
  missing_incident_id: "Missing incident ID",
  invalid_incident_id: "Invalid incident ID format",
  invalid_date: "Invalid or missing date",
  missing_location_id: "Missing or invalid location",
  invalid_category: "Invalid or missing category",
  invalid_description: "Empty or too-short description",
  invalid_status: "Invalid or missing status",
  closed_missing_score: "Closed case without score",
  invalid_score: "Satisfaction score outside 1–5",
  missing_reporter_id: "Missing reporter ID",
  invalid_reporter_id: "Invalid reporter ID format",
  invalid_customer_id: "Invalid customer ID format",
  duplicate_incident_id: "Duplicate incident ID",
  malformed_row: "Malformed CSV row",
};

const CATEGORY_LABELS = {
  CUSTOMER_COMPLAINT: "Customer complaint",
  EQUIPMENT: "Equipment",
  SUPPLY: "Supply",
  FOOD_QUALITY: "Food quality",
  STAFF: "Staff",
};

const STATUS_LABELS = {
  OPEN: "Open",
  CLOSED: "Closed",
  DISCARDED: "Discarded",
};

const fileInput = document.querySelector("#file-input");
const dropZone = document.querySelector("#drop-zone");
const selectedFile = document.querySelector("#selected-file");
const fileName = document.querySelector("#file-name");
const fileSize = document.querySelector("#file-size");
const removeFile = document.querySelector("#remove-file");
const analyzeButton = document.querySelector("#analyze-button");
const feedback = document.querySelector("#upload-feedback");
const results = document.querySelector("#results");
const exportButton = document.querySelector("#export-button");

let currentFile = null;

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} bytes`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function setFeedback(message = "", type = "") {
  feedback.textContent = message;
  feedback.className = `feedback ${type}`.trim();
}

function selectFile(file) {
  if (!file) return;
  if (!file.name.toLowerCase().endsWith(".csv")) {
    currentFile = null;
    selectedFile.hidden = true;
    analyzeButton.disabled = true;
    setFeedback("Select a file with a .csv extension.", "error");
    return;
  }

  currentFile = file;
  results.hidden = true;
  fileName.textContent = file.name;
  fileSize.textContent = formatBytes(file.size);
  selectedFile.hidden = false;
  analyzeButton.disabled = false;
  setFeedback(`${file.name} is ready for analysis.`, "success");
}

function clearFile() {
  currentFile = null;
  results.hidden = true;
  fileInput.value = "";
  selectedFile.hidden = true;
  analyzeButton.disabled = true;
  setFeedback();
}

function barRow(label, value, percentage, total) {
  const width = total === 0 ? 0 : Math.max((value / total) * 100, 1);
  return `
    <div class="bar-row">
      <div class="bar-label">
        <span>${label}</span>
        <span>${value} · ${percentage.toFixed(1)}%</span>
      </div>
      <div class="bar-track" aria-hidden="true">
        <div class="bar-fill" style="width: ${width}%"></div>
      </div>
    </div>
  `;
}

function renderSummary(data) {
  document.querySelector("#results-source").textContent =
    `${data.source_file} · ${data.total_records} rows processed`;

  const alert = document.querySelector("#alert-summary");
  alert.className = `alert-summary visible${data.invalid_records ? "" : " good"}`;
  alert.textContent = data.invalid_records
    ? `${data.invalid_records} invalid or incomplete records were excluded from the main analysis. Review the reasons below.`
    : "All records passed validation. No rows were excluded.";

  document.querySelector("#summary-cards").innerHTML = `
    <article class="metric-card">
      <span>Total records</span>
      <strong>${data.total_records}</strong>
    </article>
    <article class="metric-card">
      <span>Valid records</span>
      <strong>${data.valid_records}</strong>
    </article>
    <article class="metric-card">
      <span>Invalid records</span>
      <strong>${data.invalid_records}</strong>
    </article>
  `;

  document.querySelector("#category-chart").innerHTML = Object.entries(
    data.category_breakdown,
  )
    .map(([key, item]) =>
      barRow(
        CATEGORY_LABELS[key],
        item.count,
        item.percentage,
        data.valid_records,
      ),
    )
    .join("");

  document.querySelector("#status-chart").innerHTML = Object.entries(
    data.status_breakdown,
  )
    .map(([key, item]) =>
      barRow(STATUS_LABELS[key], item.count, item.percentage, data.valid_records),
    )
    .join("");

  document.querySelector("#satisfaction-summary").innerHTML = `
    <div class="satisfaction-score">
      <strong>${data.satisfaction.average_score.toFixed(2)}</strong>
      <span>out of 5.00 · ${data.satisfaction.scored_cases} of ${data.satisfaction.closed_cases} closed cases scored</span>
    </div>
  `;
  document.querySelector("#score-distribution").innerHTML = Object.entries(
    data.satisfaction.distribution,
  )
    .map(
      ([score, count]) => `
        <div class="score-cell">
          <strong>${count}</strong>
          <span>Score ${score}</span>
        </div>
      `,
    )
    .join("");

  const invalidEntries = Object.entries(data.invalid_breakdown);
  document.querySelector("#invalid-breakdown").innerHTML = invalidEntries.length
    ? invalidEntries
        .map(
          ([rule, count]) => `
            <div class="invalid-row">
              <span>${INVALID_LABELS[rule] ?? rule}</span>
              <strong>${count}</strong>
            </div>
          `,
        )
        .join("")
    : '<p class="empty-state">No validation problems detected.</p>';

  results.hidden = false;
  results.scrollIntoView({ behavior: "smooth", block: "start" });
}

async function analyzeFile() {
  if (!currentFile) return;

  results.hidden = true;
  analyzeButton.disabled = true;
  analyzeButton.textContent = "Analyzing…";
  setFeedback("Validating and calculating incident metrics…");
  const formData = new FormData();
  formData.append("file", currentFile);

  try {
    const response = await fetch(`${API_BASE_URL}/api/incidents/analyze`, {
      method: "POST",
      body: formData,
      signal: AbortSignal.timeout(30_000),
    });
    const payload = await response.json();
    if (!response.ok) {
      throw new Error(payload.detail || "The API could not analyze this file.");
    }
    renderSummary(payload);
    setFeedback("Analysis complete. Results are ready below.", "success");
  } catch (error) {
    setFeedback(
      error instanceof DOMException && error.name === "TimeoutError"
        ? "The analysis request timed out. Confirm the Brasaland API is running."
        : error instanceof Error
          ? error.message
          : "Unable to reach the Brasaland API.",
      "error",
    );
  } finally {
    analyzeButton.disabled = false;
    analyzeButton.textContent = "Analyze incidents";
  }
}

fileInput.addEventListener("change", (event) => selectFile(event.target.files[0]));
removeFile.addEventListener("click", clearFile);
analyzeButton.addEventListener("click", analyzeFile);
exportButton.addEventListener("click", () => {
  window.location.assign(`${API_BASE_URL}/api/incidents/results/export`);
});

dropZone.addEventListener("click", (event) => {
  if (event.target.closest(".file-button")) return;
  fileInput.click();
});
dropZone.addEventListener("keydown", (event) => {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    fileInput.click();
  }
});

for (const eventName of ["dragenter", "dragover"]) {
  dropZone.addEventListener(eventName, (event) => {
    event.preventDefault();
    dropZone.classList.add("dragging");
  });
}
for (const eventName of ["dragleave", "drop"]) {
  dropZone.addEventListener(eventName, (event) => {
    event.preventDefault();
    dropZone.classList.remove("dragging");
  });
}
dropZone.addEventListener("drop", (event) => selectFile(event.dataTransfer.files[0]));
