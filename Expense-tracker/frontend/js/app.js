// Expense Tracker Pro dashboard.
(() => {
  if (!isLoggedIn()) {
    window.location.replace("login.html");
    return;
  }

  const $ = (selector) => document.querySelector(selector);
  const form = $("#form");
  const list = $("#list");
  const search = $("#search");
  const typeFilter = $("#typeFilter");
  const pagination = $("#pagination");
  const budgetInput = $("#budgetInput");
  const submitButton = $("#txSubmitBtn");
  const editBanner = $("#editBanner");
  const formTitle = $("#txFormTitle");
  const pageSize = 8;
  let page = 1;
  let query = "";
  let transactionFilter = "";
  let transactionRows = [];
  let summary = null;
  let editingId = null;
  let transactionType = "expense";
  let expenseChart = null;
  let trendChart = null;
  let searchTimer;

  const money = (value) => new Intl.NumberFormat("en-IN", {
    style: "currency", currency: "INR", maximumFractionDigits: 2,
  }).format(Number(value) || 0);

  const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[char]);

  const todayISO = () => {
    const date = new Date();
    date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
    return date.toISOString().slice(0, 10);
  };

  function displayDate(value) {
    if (!value) return "—";
    const date = new Date(`${String(value).slice(0, 10)}T00:00:00`);
    return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleDateString("en-IN", {
      day: "2-digit", month: "short", year: "numeric",
    });
  }

  function setTransactionType(type) {
    transactionType = type;
    const income = $("#typeIncomeBtn");
    const expense = $("#typeExpenseBtn");
    income.setAttribute("aria-pressed", String(type === "income"));
    expense.setAttribute("aria-pressed", String(type === "expense"));
    income.style.opacity = type === "income" ? "1" : "0.45";
    expense.style.opacity = type === "expense" ? "1" : "0.45";
  }

  function setTheme(isDark) {
    document.body.classList.toggle("dark", isDark);
    $("#toggleIcon").textContent = isDark ? "☀️" : "🌙";
    $("#toggleText").textContent = isDark ? "Light Mode" : "Dark Mode";
    localStorage.setItem("mode", isDark ? "dark" : "light");
    renderCharts();
  }

  function renderUser() {
    const user = getUser() || {};
    $("#userName").textContent = user.name || "Account";
    $("#userEmail").textContent = user.email || "";
    $("#userAvatar").textContent = (user.name || user.email || "?").trim().charAt(0).toUpperCase();
  }

  async function fetchAllTransactions() {
    const first = await api.get("/transactions", { page: 1, pageSize: 200, sort: "occurred_on", order: "desc" });
    const rows = [...(first.data || [])];
    const pages = first.pagination?.totalPages || 1;
    for (let current = 2; current <= pages; current += 1) {
      const result = await api.get("/transactions", { page: current, pageSize: 200, sort: "occurred_on", order: "desc" });
      rows.push(...(result.data || []));
    }
    return rows;
  }

  async function loadDashboard() {
    try {
      const [nextSummary, transactions] = await Promise.all([
        api.get("/transactions/summary"),
        api.get("/transactions", {
          page, pageSize, q: query || undefined, type: transactionFilter || undefined,
          sort: "occurred_on", order: "desc",
        }),
      ]);
      summary = nextSummary;
      transactionRows = transactions.data || [];
      renderSummary();
      renderTransactions(transactions.pagination);
      renderBudget();
      renderCharts();
      renderInsights();
    } catch (error) {
      showToast(apiErrorMessage(error));
    }
  }

  function renderSummary() {
    $("#income").textContent = money(summary?.income);
    $("#expense").textContent = money(summary?.expense);
    $("#balance").textContent = money(summary?.balance);
  }

  function renderBudget() {
    const budget = summary?.budget || { limit: 0, spent: 0, remaining: 0, pct: 0 };
    $("#budget").textContent = Number(budget.limit || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    $("#budgetSpent").textContent = money(budget.spent);
    $("#remaining").textContent = money(budget.remaining);
    $("#remaining").className = `budget-value ${budget.remaining < 0 ? "over-budget" : "on-budget"}`;
    $("#budgetBar").style.width = `${Math.min(Number(budget.pct) || 0, 100)}%`;
    $("#budgetBar").style.background = budget.pct >= 90 ? "var(--danger)" : budget.pct >= 70 ? "var(--warning)" : "var(--success)";
    const status = $("#budgetStatus");
    if (!budget.limit) status.textContent = "Set a monthly budget to track your spending";
    else if (budget.remaining < 0) status.textContent = `Over budget by ${money(Math.abs(budget.remaining))}`;
    else if (budget.pct >= 90) status.textContent = `${Math.round(budget.pct)}% spent — almost at limit`;
    else if (budget.pct >= 70) status.textContent = `${Math.round(budget.pct)}% spent — watch your spending`;
    else status.textContent = `${Math.round(budget.pct)}% spent — on track`;
  }

  function renderTransactions(pageInfo = {}) {
    if (!transactionRows.length) {
      const emptyMessage = query
        ? `No ${transactionFilter ? `${transactionFilter} ` : ""}transactions match your search.`
        : transactionFilter
          ? `No ${transactionFilter} transactions found.`
          : "No transactions yet — add your first one above.";
      list.innerHTML = `<li class="empty-state">${emptyMessage}</li>`;
      pagination.innerHTML = "";
      return;
    }

    list.innerHTML = transactionRows.map((tx) => {
      const isIncome = tx.type === "income";
      return `<li class="tx-item ${isIncome ? "plus" : "minus"}">
        <div class="tx-info"><div class="tx-desc">${escapeHtml(tx.description)}</div>
        <div class="tx-meta">${escapeHtml(tx.category)} · ${escapeHtml(displayDate(tx.occurred_on))}</div></div>
        <span class="tx-amount">${isIncome ? "+" : "−"}${money(tx.amount)}</span>
        <button class="schedule-action" type="button" data-action="edit" data-id="${escapeHtml(tx.id)}" aria-label="Edit ${escapeHtml(tx.description)}" title="Edit">✎</button>
        <button class="tx-delete" type="button" data-action="delete" data-id="${escapeHtml(tx.id)}" aria-label="Delete ${escapeHtml(tx.description)}" title="Delete">✕</button>
      </li>`;
    }).join("");

    const totalPages = pageInfo.totalPages || 1;
    const currentPage = pageInfo.page || page;
    if (totalPages <= 1) {
      pagination.innerHTML = "";
      return;
    }
    pagination.innerHTML = `<button type="button" data-page="${currentPage - 1}" ${currentPage <= 1 ? "disabled" : ""}>Previous</button>
      <span class="page-info">Page ${currentPage} of ${totalPages} · ${pageInfo.total || 0} transactions</span>
      <button type="button" data-page="${currentPage + 1}" ${currentPage >= totalPages ? "disabled" : ""}>Next</button>`;
  }

  function renderCharts() {
    if (typeof Chart === "undefined") {
      $("#chart").hidden = true;
      $("#chartEmpty").style.display = "block";
      $("#chartEmpty").textContent = "Charts are unavailable while the chart library is offline.";
      $("#trendChart").hidden = true;
      $("#trendEmpty").style.display = "block";
      return;
    }

    const isDark = document.body.classList.contains("dark");
    const textColor = isDark ? "#f1f5f9" : "#0f172a";
    const categoryData = summary?.byCategory || [];
    $("#chart").hidden = !categoryData.length;
    $("#chartEmpty").style.display = categoryData.length ? "none" : "block";
    if (expenseChart) expenseChart.destroy();
    if (categoryData.length) {
      expenseChart = new Chart($("#chart"), {
        type: "doughnut",
        data: { labels: categoryData.map((item) => item.category), datasets: [{
          data: categoryData.map((item) => item.total),
          backgroundColor: ["#6366f1", "#8b5cf6", "#ec4899", "#f59e0b", "#10b981", "#06b6d4", "#f97316", "#84cc16"],
          borderWidth: 2, borderColor: isDark ? "#1e293b" : "#ffffff",
        }] },
        options: { maintainAspectRatio: false, cutout: "65%", plugins: { legend: { position: "bottom", labels: { color: textColor } } } },
      });
    }

    const monthly = summary?.monthly || [];
    $("#trendChart").hidden = !monthly.length;
    $("#trendEmpty").style.display = monthly.length ? "none" : "block";
    if (trendChart) trendChart.destroy();
    if (monthly.length) {
      trendChart = new Chart($("#trendChart"), {
        type: "bar",
        data: {
          labels: monthly.map((item) => new Date(`${item.month}-01T00:00:00`).toLocaleDateString("en-IN", { month: "short", year: "2-digit" })),
          datasets: [
            { label: "Income", data: monthly.map((item) => item.income), backgroundColor: "#22c55e" },
            { label: "Expenses", data: monthly.map((item) => item.expense), backgroundColor: "#ef4444" },
          ],
        },
        options: { maintainAspectRatio: false, responsive: true, scales: { x: { ticks: { color: textColor } }, y: { beginAtZero: true, ticks: { color: textColor } } }, plugins: { legend: { labels: { color: textColor } } } },
      });
    }
  }

  function renderInsights() {
    const target = $("#insightList");
    const budget = summary?.budget;
    const categories = summary?.byCategory || [];
    const totalIncome = Number(summary?.income) || 0;
    const totalExpense = Number(summary?.expense) || 0;
    const lines = [];
    if (categories.length) lines.push(`Your highest spending category is <strong>${escapeHtml(categories[0].category)}</strong> (${money(categories[0].total)}).`);
    if (totalIncome > 0) {
      const savings = ((totalIncome - totalExpense) / totalIncome) * 100;
      lines.push(`Your overall savings rate is <strong>${Math.round(savings)}%</strong>.`);
    }
    if (budget?.limit && budget.remaining < 0) lines.push(`You are <strong>${money(Math.abs(budget.remaining))}</strong> over this month’s budget.`);
    else if (budget?.limit && budget.pct >= 70) lines.push(`You have used <strong>${Math.round(budget.pct)}%</strong> of this month’s budget.`);
    if (!lines.length) lines.push("Add transactions to see personalized spending insights.");
    target.innerHTML = lines.map((line) => `<p class="insight-line">${line}</p>`).join("");
  }

  function resetForm() {
    editingId = null;
    form.reset();
    $("#date").value = todayISO();
    setTransactionType("expense");
    editBanner.classList.add("hidden");
    formTitle.textContent = "➕ Add Transaction";
    submitButton.textContent = "Add Transaction";
    applyFieldErrors([]);
  }

  async function editTransaction(id) {
    const tx = transactionRows.find((item) => String(item.id) === String(id));
    if (!tx) return;
    editingId = tx.id;
    $("#text").value = tx.description;
    $("#amount").value = tx.amount;
    $("#category").value = tx.category;
    $("#date").value = String(tx.occurred_on).slice(0, 10);
    setTransactionType(tx.type);
    editBanner.classList.remove("hidden");
    formTitle.textContent = "✏️ Edit Transaction";
    submitButton.textContent = "Save Changes";
    $("#text").focus();
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    applyFieldErrors([]);
    const body = {
      description: $("#text").value.trim(),
      amount: Number($("#amount").value),
      type: transactionType,
      category: $("#category").value,
      occurred_on: $("#date").value,
    };
    submitButton.disabled = true;
    try {
      if (editingId !== null) await api.put(`/transactions/${editingId}`, body);
      else await api.post("/transactions", body);
      showToast(editingId !== null ? "Transaction updated" : "Transaction added");
      resetForm();
      await loadDashboard();
    } catch (error) {
      if (error.details) applyFieldErrors(error.details);
      showToast(apiErrorMessage(error));
    } finally {
      submitButton.disabled = false;
    }
  });

  list.addEventListener("click", async (event) => {
    const button = event.target.closest("button[data-action]");
    if (!button) return;
    const id = button.dataset.id;
    if (button.dataset.action === "edit") {
      editTransaction(id);
      return;
    }
    if (button.dataset.action === "delete" && await confirmDialog("Delete this transaction? This cannot be undone.", "Delete")) {
      try {
        await api.del(`/transactions/${id}`);
        showToast("Transaction deleted");
        await loadDashboard();
      } catch (error) { showToast(apiErrorMessage(error)); }
    }
  });

  pagination.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-page]");
    if (!button || button.disabled) return;
    page = Number(button.dataset.page);
    loadDashboard();
  });

  search.addEventListener("input", () => {
    window.clearTimeout(searchTimer);
    searchTimer = window.setTimeout(() => {
      query = search.value.trim();
      page = 1;
      loadDashboard();
    }, 250);
  });

  typeFilter.addEventListener("change", () => {
    transactionFilter = typeFilter.value;
    page = 1;
    loadDashboard();
  });

  $("#typeIncomeBtn").addEventListener("click", () => setTransactionType("income"));
  $("#typeExpenseBtn").addEventListener("click", () => setTransactionType("expense"));
  $("#cancelEditBtn").addEventListener("click", resetForm);

  $("#setBudget").addEventListener("click", async () => {
    if (budgetInput.value === "" || !Number.isFinite(Number(budgetInput.value)) || Number(budgetInput.value) < 0) {
      showToast("Enter a valid budget amount");
      budgetInput.focus();
      return;
    }
    try {
      await api.put("/budget", { monthly_budget: Number(budgetInput.value) });
      budgetInput.value = "";
      await loadDashboard();
      showToast("Monthly budget updated");
    } catch (error) { showToast(apiErrorMessage(error)); }
  });

  $("#toggle").addEventListener("click", () => setTheme(!document.body.classList.contains("dark")));
  $("#logoutBtn").addEventListener("click", async () => {
    if (await confirmDialog("Are you sure you want to log out?", "Log out")) {
      clearSession();
      window.location.replace("login.html");
    }
  });

  $("#downloadCSV").addEventListener("click", async () => {
    try {
      const rows = await fetchAllTransactions();
      if (!rows.length) { showToast("No transactions to export"); return; }
      const quote = (value) => `"${String(value ?? "").replace(/"/g, '""')}"`;
      const csv = ["Date,Description,Category,Amount,Type", ...rows.map((tx) => [
        tx.occurred_on, tx.description, tx.category, tx.amount, tx.type,
      ].map(quote).join(","))].join("\r\n");
      downloadFile(csv, "text/csv;charset=utf-8", "transactions.csv");
      showToast("CSV downloaded");
    } catch (error) { showToast(apiErrorMessage(error)); }
  });

  $("#backupData").addEventListener("click", async () => {
    try {
      const rows = await fetchAllTransactions();
      const data = { transactions: rows.map((tx) => ({
        description: tx.description,
        amount: tx.type === "expense" ? -Number(tx.amount) : Number(tx.amount),
        category: tx.category,
        occurred_on: tx.occurred_on,
      })), budget: Number(summary?.budget?.limit) || 0, date: new Date().toISOString() };
      downloadFile(JSON.stringify(data, null, 2), "application/json", "expense-tracker-backup.json");
      showToast("Backup saved");
    } catch (error) { showToast(apiErrorMessage(error)); }
  });

  $("#restoreFile").addEventListener("change", async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const backup = JSON.parse(await file.text());
      if (!Array.isArray(backup.transactions)) throw new Error("This file is not a valid Expense Tracker backup.");
      if (!await confirmDialog(`Replace your current transactions with ${backup.transactions.length} backed-up transactions?`, "Replace data")) return;
      await api.post("/transactions/restore", backup);
      page = 1;
      query = "";
      search.value = "";
      transactionFilter = "";
      typeFilter.value = "";
      await loadDashboard();
      showToast("Backup restored");
    } catch (error) { showToast(apiErrorMessage(error)); }
    finally { event.target.value = ""; }
  });

  function downloadFile(content, type, filename) {
    const url = URL.createObjectURL(new Blob([content], { type }));
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  renderUser();
  setTransactionType("expense");
  $("#date").value = todayISO();
  setTheme(localStorage.getItem("mode") === "dark");
  loadDashboard();
})();
