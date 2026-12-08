import { useEffect, useRef, useState } from "react";
import { staffClient } from "@/services/staff-session";
import { errorMessage, isAbort } from "@/services/api-client";

interface CountMetric { count: number; percentage: number }
interface IncidentAnalysis {
  source_file: string;
  total_records: number;
  valid_records: number;
  invalid_records: number;
  invalid_breakdown: Record<string, number>;
  category_breakdown: Record<string, CountMetric>;
  status_breakdown: Record<string, CountMetric>;
  satisfaction: {
    average_score: number;
    scored_cases: number;
    closed_cases: number;
    distribution: Record<string, number>;
  };
}
const labels: Record<string, string> = {
  CUSTOMER_COMPLAINT: "Customer complaint", EQUIPMENT: "Equipment", SUPPLY: "Supply",
  FOOD_QUALITY: "Food quality", STAFF: "Staff", OPEN: "Open", CLOSED: "Closed", DISCARDED: "Discarded",
  missing_incident_id: "Missing incident ID", invalid_incident_id: "Invalid incident ID format",
  invalid_date: "Invalid or missing date", missing_location_id: "Missing or invalid location",
  invalid_category: "Invalid or missing category", invalid_description: "Empty or too-short description",
  invalid_status: "Invalid or missing status", closed_missing_score: "Closed case without score",
  invalid_score: "Satisfaction score outside 1–5", missing_reporter_id: "Missing reporter ID",
  invalid_reporter_id: "Invalid reporter ID format", invalid_customer_id: "Invalid customer ID format",
  duplicate_incident_id: "Duplicate incident ID", malformed_row: "Malformed CSV row",
};

function Breakdown({ title, data, total }: { title: string; data: Record<string, CountMetric>; total: number }) {
  return <article className="panel"><div className="panel-heading"><h3>{title}</h3><span>Valid records</span></div>
    {Object.entries(data).map(([key, item]) => <div key={key} className="bar-row">
      <div className="bar-label"><span>{labels[key] || key}</span><span>{item.count} · {item.percentage.toFixed(1)}%</span></div>
      <div className="bar-track" aria-hidden="true"><div className="bar-fill" style={{ width: `${total === 0 ? 0 : Math.max(item.count / total * 100, 1)}%` }} /></div>
    </div>)}
  </article>;
}

export function IncidentPage() {
  const [file, setFile] = useState<File | null>(null);
  const [results, setResults] = useState<IncidentAnalysis | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const request = useRef<AbortController | null>(null);
  const summary = useRef<HTMLElement>(null);
  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => { if (results) summary.current?.scrollIntoView({ behavior: "smooth", block: "start" }); }, [results]);

  function selectFile(next: File | null) {
    request.current?.abort();
    setBusy(false);
    setResults(null);
    if (input.current) input.current.value = "";
    if (next && !next.name.toLowerCase().endsWith(".csv")) {
      setFile(null);
      setMessage("Select a file with a .csv extension.");
      return;
    }
    setFile(next);
    setMessage(next ? `${next.name} is ready for analysis.` : "");
  }

  async function run(exportCsv = false) {
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setMessage(exportCsv ? "Preparing download…" : "Validating and calculating incident metrics…");
    try {
      if (exportCsv) {
        const blob: Blob = await staffClient.request("/api/incidents/results/export", {
          responseType: "blob", signal: controller.signal,
        });
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = "results.csv";
        anchor.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        setMessage("Results downloaded.");
      } else {
        if (!file) throw new Error("Choose a CSV before analyzing.");
        setResults(null);
        const body = new FormData();
        body.append("file", file);
        const data: IncidentAnalysis = await staffClient.request("/api/incidents/analyze", {
          method: "POST", body, signal: AbortSignal.any([controller.signal, AbortSignal.timeout(30_000)]),
        });
        setResults(data);
        setMessage("Analysis complete. Results are ready below.");
      }
    } catch (error) {
      if (!isAbort(error)) setMessage(errorMessage(error));
    } finally { if (!controller.signal.aborted) setBusy(false); }
  }

  return <div className="operations-page">
    <header className="page-header"><div><p className="eyebrow">Operations workspace</p><h1>Incident analysis</h1>
      <p className="lede">Validate an internal CSV and turn incident reports into trustworthy, exportable metrics.</p></div></header>
    <section className="upload-card" aria-labelledby="upload-title">
      <div className="section-heading"><span className="step">01</span><div><h2 id="upload-title">Upload incident report</h2>
        <p>UTF-8 CSV · 9 required columns · data stays in Brasaland systems</p></div></div>
      <div className={`drop-zone${dragging ? " dragging" : ""}`}
        onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => { event.preventDefault(); setDragging(false); selectFile(event.dataTransfer.files[0] || null); }}>
        <h3>Drop your CSV here</h3><p>or choose a file from your computer</p>
        <button type="button" className="file-button" onClick={() => input.current?.click()}>Choose CSV</button>
        <input ref={input} type="file" accept=".csv,text/csv" aria-label="Incident CSV" hidden
          onChange={(event) => selectFile(event.target.files?.[0] || null)} />
      </div>
      {file && <div className="selected-file"><div><strong>{file.name}</strong><span>{file.size.toLocaleString()} bytes</span></div>
        <button type="button" className="icon-button" aria-label="Remove selected file" onClick={() => selectFile(null)}>×</button></div>}
      <p className="feedback" role="status">{message}</p>
      <button type="button" className="primary-button" disabled={!file || busy} onClick={() => void run()}>{busy ? "Processing…" : "Analyze incidents"}</button>
    </section>
    {results && <section ref={summary} className="results-section" aria-labelledby="results-title">
      <div className="results-heading"><div><p className="eyebrow">Analysis complete</p><h2 id="results-title">Operational summary</h2>
        <p>{results.source_file} · {results.total_records} rows processed</p></div>
        <button className="secondary-button" disabled={busy} onClick={() => void run(true)}>Download CSV</button></div>
      <div className={`alert-summary visible${results.invalid_records ? "" : " good"}`} role="status">
        {results.invalid_records ? `${results.invalid_records} invalid or incomplete records were excluded from the main analysis. Review the reasons below.` : "All records passed validation. No rows were excluded."}
      </div>
      <div className="summary-grid">{[
        ["Total records", results.total_records], ["Valid records", results.valid_records], ["Invalid records", results.invalid_records],
      ].map(([label, count]) => <article key={label} className="metric-card"><span>{label}</span><strong>{count}</strong></article>)}</div>
      <div className="analysis-grid">
        <Breakdown title="Breakdown by category" data={results.category_breakdown} total={results.valid_records} />
        <Breakdown title="Breakdown by status" data={results.status_breakdown} total={results.valid_records} />
        <article className="panel"><div className="panel-heading"><h3>Satisfaction index</h3><span>Closed cases</span></div>
          <div className="satisfaction-score"><strong>{results.satisfaction.average_score.toFixed(2)}</strong>
            <span>out of 5.00 · {results.satisfaction.scored_cases} of {results.satisfaction.closed_cases} closed cases scored</span></div>
          <div className="score-distribution">{Object.entries(results.satisfaction.distribution).map(([score, count]) =>
            <div className="score-cell" key={score}><strong>{count}</strong><span>Score {score}</span></div>)}</div>
        </article>
        <article className="panel"><div className="panel-heading"><h3>Invalid record reasons</h3><span>Excluded from metrics</span></div>
          {Object.entries(results.invalid_breakdown).length ? Object.entries(results.invalid_breakdown).map(([key, count]) =>
            <div className="invalid-row" key={key}><span>{labels[key] || key}</span><strong>{count}</strong></div>)
            : <p className="empty-state">No validation problems detected.</p>}
        </article>
      </div>
    </section>}
  </div>;
}
