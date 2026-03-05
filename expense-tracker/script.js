const STORAGE_KEY = "expense_tracker_data_v1";

const expenseForm = document.getElementById("expenseForm");
const titleInput = document.getElementById("title");
const amountInput = document.getElementById("amount");
const categoryInput = document.getElementById("category");
const dateInput = document.getElementById("date");
const filterCategory = document.getElementById("filterCategory");
const expenseTableBody = document.getElementById("expenseTableBody");
const emptyState = document.getElementById("emptyState");
const submitBtn = document.getElementById("submitBtn");

const totalAmount = document.getElementById("totalAmount");
const monthAmount = document.getElementById("monthAmount");
const largestExpense = document.getElementById("largestExpense");

let expenses = loadExpenses();
let editingId = null;

dateInput.value = new Date().toISOString().slice(0, 10);
render();

expenseForm.addEventListener("submit", (event) => {
  event.preventDefault();

  const entry = {
    id: editingId ?? crypto.randomUUID(),
    title: titleInput.value.trim(),
    amount: Number(amountInput.value),
    category: categoryInput.value,
    date: dateInput.value,
  };

  if (!entry.title || !entry.date || !Number.isFinite(entry.amount) || entry.amount <= 0) {
    return;
  }

  if (editingId) {
    expenses = expenses.map((item) => (item.id === editingId ? entry : item));
  } else {
    expenses.push(entry);
  }

  persistExpenses(expenses);
  resetForm();
  render();
});

filterCategory.addEventListener("change", render);

function loadExpenses() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function persistExpenses(data) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function resetForm() {
  expenseForm.reset();
  dateInput.value = new Date().toISOString().slice(0, 10);
  editingId = null;
  submitBtn.textContent = "Add Expense";
}

function formatCurrency(value) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(value);
}

function renderSummary() {
  const now = new Date();
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();

  const total = expenses.reduce((sum, e) => sum + e.amount, 0);
  const monthlyTotal = expenses
    .filter((e) => {
      const d = new Date(e.date);
      return d.getMonth() === currentMonth && d.getFullYear() === currentYear;
    })
    .reduce((sum, e) => sum + e.amount, 0);

  const max = expenses.reduce((largest, e) => Math.max(largest, e.amount), 0);

  totalAmount.textContent = formatCurrency(total);
  monthAmount.textContent = formatCurrency(monthlyTotal);
  largestExpense.textContent = formatCurrency(max);
}

function renderTable() {
  const selectedCategory = filterCategory.value;
  const filtered =
    selectedCategory === "All"
      ? expenses
      : expenses.filter((e) => e.category === selectedCategory);

  filtered.sort((a, b) => new Date(b.date) - new Date(a.date));

  expenseTableBody.innerHTML = "";

  if (!filtered.length) {
    emptyState.style.display = "block";
    return;
  }

  emptyState.style.display = "none";

  for (const expense of filtered) {
    const row = document.createElement("tr");

    row.innerHTML = `
      <td>${escapeHtml(expense.title)}</td>
      <td>${escapeHtml(expense.category)}</td>
      <td>${escapeHtml(expense.date)}</td>
      <td>${formatCurrency(expense.amount)}</td>
      <td>
        <div class="actions">
          <button class="secondary" data-action="edit" data-id="${expense.id}">Edit</button>
          <button class="danger" data-action="delete" data-id="${expense.id}">Delete</button>
        </div>
      </td>
    `;

    expenseTableBody.appendChild(row);
  }
}

expenseTableBody.addEventListener("click", (event) => {
  const target = event.target;
  if (!(target instanceof HTMLElement)) return;

  const action = target.getAttribute("data-action");
  const id = target.getAttribute("data-id");
  if (!action || !id) return;

  if (action === "delete") {
    expenses = expenses.filter((e) => e.id !== id);
    persistExpenses(expenses);
    if (editingId === id) resetForm();
    render();
    return;
  }

  if (action === "edit") {
    const expense = expenses.find((e) => e.id === id);
    if (!expense) return;

    editingId = expense.id;
    titleInput.value = expense.title;
    amountInput.value = String(expense.amount);
    categoryInput.value = expense.category;
    dateInput.value = expense.date;
    submitBtn.textContent = "Update Expense";
  }
});

function escapeHtml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function render() {
  renderSummary();
  renderTable();
}
