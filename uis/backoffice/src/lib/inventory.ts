import { staffClient } from "@/services/staff-session";

export type IngredientUnit = "kg" | "litre" | "unit";
export type IngredientCategory = "meat" | "produce" | "sauce" | "beverage" | "packaging" | "cleaning";
export type CountryCode = "CO" | "US";
export type ExitReason = "consumption" | "waste";

export interface Ingredient {
  id: number;
  name: string;
  sku: string;
  unit: IngredientUnit;
  category: IngredientCategory;
  country: CountryCode;
  current_stock: number;
}

export interface IngredientCreate {
  name: string;
  sku: string;
  unit: IngredientUnit;
  category: IngredientCategory;
  country: CountryCode;
}

export interface IngredientEntry {
  id: number;
  ingredient_id: number;
  quantity: number;
  supplier_name: string;
  location_id: number;
  created_at: string;
  user_uuid: string;
}

export interface IngredientExit {
  id: number;
  ingredient_id: number;
  quantity: number;
  reason: ExitReason;
  location_id: number;
  created_at: string;
  user_uuid: string;
}

export interface IngredientOrder {
  id: number;
  type: "entry" | "exit";
  ingredient_id: number;
  ingredient_name: string;
  ingredient_sku: string;
  quantity: number;
  location_id: number;
  created_at: string;
  user_uuid: string;
  supplier_name?: string | null;
  reason?: ExitReason | null;
}

export interface IngredientEntryCreate {
  ingredient_id: number;
  quantity: number;
  supplier_name: string;
  location_id: number;
}

export interface IngredientExitCreate {
  ingredient_id: number;
  quantity: number;
  reason: ExitReason;
  location_id: number;
}

export interface InventoryClient {
  request(path: string, options?: RequestInit): Promise<unknown>;
}

/** All inventory HTTP requests live here; staffClient attaches the current bearer token. */
export function createInventoryApi(client: InventoryClient) {
  return {
    listIngredients: () => client.request("/inventory/products") as Promise<Ingredient[]>,
    getIngredient: (id: number) => client.request(`/inventory/products/${id}`) as Promise<Ingredient>,
    createIngredient: (payload: IngredientCreate) => client.request("/inventory/products", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
    }) as Promise<Ingredient>,
    createEntry: (payload: IngredientEntryCreate) => client.request("/inventory/orders/inbound", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
    }) as Promise<IngredientEntry>,
    createExit: (payload: IngredientExitCreate) => client.request("/inventory/orders/outbound", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
    }) as Promise<IngredientExit>,
    listOrders: () => client.request("/inventory/orders") as Promise<IngredientOrder[]>,
  };
}

export const inventoryApi = createInventoryApi(staffClient);

/** Convert API errors into readable text while retaining the API's detail string. */
export function inventoryErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return "The inventory request failed. Please try again.";
}

export function formatQuantity(value: number): string {
  return new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(value);
}
