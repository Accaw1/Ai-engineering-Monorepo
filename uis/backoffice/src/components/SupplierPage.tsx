import { useEffect, useState, type FormEvent } from "react";
import { staffClient } from "@/services/staff-session";
import { errorMessage, isAbort } from "@/services/api-client";

const categories: Record<string, string> = {
  carne: "Meat", verduras_y_hortalizas: "Vegetables and produce",
  salsas_y_condimentos: "Sauces and seasonings", bebidas: "Beverages",
  packaging: "Packaging", productos_limpieza: "Cleaning products",
  lacteos: "Dairy", carbon_y_combustible: "Charcoal and fuel",
};

interface Supplier {
  id: string;
  name: string;
  country: string;
  categories: string[];
  rate_per_unit: number;
  currency: string;
  status: "active" | "suspended";
}

function CategoryOptions() {
  return Object.entries(categories).map(([value, label]) => <option key={value} value={value}>{label}</option>);
}

function SupplierRow({ supplier, onUpdate, disabled }: {
  supplier: Supplier;
  onUpdate: (path: string, data: object) => Promise<void>;
  disabled: boolean;
}) {
  const [rate, setRate] = useState(String(supplier.rate_per_unit));
  useEffect(() => setRate(String(supplier.rate_per_unit)), [supplier.rate_per_unit]);
  function save(event: FormEvent) {
    event.preventDefault();
    void onUpdate("rate", { rate_per_unit: Number(rate) });
  }
  return <tr>
    <td>{supplier.name}</td><td>{supplier.country}</td>
    <td>{supplier.categories.map((key) => categories[key] || key).join(", ")}</td>
    <td><form id={`rate-${supplier.id}`} onSubmit={save}>
      <input aria-label={`Rate for ${supplier.name} in ${supplier.currency}`} type="number" min="0" step="any" required value={rate}
        onChange={(event) => {
          event.target.setCustomValidity(Number(event.target.value) > 0 ? "" : "The rate must be greater than zero.");
          setRate(event.target.value);
        }} onInvalid={(event) => event.currentTarget.setCustomValidity("The rate must be greater than zero.")}
      /> {supplier.currency}
    </form></td>
    <td><span className={`supplier-status ${supplier.status}`}>{supplier.status === "active" ? "Active" : "Suspended"}</span></td>
    <td><button form={`rate-${supplier.id}`} className="secondary-button" disabled={disabled}>Save rate</button>
      <button type="button" className="secondary-button" disabled={disabled} onClick={() => void onUpdate("status", {
        status: supplier.status === "active" ? "suspended" : "active",
      })}>{supplier.status === "active" ? "Suspend" : "Activate"}</button></td>
  </tr>;
}

export function SupplierPage() {
  const [country, setCountry] = useState("");
  const [category, setCategory] = useState("");
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [message, setMessage] = useState("");
  const [loadError, setLoadError] = useState(false);
  const [formMessage, setFormMessage] = useState("");
  const [updateMessage, setUpdateMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams();
    if (country) params.set("country", country);
    if (category) params.set("category", category);
    setSuppliers([]);
    setLoadError(false);
    setMessage("Loading suppliers…");
    staffClient.request(`/suppliers?${params}`, { signal: controller.signal }).then((data: Supplier[]) => {
      if (controller.signal.aborted) return;
      setSuppliers(data);
      setMessage(data.length ? `${data.length} supplier(s).` : "No suppliers match these filters.");
    }).catch((error: unknown) => {
      if (!isAbort(error)) {
        setLoadError(true);
        setMessage(errorMessage(error));
      }
    });
    return () => controller.abort();
  }, [country, category, revision]);

  async function update(supplier: Supplier, path: string, data: object) {
    setBusy(true);
    setUpdateMessage("Saving supplier changes…");
    try {
      await staffClient.request(`/suppliers/${supplier.id}/${path}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data),
      });
      setUpdateMessage("Supplier updated.");
      setRevision((value) => value + 1);
    } catch (error) {
      if (!isAbort(error)) setUpdateMessage(errorMessage(error));
    } finally { setBusy(false); }
  }

  async function register(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const rate = Number(data.get("rate_per_unit"));
    const name = String(data.get("name")).trim();
    if (!name) { setFormMessage("Enter a supplier name."); return; }
    if (!Number.isFinite(rate) || rate <= 0) { setFormMessage("The rate must be greater than zero."); return; }
    setBusy(true);
    setFormMessage("Registering supplier…");
    try {
      await staffClient.request("/suppliers", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name, country: data.get("country"), categories: data.getAll("categories"),
          rate_per_unit: rate, currency: data.get("country") === "Colombia" ? "COP" : "USD",
          status: data.get("status"), contact_email: String(data.get("contact_email")).trim() || null,
          notes: String(data.get("notes")).trim() || null,
        }),
      });
      form.reset();
      setFormMessage("Supplier registered.");
      setRevision((value) => value + 1);
    } catch (error) {
      if (!isAbort(error)) setFormMessage(errorMessage(error));
    } finally { setBusy(false); }
  }

  return <div className="operations-page">
    <header className="page-header"><div><p className="eyebrow">Procurement workspace</p>
      <h1>Supplier directory</h1><p className="lede">Manage suppliers and current rates across both markets.</p></div></header>
    <section className="upload-card" aria-labelledby="directory-title">
      <h2 id="directory-title">All suppliers</h2>
      <div className="supplier-filters">
        <label>Country<select value={country} onChange={(e) => setCountry(e.target.value)}>
          <option value="">All countries</option><option>Colombia</option><option>USA</option>
        </select></label>
        <label>Category<select value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">All categories</option><CategoryOptions />
        </select></label>
      </div>
      <p className="feedback" role="status">{message}</p>
      {loadError && <button type="button" className="secondary-button" onClick={() => setRevision((value) => value + 1)}>Try again</button>}
      <p className="feedback" role="status">{updateMessage}</p>
      <div className="table-scroll"><table className="supplier-table">
        <thead><tr>{["Name", "Country", "Categories", "Rate per unit", "Status", "Actions"].map((label) => <th key={label} scope="col">{label}</th>)}</tr></thead>
        <tbody>{suppliers.map((supplier) => <SupplierRow key={supplier.id} supplier={supplier} disabled={busy}
          onUpdate={(path, data) => update(supplier, path, data)} />)}</tbody>
      </table></div>
    </section>
    <section className="upload-card" aria-labelledby="register-title"><h2 id="register-title">Register a supplier</h2>
      <p className="lede">Rates use COP in Colombia and USD in the USA.</p>
      <form className="supplier-form" onSubmit={register}>
        <label>Name<input name="name" required maxLength={200} /></label>
        <label>Country<select name="country" required defaultValue=""><option value="">Choose a country</option><option>Colombia</option><option>USA</option></select></label>
        <label>Categories<select name="categories" multiple required size={5}><CategoryOptions /></select><small>Hold Ctrl or Command to select more.</small></label>
        <label>Rate per unit<input name="rate_per_unit" type="number" min="0" step="any" required /></label>
        <label>Status<select name="status"><option value="active">Active</option><option value="suspended">Suspended</option></select></label>
        <label>Contact email<input name="contact_email" type="email" /></label>
        <label className="supplier-notes">Notes<textarea name="notes" rows={3} /></label>
        <div className="supplier-notes"><p className="feedback" role="status">{formMessage}</p>
          <button className="primary-button" disabled={busy}>{busy ? "Saving…" : "Register supplier"}</button></div>
      </form>
    </section>
  </div>;
}
