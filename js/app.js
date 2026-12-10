/* ==========================================================================
   FinTrack — Personal Expense Tracker Application Logic
   Beginner-friendly Vanilla JavaScript with localStorage & Chart.js
   ========================================================================== */

// Key used to store transactions in the browser's localStorage
const STORAGE_KEY = "fintrack_transactions_v1";

// Supported expense/income categories
const CATEGORIES = [
  "Food",
  "Shopping",
  "Transportation",
  "Entertainment",
  "Healthcare",
  "Education",
  "Salary",
  "Other",
];

// Category icons for visual transaction badges
const CATEGORY_ICONS = {
  Food: "🍔",
  Shopping: "🛍️",
  Transportation: "🚗",
  Entertainment: "🎬",
  Healthcare: "🏥",
  Education: "📚",
  Salary: "💼",
  Other: "📦",
};

// Color palette for the category doughnut chart
const CATEGORY_COLORS = [
  "#10b981", // Food - Emerald
  "#3b82f6", // Shopping - Blue
  "#f59e0b", // Transportation - Amber
  "#8b5cf6", // Entertainment - Violet
  "#ef4444", // Healthcare - Red
  "#06b6d4", // Education - Cyan
  "#14b8a6", // Salary - Teal
  "#64748b", // Other - Slate
];

// Application state
let transactions = [];
let searchQuery = "";
let activeTypeFilter = "all"; // "all" | "income" | "expense"
let incomeExpenseChart = null;
let categoryChart = null;
let toastTimer = null;

// DOM Elements
const totalBalanceEl = document.getElementById("total-balance");
const totalIncomeEl = document.getElementById("total-income");
const totalExpensesEl = document.getElementById("total-expenses");
const savingsRatePillEl = document.getElementById("savings-rate-pill");
const incomeCountPillEl = document.getElementById("income-count-pill");
const expenseCountPillEl = document.getElementById("expense-count-pill");

const transactionForm = document.getElementById("transaction-form");
const txNameInput = document.getElementById("tx-name");
const txAmountInput = document.getElementById("tx-amount");
const txTypeInput = document.getElementById("tx-type");
const txCategorySelect = document.getElementById("tx-category");
const txDateInput = document.getElementById("tx-date");
const formErrorEl = document.getElementById("form-error");

const typeButtons = document.querySelectorAll(".type-btn");
const filterPills = document.querySelectorAll(".filter-pill");
const searchInput = document.getElementById("search-input");
const transactionListEl = document.getElementById("transaction-list");
const transactionCountEl = document.getElementById("transaction-count");
const emptyStateEl = document.getElementById("empty-state");
const emptyTitleEl = document.getElementById("empty-title");
const emptyDescEl = document.getElementById("empty-desc");

const categoryEmptyMsgEl = document.getElementById("category-empty-msg");
const monthlyTableEl = document.getElementById("monthly-table");
const monthlySummaryBodyEl = document.getElementById("monthly-summary-body");
const monthlyEmptyMsgEl = document.getElementById("monthly-empty-msg");
const toastEl = document.getElementById("toast");

/**
 * Initialize the application when the DOM is ready.
 */
function initApp() {
  setDefaultDate();
  transactions = loadTransactions();
  renderApp();

  // Form submit & search listeners
  transactionForm.addEventListener("submit", handleAddTransaction);
  searchInput.addEventListener("input", handleSearch);

  // Segmented type toggle listeners (Expense / Income)
  typeButtons.forEach((btn) => {
    btn.addEventListener("click", () => setTransactionType(btn.dataset.type));
  });

  // History filter pill listeners (All / Income / Expenses)
  filterPills.forEach((pill) => {
    pill.addEventListener("click", () => {
      activeTypeFilter = pill.dataset.filter;
      filterPills.forEach((p) => p.classList.toggle("active", p === pill));
      renderTransactionList();
    });
  });
}

/**
 * Switch the active transaction type in the segmented toggle.
 */
function setTransactionType(type) {
  txTypeInput.value = type;
  typeButtons.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.type === type);
  });

  // Smart convenience: switch to Salary when choosing Income if still on Food
  if (type === "income" && txCategorySelect.value === "Food") {
    txCategorySelect.value = "Salary";
  } else if (type === "expense" && txCategorySelect.value === "Salary") {
    txCategorySelect.value = "Food";
  }
}

/**
 * Set the date input to today's date by default.
 */
function setDefaultDate() {
  const today = new Date().toISOString().split("T")[0];
  txDateInput.value = today;
}

/**
 * Show a brief toast notification at the bottom-right corner.
 */
function showToast(message) {
  toastEl.textContent = message;
  toastEl.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.classList.remove("show");
  }, 2400);
}

/**
 * Load saved transactions from localStorage.
 * Returns an empty array if no data is found or if parsing fails.
 */
function loadTransactions() {
  try {
    const rawData = localStorage.getItem(STORAGE_KEY);
    if (!rawData) return [];
    const parsed = JSON.parse(rawData);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    console.error("Failed to load transactions from localStorage:", error);
    return [];
  }
}

/**
 * Save the current transactions array to localStorage.
 */
function saveTransactions() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
  } catch (error) {
    console.error("Failed to save transactions to localStorage:", error);
  }
}

/**
 * Format a numeric value as US Dollar currency (e.g., $1,250.00).
 */
function formatCurrency(amount) {
  const absFormatted = Math.abs(amount).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return amount < 0 ? `-$${absFormatted}` : `$${absFormatted}`;
}

/**
 * Format an ISO date string (YYYY-MM-DD) into a readable format (e.g., Dec 10, 2026).
 */
function formatDate(dateString) {
  const [year, month, day] = dateString.split("-").map(Number);
  const dateObj = new Date(year, month - 1, day);
  return dateObj.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

/**
 * Format a month key (YYYY-MM) into a readable month/year label (e.g., December 2026).
 */
function formatMonthLabel(monthKey) {
  const [year, month] = monthKey.split("-").map(Number);
  const dateObj = new Date(year, month - 1, 1);
  return dateObj.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });
}

/**
 * Validate form inputs and return an error message if invalid, or "" if valid.
 */
function validateTransactionInput(name, amount, type, category, date) {
  if (!name.trim()) {
    return "Please enter a transaction name.";
  }
  if (Number.isNaN(amount) || amount <= 0) {
    return "Please enter an amount greater than 0.";
  }
  if (type !== "income" && type !== "expense") {
    return "Please select a valid transaction type.";
  }
  if (!CATEGORIES.includes(category)) {
    return "Please select a valid category.";
  }
  if (!date) {
    return "Please select a valid date.";
  }
  return "";
}

/**
 * Handle the Add Transaction form submission.
 */
function handleAddTransaction(event) {
  event.preventDefault();

  const name = txNameInput.value.trim();
  const amount = parseFloat(txAmountInput.value);
  const type = txTypeInput.value;
  const category = txCategorySelect.value;
  const date = txDateInput.value;

  const errorMessage = validateTransactionInput(name, amount, type, category, date);
  if (errorMessage) {
    formErrorEl.textContent = errorMessage;
    return;
  }

  // Clear any previous validation error
  formErrorEl.textContent = "";

  // Create new transaction object
  const newTransaction = {
    id: Date.now().toString() + Math.random().toString(36).slice(2, 6),
    name,
    amount: Math.round(amount * 100) / 100, // Keep 2 decimal places
    type,
    category,
    date,
  };

  // Add to beginning of array so newest transactions appear first
  transactions.unshift(newTransaction);
  saveTransactions();
  renderApp();
  showToast(`Added "${name}"`);

  // Reset form fields and restore default date & type
  transactionForm.reset();
  setTransactionType(type);
  setDefaultDate();
  txNameInput.focus();
}

/**
 * Delete a transaction by its ID and update the UI & storage.
 */
function deleteTransaction(id) {
  transactions = transactions.filter((tx) => tx.id !== id);
  saveTransactions();
  renderApp();
  showToast("Transaction deleted");
}

/**
 * Handle search input changes to filter the transaction history.
 */
function handleSearch(event) {
  searchQuery = event.target.value.trim().toLowerCase();
  renderTransactionList();
}

/**
 * Calculate total income, total expenses, net balance, and entry counts.
 */
function calculateTotals() {
  let totalIncome = 0;
  let totalExpenses = 0;
  let incomeCount = 0;
  let expenseCount = 0;

  transactions.forEach((tx) => {
    if (tx.type === "income") {
      totalIncome += tx.amount;
      incomeCount += 1;
    } else {
      totalExpenses += tx.amount;
      expenseCount += 1;
    }
  });

  const totalBalance = totalIncome - totalExpenses;
  return { totalBalance, totalIncome, totalExpenses, incomeCount, expenseCount };
}

/**
 * Update the three summary cards (Balance, Income, Expenses) and metric pills.
 */
function renderSummaryCards() {
  const { totalBalance, totalIncome, totalExpenses, incomeCount, expenseCount } = calculateTotals();

  totalBalanceEl.textContent = formatCurrency(totalBalance);
  totalIncomeEl.textContent = formatCurrency(totalIncome);
  totalExpensesEl.textContent = formatCurrency(totalExpenses);

  incomeCountPillEl.textContent = incomeCount === 1 ? "1 entry" : `${incomeCount} entries`;
  expenseCountPillEl.textContent = expenseCount === 1 ? "1 entry" : `${expenseCount} entries`;

  // Calculate savings rate percentage when income > 0
  if (totalIncome > 0) {
    const savingsRate = Math.round(((totalIncome - totalExpenses) / totalIncome) * 100);
    savingsRatePillEl.textContent = `${savingsRate}% saved`;
  } else {
    savingsRatePillEl.textContent = "0% saved";
  }
}

/**
 * Render the transaction history list (filtered by searchQuery and activeTypeFilter).
 */
function renderTransactionList() {
  const filteredTransactions = transactions.filter((tx) => {
    const matchesType = activeTypeFilter === "all" || tx.type === activeTypeFilter;
    const matchesSearch =
      !searchQuery ||
      tx.name.toLowerCase().includes(searchQuery) ||
      tx.category.toLowerCase().includes(searchQuery);
    return matchesType && matchesSearch;
  });

  // Update count label
  const totalCount = transactions.length;
  transactionCountEl.textContent =
    totalCount === 1 ? "1 transaction" : `${totalCount} transactions`;

  // Clear current list
  transactionListEl.innerHTML = "";

  // Show appropriate empty state if there are no items to display
  if (filteredTransactions.length === 0) {
    emptyStateEl.classList.add("visible");
    if (transactions.length === 0) {
      emptyTitleEl.textContent = "No transactions yet";
      emptyDescEl.textContent = "Add your first income or expense using the form.";
    } else {
      emptyTitleEl.textContent = "No matching transactions";
      emptyDescEl.textContent = "Try adjusting your search or filter.";
    }
    return;
  }

  emptyStateEl.classList.remove("visible");

  // Build list items safely using DOM methods
  filteredTransactions.forEach((tx) => {
    const li = document.createElement("li");
    li.className = "transaction-item";

    const leftDiv = document.createElement("div");
    leftDiv.className = "tx-left";

    const iconBadge = document.createElement("div");
    iconBadge.className = "tx-icon-badge";
    iconBadge.setAttribute("aria-hidden", "true");
    iconBadge.textContent = CATEGORY_ICONS[tx.category] || "📦";

    const infoDiv = document.createElement("div");
    infoDiv.className = "tx-info";

    const nameSpan = document.createElement("span");
    nameSpan.className = "tx-name";
    nameSpan.textContent = tx.name;

    const metaDiv = document.createElement("div");
    metaDiv.className = "tx-meta";

    const categorySpan = document.createElement("span");
    categorySpan.className = "tx-category";
    categorySpan.textContent = tx.category;

    const dateSpan = document.createElement("span");
    dateSpan.textContent = formatDate(tx.date);

    metaDiv.appendChild(categorySpan);
    metaDiv.appendChild(dateSpan);
    infoDiv.appendChild(nameSpan);
    infoDiv.appendChild(metaDiv);
    leftDiv.appendChild(iconBadge);
    leftDiv.appendChild(infoDiv);

    const actionsDiv = document.createElement("div");
    actionsDiv.className = "tx-actions";

    const amountSpan = document.createElement("span");
    amountSpan.className = `tx-amount ${tx.type}`;
    const sign = tx.type === "income" ? "+" : "-";
    amountSpan.textContent = `${sign}${formatCurrency(tx.amount)}`;

    const deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    deleteBtn.className = "btn-delete";
    deleteBtn.setAttribute("aria-label", `Delete ${tx.name}`);
    deleteBtn.title = "Delete transaction";
    deleteBtn.innerHTML = `
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <polyline points="3 6 5 6 21 6"></polyline>
        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
      </svg>
    `;
    deleteBtn.addEventListener("click", () => deleteTransaction(tx.id));

    actionsDiv.appendChild(amountSpan);
    actionsDiv.appendChild(deleteBtn);

    li.appendChild(leftDiv);
    li.appendChild(actionsDiv);
    transactionListEl.appendChild(li);
  });
}

/**
 * Render or update the Income vs Expense bar chart using Chart.js.
 */
function renderIncomeExpenseChart() {
  if (typeof Chart === "undefined") return;

  const { totalIncome, totalExpenses } = calculateTotals();
  const ctx = document.getElementById("income-expense-chart").getContext("2d");

  if (incomeExpenseChart) {
    incomeExpenseChart.destroy();
  }

  incomeExpenseChart = new Chart(ctx, {
    type: "bar",
    data: {
      labels: ["Income", "Expenses"],
      datasets: [
        {
          label: "Amount ($)",
          data: [totalIncome, totalExpenses],
          backgroundColor: ["#10b981", "#e11d48"],
          borderRadius: 10,
          barThickness: 58,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          display: false,
        },
        tooltip: {
          backgroundColor: "#0f172a",
          padding: 10,
          cornerRadius: 8,
          callbacks: {
            label: (context) => ` ${formatCurrency(context.parsed.y)}`,
          },
        },
      },
      scales: {
        y: {
          beginAtZero: true,
          grid: {
            color: "#f1f5f9",
          },
          ticks: {
            callback: (value) => `$${value}`,
          },
        },
        x: {
          grid: {
            display: false,
          },
        },
      },
    },
  });
}

/**
 * Render or update the Category-wise Expense doughnut chart using Chart.js.
 */
function renderCategoryChart() {
  if (typeof Chart === "undefined") return;

  // Group expenses by category
  const categoryTotals = {};
  CATEGORIES.forEach((cat) => {
    categoryTotals[cat] = 0;
  });

  transactions.forEach((tx) => {
    if (tx.type === "expense") {
      categoryTotals[tx.category] = (categoryTotals[tx.category] || 0) + tx.amount;
    }
  });

  const activeLabels = [];
  const activeValues = [];
  const activeColors = [];

  CATEGORIES.forEach((cat, index) => {
    if (categoryTotals[cat] > 0) {
      activeLabels.push(cat);
      activeValues.push(categoryTotals[cat]);
      activeColors.push(CATEGORY_COLORS[index % CATEGORY_COLORS.length]);
    }
  });

  const ctx = document.getElementById("category-chart").getContext("2d");

  if (categoryChart) {
    categoryChart.destroy();
    categoryChart = null;
  }

  if (activeValues.length === 0) {
    categoryEmptyMsgEl.classList.add("visible");
    return;
  }

  categoryEmptyMsgEl.classList.remove("visible");

  categoryChart = new Chart(ctx, {
    type: "doughnut",
    data: {
      labels: activeLabels,
      datasets: [
        {
          data: activeValues,
          backgroundColor: activeColors,
          borderWidth: 3,
          borderColor: "#ffffff",
          hoverOffset: 6,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: "65%",
      plugins: {
        legend: {
          position: "right",
          labels: {
            usePointStyle: true,
            pointStyle: "circle",
            padding: 14,
            font: {
              size: 12,
            },
          },
        },
        tooltip: {
          backgroundColor: "#0f172a",
          padding: 10,
          cornerRadius: 8,
          callbacks: {
            label: (context) => {
              const value = context.parsed;
              return ` ${context.label}: ${formatCurrency(value)}`;
            },
          },
        },
      },
    },
  });
}

/**
 * Render the Monthly Spending Summary table grouped by YYYY-MM.
 */
function renderMonthlySummary() {
  monthlySummaryBodyEl.innerHTML = "";

  if (transactions.length === 0) {
    monthlyTableEl.style.display = "none";
    monthlyEmptyMsgEl.classList.add("visible");
    return;
  }

  monthlyTableEl.style.display = "table";
  monthlyEmptyMsgEl.classList.remove("visible");

  // Group transactions by month (YYYY-MM)
  const monthlyMap = {};
  transactions.forEach((tx) => {
    const monthKey = tx.date.slice(0, 7);
    if (!monthlyMap[monthKey]) {
      monthlyMap[monthKey] = { income: 0, expenses: 0 };
    }
    if (tx.type === "income") {
      monthlyMap[monthKey].income += tx.amount;
    } else {
      monthlyMap[monthKey].expenses += tx.amount;
    }
  });

  // Sort months newest first
  const sortedMonths = Object.keys(monthlyMap).sort((a, b) => b.localeCompare(a));

  sortedMonths.forEach((monthKey) => {
    const { income, expenses } = monthlyMap[monthKey];
    const net = income - expenses;

    const row = document.createElement("tr");

    const monthCell = document.createElement("td");
    monthCell.style.fontWeight = "600";
    monthCell.textContent = formatMonthLabel(monthKey);

    const incomeCell = document.createElement("td");
    incomeCell.className = "income-text";
    incomeCell.textContent = formatCurrency(income);

    const expenseCell = document.createElement("td");
    expenseCell.className = "expense-text";
    expenseCell.textContent = formatCurrency(expenses);

    const netCell = document.createElement("td");
    const netPill = document.createElement("span");
    netPill.className = `net-pill ${net >= 0 ? "positive" : "negative"}`;
    netPill.textContent = formatCurrency(net);
    netCell.appendChild(netPill);

    row.appendChild(monthCell);
    row.appendChild(incomeCell);
    row.appendChild(expenseCell);
    row.appendChild(netCell);
    monthlySummaryBodyEl.appendChild(row);
  });
}

/**
 * Re-render all dashboard sections whenever transactions change.
 */
function renderApp() {
  renderSummaryCards();
  renderTransactionList();
  renderIncomeExpenseChart();
  renderCategoryChart();
  renderMonthlySummary();
}

// Start the app
document.addEventListener("DOMContentLoaded", initApp);
