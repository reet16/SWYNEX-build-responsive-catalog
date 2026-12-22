const CSV_CANDIDATES = ["./data/practice.csv", "./data/practice-data.csv"];

const grid = document.getElementById("grid");
const summary = document.getElementById("summary");
const search = document.getElementById("searchInput");
const catSelect = document.getElementById("categorySelect");
const exportBtn = document.getElementById("exportBtn");

let items = [];
let usedCsvPath = CSV_CANDIDATES[0];

function parseCSV(text) {
  const lines = text.split(/\r?\n/).filter((l) => l.trim() !== "");
  if (lines.length < 2) return [];
  const headers = lines[0].split(",").map((h) => h.trim());
  return lines.slice(1).map((line, i) => {
    const vals = line.split(",").map((v) => v.trim());
    const obj = { row: i + 2 };
    headers.forEach((h, idx) => {
      obj[h] = vals[idx] ?? "";
    });
    return obj;
  });
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function render() {
  const q = search.value.trim().toLowerCase();
  const c = catSelect.value;
  const seen = new Set();

  const list = items.filter((r) => {
    const matchCat = c === "ALL" || r.category === c;
    const matchQuery =
      !q ||
      String(r.product_id || "").toLowerCase().includes(q) ||
      String(r.name || "").toLowerCase().includes(q) ||
      String(r.category || "").toLowerCase().includes(q);
    return matchCat && matchQuery;
  });

  summary.textContent = `Source: ${usedCsvPath} | Total: ${items.length} | Showing: ${list.length}`;

  if (!list.length) {
    grid.innerHTML = `<div class="card">No matching items.</div>`;
    return;
  }

  grid.innerHTML = list
    .map((r) => {
      const id = String(r.product_id ?? "").trim();
      const name = String(r.name ?? "").trim();
      const category = String(r.category ?? "").trim();
      const priceRaw = String(r.price ?? "").trim();
      const stockRaw = String(r.stock ?? "").trim();

      const isDup = id ? seen.has(id) : false;
      if (id) seen.add(id);

      const priceNum = priceRaw === "" ? NaN : Number(priceRaw);
      const stockNum = stockRaw === "" ? NaN : Number(stockRaw);

      const flags = [];
      if (!id) flags.push("missing product_id");
      if (!name) flags.push("missing name");
      if (!category) flags.push("missing category");
      if (priceRaw === "" || Number.isNaN(priceNum) || priceNum < 0) flags.push("invalid/negative price");
      if (stockRaw === "" || Number.isNaN(stockNum) || !Number.isInteger(stockNum) || stockNum < 0) {
        flags.push("invalid/negative stock");
      }
      if (isDup) flags.push("duplicate product_id");

      const warn = flags.length > 0;
      const priceText = priceRaw === "" || Number.isNaN(priceNum) ? "N/A" : `$${priceNum.toFixed(2)}`;
      const stockText = stockRaw === "" || Number.isNaN(stockNum) ? "N/A" : stockNum;

      return `
        <article class="card ${warn ? "warn" : ""}">
          <div class="id">${escapeHtml(id || "MISSING_ID")} • ${escapeHtml(category || "No category")}</div>
          <h3>${escapeHtml(name || "Missing name")}</h3>
          <div class="price">${escapeHtml(priceText)}</div>
          <div>Stock: ${escapeHtml(stockText)}</div>
          ${warn ? `<small>Flagged: ${escapeHtml(flags.join(", "))}</small>` : ""}
        </article>
      `;
    })
    .join("");
}

exportBtn.addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(items, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "catalog-output.json";
  a.click();
  URL.revokeObjectURL(url);
});

async function loadCSV() {
  for (const path of CSV_CANDIDATES) {
    try {
      const res = await fetch(path);
      if (res.ok) {
        usedCsvPath = path;
        return await res.text();
      }
    } catch (_) {}
  }
  throw new Error("CSV not found in ./data/ (expected practice.csv or practice-data.csv)");
}

loadCSV()
  .then((text) => {
    items = parseCSV(text);
    const cats = [...new Set(items.map((x) => x.category).filter(Boolean))].sort();
    catSelect.innerHTML =
      `<option value="ALL">All</option>` +
      cats.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join("");
    render();
  })
  .catch((err) => {
    summary.textContent = `Error: ${err.message}`;
    grid.innerHTML = `<div class="card warn">Could not load CSV file. Check that <code>practice.csv</code> is inside <code>data/</code>.</div>`;
  });

search.addEventListener("input", render);
catSelect.addEventListener("change", render);