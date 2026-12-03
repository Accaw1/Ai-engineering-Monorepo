const API_BASE_URL =
  new URLSearchParams(window.location.search).get("api") ||
  window.BRASALAND_API_URL ||
  "http://localhost:8000";

const categories = {
  carne: "Meat",
  verduras_y_hortalizas: "Vegetables and produce",
  salsas_y_condimentos: "Sauces and seasonings",
  bebidas: "Beverages",
  packaging: "Packaging",
  productos_limpieza: "Cleaning products",
  lacteos: "Dairy",
  carbon_y_combustible: "Charcoal and fuel",
};

const filterCountry = document.querySelector("#filter-country");
const filterCategory = document.querySelector("#filter-category");
const rows = document.querySelector("#supplier-rows");
const directoryFeedback = document.querySelector("#directory-feedback");
const form = document.querySelector("#supplier-form");
const formFeedback = document.querySelector("#form-feedback");
let latestRequest = 0;

for (const [value, label] of Object.entries(categories)) {
  filterCategory.add(new Option(label, value));
  form.elements.categories.add(new Option(label, value));
}

function feedback(element, message, type = "") {
  element.textContent = message;
  element.className = `feedback ${type}`.trim();
}

async function request(path, options) {
  const response = await fetch(`${API_BASE_URL}${path}`, options);
  if (!response.ok) {
    const body = await response.json();
    const detail = Array.isArray(body.detail)
      ? body.detail.map((item) => `${item.loc.slice(1).join(".")}: ${item.msg}`).join("; ")
      : body.detail;
    throw new Error(detail || `Request failed (${response.status}).`);
  }
  return response.status === 204 ? null : response.json();
}

function cell(row, value) {
  const element = row.insertCell();
  element.textContent = value;
  return element;
}

function renderSupplier(supplier) {
  const row = rows.insertRow();
  cell(row, supplier.name);
  cell(row, supplier.country);
  cell(row, supplier.categories.map((category) => categories[category] || category).join(", "));

  const rateCell = row.insertCell();
  const rate = document.createElement("input");
  rate.type = "number";
  rate.min = "0";
  rate.step = "any";
  rate.required = true;
  rate.value = supplier.rate_per_unit;
  rate.setAttribute("aria-label", `Rate for ${supplier.name} in ${supplier.currency}`);
  rateCell.append(rate, document.createTextNode(` ${supplier.currency}`));

  const statusCell = row.insertCell();
  const badge = document.createElement("span");
  badge.className = `supplier-status ${supplier.status}`;
  badge.textContent = supplier.status === "active" ? "Active" : "Suspended";
  statusCell.append(badge);

  const actions = row.insertCell();
  const save = document.createElement("button");
  save.type = "button";
  save.className = "secondary-button";
  save.textContent = "Save rate";
  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.className = "secondary-button";
  toggle.textContent = supplier.status === "active" ? "Suspend" : "Activate";
  actions.append(save, toggle);

  async function update(path, data) {
    save.disabled = true;
    toggle.disabled = true;
    feedback(directoryFeedback, "Saving supplier changes…");
    try {
      await request(`/suppliers/${supplier.id}/${path}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (await loadSuppliers()) feedback(directoryFeedback, "Supplier updated.", "success");
    } catch (error) {
      feedback(directoryFeedback, error.message, "error");
    } finally {
      save.disabled = false;
      toggle.disabled = false;
    }
  }
  save.addEventListener("click", () => {
    if (!rate.reportValidity()) return;
    if (Number(rate.value) <= 0) {
      feedback(directoryFeedback, "The rate must be greater than zero.", "error");
      return;
    }
    update("rate", { rate_per_unit: Number(rate.value) });
  });
  toggle.addEventListener("click", () => {
    update("status", { status: supplier.status === "active" ? "suspended" : "active" });
  });
}

async function loadSuppliers() {
  const requestId = ++latestRequest;
  const params = new URLSearchParams();
  if (filterCountry.value) params.set("country", filterCountry.value);
  if (filterCategory.value) params.set("category", filterCategory.value);
  feedback(directoryFeedback, "Loading suppliers…");
  try {
    const suppliers = await request(`/suppliers${params.size ? `?${params}` : ""}`);
    if (requestId !== latestRequest) return false;
    rows.replaceChildren();
    suppliers.forEach(renderSupplier);
    feedback(directoryFeedback, suppliers.length ? `${suppliers.length} supplier(s).` : "No suppliers match these filters.");
    return true;
  } catch (error) {
    if (requestId !== latestRequest) return false;
    rows.replaceChildren();
    feedback(directoryFeedback, error.message, "error");
    return false;
  }
}

for (const filter of [filterCountry, filterCategory]) {
  filter.addEventListener("change", loadSuppliers);
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!form.reportValidity()) return;
  const name = form.elements.name.value.trim();
  if (!name) {
    feedback(formFeedback, "Enter a supplier name.", "error");
    return;
  }
  const country = form.elements.country.value;
  if (Number(form.elements.rate_per_unit.value) <= 0) {
    feedback(formFeedback, "The rate must be greater than zero.", "error");
    return;
  }
  const payload = {
    name,
    country,
    categories: Array.from(form.elements.categories.selectedOptions, (option) => option.value),
    rate_per_unit: Number(form.elements.rate_per_unit.value),
    currency: country === "Colombia" ? "COP" : "USD",
    status: form.elements.status.value,
    contact_email: form.elements.contact_email.value.trim() || null,
    notes: form.elements.notes.value.trim() || null,
  };
  const button = form.querySelector("button[type=submit]");
  button.disabled = true;
  feedback(formFeedback, "Registering supplier…");
  try {
    await request("/suppliers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    form.reset();
    feedback(formFeedback, "Supplier registered.", "success");
    await loadSuppliers();
  } catch (error) {
    feedback(formFeedback, error.message, "error");
  } finally {
    button.disabled = false;
  }
});

loadSuppliers();
