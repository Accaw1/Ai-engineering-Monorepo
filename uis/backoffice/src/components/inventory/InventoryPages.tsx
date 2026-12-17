import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { InlineAlert, LoadingState } from "@/components/StateViews";
import { inventoryApi, inventoryErrorMessage, formatQuantity, type CountryCode, type Ingredient, type IngredientCategory, type IngredientOrder, type IngredientUnit, type ExitReason } from "@/lib/inventory";
import { useToast } from "@/components/ToastProvider";
import { isAbort } from "@/services/api-client";

const categoryLabels: Record<IngredientCategory, string> = { meat: "Meat", produce: "Produce", sauce: "Sauce", beverage: "Beverage", packaging: "Packaging", cleaning: "Cleaning" };
const unitLabels: Record<IngredientUnit, string> = { kg: "kg", litre: "litre", unit: "unit" };
const countryLabels: Record<CountryCode, string> = { CO: "Colombia", US: "United States" };

function PageHeader({ eyebrow, title, description, children }: { eyebrow: string; title: string; description: string; children?: ReactNode }) {
  return <header className="page-header"><div><p className="eyebrow">{eyebrow}</p><h1>{title}</h1><p className="lede">{description}</p></div>{children}</header>;
}

function useIngredients() {
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => setRevision((current) => current + 1), []);
  useEffect(() => {
    const controller = new AbortController(); setLoading(true); setError("");
    inventoryApi.listIngredients().then((data) => { if (!controller.signal.aborted) setIngredients(data); }).catch((reason: unknown) => {
      if (!controller.signal.aborted && !isAbort(reason)) setError(inventoryErrorMessage(reason));
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [revision]);
  return { ingredients, loading, error, refresh };
}

function LoadError({ message, retry }: { message: string; retry: () => void }) {
  return <section className="upload-card" role="alert"><h2>Inventory could not be loaded</h2><p className="feedback error">{message}</p><button type="button" className="secondary-button" onClick={retry}>Try again</button></section>;
}

function InventoryNav() {
  return <nav aria-label="Inventory sections" className="inventory-nav">
    <Link to="/backoffice/inventory/products">Ingredients</Link><Link to="/backoffice/inventory/orders/inbound">Log delivery</Link>
    <Link to="/backoffice/inventory/orders/outbound">Log consumption or waste</Link><Link to="/backoffice/inventory/orders">Order history</Link>
  </nav>;
}

export function IngredientListPage() {
  const { ingredients, loading, error, refresh } = useIngredients();
  return <div className="operations-page inventory-page">
    <PageHeader eyebrow="Brasaland operations · Inventory" title="Ingredient stock" description="Live stock levels across Colombia and the United States."><Link className="primary-button" to="/backoffice/inventory/orders/inbound">+ Log delivery</Link></PageHeader>
    <InventoryNav /><section className="upload-card" aria-labelledby="ingredient-list-title">
      <div className="section-heading"><div><h2 id="ingredient-list-title">All ingredients</h2><p>Stock is calculated from delivery entries minus consumption and waste exits.</p></div><button type="button" className="secondary-button" onClick={refresh}>Refresh stock</button></div>
      <p className="stock-legend"><span className="stock-dot healthy" /> Healthy <span className="stock-dot low" /> Low <span className="stock-dot empty" /> Out of stock</p>
      {loading ? <LoadingState label="Loading ingredient stock…" /> : error ? <LoadError message={error} retry={refresh} /> : ingredients.length === 0 ? <p className="empty-state">No ingredients are registered yet.</p> :
        <div className="table-scroll"><table className="inventory-table"><thead><tr><th>Ingredient</th><th>SKU</th><th>Category</th><th>Market</th><th>Current stock</th><th>Actions</th></tr></thead><tbody>
          {ingredients.map((ingredient) => {
            // Low-stock threshold: <= 10 kg/litres or <= 20 individual units.
            const threshold = ingredient.unit === "unit" ? 20 : 10;
            const level = ingredient.current_stock <= 0 ? "empty" : ingredient.current_stock <= threshold ? "low" : "healthy";
            return <tr key={ingredient.id}><td><strong>{ingredient.name}</strong></td><td>{ingredient.sku}</td><td>{categoryLabels[ingredient.category]}</td><td><span className={`market-badge ${ingredient.country.toLowerCase()}`}>{countryLabels[ingredient.country]}</span></td>
              <td><span className={`stock-value ${level}`}><span className="stock-dot" />{formatQuantity(ingredient.current_stock)} {unitLabels[ingredient.unit]}</span></td>
              <td className="inventory-actions"><Link to={`/backoffice/inventory/orders/inbound?ingredient=${ingredient.id}`}>Receive</Link><Link to={`/backoffice/inventory/orders/outbound?ingredient=${ingredient.id}`}>Log exit</Link></td></tr>;
          })}
        </tbody></table></div>}
    </section>
  </div>;
}

function IngredientSelector({ ingredients, value, onChange, id = "ingredient_id" }: { ingredients: Ingredient[]; value: string; onChange: (value: string) => void; id?: string }) {
  return <label htmlFor={id}>Ingredient<select id={id} name="ingredient_id" required value={value} onChange={(event) => onChange(event.target.value)}>
    <option value="">Choose an ingredient</option>{ingredients.map((ingredient) => <option value={ingredient.id} key={ingredient.id}>{ingredient.name} · {ingredient.sku}</option>)}
  </select></label>;
}

function LocationSelector() {
  return <label htmlFor="location_id">Location<select id="location_id" name="location_id" required defaultValue=""><option value="">Choose a location</option>{Array.from({ length: 14 }, (_, index) => <option key={index + 1} value={index + 1}>Location {index + 1}</option>)}</select></label>;
}

export function InboundOrderPage() {
  const { ingredients, loading, error, refresh } = useIngredients();
  const [searchParams] = useSearchParams();
  const [selected, setSelected] = useState("");
  const [message, setMessage] = useState("");
  const [tone, setTone] = useState<"success" | "error">("success");
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  const { notify } = useToast();
  useEffect(() => { if (revision) refresh(); }, [revision, refresh]);
  useEffect(() => { const requested = searchParams.get("ingredient"); if (requested && ingredients.some((item) => String(item.id) === requested)) setSelected(requested); }, [ingredients, searchParams]);
  const selectedIngredient = ingredients.find((item) => String(item.id) === selected);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = event.currentTarget; const data = new FormData(form); const quantity = Number(data.get("quantity"));
    if (!Number.isFinite(quantity) || quantity <= 0) { setTone("error"); setMessage("Quantity must be greater than zero."); return; }
    setBusy(true); setMessage("");
    try {
      await inventoryApi.createEntry({ ingredient_id: Number(data.get("ingredient_id")), quantity, supplier_name: String(data.get("supplier_name")).trim(), location_id: Number(data.get("location_id")) });
      form.reset(); setSelected(""); setTone("success"); setMessage("Delivery recorded successfully."); notify("success", "Ingredient delivery recorded."); setRevision((current) => current + 1);
    } catch (reason) { if (!isAbort(reason)) { const readable = inventoryErrorMessage(reason); setTone("error"); setMessage(readable); notify("error", readable); } } finally { setBusy(false); }
  }
  return <div className="operations-page inventory-page"><PageHeader eyebrow="Brasaland operations · Procurement" title="Log an ingredient delivery" description="Record a supplier delivery into stock."/><InventoryNav />
    {loading ? <LoadingState label="Loading ingredient list…" /> : error ? <LoadError message={error} retry={refresh} /> : <section className="upload-card"><h2>Delivery details</h2><p className="lede">The receiving staff member and timestamp are recorded automatically.</p>
      <form className="inventory-form" onSubmit={(event) => void submit(event)}>
        <IngredientSelector ingredients={ingredients} value={selected} onChange={setSelected} />
        {selectedIngredient && <p className="form-hint">Selected: {selectedIngredient.name} · {countryLabels[selectedIngredient.country]}</p>}
        <label htmlFor="quantity">Quantity ({selectedIngredient ? unitLabels[selectedIngredient.unit] : "ingredient unit"})<input id="quantity" name="quantity" type="number" min="0.01" step="any" required /></label>
        <label htmlFor="supplier_name">Supplier name<input id="supplier_name" name="supplier_name" required maxLength={200} placeholder="e.g. Carnes del Valle S.A." /></label><LocationSelector />
        {message && <InlineAlert tone={tone}>{message}</InlineAlert>}<button className="primary-button" disabled={busy || ingredients.length === 0}>{busy ? "Saving delivery…" : "Record delivery"}</button>
      </form></section>}
  </div>;
}

export function OutboundOrderPage() {
  const { ingredients, loading, error, refresh } = useIngredients();
  const [searchParams] = useSearchParams();
  const [selected, setSelected] = useState("");
  const [available, setAvailable] = useState<number | null>(null);
  const [stockLoading, setStockLoading] = useState(false);
  const [quantity, setQuantity] = useState("");
  const [message, setMessage] = useState("");
  const [tone, setTone] = useState<"success" | "error">("success");
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  const { notify } = useToast();
  useEffect(() => { if (revision) refresh(); }, [revision, refresh]);
  useEffect(() => { const requested = searchParams.get("ingredient"); if (requested && ingredients.some((item) => String(item.id) === requested)) setSelected(requested); }, [ingredients, searchParams]);
  useEffect(() => {
    if (!selected) { setAvailable(null); return; }
    const controller = new AbortController(); setStockLoading(true); setAvailable(null); setMessage("");
    inventoryApi.getIngredient(Number(selected)).then((ingredient) => { if (!controller.signal.aborted) setAvailable(ingredient.current_stock); }).catch((reason: unknown) => {
      if (!controller.signal.aborted && !isAbort(reason)) { const readable = inventoryErrorMessage(reason); setTone("error"); setMessage(readable); }
    }).finally(() => { if (!controller.signal.aborted) setStockLoading(false); });
    return () => controller.abort();
  }, [selected]);
  const requested = Number(quantity);
  const exceeds = quantity !== "" && Number.isFinite(requested) && available !== null && requested > available;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (available === null || stockLoading) { setTone("error"); setMessage("Wait for the current stock level to load before submitting."); return; }
    const form = event.currentTarget; const data = new FormData(form); setBusy(true); setMessage("");
    try {
      await inventoryApi.createExit({ ingredient_id: Number(data.get("ingredient_id")), quantity: Number(data.get("quantity")), reason: data.get("reason") as ExitReason, location_id: Number(data.get("location_id")) });
      form.reset(); setSelected(""); setQuantity(""); setAvailable(null); setTone("success"); setMessage("Consumption or waste exit recorded successfully."); notify("success", "Ingredient exit recorded."); setRevision((current) => current + 1);
    } catch (reason) { if (!isAbort(reason)) { const readable = inventoryErrorMessage(reason); setTone("error"); setMessage(readable); notify("error", readable); } } finally { setBusy(false); }
  }
  return <div className="operations-page inventory-page"><PageHeader eyebrow="Brasaland operations · Kitchen" title="Log consumption or waste" description="Record ingredient leaving a location. Check the live available stock before submitting."/><InventoryNav />
    {loading ? <LoadingState label="Loading ingredient list…" /> : error ? <LoadError message={error} retry={refresh} /> : <section className="upload-card"><h2>Exit details</h2><p className="lede">Choose consumption for normal use or waste for discarded stock.</p>
      <form className="inventory-form" onSubmit={(event) => void submit(event)}>
        <IngredientSelector ingredients={ingredients} value={selected} onChange={(value) => { setSelected(value); setQuantity(""); }} />
        <div className={`available-stock ${available !== null && available <= 0 ? "empty" : ""}`} aria-live="polite"><span>Available stock</span><strong>{!selected ? "Choose an ingredient" : stockLoading ? "Loading current stock…" : available === null ? "Stock unavailable" : `${formatQuantity(available)} ${unitLabels[ingredients.find((item) => String(item.id) === selected)?.unit || "unit"]}`}</strong></div>
        <label htmlFor="quantity">Quantity to remove<input id="quantity" name="quantity" type="number" min="0.01" step="any" required value={quantity} onChange={(event) => setQuantity(event.target.value)} aria-describedby={exceeds ? "stock-warning" : undefined} /></label>
        {exceeds && <p id="stock-warning" className="stock-warning" role="alert">Requested quantity exceeds available stock ({formatQuantity(available!)}). Reduce the quantity before submitting.</p>}
        <label htmlFor="reason">Reason<select id="reason" name="reason" required defaultValue=""><option value="">Choose a reason</option><option value="consumption">Consumption</option><option value="waste">Waste</option></select></label><LocationSelector />
        {message && <InlineAlert tone={tone}>{message}</InlineAlert>}<button className="primary-button" disabled={busy || ingredients.length === 0 || !selected || stockLoading || available === null || exceeds}>{busy ? "Saving exit…" : "Record consumption or waste"}</button>
      </form></section>}
  </div>;
}

export function IngredientOrdersPage() {
  const [orders, setOrders] = useState<IngredientOrder[]>([]); const [loading, setLoading] = useState(true); const [error, setError] = useState(""); const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => setRevision((current) => current + 1), []);
  useEffect(() => {
    const controller = new AbortController(); setLoading(true); setError("");
    inventoryApi.listOrders().then((data) => { if (!controller.signal.aborted) setOrders(data); }).catch((reason: unknown) => { if (!controller.signal.aborted && !isAbort(reason)) setError(inventoryErrorMessage(reason)); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [revision]);
  const entries = useMemo(() => orders.filter((order) => order.type === "entry").length, [orders]);
  return <div className="operations-page inventory-page"><PageHeader eyebrow="Brasaland operations · Audit trail" title="Ingredient order history" description="Read-only ledger of supplier deliveries, consumption, and waste."/><InventoryNav />
    <section className="upload-card"><div className="section-heading"><div><h2>All inventory movements</h2><p>{orders.length} total · {entries} deliveries · {orders.length - entries} exits</p></div><button className="secondary-button" type="button" onClick={refresh}>Refresh history</button></div>
      {loading ? <LoadingState label="Loading ingredient order history…" /> : error ? <LoadError message={error} retry={refresh} /> : orders.length === 0 ? <p className="empty-state">No ingredient deliveries or exits have been recorded.</p> :
        <div className="table-scroll"><table className="inventory-table orders-table"><thead><tr><th>Movement</th><th>Ingredient</th><th>Quantity</th><th>Details</th><th>Location</th><th>Date</th><th>Created by (user UUID)</th></tr></thead><tbody>
          {orders.map((order) => <tr key={`${order.type}-${order.id}`}><td><span className={`movement-badge ${order.type}`}>{order.type === "entry" ? "↑ Delivery" : "↓ Exit"}</span></td><td><strong>{order.ingredient_name}</strong><small>{order.ingredient_sku}</small></td><td>{order.type === "entry" ? "+" : "−"}{formatQuantity(order.quantity)}</td><td>{order.type === "entry" ? `Supplier: ${order.supplier_name || "—"}` : `Reason: ${order.reason === "waste" ? "Waste" : "Consumption"}`}</td><td>Location {order.location_id}</td><td><time dateTime={order.created_at}>{new Date(order.created_at).toLocaleString()}</time></td><td className="uuid-cell">{order.user_uuid}</td></tr>)}
        </tbody></table></div>}
    </section>
  </div>;
}
