import { describe, expect, it, jest } from "@jest/globals";

jest.mock("../src/services/staff-session", () => ({ staffClient: { request: jest.fn() } }));

import { createInventoryApi, formatQuantity, type Ingredient, type InventoryClient } from "../src/lib/inventory";

function mockClient(responses: unknown[] = []): { client: InventoryClient; calls: Array<{ path: string; options?: RequestInit }> } {
  const calls: Array<{ path: string; options?: RequestInit }> = [];
  const client: InventoryClient = {
    request: jest.fn(async (path: string, options?: RequestInit) => {
      calls.push({ path, options });
      return responses.shift();
    }),
  };
  return { client, calls };
}

const ingredient: Ingredient = {
  id: 1, name: "Beef brisket", sku: "BRS-BEEF-001", unit: "kg", category: "meat", country: "CO", current_stock: 80,
};

describe("inventory API", () => {
  it("uses authenticated client requests for inventory endpoints", async () => {
    const { client, calls } = mockClient([[ingredient], ingredient, [], {}]);
    const api = createInventoryApi(client);
    await api.listIngredients();
    await api.getIngredient(1);
    await api.listOrders();
    await api.createEntry({ ingredient_id: 1, quantity: 20, supplier_name: "Carnes del Valle S.A.", location_id: 1 });

    expect(calls.map(({ path }) => path)).toEqual([
      "/inventory/products", "/inventory/products/1", "/inventory/orders", "/inventory/orders/inbound",
    ]);
    expect(calls[3].options?.method).toBe("POST");
    expect(JSON.parse(String(calls[3].options?.body))).toEqual({
      ingredient_id: 1, quantity: 20, supplier_name: "Carnes del Valle S.A.", location_id: 1,
    });
  });

  it("posts outbound exit payloads and formats quantities", async () => {
    const { client, calls } = mockClient([{}]);
    const api = createInventoryApi(client);
    await api.createExit({ ingredient_id: 1, quantity: 2.5, reason: "waste", location_id: 14 });
    expect(calls[0].path).toBe("/inventory/orders/outbound");
    expect(JSON.parse(String(calls[0].options?.body))).toEqual({
      ingredient_id: 1, quantity: 2.5, reason: "waste", location_id: 14,
    });
    expect(formatQuantity(1000.555)).toBe("1,000.56");
  });
});
