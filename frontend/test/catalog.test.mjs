import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { DatabaseSync } from "node:sqlite";
import ts from "typescript";
const source = (path) => fs.readFileSync(new URL(path, import.meta.url), "utf8");
const moduleUrl = (src) =>
  "data:text/javascript;base64," +
  Buffer.from(ts.transpile(src, { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 })).toString(
    "base64",
  );
const productsUrl = moduleUrl(
  source("../src/lib/products.ts").replace("import.meta.env.VITE_API_BASE", "undefined"),
);
const { fetchAllProducts } = await import(productsUrl);
const { reconcileCart, cartReducer } = await import(
  moduleUrl(source("../src/lib/cart.ts").replace("@/lib/products", productsUrl))
);
test("catalog reads beyond 500 and checkout skips cache", async () => {
  const calls = [];
  global.window = { location: { origin: "https://example.invalid" } };
  global.fetch = async (url, opts) => {
    const u = new URL(url),
      offset = Number(u.searchParams.get("offset"));
    calls.push(offset);
    assert.equal(opts.cache, "no-store");
    assert.equal(u.searchParams.get("checkout"), "1");
    return Response.json({
      products: Array.from({ length: offset ? 11 : 500 }, (_, i) => ({ id: String(offset + i) })),
    });
  };
  const all = await fetchAllProducts(undefined, true);
  assert.deepEqual(calls, [0, 500]);
  assert.equal(all.length, 511);
  assert.equal(all[510].id, "510");
});
test("recheck persisted prices, units and removed stock before ordering", () => {
  const row = { id: "P", name: "Coffee", selling_price_currency: "USD", selling_price: 1, unit: "pcs", qty: 2 };
  const cart = { items: [row] };
  const product = { ...row, selling_price: 2, in_stock: true };
  assert.deepEqual(reconcileCart(cart, []).unavailable, ["Coffee"]);
  assert.deepEqual(reconcileCart(cart, [{ ...product, in_stock: false }]).unavailable, ["Coffee"]);
  const next = reconcileCart(cart, [product]);
  assert.equal(next.changes.length, 1);
  assert.equal(next.state.items[0].qty, 2);
  assert.deepEqual(reconcileCart(next.state, [product]).changes, []);
  assert.equal(cartReducer(cart, { type: "add", product }).items[0].selling_price, 2);
});
test("Worker stock SQL has inclusive expiry, excludes inactive lots and falls back only for products without lots", () => {
  const db = new DatabaseSync(":memory:");
  const select = source("../../workers/api/src/index.ts")
    .split("const PRODUCT_SELECT = " + String.fromCharCode(96))[1]
    .split(String.fromCharCode(96))[0];
  db.exec(`create table products(id,name,category,unit,selling_price,selling_price_currency,sku_barcode,status,stock_qty);
 create table inventory_batches(product_id,status,current_stock,expiration_date);
 create table product_images(product_id,is_primary,filename);
 insert into products(id,status,stock_qty) values('a','Active',9),('b','Active',6),('c','Active',2);
 insert into inventory_batches values('a','Active',1,'2026-12-28'),('a','Inactive',2,null),('b','Active',3,'2026-12-29');`);
  assert.deepEqual(
    db
      .prepare(select + " order by p.id")
      .all("2026-12-29")
      .map((x) => x.stock_qty),
    [0, 3, 2],
  );
  db.close();
});
