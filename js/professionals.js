let allPros = [];
let openProfileId = null;

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = text;
  return node;
}

function initials(name) {
  const parts = (name || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const first = parts[0].charAt(0);
  const second = parts.length > 1 ? parts[1].charAt(0) : "";
  return (first + second).toUpperCase();
}

function statusClass(p) {
  if (p.is_suspended) return "pro-suspended";
  if (p.verified) return "pro-verified";
  return "pro-unverified";
}

function makeBadge(text, cls, tip) {
  const span = el("span", "badge " + cls, text);
  if (tip) span.title = tip;
  return span;
}

function makeAvatar(p, big) {
  const avatar = el("div", "pro-avatar" + (big ? " pro-avatar-big" : "") + (p.is_premium ? " pro-avatar-premium" : ""), initials(p.full_name));
  return avatar;
}

function money(value) {
  return value !== null && value !== undefined ? "₦" + Number(value).toLocaleString() : "—";
}

function renderPros(list) {
  const grid = document.getElementById("proGrid");
  const note = document.getElementById("proNote");
  if (!grid || !note) return;

  grid.innerHTML = "";

  if (list.length === 0) {
    grid.appendChild(el("p", "placeholder-note", "No professionals match."));
  }

  list.forEach(function (p) {
    const card = el("div", "pro-card " + statusClass(p));
    card.tabIndex = 0;
    card.setAttribute("role", "button");

    card.appendChild(makeAvatar(p, false));
    card.appendChild(el("h4", "pro-name", p.full_name || "Unnamed"));
    card.appendChild(el("p", "pro-trade", p.profession || "No trade listed"));
    card.appendChild(el("p", "pro-location", p.location || "No location"));

    const meta = el("div", "pro-meta");
    meta.appendChild(el("span", "", "★ " + (p.rating !== null ? Number(p.rating).toFixed(1) : "—")));
    meta.appendChild(el("span", "", "From " + money(p.starting_price)));
    card.appendChild(meta);

    const badges = el("div", "pro-badges");
    badges.appendChild(makeBadge(p.verified ? "Verified" : "Unverified", p.verified ? "badge-green" : "badge-grey"));
    badges.appendChild(makeBadge(p.is_premium ? "Premium" : "Standard", p.is_premium ? "badge-gold" : "badge-grey"));
    if (p.is_suspended) badges.appendChild(makeBadge("Suspended", "badge-red", p.suspend_reason));
    card.appendChild(badges);

    card.addEventListener("click", function () { openProfile(p.profile_id); });
    card.addEventListener("keydown", function (e) {
      if (e.key === "Enter") openProfile(p.profile_id);
    });

    grid.appendChild(card);
  });

  note.textContent = list.length + " of " + allPros.length + " professionals shown. Click a card to open the profile. Suspensions are recorded here; they do not yet block the main FixLink app.";
}

function detailRow(label, value) {
  const row = el("div", "detail-row");
  row.appendChild(el("span", "detail-label", label));
  row.appendChild(el("span", "detail-value", value || "—"));
  return row;
}

async function loadHistory(profileId, container) {
  const { data, error } = await db
    .from("admin_audit_log")
    .select("action, reason, created_at")
    .eq("target_profile_id", profileId)
    .order("created_at", { ascending: false })
    .limit(20);

  container.innerHTML = "";

  if (error) {
    console.error("Could not load history", error);
    container.appendChild(el("p", "placeholder-note", "Could not load history: " + error.message));
    return;
  }

  if (data.length === 0) {
    container.appendChild(el("p", "placeholder-note", "No admin actions recorded for this professional yet."));
    return;
  }

  data.forEach(function (entry) {
    const item = el("div", "history-item");
    item.appendChild(el("strong", "", entry.action));
    item.appendChild(el("span", "history-date", new Date(entry.created_at).toLocaleString()));
    item.appendChild(el("p", "", entry.reason || ""));
    container.appendChild(item);
  });
}

function renderModal(p) {
  const body = document.getElementById("proModalBody");
  if (!body) return;
  body.innerHTML = "";

  const head = el("div", "modal-head " + statusClass(p));
  head.appendChild(makeAvatar(p, true));
  const titles = el("div", "");
  titles.appendChild(el("h3", "modal-title", p.full_name || "Unnamed"));
  titles.appendChild(el("p", "pro-trade", p.profession || "No trade listed"));
  head.appendChild(titles);
  body.appendChild(head);

  const badges = el("div", "pro-badges modal-badges");
  badges.appendChild(makeBadge(p.verified ? "Verified" : "Unverified", p.verified ? "badge-green" : "badge-grey"));
  badges.appendChild(makeBadge(p.is_premium ? "Premium" : "Standard", p.is_premium ? "badge-gold" : "badge-grey"));
  badges.appendChild(makeBadge(p.is_suspended ? "Suspended" : "Active", p.is_suspended ? "badge-red" : "badge-green"));
  body.appendChild(badges);

  if (p.is_suspended && p.suspend_reason) {
    body.appendChild(el("p", "suspend-note", "Suspension reason: " + p.suspend_reason));
  }

  const details = el("div", "detail-list");
  details.appendChild(detailRow("Location", p.location));
  details.appendChild(detailRow("Experience", p.years_experience !== null ? p.years_experience + " years" : ""));
  details.appendChild(detailRow("Rating", p.rating !== null ? Number(p.rating).toFixed(1) + " / 5" : ""));
  details.appendChild(detailRow("Starting price", money(p.starting_price)));
  details.appendChild(detailRow("Plan", p.is_premium ? "Premium" : "Standard"));
  body.appendChild(details);

  const actions = el("div", "modal-actions");
  actions.appendChild(makeVerifyButton(p.profile_id, p.full_name, p.verified === true));
  actions.appendChild(makeActionButton(p.profile_id, p.full_name, p.is_suspended));
  body.appendChild(actions);

  body.appendChild(el("h4", "modal-subtitle", "Admin action history"));
  const history = el("div", "history-list");
  history.appendChild(el("p", "placeholder-note", "Loading history…"));
  body.appendChild(history);
  loadHistory(p.profile_id, history);
}

function openProfile(profileId) {
  const p = allPros.find(function (x) { return x.profile_id === profileId; });
  if (!p) return;
  openProfileId = profileId;
  renderModal(p);
  document.getElementById("proModal").classList.remove("hidden");
}

function closeProfile() {
  openProfileId = null;
  document.getElementById("proModal").classList.add("hidden");
}

function applyProFilters() {
  const term = document.getElementById("proSearch").value.trim().toLowerCase();
  const mode = document.getElementById("proFilter").value;

  const filtered = allPros.filter(function (p) {
    const text = [p.full_name, p.profession, p.location].join(" ").toLowerCase();
    if (!text.includes(term)) return false;
    if (mode === "verified") return p.verified === true;
    if (mode === "unverified") return p.verified !== true;
    if (mode === "premium") return p.is_premium === true;
    if (mode === "standard") return p.is_premium !== true;
    if (mode === "suspended") return p.is_suspended === true;
    return true;
  });

  renderPros(filtered);
}

async function loadPros() {
  const note = document.getElementById("proNote");

  const { data, error } = await db.rpc("admin_list_professionals");

  if (error) {
    console.error("Could not load professionals", error);
    if (note) note.textContent = "Could not load professionals: " + error.message;
    return;
  }

  allPros = data;
  applyProFilters();

  if (openProfileId) {
    const current = allPros.find(function (x) { return x.profile_id === openProfileId; });
    if (current) renderModal(current);
  }
}

const proSearch = document.getElementById("proSearch");
const proFilter = document.getElementById("proFilter");
if (proSearch) proSearch.addEventListener("input", applyProFilters);
if (proFilter) proFilter.addEventListener("change", applyProFilters);

const proModal = document.getElementById("proModal");
const proModalClose = document.getElementById("proModalClose");
if (proModalClose) proModalClose.addEventListener("click", closeProfile);
if (proModal) {
  proModal.addEventListener("click", function (e) {
    if (e.target === proModal) closeProfile();
  });
}
document.addEventListener("keydown", function (e) {
  if (e.key === "Escape") closeProfile();
});

loadPros();