(() => {
  const byId = (id) => document.getElementById(id);
  const money = (value) => new Intl.NumberFormat("en-IN", {
    style: "currency", currency: "INR", maximumFractionDigits: 0
  }).format(Number(value) || 0);
  const date = (value) => value ? new Date(value).toLocaleDateString("en-IN", {
    day: "numeric", month: "short", year: "numeric"
  }) : "Date unavailable";
  const text = (value, fallback = "—") => value === null || value === undefined || value === "" ? fallback : String(value);
  let chart;

  async function getJson(url) {
    const response = await fetch(url, { credentials: "same-origin" });
    const result = await response.json().catch(() => ({}));
    if (response.status === 401) {
      window.location.replace("login.html");
      throw new Error("Please sign in again.");
    }
    if (!response.ok || !result.success) throw new Error(result.message || `Request failed (${response.status}).`);
    return result.data;
  }

  function showEmpty(container, message) {
    const item = document.createElement("p");
    item.className = "text-sm text-center py-8";
    item.style.color = "var(--text-muted)";
    item.textContent = message;
    container.replaceChildren(item);
  }

  function appendLine(container, title, detail) {
    const item = document.createElement("div");
    item.className = "rounded-xl p-3";
    item.style.cssText = "background:var(--bg-glass);border:1px solid var(--border-glass);";
    const heading = document.createElement("p");
    heading.className = "font-semibold text-sm";
    heading.style.color = "var(--text-primary)";
    heading.textContent = title;
    const description = document.createElement("p");
    description.className = "text-xs mt-1";
    description.style.color = "var(--text-muted)";
    description.textContent = detail;
    item.append(heading, description);
    container.append(item);
  }

  function renderInvestments(rows) {
    const container = byId("investmentHistory");
    container.replaceChildren();
    if (!rows.length) return showEmpty(container, "No confirmed investments yet. Your investment history will appear here.");
    rows.forEach((investment) => appendLine(
      `${text(investment.startup_name, "Startup")} · ${text(investment.round_type, "Round")}`,
      `${money(investment.amount_invested)} · ${date(investment.round_date)} · Equity recorded: ${investment.equity_acquired == null ? "—" : `${Number(investment.equity_acquired).toFixed(2)}%`}`
    ));
  }

  function renderNotifications(rows) {
    const container = byId("investorNotifications");
    container.replaceChildren();
    if (!rows.length) return showEmpty(container, "No recent notifications.");
    rows.forEach((notification) => appendLine(
      text(notification.title, "Notification"),
      `${text(notification.message, "")} · ${date(notification.created_at)}${Number(notification.is_read) ? "" : " · Unread"}`
    ));
  }

  function renderChart(rows) {
    const canvas = byId("investmentChart");
    const grouped = new Map();
    rows.forEach((row) => {
      const name = text(row.startup_name, "Startup");
      grouped.set(name, (grouped.get(name) || 0) + (Number(row.amount_invested) || 0));
    });
    if (chart) chart.destroy();
    if (!grouped.size) {
      canvas.hidden = true;
      showEmpty(canvas.parentElement, "No investment data to chart yet.");
      return;
    }
    canvas.hidden = false;
    const staleEmpty = canvas.parentElement.querySelector("p");
    if (staleEmpty) staleEmpty.remove();
    if (typeof Chart === "undefined") {
      showEmpty(canvas.parentElement, "Chart is unavailable. Investment history is still shown below.");
      canvas.hidden = true;
      return;
    }
    chart = new Chart(canvas, {
      type: "doughnut",
      data: {
        labels: [...grouped.keys()],
        datasets: [{
          data: [...grouped.values()],
          backgroundColor: ["#10b981", "#6366f1", "#f59e0b", "#ef4444", "#8b5cf6", "#0d9488", "#ec4899"],
          borderWidth: 0,
          borderRadius: 4
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: "bottom", labels: { padding: 16, usePointStyle: true, font: { family: "Inter", size: 12 } } } },
        cutout: "60%"
      }
    });
  }

  async function init() {
    byId("dateDisplay").textContent = new Date().toLocaleDateString("en-IN", {
      weekday: "short", month: "short", day: "numeric", year: "numeric"
    });
    try {
      const session = await getJson("/api/auth/me");
      if (session.role !== "investor") {
        window.location.replace(session.role === "founder" ? "founder_dashboard.html" : "login.html");
        return;
      }
      const brand = document.querySelector(".sidebar-brand");
      if (brand) {
        const chip = document.createElement("div");
        chip.className = "sidebar-user-chip";
        const avatar = document.createElement("div");
        avatar.className = "sidebar-user-avatar";
        avatar.textContent = (session.username || "I").split(/\s+/).map((part) => part[0] || "").join("").slice(0, 2).toUpperCase();
        const info = document.createElement("div");
        info.className = "sidebar-user-info";
        const name = document.createElement("div");
        name.className = "sidebar-user-name";
        name.textContent = session.username || "Investor";
        const role = document.createElement("div");
        role.className = "sidebar-user-role";
        role.textContent = "Investor";
        info.append(name, role);
        chip.append(avatar, info);
        brand.querySelector(".sidebar-title")?.after(chip);
      }

      const data = await getJson("/api/dashboard/investor");
      const summary = data.summary || {};
      const investments = Array.isArray(data.investments) ? data.investments : [];
      const notifications = Array.isArray(data.recent_notifications) ? data.recent_notifications : [];
      byId("totalInvested").textContent = money(summary.total_invested);
      byId("totalStartups").textContent = String(Number(summary.startups_invested) || 0);
      const recordedEquity = investments.reduce((sum, item) => sum + (Number(item.equity_acquired) || 0), 0);
      byId("totalEquity").textContent = investments.length ? `${recordedEquity.toFixed(2)}%` : "—";
      renderChart(investments);
      renderInvestments(investments);
      renderNotifications(notifications);
    } catch (error) {
      if (error.message !== "Please sign in again.") {
        byId("investorDashboardError").textContent = `Dashboard data could not be loaded: ${error.message}`;
        byId("investorDashboardError").hidden = false;
      }
    }
  }

  init();
})();
