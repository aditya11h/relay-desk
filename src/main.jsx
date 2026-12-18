import React, { useEffect, useState, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  Boxes,
  ArrowUpRight,
  Clock3,
  CheckCircle2,
  Camera,
  Headphones,
  Laptop,
  Plug,
  Box,
  Search,
  Plus,
  RefreshCw,
  X,
  History,
  ArrowRightLeft,
} from "lucide-react";
import { request } from "./api";
import "./style.css";

const icons = {
  Camera,
  Audio: Headphones,
  Computer: Laptop,
  Accessory: Plug,
  Other: Box,
};
const date = (value) =>
  new Date(value).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
const status = (item, today) =>
  !item.current
    ? "Available"
    : item.current.due < today
      ? "Overdue"
      : "On loan";

function Editor({ mode, item, close, save, today, categories, reload }) {
  const [conflict, setConflict] = useState(false);
  const ref = useRef(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  async function submit(e) {
    e.preventDefault();
    if (busy || conflict) return;
    setBusy(true);
    setError("");
    const fields = Object.fromEntries(new FormData(e.currentTarget));
    try {
      if (mode === "Add item") await request("", fields);
      else if (mode === "Return")
        await request("/" + item._id + "/return", { loanId: item.current._id });
      else await request("/" + item._id + "/checkout", fields);
      save(mode);
    } catch (err) {
      setBusy(false);
      setConflict(err.status === 409 && !!item);
      setError(err.message);
    }
  }
  return (
    <dialog
      ref={ref}
      aria-labelledby="title"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <form onSubmit={submit}>
        <div className="between">
          <h2 id="title">{mode}</h2>
          <button
            type="button"
            disabled={busy}
            aria-label="Close"
            onClick={close}
          >
            <X />
          </button>
        </div>
        {item && (
          <p>
            {item.name} · {item.tag}
          </p>
        )}
        {mode === "Add item" && (
          <>
            <label>
              Item name
              <input
                name="name"
                required
                maxLength={80}
                placeholder="e.g. Camera bag"
              />
            </label>
            <label>
              Asset tag
              <input
                name="tag"
                required
                maxLength={16}
                placeholder="e.g. RD-109"
              />
            </label>
            <label>
              Category
              <select name="category">
                {categories.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
          </>
        )}
        {mode === "Check out" && (
          <>
            <label>
              Borrower
              <input
                name="borrower"
                required
                maxLength={60}
                placeholder="Full name"
              />
            </label>
            <label>
              Due date (UTC)
              <input type="date" name="due" required min={today} />
            </label>
          </>
        )}
        {mode === "Return" && (
          <p>
            Confirm that {item.current.borrower} has returned this item. It will
            become available immediately.
          </p>
        )}
        {mode === "Loan history" && (
          <>
            {item.history.length === 0 ? (
              <p>No completed loans yet.</p>
            ) : (
              item.history.map((h) => (
                <section key={h._id}>
                  <b>{h.borrower}</b>
                  <p>
                    {date(h.out)} – {date(h.returned)}
                  </p>
                </section>
              ))
            )}
          </>
        )}
        {error && <p role="alert">{error}</p>}
        {conflict ? (
          <button
            type="button"
            className="primary"
            onClick={() => {
              close();
              reload();
            }}
          >
            Refresh inventory
          </button>
        ) : (
          mode !== "Loan history" && (
            <button disabled={busy} className="primary">
              {busy ? "Saving…" : mode === "Return" ? "Confirm return" : mode}
            </button>
          )
        )}
      </form>
    </dialog>
  );
}

function App() {
  const [data, setData] = useState({ items: [], categories: [], today: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("All items");
  const [category, setCategory] = useState("");
  const [editor, setEditor] = useState(null);
  const [notice, setNotice] = useState("");
  const { items, today, categories } = data;
  async function load() {
    setLoading(true);
    setError("");
    try {
      setData(await request());
    } catch {
      setError("Inventory could not be loaded. Check the server and refresh.");
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    load();
  }, []);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 3500);
    return () => clearTimeout(timer);
  }, [notice]);
  function clear() {
    setQuery("");
    setFilter("All items");
    setCategory("");
  }
  function saved(mode) {
    setEditor(null);
    clear();
    setNotice(
      {
        "Add item": "Item added",
        "Check out": "Item checked out",
        Return: "Return recorded",
      }[mode],
    );
    load();
  }
  const matches = (item, key) =>
    key === "All items" || status(item, today) === key;
  const visible = items.filter(
    (i) =>
      matches(i, filter) &&
      (!category || i.category === category) &&
      [i.name, i.tag, i.current?.borrower]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  return (
    <>
      <header>
        <div className="wrap between">
          <strong>
            <ArrowRightLeft />
            Relay Desk
          </strong>
          <span>{today && date(today) + " · UTC"}</span>
        </div>
      </header>
      <main className="wrap">
        <div className="between intro">
          <div>
            <small>EQUIPMENT LIBRARY</small>
            <h1>Inventory</h1>
          </div>
          <button
            className="primary"
            disabled={!today || loading}
            onClick={() => setEditor({ mode: "Add item" })}
          >
            <Plus /> Add item
          </button>
        </div>
        <div className="stats">
          {[
            ["All items", Boxes],
            ["Available", CheckCircle2],
            ["On loan", ArrowUpRight],
            ["Overdue", Clock3],
          ].map(([name, Icon]) => (
            <button
              key={name}
              aria-pressed={filter === name}
              onClick={() => setFilter(name)}
            >
              <Icon />
              <span>{name}</span>
              <b>{items.filter((i) => matches(i, name)).length}</b>
            </button>
          ))}
        </div>
        <div className="panel">
          <div className="tools">
            <div className="search">
              <Search />
              <input
                type="search"
                aria-label="Search inventory"
                placeholder="Search item, tag or borrower"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <select
              aria-label="Filter category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="">All categories</option>
              {categories.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            <button
              aria-label="Refresh"
              title="Refresh"
              disabled={loading}
              onClick={load}
            >
              <RefreshCw />
            </button>
          </div>
          {error ? (
            <p role="alert">{error}</p>
          ) : loading ? (
            <p role="status">Loading inventory…</p>
          ) : visible.length === 0 ? (
            <div className="empty">
              {items.length ? (
                <>
                  <p>No matching equipment.</p>
                  <button onClick={clear}>Clear filters</button>
                </>
              ) : (
                <p>Add your first item to start lending equipment.</p>
              )}
            </div>
          ) : (
            <>
              <div className="row headings">
                <span>Equipment</span>
                <span>Status</span>
                <span>Borrower</span>
                <span>Due date</span>
                <span>Actions</span>
              </div>
              {visible.map((item) => {
                const Icon = icons[item.category] || Box;
                const state = status(item, today);
                const mode = item.current ? "Return" : "Check out";
                return (
                  <article key={item._id} className="row">
                    <div className="item">
                      <Icon />
                      <div>
                        <b>{item.name}</b>
                        <small>
                          {item.tag} · {item.category}
                        </small>
                      </div>
                    </div>
                    <span className="badge" data-state={state}>
                      {state}
                    </span>
                    <span>{item.current?.borrower || "—"}</span>
                    <span className={state === "Overdue" ? "late" : ""}>
                      {item.current
                        ? item.current.due === today
                          ? "Today"
                          : date(item.current.due)
                        : "—"}
                    </span>
                    <div className="actions">
                      <button
                        disabled={loading}
                        onClick={() => setEditor({ mode, item })}
                      >
                        {mode}
                      </button>
                      <button
                        title="Loan history"
                        aria-label={"History for " + item.name}
                        onClick={() =>
                          setEditor({ mode: "Loan history", item })
                        }
                      >
                        <History />
                      </button>
                    </div>
                  </article>
                );
              })}
            </>
          )}
        </div>
        <footer>
          {visible.length} of {items.length} items · On loan excludes overdue
          items
        </footer>
      </main>
      {notice && <aside role="status">{notice}</aside>}
      {editor && (
        <Editor
          {...editor}
          today={today}
          categories={categories}
          close={() => setEditor(null)}
          save={saved}
          reload={() => {
            clear();
            load();
          }}
        />
      )}
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
