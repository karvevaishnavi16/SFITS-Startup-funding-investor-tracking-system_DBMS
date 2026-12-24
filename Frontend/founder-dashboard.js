(() => {
  const byId = (id) => document.getElementById(id);
  const money = (value) => new Intl.NumberFormat("en-IN", {
    style: "currency", currency: "INR", maximumFractionDigits: 0
  }).format(Number(value) || 0);
  const date = (value) => value ? new Date(value).toLocaleDateString("en-IN", {
    day: "numeric", month: "short", year: "numeric"
  }) : "Date unavailable";
  const text = (value, fallback = "—") => value === null || value === undefined || value === "" ? fallback : String(value);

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
    item.className = "text-sm";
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

  function renderFundingProgress(rows) {
    const container = byId("fundingProgressList");
    container.replaceChildren();
    if (!rows.length) return showEmpty(container, "No funding rounds have been created yet.");
    rows.forEach((round) => {
      const target = Number(round.target_amount) || 0;
      const raised = Number(round.amount_raised) || 0;
      const percent = target > 0 ? Math.min((raised / target) * 100, 100) : 0;
      appendLine(container,
        `${round.startup_name} · ${round.round_type}`,
        `${money(raised)} raised of ${money(target)} · ${round.status || "Status unavailable"} · ${percent.toFixed(1)}%`);
    });
  }

  function renderFollowUps(rows) {
    const container = byId("followUpsList");
    container.replaceChildren();
    if (!rows.length) return showEmpty(container, "No upcoming follow-ups.");
    rows.forEach((followUp) => appendLine(
      text(followUp.title, text(followUp.activity_type, "Follow-up")),
      `${text(followUp.investor_name, "Investor")} · ${text(followUp.startup_name, "Startup")} · ${date(followUp.due_date)}`
    ));
  }

  function renderNotifications(rows) {
    const container = byId("founderNotifications");
    container.replaceChildren();
    if (!rows.length) return showEmpty(container, "No recent notifications.");
    rows.forEach((notification) => appendLine(
      text(notification.title, "Notification"),
      `${text(notification.message, "")} · ${date(notification.created_at)}${Number(notification.is_read) ? "" : " · Unread"}`
    ));
  }

  async function init() {
    byId("dateDisplay").textContent = new Date().toLocaleDateString("en-IN", {
      weekday: "short", month: "short", day: "numeric", year: "numeric"
    });

    try {
      const session = await getJson("/api/auth/me");
      if (session.role !== "founder") {
        window.location.replace(session.role === "investor" ? "investor_dashboard.html" : "login.html");
        return;
      }
      const brand = document.querySelector(".sidebar-brand");
      if (brand) {
        const chip = document.createElement("div");
        chip.className = "sidebar-user-chip";
        const avatar = document.createElement("div");
        avatar.className = "sidebar-user-avatar";
        avatar.textContent = (session.username || "F").split(/\s+/).map((part) => part[0] || "").join("").slice(0, 2).toUpperCase();
        const info = document.createElement("div");
        info.className = "sidebar-user-info";
        const name = document.createElement("div");
        name.className = "sidebar-user-name";
        name.textContent = session.username || "Founder";
        const role = document.createElement("div");
        role.className = "sidebar-user-role";
        role.textContent = "Founder";
        info.append(name, role);
        chip.append(avatar, info);
        const title = brand.querySelector(".sidebar-title");
        title?.after(chip);
      }

      const [startups, dashboard] = await Promise.all([
        getJson("/api/startups/my"),
        getJson("/api/dashboard/founder")
      ]);
      const list = Array.isArray(startups) ? startups : [];
      const funding = dashboard.funding || {};
      const commitments = dashboard.commitments || {};
      const progress = Array.isArray(dashboard.funding_progress) ? dashboard.funding_progress : [];
      const followUps = Array.isArray(dashboard.upcoming_follow_ups) ? dashboard.upcoming_follow_ups : [];
      const notifications = Array.isArray(dashboard.recent_notifications) ? dashboard.recent_notifications : [];

      byId("funding").textContent = `${money(funding.total_raised)} / ${money(funding.total_target)}`;
      const totalTarget = Number(funding.total_target) || 0;
      const totalRaised = Number(funding.total_raised) || 0;
      const fundingPercent = totalTarget > 0 ? (totalRaised / totalTarget) * 100 : 0;
      byId("fundingPercent").textContent = `${fundingPercent.toFixed(1)}% funded · ${Number(funding.active_rounds) || 0} active rounds`;
      byId("fundingBar").style.width = `${Math.min(fundingPercent, 100)}%`;
      byId("investors").textContent = String(Number(commitments.investors) || 0);
      byId("equity").textContent = "Not available";

      const switcher = byId("startupSwitcher");
      switcher.replaceChildren(new Option(list.length ? "Select Startup..." : "No startups yet", ""));
      list.forEach((startup) => switcher.add(new Option(
        `${startup.startup_name}${startup.stage ? ` (${startup.stage})` : ""}`,
        String(startup.startup_id)
      )));

      let selected = list[0] || null;
      function renderSelectedStartup() {
        selected = list.find((startup) => String(startup.startup_id) === switcher.value) || null;
        byId("startupNameDisplay").textContent = selected ? selected.startup_name : "No startup yet";
        byId("stage").textContent = selected ? text(selected.stage) : "—";
        const rounds = selected ? progress.filter((row) => String(row.startup_name) === String(selected.startup_name)) : [];
        byId("round").textContent = rounds[0] ? text(rounds[0].round_type) : "No rounds";
        byId("valuation").textContent = "Not available";
        renderFundingProgress(progress);
      }
      if (selected) switcher.value = String(selected.startup_id);
      switcher.addEventListener("change", renderSelectedStartup);
      renderSelectedStartup();

      renderFollowUps(followUps);
      renderNotifications(notifications);
      if (!list.length) {
        byId("founderEmptyState").textContent = "You have not added a startup yet. Use Manage Startups to create one and your funding activity will appear here.";
        byId("founderEmptyState").hidden = false;
      } else if (!progress.length) {
        byId("founderEmptyState").textContent = "No funding activity yet. Create a funding round to start tracking progress.";
        byId("founderEmptyState").hidden = false;
      }
    } catch (error) {
      if (error.message !== "Please sign in again.") {
        byId("founderDashboardError").textContent = `Dashboard data could not be loaded: ${error.message}`;
        byId("founderDashboardError").hidden = false;
      }
    }
  }

  init();
})();
