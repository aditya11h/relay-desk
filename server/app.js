import express from "express";
import { Item, today, categories } from "./db.js";
export const app = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "8kb" }));
app.use("/api", (_, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});
const bad = (message) => {
  throw Object.assign(new Error(message), { status: 400 });
};
function field(value, label, max) {
  if (typeof value !== "string" || !value.trim() || value.trim().length > max)
    bad(label + " must contain 1 to " + max + " characters.");
  return value.trim();
}
app.get("/api/items", async (_, res) => {
  res.json({
    items: await Item.find().sort({ tag: 1 }).lean(),
    today: today(),
    categories,
  });
});
app.post("/api/items", async (req, res) => {
  const { tag, name, category } = req.body || {};
  const code = field(tag, "Asset tag", 16).toUpperCase();
  if (!/^[A-Z0-9][A-Z0-9-]*$/.test(code))
    bad(
      "Start with a letter or number. Use only letters, numbers and hyphens.",
    );
  if (!categories.includes(category)) bad("Choose an equipment category.");
  res
    .status(201)
    .json(
      await Item.create({ tag: code, name: field(name, "Name", 80), category }),
    );
});
app.param("id", (req, res, next, id) => {
  if (!/^[a-f0-9]{24}$/i.test(id)) bad("Invalid item ID.");
  next();
});
async function reply(res, id, item) {
  if (item) return res.json(item);
  if (!(await Item.exists({ _id: id })))
    return res.status(404).json({ error: "Item not found." });
  res
    .status(409)
    .json({ error: "This loan has changed. Refresh the list and try again." });
}
app.post("/api/items/:id/checkout", async (req, res) => {
  const { id } = req.params;
  const borrower = field(req.body?.borrower, "Borrower", 60);
  const due = req.body?.due;
  if (
    typeof due !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(due) ||
    !Number.isFinite(Date.parse(due)) ||
    new Date(due).toISOString().slice(0, 10) !== due ||
    due < today()
  )
    bad("Choose a valid due date today or later (UTC).");
  const item = await Item.findOneAndUpdate(
    { _id: id, current: null },
    { $set: { current: { borrower, due, out: new Date() } } },
    { new: true, runValidators: true },
  );
  await reply(res, id, item);
});
app.post("/api/items/:id/return", async (req, res) => {
  const { id } = req.params;
  const out = req.body?.out;
  if (typeof out !== "string" || !Number.isFinite(Date.parse(out)))
    bad("Specify the checkout timestamp.");
  // Only return the loan the client saw. Keep the latest 20 completed loans.
  const item = await Item.findOneAndUpdate(
    { _id: id, "current.out": new Date(out) },
    [
      {
        $set: {
          history: {
            $slice: [
              {
                $concatArrays: [
                  [{ $mergeObjects: ["$current", { returned: "$$NOW" }] }],
                  "$history",
                ],
              },
              20,
            ],
          },
          current: null,
        },
      },
    ],
    { new: true },
  );
  await reply(res, id, item);
});
app.use("/api", (_, res) =>
  res.status(404).json({ error: "Unknown API route." }),
);
app.use(express.static("dist"));
app.use((err, req, res, next) => {
  if (err.code === 11000)
    return res.status(409).json({ error: "Asset tag already exists." });
  if (err.type === "entity.parse.failed")
    return res.status(400).json({ error: "Invalid JSON." });
  if (err.status === 413)
    return res.status(413).json({ error: "Request too large." });
  if (err.status === 400) return res.status(400).json({ error: err.message });
  res
    .status(500)
    .json({ error: "Could not complete the request. Please retry." });
});
