import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { setup } from "./harness.js";
import { Item, today } from "../server/db.js";
let env;
before(async () => {
  env = await setup();
});
after(async () => {
  await env?.close();
});
const asset = { name: "Camera", category: "Camera", tag: "c1" };
const loan = { borrower: "Lee", due: today() };
async function call(path = "", body) {
  const r = await fetch(
    env.url + "/api/items" + path,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: typeof body === "string" ? body : JSON.stringify(body),
        }
      : {},
  );
  return { status: r.status, data: await r.json() };
}
async function create(tag) {
  const r = await call("", { ...asset, tag });
  assert.equal(r.status, 201);
  return "/" + r.data._id;
}
test("normalizes tags, persists and rejects duplicates", async () => {
  await create(" c1 ");
  assert.equal((await call("", { ...asset, tag: "C1" })).status, 409);
  assert.equal((await call()).data.items[0].tag, "C1");
});
test("rejects invalid items, broken JSON and invalid IDs", async () => {
  for (const body of [
    "{",
    { ...asset, name: " " },
    { ...asset, tag: "?a" },
    { ...asset, category: "fake" },
  ])
    assert.equal((await call("", body)).status, 400);
  assert.equal((await call("/bad/checkout", loan)).status, 400);
  assert.equal(
    (await call("/aaaaaaaaaaaaaaaaaaaaaaaa/checkout", loan)).status,
    404,
  );
});
test("calendar boundaries and borrower validation", async () => {
  const path = (await create("dates")) + "/checkout";
  for (const due of [
    "2020-01-01",
    "2099-02-29",
    "2100-02-29",
    "2099-04-31",
    "2099-2-1",
    null,
  ])
    assert.equal((await call(path, { ...loan, due })).status, 400);
  assert.equal((await call(path, { ...loan, borrower: "  " })).status, 400);
  assert.equal((await call(path, { ...loan, due: "2096-02-29" })).status, 200);
});
test("one concurrent winner, duplicate and stale returns cannot close another loan", async () => {
  const id = await create("race");
  const results = await Promise.all(
    ["A", "B"].map((borrower) => call(id + "/checkout", { ...loan, borrower })),
  );
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
  const loanId = results.find((r) => r.status === 200).data.current._id;
  assert.ok(loanId);
  assert.equal((await call(id + "/return", { loanId: "March 5" })).status, 400);
  const back = () => call(id + "/return", { loanId });
  assert.equal((await back()).status, 200);
  assert.equal((await back()).status, 409);
  const next = await call(id + "/checkout", loan);
  assert.notEqual(next.data.current._id, loanId);
  assert.equal((await back()).status, 409);
  assert.equal((await Item.findOne({ tag: "RACE" })).current.borrower, "Lee");
});
test("retains only latest 20 completed loans, newest first", async () => {
  const id = await create("history");
  for (let i = 0; i < 21; i++) {
    const r = await call(id + "/checkout", { ...loan, borrower: "User " + i });
    assert.equal(
      (await call(id + "/return", { loanId: r.data.current._id })).status,
      200,
    );
  }
  const { current, history } = await Item.findOne({ tag: "HISTORY" });
  assert.equal(current, null);
  assert.equal(history.length, 20);
  assert.equal(history[0].borrower, "User 20");
  assert.equal(history.at(-1).borrower, "User 1");
  assert.ok(history.every((h) => h.returned));
});
