const STORAGE_KEY = "campus_doc_vault_v1";

const docForm = document.getElementById("docForm");
const docName = document.getElementById("docName");
const docType = document.getElementById("docType");
const docStatus = document.getElementById("docStatus");
const docPriority = document.getElementById("docPriority");
const docDueDate = document.getElementById("docDueDate");
const docLink = document.getElementById("docLink");
const docNotes = document.getElementById("docNotes");
const submitBtn = document.getElementById("submitBtn");

const searchInput = document.getElementById("searchInput");
const filterStatus = document.getElementById("filterStatus");
const sortBy = document.getElementById("sortBy");
const docList = document.getElementById("docList");
const emptyState = document.getElementById("emptyState");

const completionValue = document.getElementById("completionValue");
const completionBar = document.getElementById("completionBar");
const pendingValue = document.getElementById("pendingValue");
const urgentValue = document.getElementById("urgentValue");
const tensionValue = document.getElementById("tensionValue");
const tensionHint = document.getElementById("tensionHint");

const exportBtn = document.getElementById("exportBtn");
const importInput = document.getElementById("importInput");
const seedBtn = document.getElementById("seedBtn");

const priorityWeight = { High: 3, Medium: 2, Low: 1 };

let docs = loadDocs();
let editingId = null;

docDueDate.value = new Date().toISOString().slice(0, 10);
render();

docForm.addEventListener("submit", (event) => {
  event.preventDefault();

  const item = {
    id: editingId ?? crypto.randomUUID(),
    name: docName.value.trim(),
    type: docType.value,
    status: docStatus.value,
    priority: docPriority.value,
    dueDate: docDueDate.value,
    link: docLink.value.trim(),
    notes: docNotes.value.trim(),
    createdAt: editingId ? getCreatedAt(editingId) : Date.now(),
  };

  if (!isValid(item)) return;

  if (editingId) {
    docs = docs.map((d) => (d.id === editingId ? item : d));
  } else {
    docs.push(item);
  }

  saveDocs();
  resetForm();
  render();
});

searchInput.addEventListener("input", render);
filterStatus.addEventListener("change", render);
sortBy.addEventListener("change", render);

docList.addEventListener("click", (event) => {
  const target = event.target;
  if (!(target instanceof HTMLElement)) return;

  const action = target.getAttribute("data-action");
  const id = target.getAttribute("data-id");
  if (!action || !id) return;

  if (action === "delete") {
    docs = docs.filter((d) => d.id !== id);
    if (editingId === id) resetForm();
    saveDocs();
    render();
    return;
  }

  if (action === "edit") {
    const item = docs.find((d) => d.id === id);
    if (!item) return;

    editingId = item.id;
    docName.value = item.name;
    docType.value = item.type;
    docStatus.value = item.status;
    docPriority.value = item.priority;
    docDueDate.value = item.dueDate;
    docLink.value = item.link;
    docNotes.value = item.notes;
    submitBtn.textContent = "Update Document";
  }
});

exportBtn.addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(docs, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "campus-doc-vault-backup.json";
  a.click();
  URL.revokeObjectURL(url);
});

importInput.addEventListener("change", async (event) => {
  const file = event.target.files?.[0];
  if (!file) return;

  try {
    const text = await file.text();
    const parsed = JSON.parse(text);
    if (!Array.isArray(parsed)) return;
    docs = parsed.filter(isValidImported);
    saveDocs();
    resetForm();
    render();
  } catch {
    // Silently ignore malformed imports.
  } finally {
    importInput.value = "";
  }
});

seedBtn.addEventListener("click", () => {
  docs = [
    sample("10th Marksheet", "Admission", "Approved", "High", addDays(60), "Keep 3 photocopies"),
    sample("Income Certificate", "Scholarship", "In Progress", "High", addDays(5), "Taluka office receipt needed"),
    sample("Hall Ticket", "Exam", "Missing", "High", addDays(2), "Download from exam portal"),
    sample("Hostel Fee Receipt", "Hostel", "Submitted", "Medium", addDays(10), "Await office stamp"),
  ];

  saveDocs();
  resetForm();
  render();
});

function sample(name, type, status, priority, dueDate, notes) {
  return {
    id: crypto.randomUUID(),
    name,
    type,
    status,
    priority,
    dueDate,
    link: "",
    notes,
    createdAt: Date.now(),
  };
}

function addDays(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function getCreatedAt(id) {
  return docs.find((d) => d.id === id)?.createdAt ?? Date.now();
}

function isValid(item) {
  return Boolean(
    item.name &&
      item.type &&
      item.status &&
      item.priority &&
      item.dueDate &&
      ["Low", "Medium", "High"].includes(item.priority)
  );
}

function isValidImported(item) {
  return isValid(item) && typeof item.id === "string";
}

function loadDocs() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter(isValidImported) : [];
  } catch {
    return [];
  }
}

function saveDocs() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(docs));
}

function resetForm() {
  docForm.reset();
  docDueDate.value = new Date().toISOString().slice(0, 10);
  editingId = null;
  submitBtn.textContent = "Save Document";
}

function filteredDocs() {
  const query = searchInput.value.trim().toLowerCase();

  let list = docs.filter((doc) => {
    const statusMatch = filterStatus.value === "All" || doc.status === filterStatus.value;
    const searchMatch =
      doc.name.toLowerCase().includes(query) || doc.notes.toLowerCase().includes(query);
    return statusMatch && searchMatch;
  });

  const sortMode = sortBy.value;
  if (sortMode === "dueSoon") {
    list.sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate));
  } else if (sortMode === "priority") {
    list.sort((a, b) => priorityWeight[b.priority] - priorityWeight[a.priority]);
  } else {
    list.sort((a, b) => b.createdAt - a.createdAt);
  }

  return list;
}

function urgencyCount() {
  const now = new Date();
  const soon = new Date();
  soon.setDate(soon.getDate() + 7);

  return docs.filter((d) => {
    const due = new Date(d.dueDate);
    return due >= now && due <= soon && d.status !== "Approved";
  }).length;
}

function tensionState(pending, urgent) {
  const score = pending * 4 + urgent * 7;
  if (score < 15) return ["Calm", "Great control"];
  if (score < 35) return ["Focused", "A few items need attention"];
  if (score < 55) return ["Stressed", "Finish urgent tasks first"];
  return ["Critical", "Clear 1 high-priority doc today"];
}

function renderStats() {
  const total = docs.length;
  const approved = docs.filter((d) => d.status === "Approved").length;
  const pending = docs.filter((d) => d.status !== "Approved").length;
  const urgent = urgencyCount();

  const completion = total ? Math.round((approved / total) * 100) : 0;
  completionValue.textContent = `${completion}%`;
  completionBar.style.width = `${completion}%`;
  pendingValue.textContent = String(pending);
  urgentValue.textContent = String(urgent);

  const [state, hint] = tensionState(pending, urgent);
  tensionValue.textContent = state;
  tensionHint.textContent = hint;
}

function renderList() {
  const list = filteredDocs();
  docList.innerHTML = "";

  if (!list.length) {
    emptyState.style.display = "block";
    return;
  }

  emptyState.style.display = "none";

  for (const doc of list) {
    const card = document.createElement("article");
    card.className = "doc-card";

    const safeLink = doc.link
      ? `<a href="${escapeHtml(doc.link)}" target="_blank" rel="noreferrer">Portal Link</a>`
      : "";

    card.innerHTML = `
      <div class="doc-top">
        <h3 class="doc-title">${escapeHtml(doc.name)}</h3>
        <span class="badge status-${escapeStatusClass(doc.status)}">${escapeHtml(doc.status)}</span>
      </div>
      <p class="meta">${escapeHtml(doc.type)} | Priority: ${escapeHtml(doc.priority)} | Due: ${escapeHtml(doc.dueDate)}</p>
      <p class="note">${escapeHtml(doc.notes || "No notes")}</p>
      <p class="meta">${safeLink}</p>
      <div class="row-actions">
        <button class="edit-btn" data-action="edit" data-id="${doc.id}">Edit</button>
        <button class="delete-btn" data-action="delete" data-id="${doc.id}">Delete</button>
      </div>
    `;

    docList.appendChild(card);
  }
}

function escapeStatusClass(status) {
  return status.replaceAll(" ", "\\ ");
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function render() {
  renderStats();
  renderList();
}
