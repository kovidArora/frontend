// Renders the "All work" page from data/work-items.json.
// This is the starting point of the assignment: change anything you like.

const STATUS_LABELS = {
  todo: "To do",
  in_progress: "In progress",
  client_review: "Client review",
  blocked: "Blocked",
  done: "Done",
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function formatDue(iso) {
  const [, month, day] = iso.split("-").map(Number);
  return `${MONTHS[month - 1]} ${day}`;
}

function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

// Cards at the top. Each one counts the items it matches and filters the table when clicked.
const CARDS = [
  { key: "all", label: "All items", match: () => true },
  { key: "urgent", label: "Urgent", alert: true, match: (i) => i.priority === "urgent" && i.status !== "done" },
  ...["blocked", "client_review", "in_progress", "todo", "done"].map((status) => ({
    key: status,
    label: STATUS_LABELS[status],
    match: (i) => i.status === status,
  })),
];

// Status sorts by what needs action first, not alphabetically.
const STATUS_ORDER = ["blocked", "client_review", "in_progress", "todo", "done"];

const byDue = (a, b) => a.due.localeCompare(b.due) || a.id.localeCompare(b.id);
const SORTS = {
  id: (a, b) => a.id.localeCompare(b.id),
  client: (a, b) => a.client.localeCompare(b.client) || byDue(a, b),
  status: (a, b) => STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status) || byDue(a, b),
};

const state = { items: [], today: "", filter: "all", sort: "id", brand: "" };

function render() {
  const { today, filter, sort, brand } = state;
  // The brand dropdown narrows everything, including the card counts.
  const items = brand ? state.items.filter((i) => i.brand === brand) : state.items;

  document.getElementById("summary").innerHTML = CARDS.map((card) => {
    const count = items.filter(card.match).length;
    return `
      <button type="button" class="card ${card.alert ? "is-alert" : ""}" data-filter="${card.key}" aria-pressed="${card.key === filter}">
        <span class="card-count">${count}</span>
        <span class="card-label">${card.label}</span>
      </button>`;
  }).join("");

  const active = CARDS.find((c) => c.key === filter);
  const visible = items.filter(active.match).sort(SORTS[sort]);
  document.getElementById("rows").innerHTML = visible.length
    ? visible.map((item) => renderRow(item, today)).join("")
    : `<tr><td colspan="9" class="empty">${state.items.length ? "Nothing matches this filter." : "No work items yet."}</td></tr>`;

  document.querySelectorAll("#sort-bar button").forEach((button) => {
    button.setAttribute("aria-pressed", button.dataset.sort === sort);
  });
}

document.getElementById("summary").addEventListener("click", (event) => {
  const card = event.target.closest("[data-filter]");
  if (!card) return;
  // Clicking the selected card again clears the filter.
  state.filter = state.filter === card.dataset.filter ? "all" : card.dataset.filter;
  render();
  document.querySelector(`[data-filter="${card.dataset.filter}"]`).focus();
});

document.getElementById("sort-bar").addEventListener("click", (event) => {
  const button = event.target.closest("[data-sort]");
  if (!button) return;
  state.sort = button.dataset.sort;
  render();
});

document.getElementById("brand-select").addEventListener("change", (event) => {
  state.brand = event.target.value;
  render();
});

const themeToggle = document.getElementById("theme-toggle");
themeToggle.setAttribute("aria-pressed", document.documentElement.dataset.theme === "dark");
themeToggle.addEventListener("click", () => {
  const theme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = theme;
  themeToggle.setAttribute("aria-pressed", theme === "dark");
  try { localStorage.setItem("theme", theme); } catch {}
});

// Add ?state=empty or ?state=overloaded to the address to preview those states.
function applyPreviewState(items) {
  const preview = new URLSearchParams(location.search).get("state");
  if (preview === "empty") return [];
  if (preview === "overloaded") {
    return [0, 1, 2, 3, 4].flatMap((n) => items.map((i) => (n ? { ...i, id: `${i.id}-${n}` } : i)));
  }
  return items;
}

function renderRow(item, today) {
  const done = item.status === "done";
  const overdue = !done && item.due < today;
  return `
    <tr class="${done ? "is-done" : ""}">
      <td class="id">${escapeHtml(item.id)}</td>
      <td class="title">${escapeHtml(item.title)}</td>
      <td class="client">${escapeHtml(item.client)}</td>
      <td class="brand-cell">${escapeHtml(item.brand)}</td>
      <td class="type">${escapeHtml(item.type)}</td>
      <td><span class="status ${item.status === "todo" ? "todo" : done ? "done" : ""}">${STATUS_LABELS[item.status]}</span></td>
      <td><span class="priority ${item.priority}">${escapeHtml(item.priority)}</span></td>
      <td class="owners" data-label="Owners">${item.owners.map(escapeHtml).join(" · ")}</td>
      <td class="due ${overdue ? "is-overdue" : ""}" data-label="Due">${formatDue(item.due)}</td>
    </tr>`;
}

async function loadJson(path) {
  const res = await fetch(path);
  if (!res.ok) throw new Error(`${path}: ${res.status}`);
  return res.json();
}

async function main() {
  const [work, directory] = await Promise.all([
    loadJson("data/work-items.json"),
    loadJson("data/people-and-clients.json"),
  ]);
  const items = applyPreviewState(work.items);

  const clients = [...new Set(items.map((i) => i.client))];
  document.getElementById("subtitle").textContent = `${items.length} items across ${clients.length} clients`;
  document.getElementById("client-links").innerHTML = clients
    .map((c) => `<a class="nav-link" href="#">${escapeHtml(c)}</a>`)
    .join("");

  // Every brand listed in the data file, plus any that only appears on a work item.
  const brands = [...new Set([...directory.clients.flatMap((c) => c.brands), ...items.map((i) => i.brand)])].sort();
  document.getElementById("brand-select").insertAdjacentHTML(
    "beforeend",
    brands.map((b) => `<option value="${escapeHtml(b)}">${escapeHtml(b)}</option>`).join("")
  );

  Object.assign(state, { items, today: work.today });
  render();
}

main().catch((error) => {
  console.error(error);
  document.getElementById("subtitle").textContent = "Could not load the work items. Reload to try again.";
});
