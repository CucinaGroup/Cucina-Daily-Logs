/* ===================================================================
   Cucina Food Safety Logbook — front-end logic
   =================================================================== */
const cfg = window.APP_CONFIG || {};
const $ = (s, r = document) => r.querySelector(s);
const el = (tag, props = {}, kids = []) => {
  const n = Object.assign(document.createElement(tag), props);
  (Array.isArray(kids) ? kids : [kids]).forEach(k =>
    n.append(k?.nodeType ? k : document.createTextNode(k ?? "")));
  return n;
};

if (!cfg.SUPABASE_URL || cfg.SUPABASE_URL.includes("YOUR-") ||
    !cfg.SUPABASE_ANON_KEY || cfg.SUPABASE_ANON_KEY.includes("YOUR-")) {
  $("#setup").classList.remove("hidden");
  throw new Error("config.js not filled in");
}
const sb = supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);

/* ===================== LOG DEFINITIONS ===================== */
const SEL = (...o) => ({ type: "select", options: o });
// A time-of-day dropdown (every 30 min, 6:00 AM–11:30 PM) so staff pick, never type.
const TIME_OPTIONS = (() => {
  const out = [];
  for (let m = 6 * 60; m <= 23 * 60 + 30; m += 30) {
    const h = Math.floor(m / 60), mm = m % 60;
    const val = String(h).padStart(2, "0") + ":" + String(mm).padStart(2, "0");
    const ap = h < 12 ? "AM" : "PM";
    const h12 = ((h + 11) % 12) + 1;
    out.push({ value: val, label: h12 + ":" + String(mm).padStart(2, "0") + " " + ap });
  }
  return out;
})();
const MEP_TIMES = [
  { value: "10:00", label: "10:00 AM" },
  { value: "13:00", label: "1:00 PM" },
  { value: "17:00", label: "5:00 PM" }
];
// One shared, alphabetical item list for ALL process logs.
const PROCESS_ITEMS = Array.from(new Set([
  "Chicken Inasal","Chicken Bone-In","Chicken Tenders","Chicken Soup","Sinigang","Gravy","Mash","Corn","Beans","Bacon","Pulled Pork","Mushroom Gravy","Cheese Sauce","Spaghetti Sauce","Karekare sauce","Pata","Rice","Crispy Bagnet","Grilled Pork Belly",
  "Slaw","Capsicum","Onion","Garlic","Egg","Shallots","Diced Tomatoes","Pickles","Cheese","Mayo","Beetroot","Sweet Tea","Traditional Lemonade","Strawberry Lemonade","Pure Strawberry Puree","Black Tea","Lettuce",
  "Crinkled Cut Fries","Shoestring Fries","Vanilla Ice Cream","Chocolate Ice Cream","Strawberry Ice Cream","Ube Ice Cream"
])).sort((a, b) => a.localeCompare(b));

function procDef(label, category, opts = {}) {
  const timeField = opts.timeSlots
    ? { key: "entry_time", label: "Collection time", type: "select", options: opts.timeSlots, req: true }
    : { key: "entry_time", label: "Time", type: "select", options: TIME_OPTIONS, req: true };
  return {
    label, table: "process_logs", fixed: { category }, editable: true,
    intro: "This log records the temperature controls applied during the cooking, reheating, hot-holding and cooling of food items in the " + category + " category. For each entry, staff are required to record the food item, the process being carried out, the measured temperature, and the time of the check, together with any corrective action taken where a reading falls outside the safe range.\n\nAccurate and timely completion of this log demonstrates that critical temperature controls are monitored throughout food preparation, and forms part of the site's food-safety compliance records for council and audit purposes.",
    fields: [
      { key: "entry_date", label: "Date", type: "date", req: true },
      timeField,
      { key: "site_id", label: "Site", type: "site", req: true },
      { key: "food_item", label: "Food item", type: "select", options: PROCESS_ITEMS },
      { key: "process", label: "Process", ...SEL("Cook","Reheat","Hot Holding","Cooling") },
      { key: "temp", label: "Temp °C", type: "number" },
      { key: "recorded_by", label: "Recorded by", type: "employee" },
      { key: "corrective_action", label: "Corrective action", type: "textarea" }
    ]
  };
}
const LOGS = {
  sites: {
    label: "Sites", table: "sites", isSites: true, editable: true,
    fields: [
      { key: "code", label: "Code", type: "text" },
      { key: "name", label: "Site name", type: "text" },
      { key: "brand", label: "Brand", ...SEL("Flappy's Fried Chicken","Burger Point","Sir Manong","Masa") },
      { key: "location", label: "Location / notes", type: "text" }
    ],
    columns: ["code","name","brand","location"]
  },
  deliveries: {
    label: "Delivery Temp Log", table: "deliveries", editable: true,
    intro: "This log records the temperature and condition of all goods received at the site upon delivery. For each delivery, staff are required to record the date and time of receipt, the supplier, the item received, its temperature at the point of delivery, the best-before date, and whether the delivery was accepted or rejected. Any delivery falling outside the acceptable temperature range must be noted, together with the corrective action taken.\n\nAccurate completion of this log is a critical food-safety control and forms part of the site's compliance records for council and audit purposes.",
    fields: [
      { key: "entry_date", label: "Date", type: "date", req: true },
      { key: "entry_time", label: "Time", type: "time" },
      { key: "site_id", label: "Site", type: "site", req: true },
      { key: "supplier", label: "Supplier", ...SEL("PENRITH PRODUCTION","B&E","PFD","Midfield","SupplyDash","CPG","Sydney Direct","Three Pence Coffee","Asian") },
      { key: "item", label: "Item", ...SEL("BEEF","CHICKEN","PORK","SEAFOOD","OTHER") },
      { key: "temp", label: "Temp °C", type: "number" },
      { key: "best_before", label: "Best before", type: "date" },
      { key: "accept", label: "Accept", ...SEL("Y","N") },
      { key: "invoice_no", label: "Invoice no.", type: "text" },
      { key: "weight", label: "Quantity", type: "number" },
      { key: "unit", label: "Unit", ...SEL("Box","Kg","Ltr","10L Ice Cream Tub","Can","Ea") },
      { key: "receiver", label: "Receiver", type: "employee" },
      { key: "driver", label: "Driver", type: "text" },
      { key: "recorded_by", label: "Recorded by", type: "employee" },
      { key: "corrective_action", label: "Corrective action", type: "textarea" }
    ]
  },
  fridge_freezer: {
    label: "Fridge/Freezer Temp Log", table: "fridge_freezer", editable: true,
    intro: "This log records the operating temperatures of all refrigeration and freezer units across the site. Temperatures are to be recorded at the scheduled collection times each day for each unit, together with the name of the staff member responsible. Where a unit is found to be operating outside its safe temperature range, the corrective action taken must be recorded.\n\nMaintaining this log is an essential food-safety requirement and demonstrates ongoing temperature monitoring during council and compliance inspections.",
    fields: [
      { key: "entry_date", label: "Date", type: "today", req: true },
      { key: "entry_time", label: "Collection time", type: "select", options: [{ value: "10:00", label: "10:00 AM" }, { value: "17:00", label: "5:00 PM" }], req: true },
      { key: "site_id", label: "Site", type: "site", req: true },
      { key: "area", label: "Area", ...SEL("FOH","BOH") },
      { key: "type", label: "Unit type", ...SEL("Freezer","Fridge","Walk-in Coolroom Fridge","Walk-in Freezer") },
      { key: "unit_no", label: "Unit number", type: "text" },
      { key: "temp", label: "Temp °C", type: "number" },
      { key: "recorded_by", label: "Recorded by", type: "employee" },
      { key: "corrective_action", label: "Corrective action", type: "textarea" }
    ],
    extraCols: ["within_range"]
  },
  process_mep:     procDef("Process - MEP Temp Log", "MEP", { timeSlots: MEP_TIMES }),
  process_risky:   procDef("Process - Risky Temp Log", "Risky"),
  process_freezer: procDef("Process - Freeze Temp Log", "Freezer"),
  food_waste: {
    label: "Food Wastage Log", table: "food_waste", totals: ["quantity","cost"],
    intro: "This log records all food wastage incurred at the site, including the item, the reason for the loss, the quantity and unit, and the associated cost. Where there is no wastage for the day, this should be indicated using the 'No wastage today' option. All entries are to be recorded accurately and promptly.\n\nMonitoring food wastage supports cost control and informs ordering and preparation practices across the site.",
    fields: [
      { key: "entry_date", label: "Date", type: "date", req: true },
      { key: "entry_time", label: "Time", type: "time" },
      { key: "site_id", label: "Site", type: "site", req: true },
      { key: "recorded_by", label: "Recorded by", type: "employee" },
      { key: "item_description", label: "Item description", type: "select", options: PROCESS_ITEMS, topOption: "NO WASTAGE TODAY", lockOnTop: ["loss_reason","quantity","unit","cost","verified_by"], allowOther: true, otherLabel: "Other item — specify" },
      { key: "loss_reason", label: "Loss reason", ...SEL("Closing","Leftover","Spoiled") },
      { key: "quantity", label: "Quantity", type: "number" },
      { key: "unit", label: "Unit", ...SEL("kg","L","ea") },
      { key: "cost", label: "Cost $", type: "number" },
      { key: "verified_by", label: "Verified by", type: "text" }
    ]
  },
  petty_cash: {
    label: "Petty Cash Log", table: "petty_cash", totals: ["amount"],
    intro: "This record is used to track and monitor all petty cash transactions for each site. Staff are required to record every expense accurately, including the date, a description of the purchase, the amount spent, and the person recording the transaction. All expenses must be supported by a valid receipt or proof of purchase, which should be retained in accordance with site procedures.\n\nPlease ensure that all entries are complete, accurate, and updated promptly. Maintaining an accurate petty cash record supports proper financial control and accountability, and allows Finance to reconcile site expenditure with confidence.",
    fields: [
      { key: "entry_date", label: "Date", type: "date", req: true },
      { key: "site_id", label: "Site", type: "site", req: true },
      { key: "recorded_by", label: "Recorded by", type: "employee" },
      { key: "description", label: "Description of expense", type: "textarea", req: true },
      { key: "amount", label: "Amount $", type: "number", req: true }
    ]
  },
  repair_logs: {
    label: "Repair Logs", table: "repair_logs", editable: true, photoBucket: "repair-photos",
    intro: "This log records all equipment faults and repairs at the site. For each item, staff should record the equipment affected, its make and supplier, its warranty status, and a description of the issue. Once a repair has been completed, the entry should be updated to mark it as resolved, together with the resolution date and the details of who carried out and confirmed the repair.\n\nKeeping this log current ensures that outstanding faults are tracked through to completion and that maintenance and warranty records are readily available for review.",
    editRoles: ["site","manager","admin"],       // everyone (not Finance) can mark it resolved
    editFields: ["resolved","resolved_date"],    // non-admins may only set these; admin edits all
    fields: [
      { key: "entry_date", label: "Date", type: "date", req: true },
      { key: "site_id", label: "Site", type: "site", req: true },
      { key: "reported_by", label: "Reported by", type: "employee" },
      { key: "equipment", label: "Equipment", type: "text", req: true },
      { key: "brand", label: "Brand", type: "text" },
      { key: "supplier", label: "Supplier", type: "text" },
      { key: "serial_no", label: "Serial number", type: "text" },
      { key: "under_warranty", label: "Under warranty", ...SEL("Yes","No") },
      { key: "issue", label: "Issue", type: "textarea" },
      { key: "resolved", label: "Resolved", ...SEL("Yes","No") },
      { key: "resolved_date", label: "Resolved date", type: "date" },
      { key: "repaired_by", label: "Repaired by", type: "text" },
      { key: "confirmed_by", label: "Confirmed by", type: "text" },
      { key: "paid", label: "Paid", ...SEL("Yes","No") },
      { key: "date_paid", label: "Date paid", type: "date" },
      { key: "photo", label: "Photo (reference)", type: "photo" }
    ]
  },
  customer_credits: {
    label: "Customer Complaints / Store Credits", table: "customer_credits", editable: true,
    intro: "This log records customer complaints and any store credits issued at the site. For each matter, staff should record the customer's details, a concise description of the incident, the action taken, and whether a store credit was provided. Where a store credit is issued, the person authorising it and the date on which it is claimed should also be recorded.\n\nAccurate records support the fair and consistent resolution of customer matters and provide head office with visibility of any recurring issues.",
    fields: [
      { key: "entry_date", label: "Date", type: "date", req: true },
      { key: "site_id", label: "Site", type: "site", req: true },
      { key: "customer_name", label: "Customer name", type: "text" },
      { key: "customer_number", label: "Customer number", type: "text" },
      { key: "customer_email", label: "Customer email", type: "email" },
      { key: "incident", label: "Incident (max 300 characters)", type: "textarea", maxlength: 300 },
      { key: "action_taken", label: "Action taken", type: "textarea" },
      { key: "store_credit", label: "Store credit?", ...SEL("Yes","No") },
      { key: "recorded_by", label: "Recorded by", type: "employee" },
      { key: "store_credit_by", label: "Store credit given by", type: "text" },
      { key: "date_claimed", label: "Date claimed store credit", type: "date" }
    ]
  },
  leverage: {
    label: "Leverage Form", table: "leverage_forms", editable: true,
    editRoles: ["site","manager","admin"],       // everyone (not Finance) can update the status
    editFields: ["status","return_date"],        // non-admins may only set these; admin edits all
    intro: "This form records items borrowed or transferred between sites. For each item, staff should record the date, the site concerned, the item borrowed, and the person recording the transaction. Once an item has been returned, the entry should be opened and its status updated to Returned, together with the date of return.\n\nMaintaining this record ensures that items moved between sites are accounted for and returned promptly, and provides a clear history of inter-site transfers.",
    fields: [
      { key: "entry_date", label: "Date", type: "date", req: true },
      { key: "site_id", label: "Site", type: "site", req: true },
      { key: "item", label: "Item", type: "select", options: PROCESS_ITEMS, req: true },
      { key: "recorded_by", label: "Recorded by", type: "employee" },
      { key: "status", label: "Status", ...SEL("Pending","Returned"), default: "Pending" },
      { key: "return_date", label: "Return date", type: "date" }
    ]
  },
  manual_tyro: {
    label: "Manual Tyro Records", table: "manual_tyro", editable: true,
    intro: "This log records manual Tyro transactions processed at the site, including the date, time, amount, and the reason the transaction was entered manually. Manual entries should be recorded promptly and accompanied by sufficient detail to allow the transaction to be reconciled against the site's takings.\n\nThese records assist Finance in verifying card takings and in investigating any discrepancies.",
    fields: [
      { key: "entry_date", label: "Date", type: "date", req: true },
      { key: "entry_time", label: "Time", type: "time" },
      { key: "site_id", label: "Site", type: "site", req: true },
      { key: "recorded_by", label: "Recorded by", type: "employee" },
      { key: "amount", label: "Amount $", type: "number", req: true },
      { key: "reason", label: "Reason", type: "textarea" }
    ]
  },
  refunds: {
    label: "Refunds Records", table: "refunds", editable: true,
    intro: "This log records refunds issued at the site, including the date, time, amount, type (Cash or Tyro), and the reason for the refund. Each refund should be recorded accurately and with sufficient detail to support later reconciliation.\n\nMaintaining complete refund records supports financial accountability and assists Finance in reviewing site takings.",
    fields: [
      { key: "entry_date", label: "Date", type: "date", req: true },
      { key: "entry_time", label: "Time", type: "time" },
      { key: "site_id", label: "Site", type: "site", req: true },
      { key: "recorded_by", label: "Recorded by", type: "employee" },
      { key: "method", label: "Type", ...SEL("Cash","Tyro"), req: true },
      { key: "amount", label: "Amount $", type: "number", req: true },
      { key: "reason", label: "Reason", type: "textarea" }
    ]
  }
};
const NUMERIC = new Set(["temp","weight","quantity","cost","amount","cook_temp","reheat_temp","hot_holding_temp","site_id"]);

/* ===================== AUTH ===================== */
let SITES = [];
let MY_SITE = null;
let MULTI = false;       // more than one site visible
let IS_ADMIN = false;    // all-site admin login
let IS_MANAGER = false;  // leave-only manager login
let IS_FINANCE = false;  // finance: view all, no data entry, full cash, no complaints
let IS_VIEWER = false;   // viewer / auditor: sees every tab, can edit nothing
let MGR_SITE = null;     // a manager's own site (they can only decide/delete this one)
let ALL_SITES = [];      // full site list for the leave picker (via all_sites RPC)
let EMPLOYEES = [];      // name roster for the Recorded-by dropdowns
const canManageLeave = () => IS_ADMIN || IS_MANAGER;
const canDecideLeave = (siteId) => IS_ADMIN || (IS_MANAGER && siteId === MGR_SITE);
const allSiteName = id => { const s = ALL_SITES.find(x => x.id === id) || SITES.find(x => x.id === id); return s ? `${s.code} · ${s.name}` : ("Site " + id); };
let CURRENT = "deliveries";
let booted = false;

sb.auth.onAuthStateChange((_e, session) => renderAuth(session));
sb.auth.getSession().then(({ data }) => renderAuth(data.session));

function renderAuth(session) {
  if (session) {
    $("#login").classList.add("hidden");
    $("#app").classList.remove("hidden");
    $("#who").innerHTML = "";
    $("#who").append(
      el("span", { textContent: session.user.email }),
      el("button", { textContent: "Sign out", onclick: () => sb.auth.signOut() })
    );
    boot();
  } else {
    $("#app").classList.add("hidden");
    $("#who").innerHTML = "";
    $("#login").classList.remove("hidden");
  }
}
async function doSignIn() {
  const email = $("#email").value.trim();
  const password = $("#password").value;
  const msg = $("#loginMsg");
  if (!email || !password) { msg.textContent = "Enter email and password."; msg.className = "msg err"; return; }
  msg.textContent = "Signing in…"; msg.className = "msg";
  const { error } = await sb.auth.signInWithPassword({ email, password });
  if (error) { msg.textContent = error.message; msg.className = "msg err"; }
}
$("#signIn").onclick = doSignIn;
$("#password").addEventListener("keydown", e => { if (e.key === "Enter") doSignIn(); });

/* ===================== BOOT + NAV ===================== */
async function boot() {
  if (booted) return; booted = true;
  await loadSites();
  await loadEmployees();
  await loadFoodItems();
  try { const { data } = await sb.rpc("is_admin"); IS_ADMIN = !!data; } catch (e) { IS_ADMIN = false; }
  try { const { data } = await sb.rpc("is_manager"); IS_MANAGER = !!data; } catch (e) { IS_MANAGER = false; }
  if (IS_MANAGER) { try { const { data } = await sb.rpc("manager_site_id"); MGR_SITE = data || null; } catch (e) { MGR_SITE = null; } }
  try { const { data } = await sb.rpc("is_finance"); IS_FINANCE = !!data; } catch (e) { IS_FINANCE = false; }
  try { const { data } = await sb.rpc("is_viewer"); IS_VIEWER = !!data; } catch (e) { IS_VIEWER = false; }
  const nav = $("#tabs");
  if (!SITES.length && !IS_ADMIN && !IS_MANAGER && !IS_FINANCE && !IS_VIEWER) {
    nav.innerHTML = "";
    $("#view").innerHTML = "<div class='card'><div class='body'>This login isn't linked to a site yet. Ask your manager to assign it in Supabase (site_logins) before entering data.</div></div>";
    return;
  }
  MY_SITE = SITES[0] || null;
  MULTI = SITES.length > 1;
  const tag = el("span", { textContent: IS_ADMIN ? "All sites (admin)" : IS_VIEWER ? "View only (all tabs)" : IS_FINANCE ? "Finance (view + cash)" : (IS_MANAGER ? (MY_SITE ? "Site: " + MY_SITE.name + " (manager)" : "Manager") : (MY_SITE ? "Site: " + MY_SITE.name : "")) });
  tag.style.fontWeight = "bold"; tag.style.color = "var(--bar-text)";
  $("#who").prepend(tag);

  const mgr = IS_ADMIN || IS_MANAGER;
  // Grouped navigation. Each group has a header; items can be role-gated.
  const groups = [
    { header: null, items: [{ id: "employees", label: "Employee Input Portal" }] },
    { header: "Daily Logs", items: [
      { id: "deliveries", label: "Delivery Temp Log" },
      { id: "fridge_freezer", label: "Fridge/Freezer Temp Log" },
      { id: "process_mep", label: "Process - MEP Temp Log" },
      { id: "process_risky", label: "Process - Risky Temp Log" },
      { id: "process_freezer", label: "Process - Freeze Temp Log" },
      { id: "food_waste", label: "Food Wastage Log" },
      { id: "petty_cash", label: "Petty Cash Log" },
      { id: "repair_logs", label: "Repair Logs" },
      { id: "customer_credits", label: "Customer Complaints / Store Credits" }
    ]},
    { header: "Opening & Closing Procedures", show: true, items: [
      { id: "open_close", label: "Opening & Closing Report" }
    ]},
    { header: "Documents & Requests", items: [
      { id: "leave", label: "Leave" },
      { id: "leverage", label: "Leverage Form" },
      { id: "pestcon", label: "Pest Control Document" },
      { id: "msds", label: "MSDS Document" },
      { id: "halal", label: "Halal Certificate" },
      { id: "allergen", label: "Allergen Matrix" },
      { id: "fire", label: "Fire Inspection" }
    ]},
    { header: "COE Request", show: true, items: [{ id: "coe_request", label: "COE Request" }] },
    { header: "Daily Site Request", show: true, items: [
      { id: "change_request", label: "Change Request" },
      { id: "complaints", label: "Complaints / Suggestions Box" }
    ]},
    { header: null, show: true, items: [{ id: "cash", label: "Daily Cash Sales Log" }] },
    { header: "Manager Portal", show: mgr || IS_FINANCE || IS_VIEWER, items: [
      { id: "order", label: "Site Order" },
      { id: "manual_tyro", label: "Manual Tyro Records" },
      { id: "refunds", label: "Refunds Records" }
    ]},
    { header: "Inventory", show: true, items: [
      { id: "drinks_inventory", label: "Drinks Inventory" },
      { id: "packaging_inventory", label: "Packaging" }
    ]},
    { header: "Operations", show: true, items: [
      { id: "ops_checklist", label: "Daily Checklist" }
    ]},
    { header: "Admin", show: IS_ADMIN || IS_FINANCE || IS_VIEWER, items: [
      { id: "catalogue", label: "Catalogue" }
    ]},
    { header: "Sites", show: IS_ADMIN, items: [
      { id: "sites", label: "Add / Edit Sites" }
    ]},
    { header: "User Management", show: IS_ADMIN, items: [
      { id: "users", label: "Users" }
    ]},
    { header: "Help", show: true, items: [
      { id: "manual", label: "User Manual" }
    ]},
    { header: "Finance", show: IS_ADMIN || IS_FINANCE || IS_VIEWER, items: [
      { id: "costing", label: "Food Costing" }
    ]}
  ];
  const visible = groups.filter(g => g.show === undefined || g.show);
  const allItems = visible.flatMap(g => g.items);
  if (!allItems.some(d => d.id === CURRENT)) CURRENT = allItems[0].id;

  function highlight() { [...nav.querySelectorAll("button")].forEach(btn => btn.classList.toggle("active", btn.dataset.id === CURRENT)); }
  nav.innerHTML = "";
  visible.forEach(g => {
    if (g.header) nav.append(el("div", { className: "navhdr", textContent: g.header }));
    g.items.forEach(d => {
      const btn = el("button", { textContent: d.label, className: d.id === CURRENT ? "active" : "" });
      btn.dataset.id = d.id;
      btn.onclick = () => { CURRENT = d.id; highlight(); openTab(d.id); };
      nav.append(btn);
    });
  });
  watchViewer();
  openTab(CURRENT);
}
async function loadSites() {
  const { data } = await sb.from("sites").select("id,code,name,brand").order("code");
  SITES = data || [];
}
const siteName = id => { const s = SITES.find(x => x.id === id); return s ? `${s.code} · ${s.name}` : ("Site " + id); };
function brandCode(brand) {
  if (!brand) return null;
  const b = String(brand).toLowerCase();
  if (b.includes("flappy")) return "FL";
  if (b.includes("burger")) return "BP";
  if (b.includes("manong")) return "SM";
  if (b.includes("masa"))   return "MA";
  return null;
}
const mepTimeLabel = v => (MEP_TIMES.find(t => t.value === v) || {}).label || v || "";
function statusClass(s) { s = s || "Submitted"; if (s === "Accepted" || s === "Purchased" || s === "Approved" || s === "Delivered") return "ok"; if (s === "Rejected") return "bad"; return "pending"; }
function fieldWrap(label, input) {
  return el("div", { className: "field" }, [el("label", { textContent: label }), input]);
}

/* ===================== VIEWER (read-only) ENFORCEMENT ===================== */
let _viewerT = null;
function enforceViewerReadonly() {
  if (!IS_VIEWER) return;
  const root = document.getElementById("view");
  if (!root) return;
  // lock down anything that captures input (keep search + filter selects usable)
  root.querySelectorAll("input").forEach(x => { if (x.type !== "search") x.disabled = true; });
  root.querySelectorAll("textarea").forEach(x => { x.disabled = true; });
  // neutralise write buttons; keep view/navigation/export buttons working
  const SAFE = ["load", "export", "apply", "prev", "next", "this week", "download", "view", "history", "csv", "search", "refresh", "show", "open", "close"];
  root.querySelectorAll("button").forEach(b => {
    const t = (b.textContent || "").trim().toLowerCase();
    if (SAFE.some(s => t.includes(s))) return;
    b.disabled = true; b.style.opacity = "0.5"; b.style.cursor = "not-allowed";
  });
}
function watchViewer() {
  if (!IS_VIEWER) return;
  const root = document.getElementById("view");
  if (!root) return;
  const mo = new MutationObserver(() => { clearTimeout(_viewerT); _viewerT = setTimeout(enforceViewerReadonly, 20); });
  mo.observe(root, { childList: true, subtree: true });
  enforceViewerReadonly();
}

/* ===================== TAB ROUTER ===================== */
function openTab(id) {
  const view = $("#view"); view.innerHTML = "";
  if (id === "order") return renderOrder(view);
  if (id === "catalogue") return renderCatalogue(view);
  if (id === "leave") return renderLeave(view);
  if (id === "pestcon") return renderPestcon(view);
  if (id === "msds") return renderMSDS(view);
  if (id === "halal") return renderHalal(view);
  if (id === "allergen") return renderAllergen(view);
  if (id === "fire") return renderFireInspection(view);
  if (id === "costing") return renderCosting(view);
  if (id === "drinks_inventory") return renderInventory(view, "drinks");
  if (id === "packaging_inventory") return renderInventory(view, "packaging");
  if (id === "ops_checklist") return renderOpsChecklist(view);
  if (id === "open_close") return renderOpenClose(view);
  if (id === "coe_request") return renderCOE(view);
  if (id === "change_request") return renderChange(view);
  if (id === "users") return renderUsers(view);
  if (id === "manual") return renderManual(view);
  if (id === "cash") return renderCashSales(view);
  if (id === "complaints") return renderComplaints(view);
  if (id === "employees") return renderEmployees(view);
  if (id === "process_mep") return renderMepLog(view);
  return renderLog(id, view);
}

/* ===================== LOG TABS ===================== */
function renderLog(id, view) {
  const def = LOGS[id];

  // Optional introduction / instructions card at the top of the tab.
  if (def.intro) {
    const intro = el("div", { className: "card" });
    intro.append(el("h2", { textContent: def.label }));
    const ib = el("div", { className: "body" });
    def.intro.split("\n\n").forEach(p => ib.append(el("p", { textContent: p, style: "margin:0 0 10px;line-height:1.5" })));
    intro.append(ib); view.append(intro);
  }

  const editState = { id: null };
  const lockedKeys = new Set();   // inputs that are always disabled (today date, locked site)
  const form = el("div", { className: "card" });
  const formHead = el("h2", { textContent: "New entry — " + def.label });
  form.append(formHead);
  const body = el("div", { className: "body" });
  const grid = el("div", { className: "formgrid" });
  const inputs = {};
  const otherInputs = {};   // for select fields with allowOther ("Others" → type your own)
  def.fields.forEach(f => {
    if (f.type === "section") {
      grid.append(el("div", { className: "field", style: "grid-column:1 / -1" },
        el("h3", { textContent: f.label, style: "margin:8px 0 0;color:#141414;border-bottom:2px solid #FFD100;padding-bottom:4px" })));
      return;
    }
    if (f.type === "note") {
      grid.append(el("div", { className: "field", style: "grid-column:1 / -1" },
        el("p", { textContent: f.text, style: "margin:0;font-size:13px;line-height:1.5;color:#555" })));
      return;
    }
    const wrap = el("div", { className: "field" });
    wrap.append(el("label", { textContent: f.label + (f.req ? " *" : "") }));
    let input;
    if (f.type === "select") {
      input = el("select"); input.append(el("option", { value: "", textContent: "—" }));
      if (f.topOption) input.append(el("option", { value: f.topOption, textContent: f.topOption }));
      f.options.forEach(o => { const v = (o && typeof o === "object") ? o.value : o; const t = (o && typeof o === "object") ? o.label : o; input.append(el("option", { value: v, textContent: t })); });
      if (f.allowOther) input.append(el("option", { value: "__other__", textContent: "Others" }));
      if (f.default) input.value = f.default;
    } else if (f.type === "today") {
      input = el("input", { type: "date" });
      input.value = new Date().toLocaleDateString("en-CA");
      input.disabled = true;
    } else if (f.type === "employee") {
      input = el("select"); input.append(el("option", { value: "", textContent: "—" }));
      let list = EMPLOYEES;
      if (!IS_ADMIN) {
        const sid = (MY_SITE && MY_SITE.id) || MGR_SITE;
        const filtered = EMPLOYEES.filter(x => Number(x.site_id) === Number(sid));
        list = filtered.length ? filtered : EMPLOYEES;   // fall back so it is never empty
      }
      Array.from(new Set(list.map(x => x.name))).sort((p, q) => p.localeCompare(q)).forEach(n => input.append(el("option", { value: n, textContent: n })));
    } else if (f.type === "site") {
      input = el("select");
      if (MULTI || IS_ADMIN) input.append(el("option", { value: "", textContent: "—" }));
      SITES.forEach(s => input.append(el("option", { value: s.id, textContent: `${s.code} · ${s.name}` })));
      if (!MULTI && !IS_ADMIN && MY_SITE) { input.value = MY_SITE.id; input.disabled = true; }
    } else if (f.type === "textarea") {
      input = el("textarea");
      if (f.maxlength) input.maxLength = f.maxlength;
    } else if (f.type === "photo") {
      input = el("input", { type: "file", accept: "image/*" });
    } else {
      input = el("input", { type: f.type });
    }
    inputs[f.key] = input; if (input.disabled) lockedKeys.add(f.key); wrap.append(input); grid.append(wrap);
    if (f.type === "select" && f.topOption && f.lockOnTop) {
      const applyLock = () => {
        const lock = input.value === f.topOption;
        f.lockOnTop.forEach(k => {
          if (!inputs[k]) return;
          if (lock) { inputs[k].value = ""; inputs[k].disabled = true; }
          else { inputs[k].disabled = lockedKeys.has(k); }
        });
      };
      input.addEventListener("change", applyLock);
      input._applyLock = applyLock;   // re-run after resetForm
    }
    if (f.type === "select" && f.allowOther) {
      const ow = el("div", { className: "field", style: "display:none" });
      ow.append(el("label", { textContent: f.otherLabel || "Specify item" }));
      const oi = el("input", { type: "text" });
      ow.append(oi); grid.append(ow);
      otherInputs[f.key] = oi;
      input.addEventListener("change", () => { ow.style.display = input.value === "__other__" ? "" : "none"; });
    }
  });
  body.append(grid);
  const msg = el("span", { className: "msg" });
  const saveBtn = el("button", { className: "btn", textContent: "Save entry" });
  const cancelBtn = el("button", { className: "btn ghost", textContent: "Cancel edit", style: "display:none" });
  body.append(el("div", { className: "actions" }, [saveBtn, cancelBtn, msg]));
  form.append(body); if (!IS_FINANCE) view.append(form);

  function resetForm() {
    editState.id = null;
    editState.photos = null;
    formHead.textContent = "New entry — " + def.label;
    saveBtn.textContent = "Save entry";
    cancelBtn.style.display = "none";
    def.fields.forEach(f => {
      if (!inputs[f.key]) return;
      if (!["entry_date","site_id","recorded_by"].includes(f.key)) inputs[f.key].value = f.default || "";
      inputs[f.key].disabled = lockedKeys.has(f.key);   // restore baseline (undo any edit-time lock)
    });
    Object.values(otherInputs).forEach(oi => { oi.value = ""; const w = oi.closest(".field"); if (w) w.style.display = "none"; });
  }
  cancelBtn.onclick = () => { resetForm(); msg.textContent = ""; msg.className = "msg"; };

  saveBtn.onclick = async () => {
    const row = { ...(def.fixed || {}) };
    for (const f of def.fields) {
      if (f.type === "photo" || f.type === "note" || f.type === "section") continue;   // no stored value
      let v = inputs[f.key].value;
      if (f.allowOther && v === "__other__") v = otherInputs[f.key] ? otherInputs[f.key].value.trim() : "";
      if (v === "") v = null;
      else if (NUMERIC.has(f.key)) v = Number(v);
      row[f.key] = v;
    }
    const otherEmpty = def.fields.find(f => f.allowOther && inputs[f.key] && inputs[f.key].value === "__other__" && (!otherInputs[f.key] || !otherInputs[f.key].value.trim()));
    if (otherEmpty) { msg.textContent = "Type the item for ‘Others’."; msg.className = "msg err"; return; }
    // When a "lock-others" top option is chosen (e.g. NO WASTAGE TODAY), only the
    // structural fields (date/site) stay required — recorded-by becomes optional.
    const lockTopActive = def.fields.some(f => f.topOption && f.lockOnTop && inputs[f.key] && inputs[f.key].value === f.topOption);
    const missing = def.fields.filter(f => (f.req || (f.type === "employee" && !lockTopActive)) && (row[f.key] === null || row[f.key] === undefined || row[f.key] === ""));
    if (missing.length) { msg.textContent = "Fill required (*) fields."; msg.className = "msg err"; return; }
    saveBtn.disabled = true; msg.textContent = editState.id ? "Updating…" : "Saving…"; msg.className = "msg";
    // Upload any photo fields; keep the existing photo when editing without a new file.
    for (const f of def.fields) {
      if (f.type !== "photo") continue;
      const file = inputs[f.key].files && inputs[f.key].files[0];
      if (file) {
        const path = def.table + "/" + Date.now() + "_" + file.name.replace(/[^\w.\-]/g, "_");
        const { error: upErr } = await sb.storage.from(def.photoBucket).upload(path, file);
        if (upErr) { saveBtn.disabled = false; msg.textContent = "Photo upload: " + upErr.message; msg.className = "msg err"; return; }
        row[f.key] = sb.storage.from(def.photoBucket).getPublicUrl(path).data.publicUrl;
      } else {
        row[f.key] = (editState.photos && editState.photos[f.key]) || null;
      }
    }
    const { error } = editState.id
      ? await sb.from(def.table).update(row).eq("id", editState.id)
      : await sb.from(def.table).insert([row]);
    saveBtn.disabled = false;
    if (error) { msg.textContent = error.message; msg.className = "msg err"; return; }
    msg.textContent = editState.id ? "Updated ✓" : "Saved ✓"; msg.className = "msg ok";
    resetForm();
    if (def.isSites) { await loadSites(); }
    loadTable(id, listCard);
  };

  const listCard = el("div", { className: "card" });
  listCard.append(el("h2", { textContent: "Records" }));
  const lbody = el("div", { className: "body" });
  if (!def.isSites) {
    const filters = el("div", { className: "filters" });
    let siteSel = null;
    if (MULTI || IS_ADMIN) {
      siteSel = el("select");
      siteSel.append(el("option", { value: "", textContent: "All sites" }));
      SITES.forEach(s => siteSel.append(el("option", { value: s.id, textContent: `${s.code} · ${s.name}` })));
      filters.append(fieldWrap("Site", siteSel));
    }
    const fromD = el("input", { type: "date" }), toD = el("input", { type: "date" });
    filters.append(
      fieldWrap("From", fromD), fieldWrap("To", toD),
      el("button", { className: "btn ghost", textContent: "Apply", onclick: () => loadTable(id, listCard, { site: siteSel ? siteSel.value : "", from: fromD.value, to: toD.value }) }),
      el("button", { className: "btn dark", textContent: "Export CSV", onclick: () => exportCSV(id) })
    );
    lbody.append(filters);
  }
  lbody.append(el("div", { className: "tablewrap" }));
  listCard.append(lbody); view.append(listCard);

  // Who may edit a saved entry. Default: anyone who can write (not Finance).
  // A log may instead name editRoles to restrict the Edit button by role.
  let allowEdit;
  if (def.editRoles) {
    allowEdit = (IS_ADMIN && def.editRoles.includes("admin")) ||
                (IS_MANAGER && def.editRoles.includes("manager")) ||
                (!IS_ADMIN && !IS_MANAGER && !IS_FINANCE && def.editRoles.includes("site"));
  } else {
    allowEdit = def.editable && !IS_FINANCE;
  }

  if (allowEdit) {
    // On a log with editFields, any non-admin editor may change only those fields.
    const restrictTo = (!IS_ADMIN && def.editFields) ? def.editFields : null;
    const allowedLabels = restrictTo ? def.fields.filter(f => restrictTo.includes(f.key)).map(f => f.label).join(" and ") : "";
    listCard._onEdit = (r) => {
      editState.id = r.id;
      editState.photos = {};
      def.fields.forEach(f => {
        if (f.type === "note" || f.type === "section") return;
        if (f.type === "photo") { editState.photos[f.key] = r[f.key] || null; inputs[f.key].value = ""; }
        else { const v = r[f.key]; inputs[f.key].value = (v === null || v === undefined) ? "" : v; }
        // lock everything except the allowed fields when a manager is restricted
        if (inputs[f.key]) inputs[f.key].disabled = lockedKeys.has(f.key) || (restrictTo && !restrictTo.includes(f.key));
      });
      formHead.textContent = "Edit entry — " + def.label;
      saveBtn.textContent = "Update entry";
      cancelBtn.style.display = "";
      msg.textContent = restrictTo ? ("You can update: " + allowedLabels + ".") : "";
      msg.className = "msg";
      form.scrollIntoView({ behavior: "smooth", block: "start" });
    };
  }

  loadTable(id, listCard);
}

function tableColumns(def) {
  if (def.isSites) return def.columns.map(k => ({ key: k, label: k }));
  const cols = def.fields.filter(f => f.key && f.type !== "note" && f.type !== "section").map(f => ({ key: f.key, label: f.label }));
  (def.extraCols || []).forEach(k => cols.splice(6, 0, { key: k, label: "Within range" }));
  return cols;
}

let LAST_ROWS = [];
async function loadTable(id, card, flt = {}) {
  const def = LOGS[id];
  const tw = card.querySelector(".tablewrap");
  tw.innerHTML = "<div class='empty'>Loading…</div>";
  let q;
  if (def.isSites) q = sb.from("sites").select("*").order("code");
  else {
    q = sb.from(def.table).select("*").order("entry_date", { ascending: false }).order("created_at", { ascending: false }).limit(500);
    if (def.fixed) q = q.eq("category", def.fixed.category);
    if (flt.site) q = q.eq("site_id", flt.site);
    if (flt.from) q = q.gte("entry_date", flt.from);
    if (flt.to) q = q.lte("entry_date", flt.to);
  }
  const { data, error } = await q;
  if (error) { tw.innerHTML = `<div class='empty'>${error.message}</div>`; return; }
  LAST_ROWS = data || [];
  if (!LAST_ROWS.length) { tw.innerHTML = "<div class='empty'>No records yet.</div>"; return; }

  const cols = tableColumns(def);
  const photoKeys = new Set((def.fields || []).filter(f => f.type === "photo").map(f => f.key));
  const canEdit = !!card._onEdit;
  const headCells = cols.map(c => el("th", { textContent: c.label }));
  if (canEdit) headCells.push(el("th", { textContent: "" }));
  const table = el("table");
  table.append(el("thead", {}, el("tr", {}, headCells)));
  const tb = el("tbody");
  LAST_ROWS.forEach(r => {
    const cells = cols.map(c => {
      if (c.key === "within_range")
        return el("td", {}, r.within_range == null ? el("span", {}, "")
          : el("span", { className: "badge " + (r.within_range ? "ok" : "bad"), textContent: r.within_range ? "OK" : "CHECK" }));
      if (c.key === "site_id") return el("td", { textContent: siteName(r.site_id) });
      if (photoKeys.has(c.key))
        return el("td", {}, r[c.key] ? el("a", { href: r[c.key], target: "_blank", textContent: "View" }) : el("span", {}, ""));
      let v = r[c.key]; if (v == null) v = "";
      if ((c.key === "cost" || c.key === "amount") && v !== "") v = "$" + Number(v).toFixed(2);
      return el("td", { textContent: String(v) });
    });
    if (canEdit) {
      const acts = [el("button", { className: "btn ghost", textContent: "Edit", onclick: () => card._onEdit(r) })];
      if (def.isSites && IS_ADMIN) acts.push(el("button", { className: "btn ghost", textContent: "Delete", style: "color:#b91c1c", onclick: async () => {
        if (!confirm("Delete site " + (r.code || r.name || "") + "? This cannot be undone.")) return;
        const { error } = await sb.from("sites").delete().eq("id", r.id);
        if (error) { alert(error.message); return; }
        await loadSites(); loadTable(id, card);
      } }));
      cells.push(el("td", {}, el("div", { style: "display:flex;gap:4px" }, acts)));
    }
    tb.append(el("tr", {}, cells));
  });
  table.append(tb);
  if (def.totals) {
    const tf = el("tr");
    cols.forEach((c, i) => {
      if (i === 0) tf.append(el("td", { textContent: "TOTAL" }));
      else if (def.totals.includes(c.key)) {
        const sum = LAST_ROWS.reduce((a, r) => a + (Number(r[c.key]) || 0), 0);
        tf.append(el("td", { textContent: (c.key === "cost" || c.key === "amount") ? "$" + sum.toFixed(2) : sum.toFixed(2) }));
      } else tf.append(el("td", {}));
    });
    if (canEdit) tf.append(el("td", {}));
    table.append(el("tfoot", {}, tf));
  }
  tw.innerHTML = ""; tw.append(table);
}

function exportCSV(id) {
  if (!LAST_ROWS.length) return;
  const def = LOGS[id];
  const cols = tableColumns(def);
  const head = cols.map(c => c.label);
  const rows = LAST_ROWS.map(r => cols.map(c => {
    if (c.key === "site_id") return siteName(r.site_id);
    if (c.key === "within_range") return r.within_range == null ? "" : (r.within_range ? "OK" : "CHECK");
    return r[c.key] ?? "";
  }));
  const csv = [head, ...rows].map(a => a.map(v => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\r\n");
  const blob = new Blob([csv], { type: "text/csv" });
  const a = el("a", { href: URL.createObjectURL(blob), download: `${id}_${new Date().toISOString().slice(0,10)}.csv` });
  document.body.append(a); a.click(); a.remove();
}

/* ===================== CATALOGUE (admin) ===================== */
async function loadCategories() {
  const { data } = await sb.from("item_categories").select("*").order("name");
  return data || [];
}
async function renderCatalogue(view) {
  view.innerHTML = "";
  if (IS_FINANCE) {
    const only = el("div", { className: "card" });
    only.append(el("h2", { textContent: "Catalogue" }));
    only.append(el("div", { className: "body" }));
    view.append(only);
    renderCatalogueList(only);
    return;
  }
  const cats = await loadCategories();

  // ---- add item ----
  const card = el("div", { className: "card" });
  card.append(el("h2", { textContent: "Add catalogue item" }));
  const b = el("div", { className: "body" });
  const grid = el("div", { className: "formgrid" });
  const catSel = el("select");
  cats.forEach(c => catSel.append(el("option", { value: c.id, textContent: c.name })));
  const nameI = el("input", { type: "text" });
  const codeI = el("input", { type: "text" });
  const supplierI = el("input", { type: "text" });
  const priceI = el("input", { type: "number", step: "0.01", min: "0" });
  const photoI = el("input", { type: "file", accept: "image/*" });
  const descI = el("textarea");
  grid.append(
    fieldWrap("Category", catSel),
    fieldWrap("Item name", nameI),
    fieldWrap("Supplier", supplierI),
    fieldWrap("Merchant code", codeI),
    fieldWrap("Price $", priceI),
    fieldWrap("Photo", photoI),
    fieldWrap("Description", descI)
  );
  b.append(grid);
  const msg = el("span", { className: "msg" });
  const save = el("button", { className: "btn", textContent: "Add item" });
  b.append(el("div", { className: "actions" }, [save, msg]));
  const newCat = el("input", { type: "text", placeholder: "New category name" });
  const addCat = el("button", { className: "btn ghost small", textContent: "Add category" });
  b.append(el("div", { className: "actions" }, [el("span", { className: "sub", textContent: "New category:" }), newCat, addCat]));
  card.append(b); view.append(card);

  // ---- manage categories ----
  const catCard = el("div", { className: "card" });
  catCard.append(el("h2", { textContent: "Categories" }));
  catCard.append(el("div", { className: "body" }));
  view.append(catCard);
  renderCategoryManager(catCard, view);

  // ---- catalogue list ----
  const listCard = el("div", { className: "card" });
  listCard.append(el("h2", { textContent: "Catalogue" }));
  listCard.append(el("div", { className: "body" }));
  view.append(listCard);
  renderCatalogueList(listCard);

  addCat.onclick = async () => {
    const n = newCat.value.trim(); if (!n) return;
    const { error } = await sb.from("item_categories").insert([{ name: n }]);
    if (error) { msg.textContent = error.message; msg.className = "msg err"; return; }
    renderCatalogue(view);
  };
  save.onclick = async () => {
    const name = nameI.value.trim();
    if (!catSel.value || !name) { msg.textContent = "Category and item name are required."; msg.className = "msg err"; return; }
    save.disabled = true; msg.textContent = "Saving…"; msg.className = "msg";
    let photo_url = null;
    const file = photoI.files[0];
    if (file) {
      const path = Date.now() + "_" + file.name.replace(/[^a-zA-Z0-9._-]/g, "");
      const { error: upErr } = await sb.storage.from("item-photos").upload(path, file);
      if (upErr) { save.disabled = false; msg.textContent = "Photo: " + upErr.message; msg.className = "msg err"; return; }
      photo_url = sb.storage.from("item-photos").getPublicUrl(path).data.publicUrl;
    }
    const { error } = await sb.from("catalogue_items").insert([{
      category_id: Number(catSel.value), name, merchant_code: codeI.value || null, supplier: supplierI.value || null,
      description: descI.value || null, price: Number(priceI.value || 0), photo_url
    }]);
    save.disabled = false;
    if (error) { msg.textContent = error.message; msg.className = "msg err"; return; }
    msg.textContent = "Added ✓"; msg.className = "msg ok";
    nameI.value = ""; codeI.value = ""; supplierI.value = ""; priceI.value = ""; descI.value = ""; photoI.value = "";
    renderCatalogueList(listCard);
  };
}

async function renderCategoryManager(card, view) {
  const body = card.querySelector(".body");
  body.innerHTML = "";
  const cats = await loadCategories();
  if (!cats.length) { body.append(el("div", { className: "empty", textContent: "No categories yet — add one above." })); return; }
  cats.forEach(c => {
    const nameI = el("input", { type: "text", value: c.name });
    const cmsg = el("span", { className: "msg" });
    const rename = el("button", { className: "btn ghost small", textContent: "Rename", onclick: async () => {
      const n = nameI.value.trim(); if (!n) return;
      const { error } = await sb.from("item_categories").update({ name: n }).eq("id", c.id);
      if (error) { cmsg.textContent = error.message; cmsg.className = "msg err"; return; }
      renderCatalogue(view);
    }});
    const del = el("button", { className: "btn ghost small", textContent: "Delete", onclick: async () => {
      if (!confirm("Delete category \"" + c.name + "\"? Items in it become uncategorised.")) return;
      const { error } = await sb.from("item_categories").delete().eq("id", c.id);
      if (error) { cmsg.textContent = error.message; cmsg.className = "msg err"; return; }
      renderCatalogue(view);
    }});
    body.append(el("div", { className: "actions" }, [fieldWrap("Category", nameI), rename, del, cmsg]));
  });
}

function itemCard(i, cats, card) {
  const ci = el("div", { className: "item-card" });
  ci.append(i.photo_url
    ? el("img", { src: i.photo_url, alt: i.name, className: "item-thumb" })
    : el("div", { className: "item-thumb noimg", textContent: "No photo" }));
  ci.append(el("div", { className: "item-name", textContent: i.name }));
  if (i.supplier) ci.append(el("div", { className: "item-code", textContent: "Supplier: " + i.supplier }));
  if (i.merchant_code) ci.append(el("div", { className: "item-code", textContent: "Code: " + i.merchant_code }));
  if (i.description) ci.append(el("div", { className: "item-desc", textContent: i.description }));
  ci.append(el("div", { className: "item-price", textContent: "$" + Number(i.price).toFixed(2) }));
  if (!IS_FINANCE) ci.append(el("div", { className: "actions" }, [
    el("button", { className: "btn ghost small", textContent: "Edit", onclick: () => ci.replaceWith(itemEditCard(i, cats, card)) }),
    el("button", { className: "btn ghost small", textContent: "Delete", onclick: async () => {
      if (!confirm("Delete " + i.name + "?")) return;
      await sb.from("catalogue_items").delete().eq("id", i.id);
      renderCatalogueList(card);
    }})
  ]));
  return ci;
}

function itemEditCard(i, cats, card) {
  const ci = el("div", { className: "item-card" });
  const catSel = el("select");
  cats.forEach(c => { const o = el("option", { value: c.id, textContent: c.name }); if (c.id === i.category_id) o.selected = true; catSel.append(o); });
  const nameI = el("input", { type: "text", value: i.name });
  const codeI = el("input", { type: "text", value: i.merchant_code || "" });
  const supplierI = el("input", { type: "text", value: i.supplier || "" });
  const priceI = el("input", { type: "number", step: "0.01", min: "0", value: i.price != null ? String(i.price) : "" });
  const photoI = el("input", { type: "file", accept: "image/*" });
  const descI = el("textarea"); descI.value = i.description || "";
  ci.append(
    fieldWrap("Category", catSel),
    fieldWrap("Item name", nameI),
    fieldWrap("Supplier", supplierI),
    fieldWrap("Merchant code", codeI),
    fieldWrap("Price $", priceI),
    fieldWrap("Replace photo", photoI),
    fieldWrap("Description", descI)
  );
  const msg = el("span", { className: "msg" });
  const save = el("button", { className: "btn small", textContent: "Save", onclick: async () => {
    const name = nameI.value.trim();
    if (!name) { msg.textContent = "Name required."; msg.className = "msg err"; return; }
    save.disabled = true; msg.textContent = "Saving…"; msg.className = "msg";
    const patch = { category_id: Number(catSel.value), name, merchant_code: codeI.value || null, supplier: supplierI.value || null, description: descI.value || null, price: Number(priceI.value || 0) };
    const file = photoI.files[0];
    if (file) {
      const path = Date.now() + "_" + file.name.replace(/[^a-zA-Z0-9._-]/g, "");
      const { error: upErr } = await sb.storage.from("item-photos").upload(path, file);
      if (upErr) { save.disabled = false; msg.textContent = "Photo: " + upErr.message; msg.className = "msg err"; return; }
      patch.photo_url = sb.storage.from("item-photos").getPublicUrl(path).data.publicUrl;
    }
    const { error } = await sb.from("catalogue_items").update(patch).eq("id", i.id);
    save.disabled = false;
    if (error) { msg.textContent = error.message; msg.className = "msg err"; return; }
    renderCatalogueList(card);
  }});
  const cancel = el("button", { className: "btn ghost small", textContent: "Cancel", onclick: () => renderCatalogueList(card) });
  ci.append(el("div", { className: "actions" }, [save, cancel, msg]));
  return ci;
}

async function renderCatalogueList(card) {
  const body = card.querySelector(".body");
  body.innerHTML = "<div class='empty'>Loading…</div>";
  const [{ data: cats }, { data: items }] = await Promise.all([
    sb.from("item_categories").select("*").order("name"),
    sb.from("catalogue_items").select("*").order("name")
  ]);
  if (!items || !items.length) { body.innerHTML = "<div class='empty'>No items yet.</div>"; return; }
  body.innerHTML = "";
  (cats || []).forEach(c => {
    const group = items.filter(i => i.category_id === c.id);
    if (!group.length) return;
    body.append(el("div", { className: "cat-group", textContent: c.name }));
    const grid = el("div", { className: "cat-grid" });
    group.forEach(i => grid.append(itemCard(i, cats, card)));
    body.append(grid);
  });
  const uncategorised = items.filter(i => !(cats || []).some(c => c.id === i.category_id));
  if (uncategorised.length) {
    body.append(el("div", { className: "cat-group", textContent: "(Uncategorised)" }));
    const grid = el("div", { className: "cat-grid" });
    uncategorised.forEach(i => grid.append(itemCard(i, cats, card)));
    body.append(grid);
  }
}

/* ===================== ORDER (site + admin) ===================== */
async function renderOrder(view) {
  view.innerHTML = "";
  if (IS_FINANCE) { renderOrderHistory(view); return; }  // finance: view-only
  const card = el("div", { className: "card" });
  card.append(el("h2", { textContent: "New order" }));
  const b = el("div", { className: "body" });

  let orderSite = (!IS_ADMIN && MY_SITE) ? MY_SITE.id : null;
  if (IS_ADMIN) {
    const siteSel = el("select");
    siteSel.append(el("option", { value: "", textContent: "— choose site —" }));
    SITES.forEach(s => siteSel.append(el("option", { value: s.id, textContent: `${s.code} · ${s.name}` })));
    siteSel.onchange = () => { orderSite = siteSel.value ? Number(siteSel.value) : null; };
    b.append(fieldWrap("Ordering for site", siteSel));
  } else {
    b.append(el("div", { className: "sub", textContent: "Ordering for: " + (MY_SITE ? MY_SITE.name : "") }));
  }

  const searchInput = el("input", { type: "search", placeholder: "Search items by name or code…", style: "width:100%;padding:10px;margin-bottom:10px;box-sizing:border-box" });
  b.append(searchInput);
  const listWrap = el("div"); b.append(listWrap);
  const totalBar = el("div", { className: "order-total" });
  const totalTxt = el("span", { textContent: "Order total: $0.00" });
  const submit = el("button", { className: "btn", textContent: "Submit order" });
  const omsg = el("span", { className: "msg" });
  totalBar.append(totalTxt, submit, omsg);
  b.append(totalBar);
  card.append(b); view.append(card);

  const [{ data: cats }, { data: items }] = await Promise.all([
    sb.from("item_categories").select("*").order("name"),
    sb.from("catalogue_items").select("*").eq("active", true).order("name")
  ]);
  const qty = {};
  function recompute() {
    let t = 0;
    (items || []).forEach(i => { t += (qty[i.id] || 0) * Number(i.price); });
    totalTxt.textContent = "Order total: $" + t.toFixed(2);
  }
  function matches(i, term) {
    if (!term) return true;
    return (i.name && i.name.toLowerCase().includes(term)) ||
           (i.merchant_code && String(i.merchant_code).toLowerCase().includes(term)) ||
           (i.description && i.description.toLowerCase().includes(term));
  }
  function buildCard(i) {
    const ci = el("div", { className: "item-card" });
    ci.append(i.photo_url
      ? el("img", { src: i.photo_url, alt: i.name, className: "item-thumb" })
      : el("div", { className: "item-thumb noimg", textContent: "No photo" }));
    ci.append(el("div", { className: "item-name", textContent: i.name }));
    if (i.merchant_code) ci.append(el("div", { className: "item-code", textContent: "Code: " + i.merchant_code }));
    if (i.description) ci.append(el("div", { className: "item-desc", textContent: i.description }));
    ci.append(el("div", { className: "item-price", textContent: "$" + Number(i.price).toFixed(2) }));
    const q = el("input", { type: "number", min: "0", step: "1", value: String(qty[i.id] || 0), className: "qty" });
    q.oninput = () => { qty[i.id] = Number(q.value) || 0; recompute(); };
    ci.append(fieldWrap("Qty", q));
    return ci;
  }
  function drawList(term) {
    listWrap.innerHTML = "";
    if (!items || !items.length) { listWrap.innerHTML = "<div class='empty'>No items in the catalogue yet.</div>"; return; }
    let shown = 0;
    const section = (title, list) => {
      const g = list.filter(i => matches(i, term));
      if (!g.length) return;
      listWrap.append(el("div", { className: "cat-group", textContent: title }));
      const grid = el("div", { className: "cat-grid" });
      g.forEach(i => { grid.append(buildCard(i)); shown++; });
      listWrap.append(grid);
    };
    (cats || []).forEach(c => section(c.name, items.filter(i => i.category_id === c.id)));
    section("(Uncategorised)", items.filter(i => !(cats || []).some(c => c.id === i.category_id)));
    if (!shown) listWrap.innerHTML = "<div class='empty'>No items match “" + term + "”.</div>";
  }
  searchInput.oninput = () => drawList(searchInput.value.trim().toLowerCase());
  drawList("");

  submit.onclick = async () => {
    if (!orderSite) { omsg.textContent = "Choose a site first."; omsg.className = "msg err"; return; }
    const lines = (items || []).filter(i => (qty[i.id] || 0) > 0);
    if (!lines.length) { omsg.textContent = "Add a quantity to at least one item."; omsg.className = "msg err"; return; }
    submit.disabled = true; omsg.textContent = "Submitting…"; omsg.className = "msg";
    const { data: ord, error } = await sb.from("orders").insert([{ site_id: orderSite }]).select().single();
    if (error) { submit.disabled = false; omsg.textContent = error.message; omsg.className = "msg err"; return; }
    const catName = id => (cats || []).find(c => c.id === id) ? (cats.find(c => c.id === id).name) : null;
    const payload = lines.map(i => ({ order_id: ord.id, item_id: i.id, item_name: i.name, merchant_code: i.merchant_code || null, supplier: i.supplier || null, category: catName(i.category_id), unit_price: Number(i.price), quantity: qty[i.id] }));
    const { error: lerr } = await sb.from("order_lines").insert(payload);
    submit.disabled = false;
    if (lerr) { omsg.textContent = lerr.message; omsg.className = "msg err"; return; }
    omsg.textContent = "Order submitted ✓"; omsg.className = "msg ok";
    renderOrder(view);
  };

  renderOrderHistory(view);
}

async function renderOrderHistory(view) {
  const card = el("div", { className: "card" });
  card.append(el("h2", { textContent: "Order history" }));
  const b = el("div", { className: "body" });
  const filters = el("div", { className: "filters" });
  let siteSel = null;
  if (IS_ADMIN || IS_FINANCE || IS_VIEWER) {
    siteSel = el("select");
    siteSel.append(el("option", { value: "", textContent: "All sites" }));
    SITES.forEach(s => siteSel.append(el("option", { value: s.id, textContent: `${s.code} · ${s.name}` })));
    filters.append(fieldWrap("Site", siteSel));
  }
  filters.append(el("button", { className: "btn ghost", textContent: "Apply", onclick: () => load() }));
  filters.append(el("button", { className: "btn dark", textContent: "Export CSV", onclick: () => ordersCSV() }));
  b.append(filters);
  const wrap = el("div"); b.append(wrap);
  card.append(b); view.append(card);
  let lastOrders = [];

  // Group an order's lines by category (e.g. "Hospitality Items - Lumas"),
  // categories A→Z, items A→Z within each.
  function groupByVendor(lines) {
    const map = {};
    (lines || []).forEach(l => { const v = l.category || l.supplier || "(Uncategorised)"; (map[v] = map[v] || []).push(l); });
    return Object.keys(map).sort((a, b) => a.localeCompare(b))
      .map(v => ({ vendor: v, items: map[v].sort((x, y) => String(x.item_name || "").localeCompare(String(y.item_name || ""))) }));
  }

  function ordersCSV() {
    if (!lastOrders.length) return;
    const head = ["Order ID","Date","Site","Status","Delivered","Category","Merchant code","Item","Qty","Unit price","Line total"];
    const rows = [];
    lastOrders.forEach(o => {
      const d = new Date(o.created_at).toLocaleString();
      groupByVendor(o.order_lines).forEach(g => g.items.forEach(l => rows.push([
        o.id, d, siteName(o.site_id), o.status || "Submitted", o.delivered ? "Yes" : "No", g.vendor, l.merchant_code || "", l.item_name,
        l.quantity, Number(l.unit_price).toFixed(2), (Number(l.unit_price) * Number(l.quantity)).toFixed(2)
      ])));
    });
    const csv = [head, ...rows].map(a => a.map(v => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\r\n");
    const tag = (siteSel && siteSel.value) ? "_" + siteName(Number(siteSel.value)).split(" ")[0] : "_all-sites";
    const a = el("a", { href: URL.createObjectURL(new Blob([csv], { type: "text/csv" })), download: "orders" + tag + "_" + new Date().toISOString().slice(0,10) + ".csv" });
    document.body.append(a); a.click(); a.remove();
  }

  async function load() {
    wrap.innerHTML = "<div class='empty'>Loading…</div>";
    let q = sb.from("orders").select("*, order_lines(id,quantity,unit_price,item_name,merchant_code,supplier,category)").order("created_at", { ascending: false }).limit(200);
    if (siteSel && siteSel.value) q = q.eq("site_id", siteSel.value);
    const { data, error } = await q;
    if (error) { wrap.innerHTML = `<div class='empty'>${error.message}</div>`; return; }
    if (!data || !data.length) { lastOrders = []; wrap.innerHTML = "<div class='empty'>No orders yet.</div>"; return; }
    lastOrders = data;
    wrap.innerHTML = "";
    data.forEach(o => {
      const total = (o.order_lines || []).reduce((a, l) => a + Number(l.unit_price) * Number(l.quantity), 0);
      const det = el("details", { className: "order-row" });
      const d = new Date(o.created_at);
      const sum = el("summary");
      sum.append(el("span", { textContent: d.toLocaleDateString() + " " + d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) }));
      if (IS_ADMIN) sum.append(el("span", { className: "ord-site", textContent: siteName(o.site_id) }));
      sum.append(el("span", { className: "badge " + statusClass(o.status), textContent: o.status || "Submitted" }));
      if (o.delivered) sum.append(el("span", { className: "badge ok", textContent: "Delivered" }));
      sum.append(el("span", { className: "ord-total", textContent: "$" + total.toFixed(2) }));
      det.append(sum);

      const tbl = el("table");
      tbl.append(el("thead", {}, el("tr", {}, [el("th", { textContent: "Ordered" }), el("th", { textContent: "Item" }), el("th", { textContent: "Code" }), el("th", { textContent: "Qty" }), el("th", { textContent: "Unit $" }), el("th", { textContent: "Line $" })])));
      const tb = el("tbody");
      const orderedDate = new Date(o.created_at).toLocaleDateString();
      const qInputs = {};
      groupByVendor(o.order_lines).forEach(g => {
        const sub = g.items.reduce((a, l) => a + Number(l.unit_price) * Number(l.quantity), 0);
        tb.append(el("tr", {}, [el("td", { colSpan: 6, style: "background:#f4f4f4;font-weight:700;color:#141414", textContent: g.vendor + "  —  $" + sub.toFixed(2) })]));
        g.items.forEach(l => {
          let qtyCell;
          if (IS_ADMIN) {
            const qi = el("input", { type: "number", min: "0", step: "1", value: String(l.quantity), className: "qty" });
            qInputs[l.id] = qi; qtyCell = el("td", {}, qi);
          } else {
            qtyCell = el("td", { textContent: String(l.quantity) });
          }
          tb.append(el("tr", {}, [
            el("td", { textContent: orderedDate }),
            el("td", { textContent: l.item_name }),
            el("td", { textContent: l.merchant_code || "" }),
            qtyCell,
            el("td", { textContent: "$" + Number(l.unit_price).toFixed(2) }),
            el("td", { textContent: "$" + (Number(l.unit_price) * Number(l.quantity)).toFixed(2) })
          ]));
        });
      });
      tbl.append(tb); det.append(tbl);

      if (IS_ADMIN) {
        const statusSel = el("select");
        ["Submitted","Accepted","Rejected","Purchased"].forEach(s => {
          const op = el("option", { value: s, textContent: s });
          if (s === (o.status || "Submitted")) op.selected = true;
          statusSel.append(op);
        });
        const amsg = el("span", { className: "msg" });
        const saveBtn = el("button", { className: "btn small", textContent: "Save changes", onclick: async () => {
          saveBtn.disabled = true; amsg.textContent = "Saving…"; amsg.className = "msg";
          for (const l of (o.order_lines || [])) {
            const nv = Number(qInputs[l.id].value) || 0;
            if (nv !== Number(l.quantity)) {
              if (nv <= 0) await sb.from("order_lines").delete().eq("id", l.id);
              else await sb.from("order_lines").update({ quantity: nv }).eq("id", l.id);
            }
          }
          const { error } = await sb.from("orders").update({ status: statusSel.value }).eq("id", o.id);
          saveBtn.disabled = false;
          if (error) { amsg.textContent = error.message; amsg.className = "msg err"; return; }
          load();
        }});
        det.append(el("div", { className: "actions" }, [fieldWrap("Status", statusSel), saveBtn, amsg]));
      } else {
        const dmsg = el("span", { className: "msg" });
        const dbtn = el("button", { className: "btn small", textContent: o.delivered ? "Mark NOT delivered" : "Mark delivered" });
        dbtn.onclick = async () => {
          dbtn.disabled = true; dmsg.textContent = "Saving…"; dmsg.className = "msg";
          const { error } = await sb.rpc("mark_delivered", { p_order_id: o.id, p_delivered: !o.delivered });
          dbtn.disabled = false;
          if (error) { dmsg.textContent = error.message; dmsg.className = "msg err"; return; }
          load();
        };
        det.append(el("div", { className: "actions" }, [dbtn, dmsg]));
      }
      wrap.append(det);
    });
  }
  load();
}



/* ===================== LEAVE REQUESTS ===================== */
// ---- Downloadable leave-form templates. Paste YOUR links here ----
// Each url can be an external link (Google Drive, Dropbox, your website) or a
// file you add to the repo (e.g. "templates/flappys-leave-form.pdf").
const LEAVE_TEMPLATES = [
  { label: "Company 1 — Flappy's Fried Chicken", url: "REPLACE_WITH_LINK" },
  { label: "Company 2 — Burger Point",           url: "REPLACE_WITH_LINK" },
  { label: "Company 3 — Sir Manong",             url: "REPLACE_WITH_LINK" },
  { label: "Company 4 — Masa",                   url: "REPLACE_WITH_LINK" }
];

async function renderLeave(view) {
  view.innerHTML = "";
  try { const { data } = await sb.rpc("all_sites"); ALL_SITES = data || []; } catch (e) { ALL_SITES = SITES.slice(); }
  if (!IS_FINANCE) {
  const card = el("div", { className: "card" });
  card.append(el("h2", { textContent: "Apply for leave" }));
  const b = el("div", { className: "body" });

  // intro
  const intro = el("div", { style: "background:var(--input-bg);border:1px solid #e4dfc4;border-radius:10px;padding:16px 20px;margin-bottom:14px" });
  intro.append(el("p", { style: "margin:0 0 8px;font-size:14px;line-height:1.5;color:#333", textContent: "This portal is used to submit and manage employee leave applications. Team members are required to download the company's Leave Form below, complete all required information, sign the form, and submit their leave request through this portal together with the completed form." }));
  intro.append(el("p", { style: "margin:0 0 8px;font-size:14px;line-height:1.5;color:#333", textContent: "For Sick Leave or Carer's Leave, team members are also required to upload the relevant medical certificate or supporting documentation, where applicable, together with their leave application." }));
  intro.append(el("p", { style: "margin:0 0 8px;font-size:14px;line-height:1.5;color:#333", textContent: "All leave applications will be reviewed by the relevant Manager and Head Office. Once submitted, team members can view the status of their application, including whether it is Pending, Approved, or Declined, along with any applicable comments or reasons provided as part of the decision." }));
  intro.append(el("p", { style: "margin:0;font-size:14px;line-height:1.5;color:#333", textContent: "All submitted leave applications are treated as confidential and can only be accessed by authorised Managers and Head Office personnel." }));
  b.append(intro);

  // template downloads
  const tpl = el("div", { style: "margin-bottom:16px" });
  tpl.append(el("div", { className: "sub", style: "margin-bottom:6px", textContent: "Download your company's leave form:" }));
  const tplRow = el("div", { style: "display:flex;flex-wrap:wrap;gap:10px" });
  const liveTpl = LEAVE_TEMPLATES.filter(t => t.url && t.url !== "REPLACE_WITH_LINK");
  if (liveTpl.length) {
    liveTpl.forEach(t => tplRow.append(el("a", { className: "btn ghost small", href: t.url, target: "_blank", textContent: t.label })));
  } else {
    tplRow.append(el("span", { className: "sub", textContent: "(Form links not set yet — add them in app.js → LEAVE_TEMPLATES.)" }));
  }
  tpl.append(tplRow);
  b.append(tpl);

  // form
  const grid = el("div", { className: "formgrid" });
  let orderSite = MY_SITE ? MY_SITE.id : null;
  const siteSel = el("select");
  siteSel.append(el("option", { value: "", textContent: "— choose site —" }));
  ALL_SITES.forEach(s => siteSel.append(el("option", { value: s.id, textContent: `${s.code} · ${s.name}` })));
  if (orderSite) siteSel.value = orderSite;
  siteSel.onchange = () => { orderSite = siteSel.value ? Number(siteSel.value) : null; };
  grid.append(fieldWrap("Site (you can apply for any site)", siteSel));
  const nameI = el("select");
  nameI.append(el("option", { value: "", textContent: "— your name —" }));
  Array.from(new Set(EMPLOYEES.map(e => e.name))).sort((x, y) => x.localeCompare(y)).forEach(n => nameI.append(el("option", { value: n, textContent: n })));
  const typeI = el("select");
  ["Annual leave","Personal / carer's leave","Sick leave","Unpaid leave","Other"].forEach(o => typeI.append(el("option", { value: o, textContent: o })));
  const fromI = el("input", { type: "date" });
  const toI = el("input", { type: "date" });
  const reasonI = el("textarea");
  const formI = el("input", { type: "file", accept: "application/pdf,image/*", multiple: true });
  grid.append(
    fieldWrap("Your name", nameI),
    fieldWrap("Leave type", typeI),
    fieldWrap("From", fromI),
    fieldWrap("To", toI),
    fieldWrap("Reason / notes", reasonI),
    fieldWrap("Attachments — signed leave form + medical certificate / supporting docs (you can select more than one)", formI)
  );
  b.append(grid);
  const msg = el("span", { className: "msg" });
  const save = el("button", { className: "btn", textContent: "Submit request" });
  b.append(el("div", { className: "actions" }, [save, msg]));
  card.append(b); view.append(card);

  save.onclick = async () => {
    if (!orderSite) { msg.textContent = "Choose a site first."; msg.className = "msg err"; return; }
    if (!nameI.value.trim() || !fromI.value || !toI.value) { msg.textContent = "Name, From and To dates are required."; msg.className = "msg err"; return; }
    if (toI.value < fromI.value) { msg.textContent = "The 'To' date can't be before the 'From' date."; msg.className = "msg err"; return; }
    save.disabled = true; msg.textContent = "Submitting…"; msg.className = "msg";
    const attachments = [];
    const files = Array.from(formI.files || []);
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      const path = orderSite + "/" + Date.now() + "_" + i + "_" + f.name.replace(/[^a-zA-Z0-9._-]/g, "");
      const { error: upErr } = await sb.storage.from("leave-forms").upload(path, f);
      if (upErr) { save.disabled = false; msg.textContent = "Attachment upload: " + upErr.message; msg.className = "msg err"; return; }
      attachments.push({ path, name: f.name });
    }
    const { error } = await sb.from("leave_requests").insert([{
      site_id: orderSite, staff_name: nameI.value.trim(), leave_type: typeI.value,
      date_from: fromI.value, date_to: toI.value, reason: reasonI.value || null,
      form_path: attachments.length ? attachments[0].path : null, attachments
    }]);
    save.disabled = false;
    if (error) { msg.textContent = error.message; msg.className = "msg err"; return; }
    msg.textContent = "Submitted ✓"; msg.className = "msg ok";
    nameI.value = ""; fromI.value = ""; toI.value = ""; reasonI.value = ""; formI.value = "";
    loadLeaveList(listCard);
  };

  if (!canManageLeave()) {
    b.append(el("div", { className: "sub", style: "margin-top:12px", textContent: "Your request goes to your manager and head office for review. Submitted leave is private — only managers and head office can see it." }));
    return;
  }
  } // end submit card

  const listCard = el("div", { className: "card" });
  listCard.append(el("h2", { textContent: "Leave requests" }));
  const lb = el("div", { className: "body" });
  const filters = el("div", { className: "filters" });
  let fStatus = el("select");
  ["", "Pending", "Approved", "Declined"].forEach(o => fStatus.append(el("option", { value: o, textContent: o || "All statuses" })));
  const fSite = el("select");
  fSite.append(el("option", { value: "", textContent: "All sites" }));
  SITES.forEach(s => fSite.append(el("option", { value: s.id, textContent: `${s.code} · ${s.name}` })));
  filters.append(fieldWrap("Site", fSite));
  filters.append(fieldWrap("Status", fStatus),
    el("button", { className: "btn ghost", textContent: "Apply", onclick: () => loadLeaveList(listCard, { site: fSite.value, status: fStatus.value }) }),
    el("button", { className: "btn dark", textContent: "Export CSV", onclick: () => leaveCSV() }));
  lb.append(filters);
  lb.append(el("div", { className: "tablewrap" }));
  listCard.append(lb); view.append(listCard);
  loadLeaveList(listCard);
}

async function viewLeaveForm(path) {
  const { data, error } = await sb.storage.from("leave-forms").createSignedUrl(path, 120);
  if (error || !data) { alert("Couldn't open the form: " + (error ? error.message : "unknown error")); return; }
  window.open(data.signedUrl, "_blank");
}

function leaveFilesCell(r) {
  let files = Array.isArray(r.attachments) ? r.attachments.slice() : [];
  if (!files.length && r.form_path) files = [{ path: r.form_path, name: "Attachment" }];
  if (!files.length) return el("span", { textContent: "—" });
  const box = el("div", { style: "display:flex;flex-direction:column;gap:3px" });
  files.forEach((f, i) => box.append(el("button", { className: "btn ghost small", textContent: "Download " + (f.name || ("file " + (i+1))), onclick: () => viewLeaveForm(f.path) })));
  return box;
}

let LEAVE_ROWS = [];
async function loadLeaveList(card, flt = {}) {
  const tw = card.querySelector(".tablewrap");
  tw.innerHTML = "<div class='empty'>Loading…</div>";
  let q = sb.from("leave_requests").select("*").order("created_at", { ascending: false }).limit(500);
  if (flt.site) q = q.eq("site_id", flt.site);
  if (flt.status) q = q.eq("status", flt.status);
  const { data, error } = await q;
  if (error) { tw.innerHTML = `<div class='empty'>${error.message}</div>`; return; }
  LEAVE_ROWS = data || [];
  if (!LEAVE_ROWS.length) { tw.innerHTML = "<div class='empty'>No leave requests yet.</div>"; return; }
  const table = el("table");
  const head = ["Submitted","Name","Site","Type","From","To","Form","Status","Reason for decision","Action"];
  table.append(el("thead", {}, el("tr", {}, head.map(h => el("th", { textContent: h })))));
  const tb = el("tbody");
  LEAVE_ROWS.forEach(r => {
    const sc = r.status === "Approved" ? "ok" : r.status === "Declined" ? "bad" : "pending";
    const cells = [
      el("td", { textContent: r.created_at ? new Date(r.created_at).toLocaleDateString() : "" }),
      el("td", { textContent: r.staff_name || "" })
    ];
    cells.push(el("td", { textContent: allSiteName(r.site_id) }));
    cells.push(
      el("td", { textContent: r.leave_type || "" }),
      el("td", { textContent: r.date_from || "" }),
      el("td", { textContent: r.date_to || "" }),
      el("td", {}, leaveFilesCell(r)),
      el("td", {}, el("span", { className: "badge " + sc, textContent: r.status || "Pending" })),
      el("td", { textContent: r.admin_note || "" })
    );
    if (canDecideLeave(r.site_id)) {
      const note = el("input", { type: "text", placeholder: "Reason (shown to staff)", style: "min-width:150px" });
      note.value = r.admin_note || "";
      async function setStatus(st) {
        await sb.from("leave_requests").update({ status: st, admin_note: note.value || null }).eq("id", r.id);
        loadLeaveList(card, flt);
      }
      const wrap = el("div", { style: "display:flex;gap:6px;flex-wrap:wrap;align-items:center" }, [
        note,
        el("button", { className: "btn ghost small", textContent: "Approve", onclick: () => setStatus("Approved") }),
        el("button", { className: "btn ghost small", textContent: "Decline", onclick: () => setStatus("Declined") }),
        el("button", { className: "btn ghost small", textContent: "Pending", onclick: () => setStatus("Pending") }),
        el("button", { className: "btn ghost small", textContent: "Delete", onclick: async () => {
          if (!confirm("Delete this leave request?")) return;
          await sb.from("leave_requests").delete().eq("id", r.id);
          loadLeaveList(card, flt);
        }})
      ]);
      cells.push(el("td", {}, wrap));
    } else {
      cells.push(el("td", {}, el("span", { className: "sub", textContent: "View only" })));
    }
    tb.append(el("tr", {}, cells));
  });
  table.append(tb);
  tw.innerHTML = ""; tw.append(table);
}

function leaveCSV() {
  if (!LEAVE_ROWS.length) return;
  const head = ["Submitted","Name","Site","Type","From","To","Status","Reason for decision","Attachments"];
  const rows = LEAVE_ROWS.map(r => [
    r.created_at ? new Date(r.created_at).toLocaleString() : "", r.staff_name || "", allSiteName(r.site_id),
    r.leave_type || "", r.date_from || "", r.date_to || "", r.status || "Pending", r.admin_note || "",
    (Array.isArray(r.attachments) ? r.attachments.length : (r.form_path ? 1 : 0))
  ]);
  const csv = [head, ...rows].map(a => a.map(v => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\r\n");
  const a = el("a", { href: URL.createObjectURL(new Blob([csv], { type: "text/csv" })), download: "leave_" + new Date().toISOString().slice(0,10) + ".csv" });
  document.body.append(a); a.click(); a.remove();
}

/* ===================== PEST CONTROL ===================== */
function monthSelect(includeAll) {
  const sel = el("select");
  if (includeAll) sel.append(el("option", { value: "", textContent: "All months" }));
  const names = ["January","February","March","April","May","June","July","August","September","October","November","December"];
  const now = new Date();
  for (let i = 0; i < 24; i++) {
    const y = now.getFullYear(), m = now.getMonth() - i;
    const d = new Date(y, m, 1);
    const val = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
    sel.append(el("option", { value: val, textContent: names[d.getMonth()] + " " + d.getFullYear() }));
  }
  return sel;
}
async function renderPestcon(view) {
  view.innerHTML = "";
  try { const { data } = await sb.rpc("all_sites"); ALL_SITES = data || []; } catch (e) { ALL_SITES = SITES.slice(); }

  const intro = el("div", { className: "card" });
  const ib = el("div", { className: "body" });
  ib.append(el("p", { style: "margin:0 0 6px;font-size:14px;line-height:1.5;color:#333", textContent: "This portal provides access to the monthly Pest Control reports for each restaurant site." }));
  ib.append(el("p", { style: "margin:0;font-size:14px;line-height:1.5;color:#333", textContent: "Please select the relevant site below and download the Pest Control report for the month you require." }));
  intro.append(ib); view.append(intro);

  // admin upload
  if (IS_ADMIN) {
    const card = el("div", { className: "card" });
    card.append(el("h2", { textContent: "Upload pest-control report" }));
    const b = el("div", { className: "body" });
    const grid = el("div", { className: "formgrid" });
    const siteSel = el("select");
    siteSel.append(el("option", { value: "", textContent: "— site —" }));
    ALL_SITES.forEach(s => siteSel.append(el("option", { value: s.id, textContent: `${s.code} · ${s.name}` })));
    const monthI = monthSelect(false);
    const titleI = el("input", { type: "text" });
    const fileI = el("input", { type: "file", accept: "application/pdf,image/*", multiple: true });
    grid.append(fieldWrap("Site", siteSel), fieldWrap("Month", monthI), fieldWrap("Title / provider", titleI), fieldWrap("File(s)", fileI));
    b.append(grid);
    const msg = el("span", { className: "msg" });
    const save = el("button", { className: "btn", textContent: "Upload" });
    b.append(el("div", { className: "actions" }, [save, msg]));
    card.append(b); view.append(card);

    save.onclick = async () => {
      const site_id = Number(siteSel.value);
      const files = Array.from(fileI.files || []);
      if (!site_id || !files.length) { msg.textContent = "Choose a site and at least one file."; msg.className = "msg err"; return; }
      save.disabled = true; msg.textContent = "Uploading…"; msg.className = "msg";
      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        const path = site_id + "/" + Date.now() + "_" + i + "_" + f.name.replace(/[^a-zA-Z0-9._-]/g, "");
        const { error: upErr } = await sb.storage.from("pestcon").upload(path, f);
        if (upErr) { save.disabled = false; msg.textContent = "Upload: " + upErr.message; msg.className = "msg err"; return; }
        const { error } = await sb.from("pestcon").insert([{ site_id, period_month: monthI.value + "-01", title: titleI.value || null, file_path: path }]);
        if (error) { save.disabled = false; msg.textContent = error.message; msg.className = "msg err"; return; }
      }
      save.disabled = false; msg.textContent = "Uploaded ✓"; msg.className = "msg ok";
      titleI.value = ""; fileI.value = "";
      loadPestconList(listCard, { site: siteSel.value });
    };
  }

  // list / download
  const listCard = el("div", { className: "card" });
  listCard.append(el("h2", { textContent: "Pest-control reports" }));
  const lb = el("div", { className: "body" });
  const filters = el("div", { className: "filters" });
  const fSite = el("select");
  fSite.append(el("option", { value: "", textContent: "All sites" }));
  ALL_SITES.forEach(s => fSite.append(el("option", { value: s.id, textContent: `${s.code} · ${s.name}` })));
  const fMonth = monthSelect(true);
  filters.append(fieldWrap("Site", fSite), fieldWrap("Month", fMonth),
    el("button", { className: "btn ghost", textContent: "View", onclick: () => loadPestconList(listCard, { site: fSite.value, month: fMonth.value }) }));
  lb.append(filters);
  lb.append(el("div", { className: "tablewrap" }));
  listCard.append(lb); view.append(listCard);
  loadPestconList(listCard);
}

async function loadPestconList(card, flt = {}) {
  const tw = card.querySelector(".tablewrap");
  tw.innerHTML = "<div class='empty'>Loading…</div>";
  let q = sb.from("pestcon").select("*").order("period_month", { ascending: false }).order("created_at", { ascending: false }).limit(500);
  if (flt.site) q = q.eq("site_id", flt.site);
  if (flt.month) q = q.eq("period_month", flt.month + "-01");
  const { data, error } = await q;
  if (error) { tw.innerHTML = `<div class='empty'>${error.message}</div>`; return; }
  const rows = data || [];
  if (!rows.length) { tw.innerHTML = "<div class='empty'>No pest-control reports yet.</div>"; return; }
  const table = el("table");
  const head = ["Month","Site","Title / provider","Report"].concat(IS_ADMIN ? ["Action"] : []);
  table.append(el("thead", {}, el("tr", {}, head.map(h => el("th", { textContent: h })))));
  const tb = el("tbody");
  rows.forEach(r => {
    const url = sb.storage.from("pestcon").getPublicUrl(r.file_path).data.publicUrl;
    const cells = [
      el("td", { textContent: r.period_month ? r.period_month.slice(0,7) : "" }),
      el("td", { textContent: allSiteName(r.site_id) }),
      el("td", { textContent: r.title || "" }),
      el("td", {}, el("a", { className: "btn ghost small", href: url, target: "_blank", textContent: "Download" }))
    ];
    if (IS_ADMIN) {
      cells.push(el("td", {}, el("button", { className: "btn ghost small", textContent: "Delete", onclick: async () => {
        if (!confirm("Delete this report?")) return;
        await sb.storage.from("pestcon").remove([r.file_path]);
        await sb.from("pestcon").delete().eq("id", r.id);
        loadPestconList(card, flt);
      }})));
    }
    tb.append(el("tr", {}, cells));
  });
  table.append(tb);
  tw.innerHTML = ""; tw.append(table);
}

/* ===================== EMPLOYEES (name roster) ===================== */
async function loadEmployees() {
  const { data } = await sb.from("employees").select("*").eq("active", true).order("name");
  EMPLOYEES = data || [];
}

// Replace the shared food-items list with the editable Supabase table, if present.
// Feeds the Risky / Freeze / Food Wastage / Leverage dropdowns. Falls back to the
// built-in defaults if the table is missing or empty.
async function loadFoodItems() {
  try {
    const { data } = await sb.from("food_items").select("name").eq("active", true).order("name");
    if (data && data.length) {
      const names = Array.from(new Set(data.map(r => r.name).filter(Boolean))).sort((a, b) => a.localeCompare(b));
      PROCESS_ITEMS.splice(0, PROCESS_ITEMS.length, ...names);
    }
  } catch (e) { /* keep built-in defaults */ }
}

async function renderEmployees(view) {
  view.innerHTML = "";
  try { const { data } = await sb.rpc("all_sites"); ALL_SITES = data || []; } catch (e) { ALL_SITES = SITES.slice(); }

  if (IS_FINANCE) {
    const only = el("div", { className: "card" });
    only.append(el("h2", { textContent: "Team" }));
    only.append(el("div", { className: "body" }));
    view.append(only);
    loadEmployeeList(only);
    return;
  }
  const card = el("div", { className: "card" });
  card.append(el("h2", { textContent: "Add your name" }));
  const b = el("div", { className: "body" });
  b.append(el("div", { className: "sub", textContent: "Add team members here so their names appear in the 'Recorded by' dropdown on the Process logs." }));
  const grid = el("div", { className: "formgrid" });
  const nameI = el("input", { type: "text" });
  const siteSel = el("select");
  siteSel.append(el("option", { value: "", textContent: "— site —" }));
  ALL_SITES.forEach(s => siteSel.append(el("option", { value: s.id, textContent: `${s.code} · ${s.name}` })));
  if (MY_SITE) siteSel.value = MY_SITE.id;
  grid.append(fieldWrap("Name", nameI), fieldWrap("Site", siteSel));
  b.append(grid);
  const msg = el("span", { className: "msg" });
  const save = el("button", { className: "btn", textContent: "Add" });
  b.append(el("div", { className: "actions" }, [save, msg]));
  card.append(b); view.append(card);

  const listCard = el("div", { className: "card" });
  listCard.append(el("h2", { textContent: "Team" }));
  listCard.append(el("div", { className: "body" }));
  view.append(listCard);
  loadEmployeeList(listCard);

  save.onclick = async () => {
    const name = nameI.value.trim();
    const site_id = Number(siteSel.value);
    if (!name || !site_id) { msg.textContent = "Name and site are required."; msg.className = "msg err"; return; }
    save.disabled = true; msg.textContent = "Saving…"; msg.className = "msg";
    const { error } = await sb.from("employees").insert([{ name, site_id }]);
    save.disabled = false;
    if (error) { msg.textContent = error.message; msg.className = "msg err"; return; }
    msg.textContent = "Added ✓"; msg.className = "msg ok";
    nameI.value = "";
    await loadEmployees();
    loadEmployeeList(listCard);
  };
}

async function loadEmployeeList(card) {
  const body = card.querySelector(".body");
  body.innerHTML = "<div class='empty'>Loading…</div>";
  const { data, error } = await sb.from("employees").select("*").eq("active", true).order("name");
  if (error) { body.innerHTML = `<div class='empty'>${error.message}</div>`; return; }
  const rows = (data || []).filter(e => IS_ADMIN || (MY_SITE && e.site_id === MY_SITE.id));
  if (!rows.length) { body.innerHTML = "<div class='empty'>No team members yet.</div>"; return; }
  const table = el("table");
  table.append(el("thead", {}, el("tr", {}, ["Name","Site",""].map(h => el("th", { textContent: h })))));
  const tb = el("tbody");
  rows.forEach(e => {
    tb.append(el("tr", {}, [
      el("td", { textContent: e.name }),
      el("td", { textContent: allSiteName(e.site_id) }),
      el("td", {}, el("button", { className: "btn ghost small", textContent: "Remove", onclick: async () => {
        if (!confirm("Remove " + e.name + "?")) return;
        await sb.from("employees").update({ active: false }).eq("id", e.id);
        await loadEmployees();
        loadEmployeeList(card);
      }}))
    ]));
  });
  table.append(tb);
  body.innerHTML = ""; body.append(el("div", { className: "tablewrap" }, table));
}

/* ===================== MSDS (Material Safety Data Sheets) ===================== */
async function renderMSDS(view) {
  view.innerHTML = "";
  try { const { data } = await sb.rpc("all_sites"); ALL_SITES = data || []; } catch (e) { ALL_SITES = SITES.slice(); }

  const intro = el("div", { className: "card" });
  const ib = el("div", { className: "body" });
  ib.append(el("p", { style: "margin:0 0 6px;font-size:14px;line-height:1.5;color:#333", textContent: "This portal provides access to the Material Safety Data Sheets (MSDS) for each restaurant site." }));
  ib.append(el("p", { style: "margin:0;font-size:14px;line-height:1.5;color:#333", textContent: "Please select the relevant site below and download the MSDS file for the chemical or product you require." }));
  intro.append(ib); view.append(intro);

  if (IS_ADMIN) {
    const card = el("div", { className: "card" });
    card.append(el("h2", { textContent: "Upload MSDS" }));
    const b = el("div", { className: "body" });
    const grid = el("div", { className: "formgrid" });
    const siteSel = el("select");
    siteSel.append(el("option", { value: "", textContent: "— site —" }));
    ALL_SITES.forEach(s => siteSel.append(el("option", { value: s.id, textContent: `${s.code} · ${s.name}` })));
    const titleI = el("input", { type: "text" });
    const fileI = el("input", { type: "file", accept: "application/pdf,image/*", multiple: true });
    grid.append(fieldWrap("Site", siteSel), fieldWrap("Chemical / product name", titleI), fieldWrap("File(s)", fileI));
    b.append(grid);
    const msg = el("span", { className: "msg" });
    const save = el("button", { className: "btn", textContent: "Upload" });
    b.append(el("div", { className: "actions" }, [save, msg]));
    card.append(b); view.append(card);

    save.onclick = async () => {
      const site_id = Number(siteSel.value);
      const files = Array.from(fileI.files || []);
      if (!site_id || !files.length) { msg.textContent = "Choose a site and at least one file."; msg.className = "msg err"; return; }
      save.disabled = true; msg.textContent = "Uploading…"; msg.className = "msg";
      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        const path = site_id + "/" + Date.now() + "_" + i + "_" + f.name.replace(/[^a-zA-Z0-9._-]/g, "");
        const { error: upErr } = await sb.storage.from("msds").upload(path, f);
        if (upErr) { save.disabled = false; msg.textContent = "Upload: " + upErr.message; msg.className = "msg err"; return; }
        const { error } = await sb.from("msds").insert([{ site_id, title: titleI.value || f.name, file_path: path }]);
        if (error) { save.disabled = false; msg.textContent = error.message; msg.className = "msg err"; return; }
      }
      save.disabled = false; msg.textContent = "Uploaded ✓"; msg.className = "msg ok";
      titleI.value = ""; fileI.value = "";
      loadMSDSList(listCard, { site: siteSel.value });
    };
  }

  const listCard = el("div", { className: "card" });
  listCard.append(el("h2", { textContent: "Safety data sheets" }));
  const lb = el("div", { className: "body" });
  const filters = el("div", { className: "filters" });
  const fSite = el("select");
  fSite.append(el("option", { value: "", textContent: "All sites" }));
  ALL_SITES.forEach(s => fSite.append(el("option", { value: s.id, textContent: `${s.code} · ${s.name}` })));
  filters.append(fieldWrap("Site", fSite),
    el("button", { className: "btn ghost", textContent: "View", onclick: () => loadMSDSList(listCard, { site: fSite.value }) }));
  lb.append(filters);
  lb.append(el("div", { className: "tablewrap" }));
  listCard.append(lb); view.append(listCard);
  loadMSDSList(listCard);
}

async function loadMSDSList(card, flt = {}) {
  const tw = card.querySelector(".tablewrap");
  tw.innerHTML = "<div class='empty'>Loading…</div>";
  let q = sb.from("msds").select("*").order("title").limit(1000);
  if (flt.site) q = q.eq("site_id", flt.site);
  const { data, error } = await q;
  if (error) { tw.innerHTML = `<div class='empty'>${error.message}</div>`; return; }
  const rows = data || [];
  if (!rows.length) { tw.innerHTML = "<div class='empty'>No MSDS files yet.</div>"; return; }
  const table = el("table");
  const head = ["Chemical / product","Site","File"].concat(IS_ADMIN ? ["Action"] : []);
  table.append(el("thead", {}, el("tr", {}, head.map(h => el("th", { textContent: h })))));
  const tb = el("tbody");
  rows.forEach(r => {
    const url = sb.storage.from("msds").getPublicUrl(r.file_path).data.publicUrl;
    const cells = [
      el("td", { textContent: r.title || "" }),
      el("td", { textContent: allSiteName(r.site_id) }),
      el("td", {}, el("a", { className: "btn ghost small", href: url, target: "_blank", textContent: "Download" }))
    ];
    if (IS_ADMIN) {
      cells.push(el("td", {}, el("button", { className: "btn ghost small", textContent: "Delete", onclick: async () => {
        if (!confirm("Delete this MSDS?")) return;
        await sb.storage.from("msds").remove([r.file_path]);
        await sb.from("msds").delete().eq("id", r.id);
        loadMSDSList(card, flt);
      }})));
    }
    tb.append(el("tr", {}, cells));
  });
  table.append(tb);
  tw.innerHTML = ""; tw.append(table);
}

/* ===================== DAILY CASH SALES (managers + admin) ===================== */
const money = v => (v === null || v === undefined || v === "") ? "" : "$" + Number(v).toFixed(2);
function cashDiffCash(r) { return (r.cash_on_hand != null && r.actual_cash_lightspeed != null) ? Number(r.cash_on_hand) - Number(r.actual_cash_lightspeed) : null; }
function cashDiffLS(r) { return (r.actual_cash_lightspeed != null) ? Number(r.actual_cash_lightspeed) - ((Number(r.manual_tyro) || 0) + (Number(r.tab_square) || 0) + (Number(r.bank_transfer) || 0)) : null; }
function cashStatus(r) { const d = cashDiffCash(r); if (d == null) return null; if (Math.abs(d) < 0.005) return "Balanced"; return d > 0 ? "Over" : "Short"; }
function cashStatusBadge(r) { const s = cashStatus(r); if (!s) return el("span", { textContent: "" }); const cls = s === "Balanced" ? "ok" : s === "Short" ? "bad" : "pending"; return el("span", { className: "badge " + cls, textContent: s }); }
function empSelect(initial) {
  const sel = el("select");
  sel.append(el("option", { value: "", textContent: "— name —" }));
  Array.from(new Set(EMPLOYEES.map(e => e.name))).sort((x, y) => x.localeCompare(y)).forEach(n => sel.append(el("option", { value: n, textContent: n })));
  if (initial) sel.value = initial;
  return sel;
}
const CASH_NUM = new Set(["cash_on_hand","actual_cash_lightspeed","manual_tyro","tab_square","bank_transfer","expenses","amount"]);

async function renderCashSales(view) {
  view.innerHTML = "";
  // All logins use the all-sites cash view (site picker across every site).
  return renderCashAdmin(view);
}

/* ---------- Manager view: on-hand only ---------- */
async function renderCashManager(view) {
  const card = el("div", { className: "card" });
  card.append(el("h2", { textContent: "Daily cash — enter cash on hand" }));
  const b = el("div", { className: "body" });
  const grid = el("div", { className: "formgrid" });
  const today = new Date().toLocaleDateString("en-CA");
  const dateI = el("input", { type: "date", max: today }); dateI.value = today;   // today or earlier, not future
  const recordedBy = empSelect();
  const tillBy = empSelect();
  const cashI = el("input", { type: "number", step: "0.01" });
  const bankI = el("input", { type: "number", step: "0.01" });
  const tabI = el("input", { type: "number", step: "0.01" });
  grid.append(fieldWrap("Date", dateI), fieldWrap("Recorded by", recordedBy), fieldWrap("Till Closed By", tillBy),
    fieldWrap("Total Cash Sales ($)", cashI), fieldWrap("Bank Transfer ($)", bankI), fieldWrap("Tab Square ($)", tabI));
  b.append(grid);
  const msg = el("span", { className: "msg" });
  const save = el("button", { className: "btn", textContent: "Save entry" });
  b.append(el("div", { className: "actions" }, [save, msg]));
  card.append(b); view.append(card);

  save.onclick = async () => {
    if (!dateI.value) { msg.textContent = "Choose a date."; msg.className = "msg err"; return; }
    if (dateI.value > today) { msg.textContent = "Date can't be in the future."; msg.className = "msg err"; return; }
    if (!recordedBy.value) { msg.textContent = "Choose Recorded by."; msg.className = "msg err"; return; }
    if (!tillBy.value) { msg.textContent = "Choose Till Closed By."; msg.className = "msg err"; return; }
    if (cashI.value === "") { msg.textContent = "Enter the cash on hand."; msg.className = "msg err"; return; }
    save.disabled = true; msg.textContent = "Saving…"; msg.className = "msg";
    const { error } = await sb.rpc("cash_manager_insert", {
      p_date: dateI.value, p_recorded_by: recordedBy.value || null, p_till: tillBy.value || null,
      p_cash: Number(cashI.value),
      p_bank: bankI.value === "" ? null : Number(bankI.value),
      p_tab: tabI.value === "" ? null : Number(tabI.value)
    });
    save.disabled = false;
    if (error) { msg.textContent = error.message; msg.className = "msg err"; return; }
    msg.textContent = "Saved ✓"; msg.className = "msg ok"; cashI.value = ""; bankI.value = ""; tabI.value = "";
    loadCashManager(listCard);
  };

  const listCard = el("div", { className: "card" });
  listCard.append(el("h2", { textContent: "Daily cash" }));
  listCard.append(el("div", { className: "body" }, el("div", { className: "tablewrap" })));
  view.append(listCard);
  loadCashManager(listCard);
}

async function loadCashManager(card) {
  const tw = card.querySelector(".tablewrap");
  tw.innerHTML = "<div class='empty'>Loading…</div>";
  const { data, error } = await sb.from("cash_sales").select("*").order("entry_date", { ascending: false }).limit(500);
  if (error) { tw.innerHTML = `<div class='empty'>${error.message}</div>`; return; }
  const rows = data || [];
  if (!rows.length) { tw.innerHTML = "<div class='empty'>No entries yet.</div>"; return; }
  const table = el("table");
  table.append(el("thead", {}, el("tr", {}, ["Date","Recorded by","Till Closed By","Total Cash Sales ($)","Bank Transfer ($)","Tab Square ($)","Actual (Lightspeed) ($)","Difference cash ($)","Difference (Lightspeed) ($)","Status"].map(h => el("th", { textContent: h })))));
  const tb = el("tbody");
  rows.forEach(r => {
    tb.append(el("tr", {}, [
      el("td", { textContent: r.entry_date || "" }),
      el("td", { textContent: r.closed_by || "" }),
      el("td", { textContent: r.till_closed_by || "" }),
      el("td", { textContent: money(r.cash_on_hand) }),
      el("td", { textContent: money(r.bank_transfer) }),
      el("td", { textContent: money(r.tab_square) }),
      el("td", { textContent: money(r.actual_cash_lightspeed) }),
      el("td", { textContent: money(cashDiffCash(r)) }),
      el("td", { textContent: money(cashDiffLS(r)) }),
      el("td", {}, cashStatusBadge(r))
    ]));
  });
  table.append(tb);
  tw.innerHTML = ""; tw.append(table);
}

/* ---------- Admin view: all columns ---------- */
const CASH_FIELDS = [
  { k: "entry_date", label: "Date", type: "date" },
  { k: "closed_by", label: "Recorded by", type: "employee" },
  { k: "till_closed_by", label: "Till Closed By", type: "employee" },
  { k: "remarks", label: "Remarks", type: "text" },
  { k: "cash_on_hand", label: "Total Cash Sales ($)", type: "number" },
  { k: "actual_cash_lightspeed", label: "Actual Cash (Lightspeed) ($)", type: "number" },
  { k: "manual_tyro", label: "Manual Tyro ($)", type: "number" },
  { k: "manual_tyro_reason", label: "Manual Tyro reason", type: "text" },
  { k: "tab_square", label: "Tab Square (if available) ($)", type: "number" },
  { k: "bank_transfer", label: "Bank Transfer ($)", type: "number" },
  { k: "expenses", label: "Expenses ($)", type: "number" },
  { k: "item", label: "Item", type: "text" },
  { k: "amount", label: "Amount ($)", type: "number" }
];

async function renderCashAdmin(view) {
  try { const { data } = await sb.rpc("all_sites"); ALL_SITES = data || []; } catch (e) { ALL_SITES = SITES.slice(); }
  let editingId = null;

  const card = el("div", { className: "card" });
  const h = el("h2", { textContent: "New cash entry" });
  card.append(h);
  const b = el("div", { className: "body" });
  const grid = el("div", { className: "formgrid" });
  const siteSel = el("select");
  siteSel.append(el("option", { value: "", textContent: "— site —" }));
  ALL_SITES.forEach(s => siteSel.append(el("option", { value: s.id, textContent: `${s.code} · ${s.name}` })));
  grid.append(fieldWrap("Site", siteSel));
  const inputs = {};
  CASH_FIELDS.forEach(f => {
    let input;
    if (f.type === "employee") input = empSelect();
    else { input = el("input", { type: f.type === "number" ? "number" : f.type }); if (f.type === "number") input.step = "0.01"; }
    if (f.k === "entry_date") input.value = new Date().toLocaleDateString("en-CA");
    inputs[f.k] = input; grid.append(fieldWrap(f.label, input));
  });
  b.append(grid);
  const msg = el("span", { className: "msg" });
  const save = el("button", { className: "btn", textContent: "Save entry" });
  const cancel = el("button", { className: "btn ghost", textContent: "Clear", onclick: () => resetForm() });
  b.append(el("div", { className: "actions" }, [save, cancel, msg]));
  card.append(b); view.append(card);

  function resetForm() {
    editingId = null; h.textContent = "New cash entry"; save.textContent = "Save entry";
    siteSel.value = ""; CASH_FIELDS.forEach(f => inputs[f.k].value = "");
    inputs.entry_date.value = new Date().toLocaleDateString("en-CA");
  }
  function loadIntoForm(r) {
    editingId = r.id; h.textContent = "Edit cash entry"; save.textContent = "Update entry";
    siteSel.value = r.site_id || "";
    CASH_FIELDS.forEach(f => inputs[f.k].value = r[f.k] != null ? r[f.k] : "");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  save.onclick = async () => {
    const site_id = Number(siteSel.value);
    if (!site_id || !inputs.entry_date.value) { msg.textContent = "Site and Date are required."; msg.className = "msg err"; return; }
    if (!inputs.closed_by.value) { msg.textContent = "Choose Recorded by."; msg.className = "msg err"; return; }
    if (!inputs.till_closed_by.value) { msg.textContent = "Choose Till Closed By."; msg.className = "msg err"; return; }
    const row = { site_id };
    CASH_FIELDS.forEach(f => { let v = inputs[f.k].value; if (v === "") v = null; else if (CASH_NUM.has(f.k)) v = Number(v); row[f.k] = v; });
    save.disabled = true; msg.textContent = "Saving…"; msg.className = "msg";
    const res = editingId
      ? await sb.from("cash_sales").update(row).eq("id", editingId)
      : await sb.from("cash_sales").insert([row]);
    save.disabled = false;
    if (res.error) { msg.textContent = res.error.message; msg.className = "msg err"; return; }
    msg.textContent = "Saved ✓"; msg.className = "msg ok"; resetForm();
    loadCashAdmin(listCard, { site: fSite ? fSite.value : "" });
  };

  const listCard = el("div", { className: "card" });
  listCard.append(el("h2", { textContent: "Daily cash sales" }));
  const lb = el("div", { className: "body" });
  const filters = el("div", { className: "filters" });
  const fSite = el("select");
  fSite.append(el("option", { value: "", textContent: "All sites" }));
  ALL_SITES.forEach(s => fSite.append(el("option", { value: s.id, textContent: `${s.code} · ${s.name}` })));
  const fMonth = monthSelect(true);
  const fFrom = el("input", { type: "date" }), fTo = el("input", { type: "date" });
  filters.append(fieldWrap("Site", fSite), fieldWrap("Month", fMonth), fieldWrap("From", fFrom), fieldWrap("To", fTo),
    el("button", { className: "btn ghost", textContent: "Apply", onclick: () => loadCashAdmin(listCard, { site: fSite.value, month: fMonth.value, from: fFrom.value, to: fTo.value }) }),
    el("button", { className: "btn dark", textContent: "Download CSV", onclick: () => cashCSV() }));
  lb.append(filters);
  lb.append(el("div", { className: "tablewrap" }));
  listCard.append(lb); view.append(listCard);
  window._cashLoadInto = loadIntoForm;
  loadCashAdmin(listCard);
}

let CASH_ROWS = [];
let CASH_FLT = {};
async function loadCashAdmin(card, flt = {}) {
  CASH_FLT = flt;
  const tw = card.querySelector(".tablewrap");
  tw.innerHTML = "<div class='empty'>Loading…</div>";
  let q = sb.from("cash_sales").select("*").order("entry_date", { ascending: false }).limit(2000);
  if (flt.site) q = q.eq("site_id", flt.site);
  if (flt.month) {
    const [yy, mm] = flt.month.split("-").map(Number);
    const next = mm === 12 ? (yy + 1) + "-01-01" : yy + "-" + String(mm + 1).padStart(2, "0") + "-01";
    q = q.gte("entry_date", flt.month + "-01").lt("entry_date", next);
  }
  if (flt.from) q = q.gte("entry_date", flt.from);
  if (flt.to) q = q.lte("entry_date", flt.to);
  const { data, error } = await q;
  if (error) { tw.innerHTML = `<div class='empty'>${error.message}</div>`; return; }
  CASH_ROWS = data || [];
  if (!CASH_ROWS.length) { tw.innerHTML = "<div class='empty'>No entries yet.</div>"; return; }
  const cols = ["Date","Site","Recorded by","Till Closed By","Remarks","Total Cash Sales ($)","Actual (Lightspeed) ($)","Difference cash ($)","Difference (Lightspeed) ($)","Status","Manual Tyro ($)","Manual Tyro reason","Tab Square ($)","Bank Transfer ($)","Expenses ($)","Item","Amount ($)","Action"];
  const table = el("table");
  table.append(el("thead", {}, el("tr", {}, cols.map(c => el("th", { textContent: c })))));
  const tb = el("tbody");
  CASH_ROWS.forEach(r => {
    tb.append(el("tr", {}, [
      el("td", { textContent: r.entry_date || "" }),
      el("td", { textContent: allSiteName(r.site_id) }),
      el("td", { textContent: r.closed_by || "" }),
      el("td", { textContent: r.till_closed_by || "" }),
      el("td", { textContent: r.remarks || "" }),
      el("td", { textContent: money(r.cash_on_hand) }),
      el("td", { textContent: money(r.actual_cash_lightspeed) }),
      el("td", { textContent: money(cashDiffCash(r)) }),
      el("td", { textContent: money(cashDiffLS(r)) }),
      el("td", {}, cashStatusBadge(r)),
      el("td", { textContent: money(r.manual_tyro) }),
      el("td", { textContent: r.manual_tyro_reason || "" }),
      el("td", { textContent: money(r.tab_square) }),
      el("td", { textContent: money(r.bank_transfer) }),
      el("td", { textContent: money(r.expenses) }),
      el("td", { textContent: r.item || "" }),
      el("td", { textContent: money(r.amount) }),
      el("td", {}, el("div", { style: "display:flex;gap:6px" }, [
        el("button", { className: "btn ghost small", textContent: "Edit", onclick: () => window._cashLoadInto(r) }),
        el("button", { className: "btn ghost small", textContent: "Delete", onclick: async () => {
          if (!confirm("Delete this entry?")) return;
          await sb.from("cash_sales").delete().eq("id", r.id); loadCashAdmin(card, flt);
        }})
      ]))
    ]));
  });
  table.append(tb);
  tw.innerHTML = ""; tw.append(table);
}

function cashCSV() {
  if (!CASH_ROWS.length) return;
  const head = ["Date","Site","Recorded by","Till Closed By","Remarks","Total Cash Sales ($)","Actual (Lightspeed) ($)","Difference cash ($)","Difference (Lightspeed) ($)","Status","Manual Tyro ($)","Manual Tyro reason","Tab Square ($)","Bank Transfer ($)","Expenses ($)","Item","Amount ($)"];
  const rows = CASH_ROWS.map(r => [
    r.entry_date || "", allSiteName(r.site_id), r.closed_by || "", r.till_closed_by || "", r.remarks || "",
    r.cash_on_hand ?? "", r.actual_cash_lightspeed ?? "", cashDiffCash(r) ?? "", cashDiffLS(r) ?? "", cashStatus(r) ?? "",
    r.manual_tyro ?? "", r.manual_tyro_reason || "", r.tab_square ?? "", r.bank_transfer ?? "", r.expenses ?? "", r.item || "", r.amount ?? ""
  ]);
  // monthly TOTAL row across the money columns
  const sum = k => CASH_ROWS.reduce((a, r) => a + (Number(r[k]) || 0), 0);
  const sumFn = fn => CASH_ROWS.reduce((a, r) => a + (Number(fn(r)) || 0), 0);
  rows.push(["TOTAL","","","","",
    sum("cash_on_hand").toFixed(2), sum("actual_cash_lightspeed").toFixed(2),
    sumFn(cashDiffCash).toFixed(2), sumFn(cashDiffLS).toFixed(2), "",
    sum("manual_tyro").toFixed(2), "", sum("tab_square").toFixed(2), sum("bank_transfer").toFixed(2),
    sum("expenses").toFixed(2), "", sum("amount").toFixed(2)]);
  const csv = [head, ...rows].map(a => a.map(v => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\r\n");
  const sitePart = CASH_FLT.site ? allSiteName(Number(CASH_FLT.site)).replace(/[^a-zA-Z0-9]+/g, "-") : "all-sites";
  const monthPart = CASH_FLT.month || (CASH_FLT.from || "") || new Date().toISOString().slice(0,7);
  const a = el("a", { href: URL.createObjectURL(new Blob([csv], { type: "text/csv" })), download: "cash_sales_" + sitePart + "_" + monthPart + ".csv" });
  document.body.append(a); a.click(); a.remove();
}

/* ===================== COMPLAINTS / SUGGESTIONS BOX ===================== */
async function openPrivateFile(bucket, path) {
  const { data, error } = await sb.storage.from(bucket).createSignedUrl(path, 120);
  if (error || !data) { alert("Couldn't open the file: " + (error ? error.message : "unknown error")); return; }
  window.open(data.signedUrl, "_blank");
}

async function renderComplaints(view) {
  view.innerHTML = "";

  // submit form — everyone
  const card = el("div", { className: "card" });
  card.append(el("h2", { textContent: "Complaints / Suggestions Box" }));
  const b = el("div", { className: "body" });
  b.append(el("div", { className: "sub", textContent: "Share a complaint or suggestion. You can leave your name as Anonymous. Submissions are confidential and seen only by Head Office." }));
  const grid = el("div", { className: "formgrid" });
  const dateI = el("input", { type: "date" }); dateI.value = new Date().toLocaleDateString("en-CA"); dateI.disabled = true;
  const nameI = el("input", { type: "text", placeholder: "Leave blank to stay anonymous" });
  const fileI = el("input", { type: "file", accept: "application/pdf,image/*", multiple: true });
  grid.append(fieldWrap("Date", dateI), fieldWrap("Name (optional)", nameI), fieldWrap("Attachment (optional)", fileI));
  b.append(grid);
  const msgField = el("textarea", { maxLength: 3000, style: "min-height:120px" });
  const counter = el("div", { className: "sub", style: "text-align:right", textContent: "0 / 3000" });
  msgField.addEventListener("input", () => counter.textContent = msgField.value.length + " / 3000");
  b.append(el("div", { className: "field" }, [el("label", { textContent: "Complaints / Suggestions" }), msgField, counter]));
  const msg = el("span", { className: "msg" });
  const save = el("button", { className: "btn", textContent: "Submit" });
  b.append(el("div", { className: "actions" }, [save, msg]));
  card.append(b); view.append(card);

  save.onclick = async () => {
    if (!msgField.value.trim()) { msg.textContent = "Please write your complaint or suggestion."; msg.className = "msg err"; return; }
    save.disabled = true; msg.textContent = "Submitting…"; msg.className = "msg";
    const attachments = [];
    const files = Array.from(fileI.files || []);
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      const path = Date.now() + "_" + i + "_" + f.name.replace(/[^a-zA-Z0-9._-]/g, "");
      const { error: upErr } = await sb.storage.from("complaints").upload(path, f);
      if (upErr) { save.disabled = false; msg.textContent = "Attachment: " + upErr.message; msg.className = "msg err"; return; }
      attachments.push({ path, name: f.name });
    }
    const { error } = await sb.from("complaints").insert([{
      site_id: MY_SITE ? MY_SITE.id : null,
      name: nameI.value.trim() || "Anonymous",
      message: msgField.value.trim(),
      attachments
    }]);
    save.disabled = false;
    if (error) { msg.textContent = error.message; msg.className = "msg err"; return; }
    msg.textContent = "Submitted ✓ Thank you."; msg.className = "msg ok";
    nameI.value = ""; msgField.value = ""; fileI.value = ""; counter.textContent = "0 / 3000";
    if (IS_ADMIN) loadComplaints(listCard);
  };

  // list — ADMIN ONLY
  if (!IS_ADMIN) return;
  const listCard = el("div", { className: "card" });
  listCard.append(el("h2", { textContent: "Submissions" }));
  listCard.append(el("div", { className: "body" }, el("div", { className: "tablewrap" })));
  view.append(listCard);
  loadComplaints(listCard);
}

async function loadComplaints(card) {
  const tw = card.querySelector(".tablewrap");
  tw.innerHTML = "<div class='empty'>Loading…</div>";
  const { data, error } = await sb.from("complaints").select("*").order("created_at", { ascending: false }).limit(500);
  if (error) { tw.innerHTML = `<div class='empty'>${error.message}</div>`; return; }
  const rows = data || [];
  if (!rows.length) { tw.innerHTML = "<div class='empty'>No submissions yet.</div>"; return; }
  const table = el("table");
  table.append(el("thead", {}, el("tr", {}, ["Submitted","Name","Site","Complaint / Suggestion","Attachments","Action"].map(h => el("th", { textContent: h })))));
  const tb = el("tbody");
  rows.forEach(r => {
    const files = Array.isArray(r.attachments) ? r.attachments : [];
    const fbox = el("div", { style: "display:flex;flex-direction:column;gap:3px" });
    if (!files.length) fbox.append(el("span", { textContent: "—" }));
    files.forEach((f, i) => fbox.append(el("button", { className: "btn ghost small", textContent: "Download " + (f.name || ("file " + (i+1))), onclick: () => openPrivateFile("complaints", f.path) })));
    tb.append(el("tr", {}, [
      el("td", { textContent: r.created_at ? new Date(r.created_at).toLocaleString() : "" }),
      el("td", { textContent: r.name || "Anonymous" }),
      el("td", { textContent: r.site_id ? allSiteName(r.site_id) : "" }),
      el("td", { style: "white-space:normal;max-width:520px" }, r.message || ""),
      el("td", {}, fbox),
      el("td", {}, el("button", { className: "btn ghost small", textContent: "Delete", onclick: async () => {
        if (!confirm("Delete this submission?")) return;
        for (const f of files) { try { await sb.storage.from("complaints").remove([f.path]); } catch (e) {} }
        await sb.from("complaints").delete().eq("id", r.id);
        loadComplaints(card);
      }}))
    ]));
  });
  table.append(tb);
  tw.innerHTML = ""; tw.append(table);
}

/* ===================== MEP TEMP LOG (per-brand preset items) ===================== */
async function renderMepLog(view) {
  view.innerHTML = "";

  const card = el("div", { className: "card" });
  card.append(el("h2", { textContent: "New entry — Process - MEP Temp Log" }));
  const b = el("div", { className: "body" });

  const grid = el("div", { className: "formgrid" });
  const dateI = el("input", { type: "date" }); dateI.value = new Date().toLocaleDateString("en-CA");
  const timeSel = el("select"); MEP_TIMES.forEach(o => timeSel.append(el("option", { value: o.value, textContent: o.label })));
  grid.append(fieldWrap("Date", dateI), fieldWrap("Collection time", timeSel));

  let siteSel = null;
  if (IS_ADMIN || MULTI) {
    siteSel = el("select");
    if (IS_ADMIN) siteSel.append(el("option", { value: "", textContent: "—" }));
    SITES.forEach(s => siteSel.append(el("option", { value: s.id, textContent: `${s.code} · ${s.name}` })));
    if (!IS_ADMIN && MY_SITE) siteSel.value = MY_SITE.id;
    grid.append(fieldWrap("Site", siteSel));
  }
  const recSel = el("select"); recSel.append(el("option", { value: "", textContent: "—" }));
  let empList = EMPLOYEES;
  if (!IS_ADMIN) { const sid = (MY_SITE && MY_SITE.id) || MGR_SITE; const f = EMPLOYEES.filter(x => Number(x.site_id) === Number(sid)); empList = f.length ? f : EMPLOYEES; }
  Array.from(new Set(empList.map(x => x.name))).sort((p, q) => p.localeCompare(q)).forEach(n => recSel.append(el("option", { value: n, textContent: n })));
  grid.append(fieldWrap("Recorded by", recSel));
  b.append(grid);

  const itemsWrap = el("div"); b.append(itemsWrap);
  const msg = el("span", { className: "msg" });
  const saveBtn = el("button", { className: "btn", textContent: "Save temps" });
  b.append(el("div", { className: "actions" }, [saveBtn, msg]));
  if (!IS_FINANCE) { card.append(b); view.append(card); }

  const tempInputs = {};
  const currentSite = () => siteSel ? siteSel.value : (MY_SITE && MY_SITE.id);

  async function loadItemsFor(siteId) {
    itemsWrap.innerHTML = "";
    Object.keys(tempInputs).forEach(k => delete tempInputs[k]);
    if (!siteId) { itemsWrap.append(el("div", { className: "sub", textContent: "Choose a site to load its items." })); return; }
    const site = SITES.find(s => Number(s.id) === Number(siteId));
    const code = brandCode(site && site.brand);
    if (!code) { itemsWrap.append(el("div", { className: "sub", textContent: "No brand preset for this site." })); return; }
    const { data } = await sb.from("mep_items").select("*").eq("brand", code).eq("active", true).order("position");
    if (!data || !data.length) { itemsWrap.append(el("div", { className: "sub", textContent: "No preset items for " + code + ". Add them in Supabase (mep_items)." })); return; }
    itemsWrap.append(el("h3", { textContent: "Items — enter temp (°C)", style: "margin:12px 0 6px" }));
    const g = el("div", { className: "formgrid" });
    data.forEach(it => { const inp = el("input", { type: "number", step: "0.1" }); tempInputs[it.item] = inp; g.append(fieldWrap(it.item, inp)); });
    itemsWrap.append(g);
  }
  if (siteSel) siteSel.onchange = () => loadItemsFor(siteSel.value);
  loadItemsFor(currentSite());

  saveBtn.onclick = async () => {
    const siteId = currentSite();
    if (!siteId) { msg.textContent = "Choose a site."; msg.className = "msg err"; return; }
    if (!recSel.value) { msg.textContent = "Choose who recorded."; msg.className = "msg err"; return; }
    const rows = [];
    Object.keys(tempInputs).forEach(item => {
      const v = tempInputs[item].value;
      if (v !== "") rows.push({ category: "MEP", entry_date: dateI.value, entry_time: timeSel.value, site_id: Number(siteId), food_item: item, temp: Number(v), recorded_by: recSel.value });
    });
    if (!rows.length) { msg.textContent = "Enter at least one temp."; msg.className = "msg err"; return; }
    saveBtn.disabled = true; msg.textContent = "Saving…"; msg.className = "msg";
    const { error } = await sb.from("process_logs").insert(rows);
    saveBtn.disabled = false;
    if (error) { msg.textContent = error.message; msg.className = "msg err"; return; }
    msg.textContent = "Saved ✓ (" + rows.length + " items)"; msg.className = "msg ok";
    Object.values(tempInputs).forEach(i => i.value = "");
    loadRecords();
  };

  // ---- records ----
  const listCard = el("div", { className: "card" });
  listCard.append(el("h2", { textContent: "Records" }));
  const lb = el("div", { className: "body" });
  const filters = el("div", { className: "filters" });
  let fSite = null;
  if (IS_ADMIN || MULTI) {
    fSite = el("select"); fSite.append(el("option", { value: "", textContent: "All sites" }));
    SITES.forEach(s => fSite.append(el("option", { value: s.id, textContent: `${s.code} · ${s.name}` })));
    filters.append(fieldWrap("Site", fSite));
  }
  const fFrom = el("input", { type: "date" }), fTo = el("input", { type: "date" });
  filters.append(
    fieldWrap("From", fFrom), fieldWrap("To", fTo),
    el("button", { className: "btn ghost", textContent: "Apply", onclick: () => loadRecords() }),
    el("button", { className: "btn dark", textContent: "Export CSV", onclick: () => mepCSV() })
  );
  lb.append(filters);
  const tw = el("div", { className: "tablewrap" }); lb.append(tw);
  listCard.append(lb); view.append(listCard);

  let lastRows = [];
  async function loadRecords() {
    tw.innerHTML = "<div class='empty'>Loading…</div>";
    let q = sb.from("process_logs").select("*").eq("category", "MEP").order("entry_date", { ascending: false }).order("created_at", { ascending: false }).limit(500);
    if (fSite && fSite.value) q = q.eq("site_id", fSite.value);
    if (fFrom.value) q = q.gte("entry_date", fFrom.value);
    if (fTo.value) q = q.lte("entry_date", fTo.value);
    const { data, error } = await q;
    if (error) { tw.innerHTML = `<div class='empty'>${error.message}</div>`; return; }
    lastRows = data || [];
    if (!lastRows.length) { tw.innerHTML = "<div class='empty'>No records yet.</div>"; return; }
    const cols = [["entry_date", "Date"], ["entry_time", "Time"], ["site_id", "Site"], ["food_item", "Item"], ["temp", "Temp °C"], ["recorded_by", "Recorded by"]];
    const table = el("table");
    const head = cols.map(c => el("th", { textContent: c[1] })); if (!IS_FINANCE) head.push(el("th", { textContent: "" }));
    table.append(el("thead", {}, el("tr", {}, head)));
    const tb = el("tbody");
    lastRows.forEach(r => {
      const tds = cols.map(c => {
        if (c[0] === "site_id") return el("td", { textContent: siteName(r.site_id) });
        if (c[0] === "entry_time") return el("td", { textContent: mepTimeLabel(r.entry_time) });
        let v = r[c[0]]; return el("td", { textContent: v == null ? "" : String(v) });
      });
      if (!IS_FINANCE) {
        const editBtn = el("button", { className: "btn ghost", textContent: "Edit temp", onclick: () => {
          const td = tds[4]; td.textContent = "";
          const inp = el("input", { type: "number", step: "0.1", value: r.temp == null ? "" : String(r.temp), style: "width:80px" });
          const sv = el("button", { className: "btn small", textContent: "Save", onclick: async () => {
            const { error } = await sb.from("process_logs").update({ temp: inp.value === "" ? null : Number(inp.value) }).eq("id", r.id);
            if (error) { alert(error.message); return; }
            loadRecords();
          }});
          td.append(inp, sv);
        }});
        tds.push(el("td", {}, editBtn));
      }
      tb.append(el("tr", {}, tds));
    });
    table.append(tb); tw.innerHTML = ""; tw.append(table);
  }
  function mepCSV() {
    if (!lastRows.length) return;
    const head = ["Date", "Time", "Site", "Item", "Temp", "Recorded by"];
    const rows = lastRows.map(r => [r.entry_date, mepTimeLabel(r.entry_time), siteName(r.site_id), r.food_item, r.temp, r.recorded_by]);
    const csv = [head, ...rows].map(a => a.map(v => `"${String(v == null ? "" : v).replace(/"/g, '""')}"`).join(",")).join("\r\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const a = el("a", { href: URL.createObjectURL(blob), download: "mep_" + new Date().toISOString().slice(0, 10) + ".csv" });
    document.body.append(a); a.click(); a.remove();
  }
  loadRecords();
}

/* ===================== HALAL CERTIFICATE ===================== */
async function renderHalal(view) {
  view.innerHTML = "";

  const intro = el("div", { className: "card" });
  const ib = el("div", { className: "body" });
  ib.append(el("p", { style: "margin:0 0 6px;font-size:14px;line-height:1.5;color:#333", textContent: "This portal provides access to the group's Halal Certificate." }));
  ib.append(el("p", { style: "margin:0;font-size:14px;line-height:1.5;color:#333", textContent: "Download the current Halal Certificate below." }));
  intro.append(ib); view.append(intro);

  if (IS_ADMIN) {
    const card = el("div", { className: "card" });
    card.append(el("h2", { textContent: "Upload Halal Certificate" }));
    const b = el("div", { className: "body" });
    const grid = el("div", { className: "formgrid" });
    const titleI = el("input", { type: "text" });
    const fileI = el("input", { type: "file", accept: "image/*", multiple: true });
    grid.append(fieldWrap("Certificate title", titleI), fieldWrap("Image(s)", fileI));
    b.append(grid);
    const msg = el("span", { className: "msg" });
    const save = el("button", { className: "btn", textContent: "Upload" });
    b.append(el("div", { className: "actions" }, [save, msg]));
    card.append(b); view.append(card);

    save.onclick = async () => {
      const files = Array.from(fileI.files || []);
      if (!files.length) { msg.textContent = "Choose at least one file."; msg.className = "msg err"; return; }
      save.disabled = true; msg.textContent = "Uploading…"; msg.className = "msg";
      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        const path = "all/" + Date.now() + "_" + i + "_" + f.name.replace(/[^a-zA-Z0-9._-]/g, "");
        const { error: upErr } = await sb.storage.from("halal").upload(path, f);
        if (upErr) { save.disabled = false; msg.textContent = "Upload: " + upErr.message; msg.className = "msg err"; return; }
        const { error } = await sb.from("halal").insert([{ title: titleI.value || f.name, file_path: path }]);
        if (error) { save.disabled = false; msg.textContent = error.message; msg.className = "msg err"; return; }
      }
      save.disabled = false; msg.textContent = "Uploaded ✓"; msg.className = "msg ok";
      titleI.value = ""; fileI.value = "";
      loadHalalList(listCard);
    };
  }

  const listCard = el("div", { className: "card" });
  listCard.append(el("h2", { textContent: "Halal certificates" }));
  const lb = el("div", { className: "body" });
  const wrap = el("div"); lb.append(wrap);
  listCard.append(lb); view.append(listCard);
  loadHalalList(listCard);
}

async function loadHalalList(card) {
  const wrap = card.querySelector(".body > div:last-child");
  wrap.innerHTML = "<div class='empty'>Loading…</div>";
  const { data, error } = await sb.from("halal").select("*").order("created_at", { ascending: false }).limit(500);
  if (error) { wrap.innerHTML = `<div class='empty'>${error.message}</div>`; return; }
  const rows = data || [];
  if (!rows.length) { wrap.innerHTML = "<div class='empty'>No halal certificate uploaded yet.</div>"; return; }
  wrap.innerHTML = "";
  rows.forEach(r => {
    const url = sb.storage.from("halal").getPublicUrl(r.file_path).data.publicUrl;
    const block = el("div", { style: "margin:0 0 22px;padding-bottom:16px;border-bottom:1px solid #eee" });
    const headRow = el("div", { style: "display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:8px" });
    headRow.append(el("div", {}, [ el("strong", { textContent: r.title || "Halal certificate" }) ]));
    const actions = el("div", {}, [ el("a", { className: "btn ghost small", href: url, target: "_blank", textContent: "Open full size" }) ]);
    if (IS_ADMIN) actions.append(el("button", { className: "btn ghost small", textContent: "Delete", style: "margin-left:6px", onclick: async () => {
      if (!confirm("Delete this halal certificate?")) return;
      await sb.storage.from("halal").remove([r.file_path]);
      await sb.from("halal").delete().eq("id", r.id);
      loadHalalList(card);
    }}));
    headRow.append(actions);
    block.append(headRow);
    block.append(el("img", { src: url, alt: r.title || "Halal certificate", style: "max-width:100%;height:auto;border:1px solid #ddd;border-radius:6px" }));
    wrap.append(block);
  });
}

/* ===================== ALLERGEN MATRIX ===================== */
async function renderAllergen(view) {
  view.innerHTML = "";

  const intro = el("div", { className: "card" });
  intro.append(el("h2", { textContent: "Allergen Matrix" }));
  const ib = el("div", { className: "body" });
  ib.append(el("p", { style: "margin:0 0 8px;font-size:14px;line-height:1.5;color:#333", textContent: "An allergen matrix sets out which of the common allergens — for example milk, eggs, peanuts, tree nuts, soy, wheat/gluten, fish, crustaceans and sesame — are present in each menu item." }));
  ib.append(el("p", { style: "margin:0;font-size:14px;line-height:1.5;color:#333", textContent: "It allows staff to answer customer allergen enquiries quickly and accurately and helps each venue meet its food-allergen information obligations. Select a site below to view its current allergen matrix." }));
  intro.append(ib); view.append(intro);

  if (IS_ADMIN) {
    const card = el("div", { className: "card" });
    card.append(el("h2", { textContent: "Upload allergen matrix" }));
    const b = el("div", { className: "body" });
    const grid = el("div", { className: "formgrid" });
    const titleI = el("input", { type: "text" });
    const fileI = el("input", { type: "file", accept: "image/*", multiple: true });
    grid.append(fieldWrap("Title", titleI), fieldWrap("Image(s)", fileI));
    b.append(grid);
    const msg = el("span", { className: "msg" });
    const save = el("button", { className: "btn", textContent: "Upload" });
    b.append(el("div", { className: "actions" }, [save, msg]));
    card.append(b); view.append(card);

    save.onclick = async () => {
      const files = Array.from(fileI.files || []);
      if (!files.length) { msg.textContent = "Choose at least one image."; msg.className = "msg err"; return; }
      save.disabled = true; msg.textContent = "Uploading…"; msg.className = "msg";
      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        const path = "all/" + Date.now() + "_" + i + "_" + f.name.replace(/[^a-zA-Z0-9._-]/g, "");
        const { error: upErr } = await sb.storage.from("allergen").upload(path, f);
        if (upErr) { save.disabled = false; msg.textContent = "Upload: " + upErr.message; msg.className = "msg err"; return; }
        const { error } = await sb.from("allergen").insert([{ title: titleI.value || f.name, file_path: path }]);
        if (error) { save.disabled = false; msg.textContent = error.message; msg.className = "msg err"; return; }
      }
      save.disabled = false; msg.textContent = "Uploaded ✓"; msg.className = "msg ok";
      titleI.value = ""; fileI.value = "";
      loadAllergenList(listCard);
    };
  }

  const listCard = el("div", { className: "card" });
  listCard.append(el("h2", { textContent: "Allergen matrices" }));
  const lb = el("div", { className: "body" });
  const wrap = el("div"); lb.append(wrap);
  listCard.append(lb); view.append(listCard);
  loadAllergenList(listCard);
}

async function loadAllergenList(card) {
  const wrap = card.querySelector(".body > div:last-child");
  wrap.innerHTML = "<div class='empty'>Loading…</div>";
  const { data, error } = await sb.from("allergen").select("*").order("created_at", { ascending: false }).limit(500);
  if (error) { wrap.innerHTML = `<div class='empty'>${error.message}</div>`; return; }
  const rows = data || [];
  if (!rows.length) { wrap.innerHTML = "<div class='empty'>No allergen matrix uploaded yet.</div>"; return; }
  wrap.innerHTML = "";
  rows.forEach(r => {
    const url = sb.storage.from("allergen").getPublicUrl(r.file_path).data.publicUrl;
    const block = el("div", { style: "margin:0 0 22px;padding-bottom:16px;border-bottom:1px solid #eee" });
    const headRow = el("div", { style: "display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:8px" });
    headRow.append(el("div", {}, [
      el("strong", { textContent: r.title || "Allergen matrix" })
    ]));
    const actions = el("div", {}, [ el("a", { className: "btn ghost small", href: url, target: "_blank", textContent: "Open full size" }) ]);
    if (IS_ADMIN) actions.append(el("button", { className: "btn ghost small", textContent: "Delete", style: "margin-left:6px", onclick: async () => {
      if (!confirm("Delete this allergen matrix?")) return;
      await sb.storage.from("allergen").remove([r.file_path]);
      await sb.from("allergen").delete().eq("id", r.id);
      loadAllergenList(card);
    }}));
    headRow.append(actions);
    block.append(headRow);
    block.append(el("img", { src: url, alt: r.title || "Allergen matrix", style: "max-width:100%;height:auto;border:1px solid #ddd;border-radius:6px" }));
    wrap.append(block);
  });
}

/* ===================== FOOD COSTING (Finance + Admin) ===================== */
function csvParse(text) {
  const rows = []; let field = "", row = [], inQ = false, i = 0;
  while (i < text.length) {
    const c = text[i];
    if (inQ) {
      if (c === '"') { if (text[i + 1] === '"') { field += '"'; i += 2; continue; } inQ = false; i++; continue; }
      field += c; i++; continue;
    }
    if (c === '"') { inQ = true; i++; continue; }
    if (c === ',') { row.push(field); field = ""; i++; continue; }
    if (c === '\r') { i++; continue; }
    if (c === '\n') { row.push(field); rows.push(row); row = []; field = ""; i++; continue; }
    field += c; i++;
  }
  if (field !== "" || row.length) { row.push(field); rows.push(row); }
  return rows.filter(r => r.some(c => String(c).trim() !== ""));
}
const costNum = v => { const n = parseFloat(String(v == null ? "" : v).replace(/[^0-9.\-]/g, "")); return isNaN(n) ? null : n; };
function foodPct(cost, price) { return (price && Number(price) > 0 && cost != null) ? (Number(cost) / Number(price)) * 100 : null; }
function pctColor(p) { return p == null ? "#777" : p <= 35 ? "#1a7f37" : p <= 45 ? "#b26a00" : "#c0392b"; }

let COST_ING = [];        // ingredient price list
let COST_PRICE = {};      // lowercased name -> price
const COST_BRANDS = ["Flappy's Fried Chicken", "Burger Point", "Sir Manong", "Masa"];

async function renderCosting(view) {
  view.innerHTML = "";
  if (!IS_ADMIN && !IS_FINANCE && !IS_VIEWER) { view.append(el("div", { className: "card" }, el("div", { className: "body" }, el("div", { className: "empty", textContent: "Finance / Head Office only." })))); return; }

  // ================= INGREDIENT PRICE LIST (CSV) =================
  const ingCard = el("div", { className: "card" });
  ingCard.append(el("h2", { textContent: "Ingredient price list" }));
  const ib = el("div", { className: "body" });
  ib.append(el("p", { style: "margin:0 0 10px;font-size:14px;line-height:1.5;color:#333", textContent: "Upload a CSV of ingredient prices (Ingredient, Unit, Price). Uploading updates the price of any ingredient already on the list (matched by name) and adds new ones — so every dish using an ingredient recalculates automatically when you re-upload. Tick “Locked” to keep an ingredient's price fixed; a CSV upload won't change a locked ingredient." }));
  const ig = el("div", { className: "formgrid" });
  const fileI = el("input", { type: "file", accept: ".csv,text/csv" });
  ig.append(fieldWrap("CSV (Ingredient, Unit, Price)", fileI));
  ib.append(ig);
  const umsg = el("span", { className: "msg" });
  const upBtn = el("button", { className: "btn", textContent: "Upload / update prices" });
  const tplBtn = el("button", { className: "btn ghost", textContent: "Download template" });
  ib.append(el("div", { className: "actions" }, [upBtn, tplBtn, umsg]));
  const searchI = el("input", { type: "search", placeholder: "Search ingredient…", style: "width:100%;padding:9px;margin:10px 0 0;box-sizing:border-box" });
  ib.append(searchI);
  ib.append(el("div", { className: "tablewrap ing-wrap" }));
  ingCard.append(ib); view.append(ingCard);

  tplBtn.onclick = () => {
    const csv = "Ingredient,Unit,Price\r\nChicken Thigh,kg,8.50\r\nBurger Bun,ea,0.40\r\n";
    const a = el("a", { href: URL.createObjectURL(new Blob([csv], { type: "text/csv" })), download: "ingredient_prices_template.csv" });
    document.body.append(a); a.click(); a.remove();
  };

  upBtn.onclick = async () => {
    const f = fileI.files && fileI.files[0];
    if (!f) { umsg.textContent = "Choose a CSV file."; umsg.className = "msg err"; return; }
    upBtn.disabled = true; umsg.textContent = "Reading…"; umsg.className = "msg";
    let rows; try { rows = csvParse(await f.text()); } catch (e) { upBtn.disabled = false; umsg.textContent = "Could not read file."; umsg.className = "msg err"; return; }
    if (rows.length < 2) { upBtn.disabled = false; umsg.textContent = "CSV has no data rows."; umsg.className = "msg err"; return; }
    const head = rows[0].map(h => h.trim().toLowerCase());
    const find = (...k) => head.findIndex(h => k.some(x => h.includes(x)));
    const iName = find("ingredient", "item", "name"), iUnit = find("unit", "uom"), iPrice = find("price", "cost", "rate");
    if (iName < 0 || iPrice < 0) { upBtn.disabled = false; umsg.textContent = "Need an Ingredient column and a Price column."; umsg.className = "msg err"; return; }
    const seen = {}; const records = [];
    rows.slice(1).forEach(r => {
      const name = (r[iName] || "").trim(); if (!name) return;
      const key = name.toLowerCase(); if (seen[key]) return; seen[key] = 1;
      records.push({ name, unit: iUnit >= 0 ? (r[iUnit] || "").trim() || null : null, price: costNum(r[iPrice]) });
    });
    if (!records.length) { upBtn.disabled = false; umsg.textContent = "No valid rows."; umsg.className = "msg err"; return; }
    // Locked ingredients keep their current price/unit — skip them on upload.
    const lockedSet = new Set(COST_ING.filter(x => x.locked).map(x => (x.name || "").toLowerCase()));
    const toSave = records.filter(r => !lockedSet.has(r.name.toLowerCase()));
    const skipped = records.length - toSave.length;
    if (!toSave.length) { upBtn.disabled = false; umsg.textContent = "Nothing updated — all matching ingredients are locked."; umsg.className = "msg err"; return; }
    umsg.textContent = "Saving " + toSave.length + " ingredients…";
    const { error } = await sb.from("costing_ingredients").upsert(toSave, { onConflict: "name" });
    upBtn.disabled = false;
    if (error) { umsg.textContent = error.message; umsg.className = "msg err"; return; }
    umsg.textContent = "Updated ✓ (" + toSave.length + " ingredients" + (skipped ? ", " + skipped + " locked skipped" : "") + ")"; umsg.className = "msg ok";
    fileI.value = ""; await loadIngredients(); drawIngredients(searchI.value); loadDishes();
  };

  function drawIngredients(term) {
    const tw = ingCard.querySelector(".ing-wrap");
    const t = (term || "").trim().toLowerCase();
    const list = COST_ING.filter(x => !t || (x.name && x.name.toLowerCase().includes(t)));
    if (!COST_ING.length) { tw.innerHTML = "<div class='empty'>No ingredients yet — upload a CSV.</div>"; return; }
    if (!list.length) { tw.innerHTML = "<div class='empty'>No ingredient matches “" + term + "”.</div>"; return; }
    const table = el("table");
    table.append(el("thead", {}, el("tr", {}, ["Ingredient", "Unit", "Price $", "Locked", ""].map(h => el("th", { textContent: h })))));
    const b = el("tbody");
    list.forEach(x => {
      const pI = el("input", { type: "number", step: "0.0001", value: x.price != null ? x.price : "", style: "width:100px" });
      pI.onchange = async () => { const v = pI.value === "" ? null : Number(pI.value); await sb.from("costing_ingredients").update({ price: v }).eq("id", x.id); x.price = v; COST_PRICE[x.name.toLowerCase()] = v; loadDishes(); };
      const lockBox = el("input", { type: "checkbox" }); lockBox.checked = !!x.locked;
      lockBox.onchange = async () => { await sb.from("costing_ingredients").update({ locked: lockBox.checked }).eq("id", x.id); x.locked = lockBox.checked; };
      b.append(el("tr", {}, [
        el("td", { textContent: x.name }),
        el("td", { textContent: x.unit || "" }),
        el("td", {}, pI),
        el("td", { style: "text-align:center" }, lockBox),
        el("td", {}, el("button", { className: "btn ghost small", textContent: "Delete", onclick: async () => { if (!confirm("Delete " + x.name + "?")) return; await sb.from("costing_ingredients").delete().eq("id", x.id); await loadIngredients(); drawIngredients(searchI.value); loadDishes(); } }))
      ]));
    });
    table.append(b); tw.innerHTML = ""; tw.append(table);
  }
  searchI.oninput = () => drawIngredients(searchI.value);

  // ================= DISHES =================
  const addCard = el("div", { className: "card" });
  addCard.append(el("h2", { textContent: "Add a dish" }));
  const ab = el("div", { className: "body" });
  const ag = el("div", { className: "formgrid" });
  const aItem = el("input", { type: "text" });
  const aBrand = el("select"); COST_BRANDS.forEach(bn => aBrand.append(el("option", { value: bn, textContent: bn })));
  const aSell = el("input", { type: "number", step: "0.01" });
  const aGp = el("input", { type: "number", step: "0.1", value: "65" });
  ag.append(fieldWrap("Dish", aItem), fieldWrap("Brand", aBrand), fieldWrap("Selling price $", aSell), fieldWrap("Target GP %", aGp));
  ab.append(ag);
  const amsg = el("span", { className: "msg" });
  const addBtn = el("button", { className: "btn", textContent: "Add dish" });
  ab.append(el("div", { className: "actions" }, [addBtn, amsg]));
  addCard.append(ab); view.append(addCard);
  addBtn.onclick = async () => {
    if (!aItem.value.trim()) { amsg.textContent = "Dish name is required."; amsg.className = "msg err"; return; }
    const { error } = await sb.from("costing_dishes").insert([{ item: aItem.value.trim(), brand: aBrand.value, selling_price: aSell.value === "" ? null : Number(aSell.value), target_gp: aGp.value === "" ? null : Number(aGp.value) }]);
    if (error) { amsg.textContent = error.message; amsg.className = "msg err"; return; }
    amsg.textContent = "Added ✓"; amsg.className = "msg ok"; aItem.value = ""; aSell.value = ""; aGp.value = "65"; loadDishes();
  };

  const dishCard = el("div", { className: "card" });
  dishCard.append(el("h2", { textContent: "Dish costings" }));
  const db = el("div", { className: "body" });
  const dwrap = el("div"); db.append(dwrap);
  dishCard.append(db); view.append(dishCard);

  // ingredient datalist for recipe search
  const dl = el("datalist", { id: "ing-datalist" });
  view.append(dl);
  function fillDatalist() { dl.innerHTML = ""; COST_ING.forEach(x => dl.append(el("option", { value: x.name }))); }

  async function loadIngredients() {
    const { data } = await sb.from("costing_ingredients").select("*").order("name");
    COST_ING = data || []; COST_PRICE = {};
    COST_ING.forEach(x => { COST_PRICE[(x.name || "").toLowerCase()] = x.price; });
    fillDatalist();
  }
  const lineCost = l => { const p = COST_PRICE[(l.ingredient_name || "").toLowerCase()]; return (p != null && l.quantity != null) ? Number(p) * Number(l.quantity) : null; };

  function dishBlock(d) {
    const lines = d.costing_dish_lines || [];
    const cost = lines.reduce((a, l) => a + (lineCost(l) || 0), 0);
    const price = d.selling_price;
    const fcPct = foodPct(cost, price);                                                      // actual food cost %
    const gp = (price != null && Number(price) > 0) ? (Number(price) - cost) / Number(price) * 100 : null;  // actual GP %
    const tgt = d.target_gp;
    const pass = (gp != null && tgt != null) ? (gp >= Number(tgt)) : null;
    const det = el("details", { className: "order-row" });
    const sum = el("summary");
    sum.append(el("span", { textContent: d.item }));
    sum.append(el("span", { className: "ord-total", textContent: "Cost $" + cost.toFixed(2) }));
    if (price != null) sum.append(el("span", { style: "margin-left:10px;color:#141414", textContent: "Sell $" + Number(price).toFixed(2) }));
    if (gp != null) sum.append(el("span", { style: "margin-left:10px;color:#555", textContent: "GP " + gp.toFixed(1) + "%" }));
    if (pass != null) sum.append(el("span", { className: "badge " + (pass ? "ok" : "bad"), style: "margin-left:10px", textContent: pass ? "PASS" : "OVER" }));
    const delTop = el("button", { className: "btn ghost small", style: "margin-left:auto", textContent: "✕ Delete" });
    delTop.onclick = (ev) => { ev.preventDefault(); ev.stopPropagation(); (async () => { if (!confirm("Delete " + d.item + "?")) return; await sb.from("costing_dishes").delete().eq("id", d.id); loadDishes(); })(); };
    sum.append(delTop);
    det.append(sum);

    const tbl = el("table");
    tbl.append(el("thead", {}, el("tr", {}, ["Ingredient", "Qty", "Unit price $", "Line $", ""].map(h => el("th", { textContent: h })))));
    const tb = el("tbody");
    lines.forEach(l => {
      const up = COST_PRICE[(l.ingredient_name || "").toLowerCase()];
      const qEdit = el("input", { type: "number", step: "0.0001", value: l.quantity != null ? l.quantity : "", style: "width:80px" });
      qEdit.onchange = async () => { await sb.from("costing_dish_lines").update({ quantity: qEdit.value === "" ? null : Number(qEdit.value) }).eq("id", l.id); loadDishes(); };
      tb.append(el("tr", {}, [
        el("td", { textContent: l.ingredient_name }),
        el("td", {}, qEdit),
        el("td", { textContent: up != null ? "$" + Number(up).toFixed(2) : "—" }),
        el("td", { textContent: lineCost(l) != null ? "$" + lineCost(l).toFixed(2) : "—" }),
        el("td", {}, el("button", { className: "btn ghost small", textContent: "✕", onclick: async () => { await sb.from("costing_dish_lines").delete().eq("id", l.id); loadDishes(); } }))
      ]));
    });
    tbl.append(tb); det.append(tbl);

    // add ingredient line
    const ingIn = el("input", { type: "text", placeholder: "Search ingredient…", list: "ing-datalist", style: "width:200px" });
    const qIn = el("input", { type: "number", step: "0.0001", placeholder: "Qty", style: "width:90px" });
    const lmsg = el("span", { className: "msg" });
    const addLine = el("button", { className: "btn ghost small", textContent: "Add ingredient", onclick: async () => {
      const nm = ingIn.value.trim(); if (!nm) { lmsg.textContent = "Pick an ingredient."; lmsg.className = "msg err"; return; }
      if (!(nm.toLowerCase() in COST_PRICE)) { lmsg.textContent = "Not on the ingredient list."; lmsg.className = "msg err"; return; }
      const { error } = await sb.from("costing_dish_lines").insert([{ dish_id: d.id, ingredient_name: nm, quantity: qIn.value === "" ? null : Number(qIn.value) }]);
      if (error) { lmsg.textContent = error.message; lmsg.className = "msg err"; return; }
      loadDishes();
    }});
    det.append(el("div", { className: "actions", style: "margin-top:8px" }, [ingIn, qIn, addLine, lmsg]));

    // selling price + target GP% + PASS/OVER + delete
    const spI = el("input", { type: "number", step: "0.01", value: price != null ? price : "", style: "width:100px" });
    spI.onchange = async () => { await sb.from("costing_dishes").update({ selling_price: spI.value === "" ? null : Number(spI.value) }).eq("id", d.id); loadDishes(); };
    const gpI = el("input", { type: "number", step: "0.1", value: tgt != null ? tgt : "", style: "width:90px" });
    gpI.onchange = async () => { await sb.from("costing_dishes").update({ target_gp: gpI.value === "" ? null : Number(gpI.value) }).eq("id", d.id); loadDishes(); };
    det.append(el("div", { className: "actions", style: "margin-top:8px;flex-wrap:wrap" }, [
      fieldWrap("Selling price $", spI),
      fieldWrap("Target GP %", gpI),
      el("span", { style: "align-self:center;color:#555", textContent: fcPct == null ? "" : "Food cost " + fcPct.toFixed(1) + "%  ·  actual GP " + (gp == null ? "—" : gp.toFixed(1) + "%") }),
      pass == null ? el("span", {}) : el("span", { style: "align-self:center;font-weight:700;color:" + (pass ? "#1a7f37" : "#c0392b"), textContent: pass ? "PASS — meets target GP" : "OVER — below target GP" }),
      el("button", { className: "btn ghost small", textContent: "Delete dish", onclick: async () => { if (!confirm("Delete " + d.item + "?")) return; await sb.from("costing_dishes").delete().eq("id", d.id); loadDishes(); } })
    ]));
    return det;
  }

  async function loadDishes() {
    dwrap.innerHTML = "<div class='empty'>Loading…</div>";
    const { data, error } = await sb.from("costing_dishes").select("*, costing_dish_lines(*)").order("item");
    if (error) { dwrap.innerHTML = `<div class='empty'>${error.message}</div>`; return; }
    const dishes = data || [];
    if (!dishes.length) { dwrap.innerHTML = "<div class='empty'>No dishes yet — add one above.</div>"; return; }
    // group & sort by brand (brands in their set order, then any others A→Z)
    const groups = {};
    dishes.forEach(d => { const bn = d.brand || "(No brand)"; (groups[bn] = groups[bn] || []).push(d); });
    const order = Object.keys(groups).sort((a, b) => {
      const ia = COST_BRANDS.indexOf(a), ib = COST_BRANDS.indexOf(b);
      if (ia !== -1 || ib !== -1) return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
      return a.localeCompare(b);
    });
    dwrap.innerHTML = "";
    order.forEach(bn => {
      dwrap.append(el("div", { className: "cat-group", style: "margin-top:14px;font-weight:700", textContent: bn }));
      groups[bn].forEach(d => dwrap.append(dishBlock(d)));
    });
  }

  await loadIngredients();
  drawIngredients("");
  loadDishes();
}

/* ===================== FIRE INSPECTION (everyone can upload) ===================== */
async function renderFireInspection(view) {
  view.innerHTML = "";
  try { const { data } = await sb.rpc("all_sites"); ALL_SITES = data || []; } catch (e) { ALL_SITES = SITES.slice(); }

  const intro = el("div", { className: "card" });
  intro.append(el("h2", { textContent: "Fire Inspection" }));
  const ib = el("div", { className: "body" });
  ib.append(el("p", { style: "margin:0 0 8px;font-size:14px;line-height:1.5;color:#333", textContent: "Upload the receipt or certificate from your site's most recent fire safety inspection. Each site is responsible for keeping its current fire inspection record here so it can be produced on request during an audit or council visit." }));
  ib.append(el("p", { style: "margin:0;font-size:14px;line-height:1.5;color:#333", textContent: "Take a clear photo of the receipt and upload it for your site. The image will show below." }));
  intro.append(ib); view.append(intro);

  // ---- upload (everyone) ----
  const card = el("div", { className: "card" });
  card.append(el("h2", { textContent: "Upload fire inspection receipt" }));
  const b = el("div", { className: "body" });
  const grid = el("div", { className: "formgrid" });
  let siteSel = null;
  if (IS_ADMIN || IS_FINANCE || IS_VIEWER) {
    siteSel = el("select");
    siteSel.append(el("option", { value: "", textContent: "— site —" }));
    ALL_SITES.forEach(s => siteSel.append(el("option", { value: s.id, textContent: `${s.code} · ${s.name}` })));
    grid.append(fieldWrap("Site", siteSel));
  }
  const titleI = el("input", { type: "text", placeholder: "e.g. Fire inspection – Nov 2026" });
  const fileI = el("input", { type: "file", accept: "image/*", multiple: true });
  grid.append(fieldWrap("Title", titleI), fieldWrap("Image(s)", fileI));
  b.append(grid);
  if (!IS_ADMIN && !IS_FINANCE) b.append(el("div", { className: "sub", textContent: MY_SITE ? ("Uploading for: " + MY_SITE.code + " · " + MY_SITE.name) : "No site is linked to your login." }));
  const msg = el("span", { className: "msg" });
  const save = el("button", { className: "btn", textContent: "Upload" });
  b.append(el("div", { className: "actions" }, [save, msg]));
  card.append(b); view.append(card);

  save.onclick = async () => {
    const site_id = siteSel ? Number(siteSel.value) : (MY_SITE && MY_SITE.id);
    const files = Array.from(fileI.files || []);
    if (!site_id) { msg.textContent = "Choose a site."; msg.className = "msg err"; return; }
    if (!files.length) { msg.textContent = "Choose at least one image."; msg.className = "msg err"; return; }
    save.disabled = true; msg.textContent = "Uploading…"; msg.className = "msg";
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      const path = site_id + "/" + Date.now() + "_" + i + "_" + f.name.replace(/[^a-zA-Z0-9._-]/g, "");
      const { error: upErr } = await sb.storage.from("fire").upload(path, f);
      if (upErr) { save.disabled = false; msg.textContent = "Upload: " + upErr.message; msg.className = "msg err"; return; }
      const { error } = await sb.from("fire_inspection").insert([{ site_id, title: titleI.value || f.name, file_path: path }]);
      if (error) { save.disabled = false; msg.textContent = error.message; msg.className = "msg err"; return; }
    }
    save.disabled = false; msg.textContent = "Uploaded ✓"; msg.className = "msg ok";
    titleI.value = ""; fileI.value = "";
    loadFireList(listCard, { site: siteSel ? siteSel.value : "" });
  };

  // ---- list ----
  const listCard = el("div", { className: "card" });
  listCard.append(el("h2", { textContent: "Fire inspection receipts" }));
  const lb = el("div", { className: "body" });
  const filters = el("div", { className: "filters" });
  const fSite = el("select");
  fSite.append(el("option", { value: "", textContent: "All sites" }));
  ALL_SITES.forEach(s => fSite.append(el("option", { value: s.id, textContent: `${s.code} · ${s.name}` })));
  filters.append(fieldWrap("Site", fSite),
    el("button", { className: "btn ghost", textContent: "View", onclick: () => loadFireList(listCard, { site: fSite.value }) }));
  lb.append(filters);
  const wrap = el("div"); lb.append(wrap);
  listCard.append(lb); view.append(listCard);
  loadFireList(listCard, {});
}

async function loadFireList(card, flt = {}) {
  const wrap = card.querySelector(".body > div:last-child");
  wrap.innerHTML = "<div class='empty'>Loading…</div>";
  let q = sb.from("fire_inspection").select("*").order("created_at", { ascending: false }).limit(500);
  if (flt.site) q = q.eq("site_id", flt.site);
  const { data, error } = await q;
  if (error) { wrap.innerHTML = `<div class='empty'>${error.message}</div>`; return; }
  const rows = data || [];
  if (!rows.length) { wrap.innerHTML = "<div class='empty'>No fire inspection receipts yet.</div>"; return; }
  wrap.innerHTML = "";
  rows.forEach(r => {
    const url = sb.storage.from("fire").getPublicUrl(r.file_path).data.publicUrl;
    const canDelete = IS_ADMIN || (MY_SITE && r.site_id === MY_SITE.id);
    const block = el("div", { style: "margin:0 0 22px;padding-bottom:16px;border-bottom:1px solid #eee" });
    const headRow = el("div", { style: "display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:8px" });
    headRow.append(el("div", {}, [
      el("strong", { textContent: r.title || "Fire inspection" }),
      el("span", { style: "color:#777;margin-left:8px;font-size:13px", textContent: allSiteName(r.site_id) + " · " + new Date(r.created_at).toLocaleDateString() })
    ]));
    const actions = el("div", {}, [ el("a", { className: "btn ghost small", href: url, target: "_blank", textContent: "Open full size" }) ]);
    if (canDelete) actions.append(el("button", { className: "btn ghost small", textContent: "Delete", style: "margin-left:6px", onclick: async () => {
      if (!confirm("Delete this fire inspection receipt?")) return;
      await sb.storage.from("fire").remove([r.file_path]);
      await sb.from("fire_inspection").delete().eq("id", r.id);
      loadFireList(card, flt);
    }}));
    headRow.append(actions);
    block.append(headRow);
    block.append(el("img", { src: url, alt: r.title || "Fire inspection", style: "max-width:100%;height:auto;border:1px solid #ddd;border-radius:6px" }));
    wrap.append(block);
  });
}

/* ===================== INVENTORY (Drinks + Packaging) ===================== */
const INV = {
  drinks: {
    title: "Drinks Inventory",
    desc: "Each brand's drinks product list is set by Head Office. Your site records its own Stocktake and Orders for each product.",
    stockUnits: ["case", "pieces"], orderUnits: ["case", "pieces"],
    reorder: ["only 1 case left", "only 2 cases left", "only 15 pieces left", "only 10 pcs left", "only 5 pcs left", "only less than 5 pcs left"],
    holiday: ["Keep / as is", "add 1 case", "add 2 cases", "add 5 cases"],
    inclusionLabel: "Fridge inclusion", branded: null, movement: null
  },
  packaging: {
    title: "Packaging",
    desc: "Each brand's packaging product list is set by Head Office. Your site records its own Stocktake and Orders for each product.",
    stockUnits: ["box", "pack", "piece"], orderUnits: ["box", "pack", "piece"],
    reorder: ["only 10 pack left", "only 15 pack left", "only 5 pcs left"],
    holiday: ["Keep / as is", "add 1 box/piece", "add 2 boxes/pieces", "add 5 boxes/pieces"],
    inclusionLabel: "Shelf inclusion", branded: ["Branded", "Unbranded"], movement: ["FAST", "SLOW"],
    supplier: ["CPG", "SUPPLYDASH", "BNE"]
  }
};
function invSel(options, value, blank) {
  const s = el("select");
  if (blank !== false) s.append(el("option", { value: "", textContent: "—" }));
  (options || []).forEach(o => s.append(el("option", { value: o, textContent: o })));
  if (value != null) s.value = value;
  return s;
}
function fmtWhen(iso) {
  try { const d = new Date(iso); return d.toLocaleDateString() + " " + d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }); }
  catch (e) { return iso || ""; }
}

async function renderInventory(view, type) {
  view.innerHTML = "";
  const cfg = INV[type];
  const canSet = IS_ADMIN || IS_MANAGER;     // weekly consumption, reorder, holiday
  const canAttr = IS_ADMIN;                  // name, photo, inclusion, branded, movement, add/delete
  try { const { data } = await sb.rpc("all_sites"); ALL_SITES = data || []; } catch (e) { ALL_SITES = SITES.slice(); }

  const intro = el("div", { className: "card" });
  intro.append(el("h2", { textContent: cfg.title }));
  const ib = el("div", { className: "body" });
  ib.append(el("p", { style: "margin:0 0 8px;font-size:14px;line-height:1.5;color:#333", textContent: cfg.desc }));
  ib.append(el("p", { style: "margin:0;font-size:14px;line-height:1.5;color:#333", textContent: "How to use: enter this week's stocktake count and any order quantity for each product, attach a screenshot showing the order was placed with the supplier, then press Submit. Make sure the screenshot matches the quantities you entered." }));
  intro.append(ib);
  view.append(intro);

  // ---- admin: add product ----
  if (IS_ADMIN) {
    const ac = el("div", { className: "card" });
    ac.append(el("h2", { textContent: "Add product" }));
    const b = el("div", { className: "body" });
    const g = el("div", { className: "formgrid" });
    const pBrand = invSel(COST_BRANDS, null, false);
    const pName = el("input", { type: "text" });
    const pPhoto = el("input", { type: "file", accept: "image/*" });
    const pIncl = invSel(["Yes", "No"]);
    g.append(fieldWrap("Brand", pBrand), fieldWrap("Product name", pName), fieldWrap("Photo", pPhoto),
      fieldWrap(cfg.inclusionLabel, pIncl));
    let pBranded = null, pMove = null, pSupplier = null;
    if (type === "packaging") {
      pBranded = invSel(cfg.branded); pMove = invSel(cfg.movement); pSupplier = invSel(cfg.supplier);
      g.append(fieldWrap("Branded / Unbranded", pBranded), fieldWrap("Movement level", pMove), fieldWrap("Supplier", pSupplier));
    }
    b.append(g);
    b.append(el("div", { className: "sub", textContent: "Weekly consumption, reorder point and holiday order are set per site in the table below." }));
    const amsg = el("span", { className: "msg" });
    const addBtn = el("button", { className: "btn", textContent: "Add product" });
    b.append(el("div", { className: "actions" }, [addBtn, amsg]));
    ac.append(b); view.append(ac);
    addBtn.onclick = async () => {
      if (!pBrand.value || !pName.value.trim()) { amsg.textContent = "Brand and product name are required."; amsg.className = "msg err"; return; }
      addBtn.disabled = true; amsg.textContent = "Saving…"; amsg.className = "msg";
      let photo_url = null;
      const f = pPhoto.files && pPhoto.files[0];
      if (f) {
        const path = type + "/" + Date.now() + "_" + f.name.replace(/[^a-zA-Z0-9._-]/g, "");
        const { error: ue } = await sb.storage.from("inventory").upload(path, f);
        if (ue) { addBtn.disabled = false; amsg.textContent = "Photo: " + ue.message; amsg.className = "msg err"; return; }
        photo_url = sb.storage.from("inventory").getPublicUrl(path).data.publicUrl;
      }
      const { error } = await sb.from("inventory_products").insert([{
        type, brand: pBrand.value, name: pName.value.trim(), photo_url,
        inclusion: pIncl.value || null, branded: pBranded ? pBranded.value || null : null,
        movement: pMove ? pMove.value || null : null, supplier: pSupplier ? pSupplier.value || null : null
      }]);
      addBtn.disabled = false;
      if (error) { amsg.textContent = error.message; amsg.className = "msg err"; return; }
      amsg.textContent = "Added ✓"; amsg.className = "msg ok";
      pName.value = ""; pPhoto.value = "";
      loadInv();
    };
  }

  // ---- brand / site context ----
  const ctx = el("div", { className: "card" });
  const cb = el("div", { className: "body" });
  const cg = el("div", { className: "filters" });
  // "Recorded by" — who is logging the stocktake / order (saved on each entry)
  const countBy = el("select"); countBy.append(el("option", { value: "", textContent: "— recorded by —" }));
  Array.from(new Set(EMPLOYEES.map(e => e.name))).sort((x, y) => x.localeCompare(y)).forEach(n => countBy.append(el("option", { value: n, textContent: n })));
  let brandSel = null, siteSel = null;
  if (IS_ADMIN || IS_FINANCE || IS_VIEWER) {
    brandSel = invSel(COST_BRANDS, COST_BRANDS[0], false);
    siteSel = el("select"); siteSel.append(el("option", { value: "", textContent: "— select site to enter stock —" }));
    ALL_SITES.forEach(s => siteSel.append(el("option", { value: s.id, textContent: `${s.code} · ${s.name}` })));
    cg.append(fieldWrap("Brand", brandSel), fieldWrap("Site", siteSel), fieldWrap("Recorded by", countBy),
      el("button", { className: "btn ghost", textContent: "Load", onclick: () => loadInv() }));
    cb.append(cg);
  } else {
    cb.append(el("div", { className: "sub", textContent: (MY_SITE ? ("Your site: " + MY_SITE.code + " · " + MY_SITE.name + "  (brand: " + (MY_SITE.brand || "—") + ")") : "No site is linked to your login.") }));
    cg.append(fieldWrap("Recorded by", countBy));
    cb.append(cg);
  }
  ctx.append(cb); view.append(ctx);

  let entries = {};   // product_id -> input refs (rebuilt each load, submitted together)
  const listCard = el("div", { className: "card" });
  listCard.append(el("h2", { textContent: "Products — enter stocktake & order, then submit" }));
  const lb = el("div", { className: "body" });
  lb.append(el("div", { className: "tablewrap" }));
  // persistent checkout bar — always on screen, never removed by a table redraw
  const barMsg = el("span", { className: "msg" });
  const proofIn = el("input", { type: "file", accept: "image/*,application/pdf" });
  const submitBtn = el("button", { className: "btn", textContent: "Submit stocktake & orders" });
  lb.append(el("div", { className: "order-total", style: "flex-wrap:wrap;gap:10px" }, [
    el("div", { style: "display:flex;align-items:center;gap:6px" }, [el("span", { className: "sub", textContent: "Order screenshot:" }), proofIn]),
    submitBtn, barMsg
  ]));
  listCard.append(lb); view.append(listCard);
  submitBtn.onclick = async () => {
    const site_id = curSite();
    if (!site_id) { barMsg.textContent = "Select a site first."; barMsg.className = "msg err"; return; }
    const filled = Object.values(entries).filter(e => e.stQ.value !== "" || e.orQ.value !== "");
    if (!filled.length) { barMsg.textContent = "Enter a stocktake or order for at least one item."; barMsg.className = "msg err"; return; }
    const hasOrder = filled.some(e => e.orQ.value !== "" && Number(e.orQ.value) > 0);
    const proofFile = proofIn.files && proofIn.files[0];
    if (hasOrder && !proofFile) { barMsg.textContent = "Attach a screenshot of the placed order before submitting."; barMsg.className = "msg err"; return; }
    submitBtn.disabled = true; barMsg.textContent = "Submitting…"; barMsg.className = "msg";
    const who = countBy.value || null, at = new Date().toISOString();
    const batch_id = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : String(Date.now());
    let proof_url = null;
    if (proofFile) {
      const pPath = "proof/" + site_id + "/" + Date.now() + "_" + proofFile.name.replace(/[^a-zA-Z0-9._-]/g, "");
      const { error: pe } = await sb.storage.from("inventory").upload(pPath, proofFile);
      if (pe) { submitBtn.disabled = false; barMsg.textContent = "Screenshot upload: " + pe.message; barMsg.className = "msg err"; return; }
      proof_url = sb.storage.from("inventory").getPublicUrl(pPath).data.publicUrl;
    }
    const payload = filled.map(e => ({
      product_id: e.p.id, site_id: Number(site_id), batch_id, proof_url,
      stocktake: e.stQ.value === "" ? null : Number(e.stQ.value), stocktake_unit: e.stU.value || null,
      orders: e.orQ.value === "" ? null : Number(e.orQ.value), orders_unit: e.orU.value || null,
      recorded_by: who
    }));
    const { error: le } = await sb.from("inventory_logs").insert(payload);
    if (le) { submitBtn.disabled = false; barMsg.textContent = le.message; barMsg.className = "msg err"; return; }
    await Promise.all(payload.map(r => {
      const snap = { product_id: r.product_id, site_id: Number(site_id) };
      if (r.stocktake != null) { snap.stocktake = r.stocktake; snap.stocktake_unit = r.stocktake_unit; snap.stocktake_at = at; }
      if (r.orders != null) { snap.orders = r.orders; snap.orders_unit = r.orders_unit; snap.orders_at = at; }
      return sb.from("inventory_stock").upsert(snap, { onConflict: "product_id,site_id" });
    }));
    barMsg.textContent = "Submitted ✓ (" + payload.length + " item" + (payload.length > 1 ? "s" : "") + ")"; barMsg.className = "msg ok";
    proofIn.value = "";
    loadInv(); loadHistory();
  };

  const histCard = el("div", { className: "card" });
  histCard.append(el("h2", { textContent: "Recent submissions" }));
  histCard.append(el("div", { className: "body" }));
  view.append(histCard);

  function curBrand() { return brandSel ? brandSel.value : (MY_SITE && MY_SITE.brand); }
  function curSite() { return siteSel ? siteSel.value : (MY_SITE && MY_SITE.id); }

  async function loadInv() {
    const tw = listCard.querySelector(".tablewrap");
    const brand = curBrand(), site_id = curSite();
    entries = {};
    submitBtn.disabled = true; barMsg.textContent = ""; barMsg.className = "msg";
    tw.innerHTML = "<div class='empty'>Loading…</div>";
    if (!brand) { tw.innerHTML = "<div class='empty'>No brand set for your site.</div>"; return; }
    const { data: prods, error } = await sb.from("inventory_products").select("*").eq("type", type).eq("brand", brand).order("name");
    if (error) { tw.innerHTML = `<div class='empty'>${error.message}</div>`; return; }
    const stockMap = {};
    if (site_id) { const { data: st } = await sb.from("inventory_stock").select("*").eq("site_id", site_id); (st || []).forEach(s => stockMap[s.product_id] = s); }
    if (!prods || !prods.length) { tw.innerHTML = "<div class='empty'>No products for " + brand + (IS_ADMIN ? " yet — add one above." : ".") + "</div>"; return; }

    const cols = ["Product", "Weekly consumption", "Know when to order", cfg.inclusionLabel];
    if (type === "packaging") cols.push("Branded", "Movement", "Supplier");
    cols.push("Holiday order", "Stocktake & Order");
    if (IS_ADMIN) cols.push("");
    const table = el("table");
    table.append(el("thead", {}, el("tr", {}, cols.map(h => el("th", { textContent: h })))));
    const tb = el("tbody");
    const saveProd = (p, patch) => sb.from("inventory_products").update(patch).eq("id", p.id);
    const buildRow = (p) => {
      const s = stockMap[p.id] || {};
      const canStock = !IS_FINANCE && !IS_VIEWER && !!site_id;    // stocktake + orders (site members)
      const canDemand = canSet && !!site_id;        // consumption/reorder/holiday (admin+managers, per site)
      // Manager-only per-site demand settings (saved on change). Stocktake and
      // Orders are NOT here — each is logged as its own entry (see below).
      const saveDemand = () => sb.from("inventory_stock").upsert({
        product_id: p.id, site_id: Number(site_id),
        weekly_consumption: consI.value || null, reorder_note: reI.value || null, holiday_order: holI.value || null
      }, { onConflict: "product_id,site_id" });

      // product cell — admin can rename and add/replace the photo inline
      let prodCell;
      if (canAttr) {
        const img = p.photo_url
          ? el("img", { src: p.photo_url, alt: p.name, style: "width:40px;height:40px;object-fit:cover;border-radius:4px" })
          : el("div", { style: "width:40px;height:40px;border:1px dashed #ccc;border-radius:4px" });
        const nameI = el("input", { type: "text", value: p.name, style: "width:150px" });
        nameI.onchange = () => { const v = nameI.value.trim(); if (v) { saveProd(p, { name: v }); p.name = v; } };
        const photoIn = el("input", { type: "file", accept: "image/*", style: "display:none" });
        const photoBtn = el("button", { className: "btn ghost small", textContent: p.photo_url ? "Change photo" : "Add photo" });
        photoBtn.onclick = () => photoIn.click();
        photoIn.onchange = async () => {
          const f = photoIn.files && photoIn.files[0]; if (!f) return;
          photoBtn.disabled = true; photoBtn.textContent = "Uploading…";
          const path = type + "/" + Date.now() + "_" + f.name.replace(/[^a-zA-Z0-9._-]/g, "");
          const { error: ue } = await sb.storage.from("inventory").upload(path, f);
          if (ue) { photoBtn.disabled = false; photoBtn.textContent = "Upload failed — retry"; return; }
          const url = sb.storage.from("inventory").getPublicUrl(path).data.publicUrl;
          await saveProd(p, { photo_url: url });
          loadInv();
        };
        prodCell = el("td", {}, el("div", { style: "display:flex;align-items:center;gap:8px;flex-wrap:wrap" }, [img, nameI, photoBtn, photoIn]));
      } else {
        prodCell = el("td", {}, el("div", { style: "display:flex;align-items:center;gap:8px" }, [
          p.photo_url ? el("img", { src: p.photo_url, alt: p.name, style: "width:40px;height:40px;object-fit:cover;border-radius:4px" }) : el("span", {}),
          el("strong", { textContent: p.name })
        ]));
      }
      // per-site: weekly consumption, reorder, holiday
      const consI = el("input", { type: "text", value: s.weekly_consumption || "", style: "width:120px" });
      const reI = invSel(cfg.reorder, s.reorder_note);
      const holI = invSel(cfg.holiday, s.holiday_order);
      [consI, reI, holI].forEach(x => { x.disabled = !canDemand; x.onchange = saveDemand; });
      // product-level attribute: inclusion (admin)
      let inclCell;
      if (canAttr) { const sl = invSel(["Yes", "No"], p.inclusion); sl.onchange = () => saveProd(p, { inclusion: sl.value || null }); inclCell = el("td", {}, sl); }
      else inclCell = el("td", { textContent: p.inclusion || "" });

      const cells = [prodCell, el("td", {}, consI), el("td", {}, reI), inclCell];
      if (type === "packaging") {
        let brCell, mvCell, supCell;
        if (canAttr) { const sl = invSel(cfg.branded, p.branded); sl.onchange = () => saveProd(p, { branded: sl.value || null }); brCell = el("td", {}, sl); } else brCell = el("td", { textContent: p.branded || "" });
        if (canAttr) { const sl = invSel(cfg.movement, p.movement); sl.onchange = () => saveProd(p, { movement: sl.value || null }); mvCell = el("td", {}, sl); } else mvCell = el("td", { textContent: p.movement || "" });
        if (canSet) { const sl = invSel(cfg.supplier, p.supplier); sl.onchange = () => saveProd(p, { supplier: sl.value || null }); supCell = el("td", {}, sl); } else supCell = el("td", { textContent: p.supplier || "" });
        cells.push(brCell, mvCell, supCell);
      }
      cells.push(el("td", {}, holI));

      // per-site STOCKTAKE + ORDER inputs — all rows submitted together below
      const stQ = el("input", { type: "number", step: "0.01", placeholder: "count", style: "width:64px" });
      const stU = invSel(cfg.stockUnits, s.stocktake_unit);
      const orQ = el("input", { type: "number", step: "0.01", placeholder: "qty", style: "width:64px" });
      const orU = invSel(cfg.orderUnits, s.orders_unit);
      [stQ, stU, orQ, orU].forEach(x => { x.disabled = !canStock; });
      entries[p.id] = { p, stQ, stU, orQ, orU };
      const stGroup = el("div", { style: "display:flex;gap:4px;align-items:center" }, [el("span", { className: "sub", textContent: "Stock" }), stQ, stU]);
      const orGroup = el("div", { style: "display:flex;gap:4px;align-items:center" }, [el("span", { className: "sub", textContent: "Order" }), orQ, orU]);
      const cellKids = [el("div", { style: "display:flex;gap:12px;align-items:center;flex-wrap:wrap" }, [stGroup, orGroup])];
      const lastBits = [];
      if (s.stocktake != null) lastBits.push("stock " + s.stocktake + " " + (s.stocktake_unit || ""));
      if (s.orders != null) lastBits.push("order " + s.orders + " " + (s.orders_unit || ""));
      if (lastBits.length) cellKids.push(el("div", { className: "sub", style: "margin-top:4px", textContent: "Last: " + lastBits.join(" · ") + ((s.stocktake_at || s.orders_at) ? " · " + fmtWhen(s.stocktake_at || s.orders_at) : "") }));
      cells.push(el("td", {}, el("div", {}, cellKids)));
      if (IS_ADMIN) cells.push(el("td", {}, el("button", { className: "btn ghost small", textContent: "Delete", onclick: async () => { if (!confirm("Delete " + p.name + "?")) return; await sb.from("inventory_products").delete().eq("id", p.id); loadInv(); } })));
      tb.append(el("tr", {}, cells));
    };
    const groupHeader = (label) => tb.append(el("tr", {}, el("td", { colSpan: cols.length, style: "background:#f3f4f6;font-weight:700;padding:6px 8px" }, label)));
    if (type === "packaging") {
      // group the list by supplier: all CPG together, then SUPPLYDASH, then BNE, then any without one
      const order = (cfg.supplier || []).slice();
      order.forEach(sup => {
        const grp = prods.filter(p => p.supplier === sup);
        if (!grp.length) return;
        groupHeader(sup);
        grp.forEach(buildRow);
      });
      const none = prods.filter(p => !order.includes(p.supplier));
      if (none.length) { groupHeader("(No supplier set)"); none.forEach(buildRow); }
    } else {
      prods.forEach(buildRow);
    }
    const canStock = !IS_FINANCE && !IS_VIEWER && !!site_id;
    table.append(tb); tw.innerHTML = "";
    tw.append(table);
    submitBtn.disabled = !canStock;
    if (!site_id) barMsg.textContent = (IS_ADMIN || IS_FINANCE) ? "Select a site above and press Load to enable submitting." : "No site linked — logging is disabled.";
    else if (IS_FINANCE) barMsg.textContent = "Finance view is read-only.";
    else barMsg.textContent = "";
  }

  async function loadHistory() {
    const hb = histCard.querySelector(".body");
    const site_id = curSite(), brand = curBrand();
    hb.innerHTML = "";
    if (!site_id) { hb.append(el("div", { className: "sub", textContent: "Select a site to see its submissions." })); return; }
    const { data, error } = await sb.from("inventory_logs")
      .select("*, inventory_products(name,type,brand)")
      .eq("site_id", site_id).order("created_at", { ascending: false }).limit(300);
    if (error) { hb.append(el("div", { className: "sub", textContent: error.message })); return; }
    const rows = (data || []).filter(r => r.inventory_products && r.inventory_products.type === type && r.inventory_products.brand === brand);
    if (!rows.length) { hb.append(el("div", { className: "sub", textContent: "No submissions logged yet." })); return; }
    const groups = {};
    rows.forEach(r => { const k = r.batch_id || r.created_at; const grp = (groups[k] = groups[k] || { when: r.created_at, who: r.recorded_by, proof: null, items: [] }); grp.items.push(r); if (r.proof_url && !grp.proof) grp.proof = r.proof_url; });
    Object.values(groups).sort((a, b) => new Date(b.when) - new Date(a.when)).slice(0, 20).forEach(g => {
      const head = el("div", { style: "font-weight:600;margin:12px 0 4px;display:flex;gap:10px;align-items:center;flex-wrap:wrap" }, [el("span", { textContent: fmtWhen(g.when) + (g.who ? " · " + g.who : "") })]);
      if (g.proof) head.append(el("a", { href: g.proof, target: "_blank", className: "btn ghost small", textContent: "View order screenshot" }));
      hb.append(head);
      const t = el("table", { style: "font-size:13px" });
      t.append(el("thead", {}, el("tr", {}, ["Product", "Stocktake", "Ordered"].map(h => el("th", { textContent: h })))));
      const tb2 = el("tbody");
      g.items.forEach(r => tb2.append(el("tr", {}, [
        el("td", { textContent: r.inventory_products.name }),
        el("td", { textContent: r.stocktake != null ? (r.stocktake + " " + (r.stocktake_unit || "")) : "—" }),
        el("td", { textContent: r.orders != null ? (r.orders + " " + (r.orders_unit || "")) : "—" })
      ])));
      t.append(tb2); hb.append(el("div", { className: "tablewrap" }, t));
    });
  }
  loadInv(); loadHistory();
}

/* ===================== OPERATIONS — DAILY CHECKLIST ===================== */
const OPS_CHECKLIST = [
  { title: "1. Compliance Check", items: [
    "FSS certificate (note expiry)",
    "Pest Control (date of most recent visit; frequency monthly/quarterly)",
    "Exhaust Cleaning — filter (weekly), canopy (monthly), exhaust (quarterly)",
    "Halal Certificate (note expiry)",
    "Material Safety Data Sheet (all chemicals have MSDS)",
    "SOPs for all equipment (fryers, mincer, vegetable cutter, etc.)",
    "Probe Thermometer (working?)",
    "Surface Thermometer (working?)",
    "PPE (check stock expiry, replenish if needed)",
    "First Aid Kit (band aids, stock expiry, replenish if needed)",
    "Handwash Area (soap, sanitiser, paper towels; key on towel dispenser)",
    "Fire Blanket (note expiry)",
    "Fire Extinguisher (note expiry)",
    "Exit Light (working & visible; all exits clear)",
    "Waste Log",
    "Temperature Log",
    "Repair Log",
    "Petty Cash Expenses"
  ]},
  { title: "2.1 Personal Hygiene", items: [
    "Employees wash hands before handling food and after any contaminating activity",
    "Staff wear clean clothing and required hair restraints",
    "Sick employees restricted from working with food and food-contact surfaces"
  ]},
  { title: "2.2 Food Storage & Temperature Control", items: [
    "Refrigerated foods stored at or below 4°C",
    "Hot foods kept at or above 60°C until served",
    "Cool room and dry goods shelves (check overstocking and proper storage)"
  ]},
  { title: "2.3 Cleaning & Sanitization", items: [
    "Microfibre towels — food-contact surfaces, utensils, cutting boards cleaned & sanitised after each use",
    "Cleaning/sanitising solutions at correct concentration and used as directed",
    "Dishwashers & glass washers reach proper temperatures with correct detergents and sanitisers"
  ]},
  { title: "2.4 Food Preparation & Handling", items: [
    "Prevent cross-contamination — separate equipment/utensils for raw and cooked foods",
    "Use a food thermometer to reach required minimum internal temperatures",
    "Follow first-in, first-out (FIFO) rule",
    "Proper label (day dots)",
    "Proper lids / cling-wrapped open storage",
    "Taste test (consistency and quality)"
  ]},
  { title: "3.1 Front & Back of House Standards", items: [
    "Store looks clean and inviting from outside (no bins or clutter visible)",
    "Signage free from dirt, debris, litter, grime",
    "Windows free from dirt, debris, litter, grime",
    "Bins free from dirt, debris, litter, grime",
    "Floor free from dirt, debris, litter, grime",
    "Pass area free from dirt, debris, litter, grime",
    "Chairs and seating areas safe, clean and fit for purpose",
    "All sinks fit for purpose"
  ]},
  { title: "3.3 Staff Appearance (FOH: hoop earrings + wedding band; BOH: fixed earrings + wedding band)", items: [
    "Front of House",
    "Back of House (hairnet, cap)",
    "Manager",
    "Headchef"
  ]}
];
const OPS_STATUS = ["Completed", "Incomplete", "Attention Needed"];

async function renderOpsChecklist(view) {
  view.innerHTML = "";
  try { const { data } = await sb.rpc("all_sites"); ALL_SITES = data || []; } catch (e) { ALL_SITES = SITES.slice(); }
  const canSubmit = IS_ADMIN;   // only admin (head office) completes the checklist; everyone else views

  const intro = el("div", { className: "card" });
  intro.append(el("h2", { textContent: "Daily Operations Checklist" }));
  const ib = el("div", { className: "body" });
  if (canSubmit) {
    ib.append(el("p", { style: "margin:0 0 8px;font-size:14px;line-height:1.5;color:#333", textContent: "Choose a site, then work through each item, mark it Completed / Incomplete / Attention Needed, add a note where useful, and attach a photo as evidence where relevant. Press Submit at the bottom to record the checklist." }));
  } else {
    ib.append(el("p", { style: "margin:0 0 8px;font-size:14px;line-height:1.5;color:#333", textContent: "View the daily operations checklists completed by head office. Use the site filter to focus on one site. This record is view-only — only head office can complete or change it." }));
  }
  ib.append(el("p", { style: "margin:0;font-size:13px;line-height:1.5;color:#b45309", textContent: "Note: submitted checklists are kept for 45 days and then removed automatically. Export to CSV if you need a longer record." }));
  intro.append(ib); view.append(intro);

  // ---- context: site (everyone), plus date + recorded-by for admin ----
  const ctx = el("div", { className: "card" });
  const cb = el("div", { className: "body" });
  const cg = el("div", { className: "filters" });
  const dateI = el("input", { type: "date", value: new Date().toISOString().slice(0, 10) });
  const byI = el("select"); byI.append(el("option", { value: "", textContent: "— recorded by —" }));
  Array.from(new Set(EMPLOYEES.map(e => e.name))).sort((x, y) => x.localeCompare(y)).forEach(n => byI.append(el("option", { value: n, textContent: n })));
  const siteSel = el("select");
  siteSel.append(el("option", { value: "", textContent: canSubmit ? "— select site —" : "— all sites —" }));
  ALL_SITES.forEach(s => siteSel.append(el("option", { value: s.id, textContent: `${s.code} · ${s.name}` })));
  siteSel.onchange = () => loadHistory();
  if (canSubmit) {
    cg.append(fieldWrap("Site", siteSel), fieldWrap("Date", dateI), fieldWrap("Recorded by", byI),
      el("button", { className: "btn ghost", textContent: "Load history", onclick: () => loadHistory() }));
  } else {
    cg.append(fieldWrap("Site (filter)", siteSel),
      el("button", { className: "btn ghost", textContent: "Load", onclick: () => loadHistory() }));
  }
  cb.append(cg); ctx.append(cb); view.append(ctx);
  function curSite() { return siteSel.value; }

  // ---- weekly completion grid: which site filled the checklist on which day ----
  // Management oversight — visible to admin and finance only.
  if (IS_ADMIN || IS_FINANCE || IS_VIEWER) {
  const gridCard = el("div", { className: "card" });
  const gh = el("div", { style: "display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap" });
  gh.append(el("h2", { textContent: "Checklist completion (by day & site)" }));
  let weekRef = new Date();
  const weekLbl = el("span", { className: "sub", style: "min-width:160px;text-align:center" });
  const prevBtn = el("button", { className: "btn ghost small", textContent: "‹ Prev week" });
  const thisBtn = el("button", { className: "btn ghost small", textContent: "This week" });
  const nextBtn = el("button", { className: "btn ghost small", textContent: "Next week ›" });
  gh.append(el("div", { style: "display:flex;gap:6px;align-items:center;flex-wrap:wrap" }, [prevBtn, weekLbl, nextBtn, thisBtn]));
  gridCard.append(gh);
  gridCard.append(el("div", { className: "body" }));
  view.append(gridCard);
  prevBtn.onclick = () => { weekRef.setDate(weekRef.getDate() - 7); loadGrid(); };
  nextBtn.onclick = () => { weekRef.setDate(weekRef.getDate() + 7); loadGrid(); };
  thisBtn.onclick = () => { weekRef = new Date(); loadGrid(); };
  function mondayOf(d) { const x = new Date(d); x.setHours(0, 0, 0, 0); const dow = (x.getDay() + 6) % 7; x.setDate(x.getDate() - dow); return x; }
  function ymd(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  async function loadGrid() {
    const gb = gridCard.querySelector(".body");
    gb.innerHTML = "<div class='empty'>Loading…</div>";
    const start = mondayOf(weekRef);
    const days = []; for (let i = 0; i < 7; i++) { const d = new Date(start); d.setDate(start.getDate() + i); days.push(d); }
    weekLbl.textContent = days[0].toLocaleDateString() + " – " + days[6].toLocaleDateString();
    const { data, error } = await sb.from("ops_checklists").select("site_id, entry_date, recorded_by").gte("entry_date", ymd(days[0])).lte("entry_date", ymd(days[6]));
    if (error) { gb.innerHTML = ""; gb.append(el("div", { className: "sub", textContent: error.message })); return; }
    const have = new Set((data || []).map(r => r.site_id + "|" + r.entry_date));
    const dayNames = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    const t = el("table", { style: "font-size:13px" });
    t.append(el("thead", {}, el("tr", {}, ["Site", ...days.map((d, i) => dayNames[i] + " " + (d.getMonth() + 1) + "/" + d.getDate())].map(h => el("th", { textContent: h, style: "text-align:center" })))));
    const tb = el("tbody");
    const sites = (ALL_SITES && ALL_SITES.length) ? ALL_SITES : SITES;
    const today = ymd(new Date());
    sites.forEach(s => {
      const cells = [el("td", { textContent: `${s.code} · ${s.name}` })];
      days.forEach(d => {
        const key = s.id + "|" + ymd(d);
        const done = have.has(key);
        const future = ymd(d) > today;
        cells.push(el("td", { style: "text-align:center;font-weight:700;" + (done ? "color:#16a34a" : future ? "color:#9ca3af" : "color:#dc2626"), textContent: done ? "✓" : future ? "·" : "✗" }));
      });
      tb.append(el("tr", {}, cells));
    });
    t.append(tb); gb.innerHTML = "";
    gb.append(el("div", { className: "tablewrap" }, t));
    gb.append(el("div", { className: "sub", style: "margin-top:6px", textContent: "✓ completed · ✗ not filled in · · upcoming day" }));
  }
  loadGrid();
  }   // end grid (admin/finance only)

  // ---- the checklist form (shown to everyone; editable only by admin) ----
  const lineRefs = [];
  {
    const fc = el("div", { className: "card" });
    fc.append(el("h2", { textContent: canSubmit ? "Today's checklist" : "Checklist (view only)" }));
    const fb = el("div", { className: "body" });
    if (!canSubmit) fb.append(el("div", { className: "sub", style: "margin-bottom:8px;color:#b45309", textContent: "View only — only head office (admin) can set Complete / Incomplete or upload photos." }));
    OPS_CHECKLIST.forEach(sec => {
      fb.append(el("div", { className: "cat-group", style: "margin-top:12px;font-weight:700", textContent: sec.title }));
      sec.items.forEach(item => {
        const statusSel = invSel(OPS_STATUS);
        const noteI = el("input", { type: "text", placeholder: "Note (optional)", style: "flex:1;min-width:140px" });
        const photoIn = el("input", { type: "file", accept: "image/*" });
        const preview = el("img", { title: "Click to enlarge", style: "display:none;width:48px;height:48px;object-fit:cover;border-radius:4px;cursor:pointer;border:1px solid #ddd" });
        if (!canSubmit) { statusSel.disabled = true; noteI.disabled = true; photoIn.disabled = true; }
        preview.onclick = () => { if (preview.src) window.open(preview.src, "_blank"); };
        photoIn.onchange = () => {
          const f = photoIn.files && photoIn.files[0];
          if (f) { preview.src = URL.createObjectURL(f); preview.style.display = "inline-block"; }
          else { preview.style.display = "none"; preview.removeAttribute("src"); }
        };
        lineRefs.push({ section: sec.title, item, statusSel, noteI, photoIn, preview });
        const row = el("div", { style: "padding:8px 0;border-bottom:1px solid #eee" }, [
          el("div", { style: "font-size:14px;margin-bottom:4px", textContent: item }),
          el("div", { style: "display:flex;gap:8px;align-items:center;flex-wrap:wrap" }, [statusSel, noteI, el("div", { style: "display:flex;gap:4px;align-items:center" }, [el("span", { className: "sub", textContent: "Photo:" }), photoIn, preview])])
        ]);
        fb.append(row);
      });
    });
    fc.append(fb); view.append(fc);
    if (canSubmit) {
    const msg = el("span", { className: "msg" });
    const submit = el("button", { className: "btn", textContent: "Submit checklist" });
    fb.append(el("div", { className: "order-total", style: "margin-top:12px" }, [submit, msg]));
    submit.onclick = async () => {
      const site_id = curSite();
      if (!site_id) { msg.textContent = "Select a site first."; msg.className = "msg err"; return; }
      const done = lineRefs.filter(r => r.statusSel.value || r.noteI.value.trim() || (r.photoIn.files && r.photoIn.files[0]));
      if (!done.length) { msg.textContent = "Mark at least one item before submitting."; msg.className = "msg err"; return; }
      submit.disabled = true; msg.textContent = "Submitting…"; msg.className = "msg";
      const { data: head, error: he } = await sb.from("ops_checklists").insert([{ site_id: Number(site_id), entry_date: dateI.value || null, recorded_by: byI.value || null }]).select().single();
      if (he) { submit.disabled = false; msg.textContent = he.message; msg.className = "msg err"; return; }
      const lines = [];
      for (let i = 0; i < done.length; i++) {
        const r = done[i]; let photo_url = null;
        const f = r.photoIn.files && r.photoIn.files[0];
        if (f) {
          const path = "ops/" + site_id + "/" + head.id + "/" + i + "_" + f.name.replace(/[^a-zA-Z0-9._-]/g, "");
          const { error: ue } = await sb.storage.from("ops").upload(path, f);
          if (ue) { submit.disabled = false; msg.textContent = "Photo (" + r.item.slice(0, 30) + "…): " + ue.message; msg.className = "msg err"; return; }
          photo_url = sb.storage.from("ops").getPublicUrl(path).data.publicUrl;
        }
        lines.push({ checklist_id: head.id, section: r.section, item: r.item, status: r.statusSel.value || null, note: r.noteI.value.trim() || null, photo_url });
      }
      const { error: le } = await sb.from("ops_checklist_lines").insert(lines);
      submit.disabled = false;
      if (le) { msg.textContent = le.message; msg.className = "msg err"; return; }
      msg.textContent = "Submitted ✓ (" + lines.length + " items)"; msg.className = "msg ok";
      lineRefs.forEach(r => { r.statusSel.value = ""; r.noteI.value = ""; r.photoIn.value = ""; r.preview.style.display = "none"; r.preview.removeAttribute("src"); });
      loadHistory();
    };
    }   // end if (canSubmit) — submit bar/handler
  }     // end checklist form block

  // ---- recent submissions + CSV ----
  const histCard = el("div", { className: "card" });
  const hh = el("div", { style: "display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap" }, [
    el("h2", { textContent: "Recent checklists (last 45 days)" }),
    el("button", { className: "btn dark", textContent: "Export CSV", onclick: () => opsCSV() })
  ]);
  histCard.append(hh);
  histCard.append(el("div", { className: "body" }));
  view.append(histCard);

  // Delete checklists older than 45 days together with their evidence photos,
  // so the storage bucket never accumulates orphaned images.
  async function purgeOld() {
    const cutoff = new Date(Date.now() - 45 * 86400000).toISOString();
    try {
      const { data: old } = await sb.from("ops_checklists").select("id, ops_checklist_lines(photo_url)").lt("created_at", cutoff);
      if (!old || !old.length) return;
      const paths = [];
      old.forEach(h => (h.ops_checklist_lines || []).forEach(l => {
        if (l.photo_url) { const m = l.photo_url.split("/public/ops/")[1]; if (m) paths.push(decodeURIComponent(m)); }
      }));
      if (paths.length) { try { await sb.storage.from("ops").remove(paths); } catch (e) {} }
      await sb.from("ops_checklists").delete().lt("created_at", cutoff);   // cascades to lines
    } catch (e) {}
  }

  let HIST = [];
  async function loadHistory() {
    const hb = histCard.querySelector(".body");
    hb.innerHTML = "<div class='empty'>Loading…</div>";
    await purgeOld();   // remove >45-day checklists AND their photos (RLS limits scope to own site / admin)
    const site_id = curSite();
    let q = sb.from("ops_checklists").select("*, ops_checklist_lines(*)").order("created_at", { ascending: false }).limit(60);
    if (site_id) q = q.eq("site_id", Number(site_id));
    const { data, error } = await q;
    if (error) { hb.innerHTML = ""; hb.append(el("div", { className: "sub", textContent: error.message })); return; }
    HIST = data || [];
    hb.innerHTML = "";
    if (!HIST.length) { hb.append(el("div", { className: "sub", textContent: site_id ? "No checklists submitted yet." : "Select a site and press Load history." })); return; }
    HIST.forEach(h => {
      const lines = (h.ops_checklist_lines || []);
      const attn = lines.filter(l => l.status === "Attention Needed").length;
      const header = el("div", { style: "font-weight:600;margin:12px 0 4px", textContent: (h.entry_date || (h.created_at || "").slice(0, 10)) + " · " + allSiteName(h.site_id) + (h.recorded_by ? " · " + h.recorded_by : "") + "  (" + lines.length + " items" + (attn ? ", " + attn + " need attention" : "") + ")" });
      hb.append(header);
      const t = el("table", { style: "font-size:13px" });
      t.append(el("thead", {}, el("tr", {}, ["Section", "Item", "Status", "Note", "Photo"].map(x => el("th", { textContent: x })))));
      const tb = el("tbody");
      lines.forEach(l => {
        const sc = l.status === "Completed" ? "ok" : l.status === "Attention Needed" ? "bad" : "pending";
        tb.append(el("tr", {}, [
          el("td", { textContent: l.section || "" }),
          el("td", { textContent: l.item || "" }),
          el("td", {}, l.status ? el("span", { className: "badge " + sc, textContent: l.status }) : el("span", { textContent: "—" })),
          el("td", { textContent: l.note || "" }),
          el("td", {}, l.photo_url ? el("a", { href: l.photo_url, target: "_blank", title: "Click to enlarge" }, el("img", { src: l.photo_url, style: "width:48px;height:48px;object-fit:cover;border-radius:4px;border:1px solid #ddd" })) : el("span", { textContent: "—" }))
        ]));
      });
      t.append(tb); hb.append(el("div", { className: "tablewrap" }, t));
    });
  }
  function opsCSV() {
    if (!HIST.length) return;
    const head = ["Date", "Site", "Recorded by", "Section", "Item", "Status", "Note", "Photo URL"];
    const rows = [];
    HIST.forEach(h => (h.ops_checklist_lines || []).forEach(l => rows.push([
      h.entry_date || (h.created_at || "").slice(0, 10), allSiteName(h.site_id), h.recorded_by || "", l.section || "", l.item || "", l.status || "", l.note || "", l.photo_url || ""
    ])));
    const csv = [head, ...rows].map(a => a.map(v => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\r\n");
    const a = el("a", { href: URL.createObjectURL(new Blob([csv], { type: "text/csv" })), download: "ops_checklist_" + new Date().toISOString().slice(0, 10) + ".csv" });
    document.body.append(a); a.click(); a.remove();
  }
  loadHistory();
}

/* ===================== OPENING & CLOSING PROCEDURES ===================== */
const OPENING_ITEMS = [
  ["platforms", "All delivery & pick-up platforms are working"],
  ["phone", "Phone working"],
  ["clocked_in", "Everyone clocked in"],
  ["tables_wiped", "Tables wiped"],
  ["floor_cleaned", "Floor cleaned"],
  ["specials_ready", "Specials ready"]
];
const CLOSING_FIELDS = [
  ["instore_dockets", "In-store dockets"],
  ["online_pickup", "Online pick-up"],
  ["uber", "Uber"],
  ["doordash", "DoorDash"],
  ["chicken_left", "Chicken pieces left"],
  ["instore_issue", "In-store issue"],
  ["platform_issue", "Platform issue"],
  ["petty_cash", "Petty cash"],
  ["manual_tyro", "Manual Tyro"]
];
const OC_RETAIN_MS = 168 * 3600 * 1000;   // attachments removed after 168 hours (7 days)
const OC_EDIT_MS = 2 * 3600 * 1000;       // report editable for 2 hours after submitting, then locked

async function renderOpenClose(view) {
  view.innerHTML = "";
  try { const { data } = await sb.rpc("all_sites"); ALL_SITES = data || []; } catch (e) { ALL_SITES = SITES.slice(); }
  const canPick = IS_ADMIN || IS_FINANCE || IS_VIEWER;
  const canSubmit = !IS_FINANCE && !IS_VIEWER;   // site / manager / admin enter; finance + viewer view only

  const intro = el("div", { className: "card" });
  intro.append(el("h2", { textContent: "Opening & Closing Report" }));
  intro.append(el("div", { className: "body" }, el("p", { style: "margin:0;font-size:14px;line-height:1.5;color:#333", textContent: "Opening checks and closing figures for your site, side by side — Opening at the start of the day, Closing at the end. Each requires 4 photos. Attached photos are removed automatically after 168 hours (7 days); the reports are kept." })));
  view.append(intro);

  // shared context
  const ctx = el("div", { className: "card" }); const cb = el("div", { className: "body" }); const cg = el("div", { className: "filters" });
  const dateI = el("input", { type: "date", value: new Date().toISOString().slice(0, 10) });
  const byI = el("select"); byI.append(el("option", { value: "", textContent: "— recorded by —" }));
  Array.from(new Set(EMPLOYEES.map(e => e.name))).sort((a, b) => a.localeCompare(b)).forEach(n => byI.append(el("option", { value: n, textContent: n })));
  let siteSel = null;
  if (canPick) {
    siteSel = el("select"); siteSel.append(el("option", { value: "", textContent: IS_ADMIN ? "— select site —" : "— all sites —" }));
    ALL_SITES.forEach(s => siteSel.append(el("option", { value: s.id, textContent: `${s.code} · ${s.name}` })));
    siteSel.onchange = () => panels.forEach(p => p.load());
    cg.append(fieldWrap("Site", siteSel), fieldWrap("Date", dateI), fieldWrap("Recorded by", byI), el("button", { className: "btn ghost", textContent: "Load", onclick: () => panels.forEach(p => p.load()) }));
  } else {
    cg.append(fieldWrap("Date", dateI), fieldWrap("Recorded by", byI));
    cb.append(el("div", { className: "sub", textContent: MY_SITE ? ("Your site: " + MY_SITE.code + " · " + MY_SITE.name) : "No site is linked to your login." }));
  }
  cb.append(cg); ctx.append(cb); view.append(ctx);
  function curSite() { return siteSel ? siteSel.value : (MY_SITE && MY_SITE.id); }

  const DOCKET_KEYS = ["instore_dockets", "online_pickup", "uber", "doordash"];
  const row = el("div", { style: "display:flex;gap:16px;flex-wrap:wrap;align-items:flex-start" });
  view.append(row);
  const panels = [];
  panels.push(buildPanel("opening"));
  panels.push(buildPanel("closing"));

  function buildPanel(type) {
    const isOpen = type === "opening";
    const table = isOpen ? "opening_reports" : "closing_reports";
    const title = isOpen ? "Opening Report" : "Closing Report";
    const col = el("div", { style: "flex:1;min-width:320px;display:flex;flex-direction:column;gap:16px" });
    row.append(col);

    const inputs = {}; const photoIns = []; let totalEl = null;
    if (canSubmit) {
      const fc = el("div", { className: "card" }); fc.append(el("h2", { textContent: title }));
      const fb = el("div", { className: "body" });
      fb.append(el("p", { className: "sub", style: "margin:0 0 8px", textContent: isOpen ? "Morning opening checks — tick each item, attach 4 photos, then submit." : "End-of-day figures and issues — fill in, attach 4 photos, then submit." }));
      if (isOpen) {
        OPENING_ITEMS.forEach(([k, label]) => { const cbx = el("input", { type: "checkbox" }); inputs[k] = cbx; fb.append(el("label", { style: "display:flex;gap:8px;align-items:center;padding:6px 0;font-size:14px" }, [cbx, el("span", { textContent: label })])); });
      } else {
        const recalc = () => { let tot = 0; DOCKET_KEYS.forEach(k => { const n = parseFloat(inputs[k].value); if (!isNaN(n)) tot += n; }); if (totalEl) totalEl.textContent = String(tot); };
        CLOSING_FIELDS.forEach(([k, label]) => {
          const inp = el("input", { type: "text", style: "flex:1;min-width:120px" }); inputs[k] = inp;
          if (DOCKET_KEYS.includes(k)) inp.oninput = recalc;
          fb.append(el("div", { style: "display:flex;gap:8px;align-items:center;padding:6px 0;flex-wrap:wrap" }, [el("div", { style: "min-width:140px;font-size:14px", textContent: label }), inp]));
        });
        totalEl = el("strong", { textContent: "0" });
        fb.append(el("div", { style: "display:flex;gap:8px;align-items:center;padding:8px 0;border-top:1px solid #eee;margin-top:4px" }, [el("div", { style: "min-width:140px;font-size:14px;font-weight:700", textContent: "Total dockets" }), totalEl, el("span", { className: "sub", textContent: "(in-store + online + Uber + DoorDash)" })]));
      }
      fb.append(el("div", { style: "margin-top:12px;font-weight:700", textContent: "Photos (4 required)" }));
      const prow = el("div", { style: "display:flex;gap:10px;flex-wrap:wrap;margin-top:6px" });
      for (let i = 0; i < 4; i++) {
        const pin = el("input", { type: "file", accept: "image/*", style: "max-width:150px" });
        const pv = el("img", { title: "Click to enlarge", style: "display:none;width:44px;height:44px;object-fit:cover;border-radius:4px;border:1px solid #ddd;cursor:pointer" });
        pv.onclick = () => { if (pv.src) window.open(pv.src, "_blank"); };
        pin.onchange = () => { const f = pin.files && pin.files[0]; if (f) { pv.src = URL.createObjectURL(f); pv.style.display = "inline-block"; } else { pv.style.display = "none"; pv.removeAttribute("src"); } };
        photoIns.push({ pin, pv });
        prow.append(el("div", { style: "display:flex;flex-direction:column;gap:4px;align-items:center" }, [el("span", { className: "sub", textContent: "Photo " + (i + 1) }), pin, pv]));
      }
      fb.append(prow);
      const msg = el("span", { className: "msg" }); const submit = el("button", { className: "btn", textContent: "Submit " + title.toLowerCase() });
      fb.append(el("div", { className: "order-total", style: "margin-top:12px" }, [submit, msg]));
      fc.append(fb); col.append(fc);
      submit.onclick = async () => {
        const site_id = curSite();
        if (!site_id) { msg.textContent = "Select a site first."; msg.className = "msg err"; return; }
        const files = photoIns.map(p => p.pin.files && p.pin.files[0]).filter(Boolean);
        if (files.length < 4) { msg.textContent = "Attach all 4 photos before submitting."; msg.className = "msg err"; return; }
        submit.disabled = true; msg.textContent = "Submitting…"; msg.className = "msg";
        const rowd = { site_id: Number(site_id), entry_date: dateI.value || null, recorded_by: byI.value || null };
        if (isOpen) OPENING_ITEMS.forEach(([k]) => rowd[k] = !!inputs[k].checked);
        else { CLOSING_FIELDS.forEach(([k]) => rowd[k] = inputs[k].value.trim() || null); let tot = 0; DOCKET_KEYS.forEach(k => { const n = parseFloat(inputs[k].value); if (!isNaN(n)) tot += n; }); rowd.total_dockets = tot; }
        const { data: head, error: he } = await sb.from(table).insert([rowd]).select().single();
        if (he) { submit.disabled = false; msg.textContent = he.message; msg.className = "msg err"; return; }
        const urls = [];
        for (let i = 0; i < files.length; i++) { const f = files[i]; const path = type + "/" + site_id + "/" + head.id + "/" + i + "_" + f.name.replace(/[^a-zA-Z0-9._-]/g, ""); const { error: ue } = await sb.storage.from("openclose").upload(path, f); if (ue) { submit.disabled = false; msg.textContent = "Photo " + (i + 1) + ": " + ue.message; msg.className = "msg err"; return; } urls.push({ path, url: sb.storage.from("openclose").getPublicUrl(path).data.publicUrl }); }
        await sb.from(table).update({ attachments: urls }).eq("id", head.id);
        submit.disabled = false; msg.textContent = "Submitted ✓"; msg.className = "msg ok";
        if (isOpen) OPENING_ITEMS.forEach(([k]) => inputs[k].checked = false);
        else { CLOSING_FIELDS.forEach(([k]) => inputs[k].value = ""); if (totalEl) totalEl.textContent = "0"; }
        photoIns.forEach(p => { p.pin.value = ""; p.pv.style.display = "none"; p.pv.removeAttribute("src"); });
        load();
      };
    }

    const histCard = el("div", { className: "card" });
    histCard.append(el("div", { style: "display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap" }, [el("h2", { textContent: "Recent " + title.toLowerCase() + "s" }), el("button", { className: "btn dark", textContent: "Export CSV", onclick: () => csv() })]));
    histCard.append(el("div", { className: "body" }));
    col.append(histCard);

    let HIST = [];
    async function purge() {
      const cutoff = new Date(Date.now() - OC_RETAIN_MS).toISOString();
      try {
        const { data: old } = await sb.from(table).select("id, attachments").lt("created_at", cutoff).limit(300);
        if (!old || !old.length) return;
        const paths = [], ids = [];
        old.forEach(r => { const atts = r.attachments || []; if (!atts.length) return; atts.forEach(a => { const p = a && a.path ? a.path : (a && a.url ? a.url.split("/public/openclose/")[1] : null); if (p) paths.push(decodeURIComponent(p)); }); ids.push(r.id); });
        if (paths.length) { try { await sb.storage.from("openclose").remove(paths); } catch (e) {} }
        for (const id of ids) { await sb.from(table).update({ attachments: [] }).eq("id", id); }
      } catch (e) {}
    }
    async function load() {
      const hb = histCard.querySelector(".body"); hb.innerHTML = "<div class='empty'>Loading…</div>";
      await purge();
      const site_id = curSite();
      let q = sb.from(table).select("*").order("created_at", { ascending: false }).limit(60);
      if (site_id) q = q.eq("site_id", Number(site_id));
      const { data, error } = await q;
      if (error) { hb.innerHTML = ""; hb.append(el("div", { className: "sub", textContent: error.message })); return; }
      HIST = data || []; hb.innerHTML = "";
      if (!HIST.length) { hb.append(el("div", { className: "sub", textContent: site_id ? "No reports yet." : "Select a site and press Load." })); return; }
      HIST.forEach(r => {
        const block = el("div", { style: "margin-bottom:6px" }); hb.append(block);
        const editable = canSubmit && (Date.now() - new Date(r.created_at).getTime() < OC_EDIT_MS);
        const head = el("div", { style: "display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;font-weight:600;margin:12px 0 4px" });
        head.append(el("span", { textContent: (r.entry_date || (r.created_at || "").slice(0, 10)) + " · " + allSiteName(r.site_id) + (r.recorded_by ? " · " + r.recorded_by : "") }));
        if (editable) head.append(el("button", { className: "btn ghost small", textContent: "Edit", onclick: () => { block.innerHTML = ""; block.append(editForm(r, block)); } }));
        else if (canSubmit) head.append(el("span", { className: "sub", textContent: "Locked (over 2 hours)" }));
        block.append(head);
        const t = el("table", { style: "font-size:13px" }); const tb = el("tbody");
        if (isOpen) OPENING_ITEMS.forEach(([k, label]) => tb.append(el("tr", {}, [el("td", { textContent: label }), el("td", {}, el("span", { className: "badge " + (r[k] ? "ok" : "bad"), textContent: r[k] ? "Yes" : "No" }))])));
        else { CLOSING_FIELDS.forEach(([k, label]) => tb.append(el("tr", {}, [el("td", { textContent: label }), el("td", { textContent: (r[k] != null && r[k] !== "") ? r[k] : "—" })]))); tb.append(el("tr", {}, [el("td", { style: "font-weight:700", textContent: "Total dockets" }), el("td", { style: "font-weight:700", textContent: r.total_dockets != null ? r.total_dockets : "—" })])); }
        t.append(tb); block.append(el("div", { className: "tablewrap" }, t));
        const atts = r.attachments || [];
        if (atts.length) { const prow = el("div", { style: "display:flex;gap:8px;flex-wrap:wrap;margin:6px 0 4px" }); atts.forEach(a => { const u = a && a.url ? a.url : a; prow.append(el("a", { href: u, target: "_blank", title: "Click to enlarge" }, el("img", { src: u, style: "width:52px;height:52px;object-fit:cover;border-radius:4px;border:1px solid #ddd" }))); }); block.append(prow); }
        else block.append(el("div", { className: "sub", style: "margin-bottom:4px", textContent: "Photos removed (older than 168 hours)." }));
      });
    }
    function editForm(r) {
      const box = el("div", { className: "card", style: "margin:6px 0" }); const b = el("div", { className: "body" });
      b.append(el("div", { style: "font-weight:600;margin-bottom:6px", textContent: "Edit " + title.toLowerCase() + " — " + (r.entry_date || (r.created_at || "").slice(0, 10)) }));
      const ei = {}; let tl = null;
      if (isOpen) OPENING_ITEMS.forEach(([k, label]) => { const c = el("input", { type: "checkbox" }); c.checked = !!r[k]; ei[k] = c; b.append(el("label", { style: "display:flex;gap:8px;align-items:center;padding:4px 0;font-size:14px" }, [c, el("span", { textContent: label })])); });
      else {
        const rec = () => { let tot = 0; DOCKET_KEYS.forEach(k => { const n = parseFloat(ei[k].value); if (!isNaN(n)) tot += n; }); if (tl) tl.textContent = String(tot); };
        CLOSING_FIELDS.forEach(([k, label]) => { const inp = el("input", { type: "text", value: r[k] != null ? r[k] : "", style: "flex:1;min-width:120px" }); ei[k] = inp; if (DOCKET_KEYS.includes(k)) inp.oninput = rec; b.append(el("div", { style: "display:flex;gap:8px;align-items:center;padding:4px 0;flex-wrap:wrap" }, [el("div", { style: "min-width:140px;font-size:14px", textContent: label }), inp])); });
        tl = el("strong", { textContent: r.total_dockets != null ? String(r.total_dockets) : "0" });
        b.append(el("div", { style: "display:flex;gap:8px;align-items:center;padding:6px 0;border-top:1px solid #eee" }, [el("div", { style: "min-width:140px;font-weight:700", textContent: "Total dockets" }), tl]));
      }
      const m = el("span", { className: "msg" }); const save = el("button", { className: "btn", textContent: "Save changes" }); const cancel = el("button", { className: "btn ghost", textContent: "Cancel" });
      cancel.onclick = () => load();
      save.onclick = async () => {
        save.disabled = true; m.textContent = "Saving…"; m.className = "msg";
        const patch = {};
        if (isOpen) OPENING_ITEMS.forEach(([k]) => patch[k] = !!ei[k].checked);
        else { CLOSING_FIELDS.forEach(([k]) => patch[k] = ei[k].value.trim() || null); let tot = 0; DOCKET_KEYS.forEach(k => { const n = parseFloat(ei[k].value); if (!isNaN(n)) tot += n; }); patch.total_dockets = tot; }
        const { error } = await sb.from(table).update(patch).eq("id", r.id);
        if (error) { save.disabled = false; m.textContent = error.message; m.className = "msg err"; return; }
        load();
      };
      b.append(el("div", { className: "order-total", style: "margin-top:8px" }, [save, cancel, m]));
      box.append(b); return box;
    }
    function csv() {
      if (!HIST.length) return;
      const cols = isOpen ? OPENING_ITEMS : CLOSING_FIELDS;
      const head = ["Date", "Site", "Recorded by", ...cols.map(c => c[1]), ...(isOpen ? [] : ["Total dockets"]), "Photos"];
      const rows = HIST.map(r => [r.entry_date || (r.created_at || "").slice(0, 10), allSiteName(r.site_id), r.recorded_by || "", ...cols.map(([k]) => isOpen ? (r[k] ? "Yes" : "No") : (r[k] != null ? r[k] : "")), ...(isOpen ? [] : [r.total_dockets != null ? r.total_dockets : ""]), (r.attachments || []).map(a => a && a.url ? a.url : a).join(" | ")]);
      const out = [head, ...rows].map(a => a.map(v => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\r\n");
      const a = el("a", { href: URL.createObjectURL(new Blob([out], { type: "text/csv" })), download: type + "_report_" + new Date().toISOString().slice(0, 10) + ".csv" });
      document.body.append(a); a.click(); a.remove();
    }
    load();
    return { load };
  }
}

/* ===================== COE REQUEST ===================== */
const COE_BRANDS = ["Burger Point", "Masa", "Flappy's Fried Chicken", "Sir Manong"];
const COE_EMP = ["Casual", "Part-time", "Full Time"];
const COE_STATUS = ["In Progress", "Completed"];
const COE_RETAIN_MS = 45 * 24 * 3600 * 1000;   // records removed after 45 days

async function renderCOE(view) {
  view.innerHTML = "";
  try { const { data } = await sb.rpc("all_sites"); ALL_SITES = data || []; } catch (e) { ALL_SITES = SITES.slice(); }
  const canPick = IS_ADMIN || IS_FINANCE || IS_VIEWER;
  const canSubmit = !IS_FINANCE && !IS_VIEWER;   // any site login may request; finance + viewer view only
  // brand/company list — admin-managed in coe_brands; falls back to the defaults
  let BRANDS = COE_BRANDS.slice();
  try { const { data } = await sb.from("coe_brands").select("name").order("name"); if (data && data.length) BRANDS = data.map(d => d.name); } catch (e) {}

  // intro (formal, educational)
  const intro = el("div", { className: "card" });
  intro.append(el("h2", { textContent: "Certificate of Employment (COE) Request" }));
  const ib = el("div", { className: "body" });
  ib.append(el("p", { style: "margin:0 0 10px;font-size:14px;line-height:1.6;color:#333", textContent: "The Certificate of Employment (COE) Request module enables each site to formally lodge the information required by head office to prepare a staff member's Certificate of Employment. For every request, please record the employee's full legal name, the brand and the position under which they were employed at the relevant site, their employment classification (Casual, Part-time or Full Time), and the email address to which the completed certificate is to be issued. Submitting accurate and complete details allows head office to process each certificate promptly and without the need for further clarification." }));
  ib.append(el("p", { style: "margin:0 0 10px;font-size:14px;line-height:1.6;color:#333", textContent: "Once a request has been lodged it is locked for editing, in order to preserve the integrity of the submitted information. Should any detail require correction, the site should ask a manager to unlock the entry; a manager may also amend the information directly where an error is identified. Head office reviews each submission and updates its status to Completed only once the certificate has been issued and forwarded to the nominated email address." }));
  ib.append(el("p", { style: "margin:0;font-size:13px;line-height:1.6;color:#b45309", textContent: "Please note that the information entered in this module may not correspond exactly to the final Certificate of Employment. It is provided solely as a reference to assist in cross-checking the employee's details. In all cases, the records held by head office are the authoritative source and are the information that will be honoured on the issued certificate. For data-management purposes, entries in this module are retained for 45 days and are then removed automatically." }));
  intro.append(ib); view.append(intro);

  // admin: manage the brands / companies shown in the Brand dropdown
  if (IS_ADMIN) {
    const bc = el("div", { className: "card" }); bc.append(el("h2", { textContent: "Brands / Companies" }));
    const bb = el("div", { className: "body" });
    bb.append(el("p", { className: "sub", style: "margin:0 0 8px", textContent: "Add or remove the companies/brands that appear in the Brand dropdown. Use this when the group takes on a new brand." }));
    const chips = el("div", { style: "display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px" });
    BRANDS.forEach(nm => chips.append(el("span", { style: "display:inline-flex;gap:6px;align-items:center;background:var(--input-bg);border:1px solid #e4dfc4;border-radius:14px;padding:4px 10px;font-size:13px" }, [
      el("span", { textContent: nm }),
      el("button", { className: "btn ghost small", textContent: "✕", title: "Remove", onclick: async () => { if (!confirm("Remove " + nm + "?")) return; await sb.from("coe_brands").delete().ilike("name", nm); renderCOE(view); } })
    ])));
    bb.append(chips);
    const nb = el("input", { type: "text", placeholder: "New brand / company name" });
    const bmsg = el("span", { className: "msg" });
    const addB = el("button", { className: "btn", textContent: "Add", onclick: async () => {
      const v = nb.value.trim(); if (!v) return;
      addB.disabled = true; const { error } = await sb.from("coe_brands").insert([{ name: v }]); addB.disabled = false;
      if (error) { bmsg.textContent = error.message; bmsg.className = "msg err"; return; }
      renderCOE(view);
    } });
    bb.append(el("div", { className: "actions" }, [nb, addB, bmsg]));
    bc.append(bb); view.append(bc);
  }

  // context (site)
  const ctx = el("div", { className: "card" }); const cb = el("div", { className: "body" }); const cg = el("div", { className: "filters" });
  let siteSel = null;
  if (canPick) {
    siteSel = el("select"); siteSel.append(el("option", { value: "", textContent: IS_ADMIN ? "— select site —" : "— all sites —" }));
    ALL_SITES.forEach(s => siteSel.append(el("option", { value: s.id, textContent: `${s.code} · ${s.name}` })));
    siteSel.onchange = () => loadList();
    cg.append(fieldWrap("Site", siteSel), el("button", { className: "btn ghost", textContent: "Load", onclick: () => loadList() }));
    cb.append(cg);
  } else {
    cb.append(el("div", { className: "sub", textContent: MY_SITE ? ("Your site: " + MY_SITE.code + " · " + MY_SITE.name) : "No site is linked to your login." }));
  }
  ctx.append(cb); view.append(ctx);
  function curSite() { return siteSel ? siteSel.value : (MY_SITE && MY_SITE.id); }

  // request form
  if (canSubmit) {
    const fc = el("div", { className: "card" }); fc.append(el("h2", { textContent: "New COE request" }));
    const fb = el("div", { className: "body" });
    const nameI = el("input", { type: "text", placeholder: "Employee full name" });
    const emailI = el("input", { type: "email", placeholder: "Email where the COE will be sent" });
    fb.append(el("div", { className: "formgrid" }, [fieldWrap("Employee full name", nameI), fieldWrap("Email where the COE will be sent", emailI)]));
    fb.append(el("div", { style: "font-weight:700;margin:10px 0 4px", textContent: "Sites worked" }));
    fb.append(el("p", { className: "sub", style: "margin:0 0 6px", textContent: "Add a line for each site / brand this employee worked under. One name can have several sites." }));
    const rowsHost = el("div"); fb.append(rowsHost);
    const expRows = [];
    function addRow() {
      const brandI = el("select"); brandI.append(el("option", { value: "", textContent: "— brand —" })); BRANDS.forEach(x => brandI.append(el("option", { value: x, textContent: x })));
      const posI = el("input", { type: "text", placeholder: "Position" });
      const empI = el("select"); empI.append(el("option", { value: "", textContent: "— type —" })); COE_EMP.forEach(x => empI.append(el("option", { value: x, textContent: x })));
      const ref = { brandI, posI, empI };
      const rm = el("button", { className: "btn ghost small", textContent: "✕", title: "Remove line", onclick: () => { const i = expRows.indexOf(ref); if (i >= 0) expRows.splice(i, 1); row.remove(); if (!expRows.length) addRow(); } });
      const row = el("div", { style: "display:flex;gap:8px;flex-wrap:wrap;align-items:flex-end;border-bottom:1px solid #eee;padding:8px 0" }, [
        fieldWrap("Brand", brandI), fieldWrap("Position", posI), fieldWrap("Employment Type", empI), rm
      ]);
      expRows.push(ref); rowsHost.append(row);
    }
    addRow();
    const addBtn = el("button", { className: "btn ghost", textContent: "+ Add site", onclick: () => addRow() });
    const msg = el("span", { className: "msg" }); const save = el("button", { className: "btn", textContent: "Submit request" });
    fb.append(el("div", { className: "actions", style: "margin-top:10px" }, [addBtn, save, msg]));
    fc.append(fb); view.append(fc);
    save.onclick = async () => {
      const site_id = curSite();
      if (!site_id) { msg.textContent = "Select a site first."; msg.className = "msg err"; return; }
      if (!nameI.value.trim()) { msg.textContent = "Enter the employee's full name."; msg.className = "msg err"; return; }
      if (!emailI.value.trim()) { msg.textContent = "Enter the email for the COE."; msg.className = "msg err"; return; }
      const experience = expRows.map(r => ({ brand: r.brandI.value || null, position: r.posI.value.trim() || null, employment_type: r.empI.value || null }))
        .filter(x => x.brand || x.position || x.employment_type);
      if (!experience.length) { msg.textContent = "Add at least one site the employee worked."; msg.className = "msg err"; return; }
      save.disabled = true; msg.textContent = "Checking…"; msg.className = "msg";
      // prevent re-entering the same employee: block a duplicate name + email
      const nm = nameI.value.trim(), em = emailI.value.trim();
      const { data: dup } = await sb.from("coe_requests").select("id").ilike("employee_name", nm).ilike("email", em).limit(1);
      if (dup && dup.length) { save.disabled = false; msg.textContent = "A COE request for this employee and email already exists — it cannot be re-entered."; msg.className = "msg err"; return; }
      msg.textContent = "Submitting…";
      const { error } = await sb.from("coe_requests").insert([{ site_id: Number(site_id), employee_name: nm, email: em, experience, status: "In Progress", locked: true }]);
      save.disabled = false;
      if (error) { msg.textContent = error.message; msg.className = "msg err"; return; }
      msg.textContent = "Submitted ✓"; msg.className = "msg ok";
      nameI.value = ""; emailI.value = ""; rowsHost.innerHTML = ""; expRows.length = 0; addRow();
      loadList();
    };
  }

  // list
  const listCard = el("div", { className: "card" });
  const coeHeadBtns = [el("button", { className: "btn dark", textContent: "Export CSV", onclick: () => coeCSV() })];
  if (IS_ADMIN) coeHeadBtns.unshift(el("button", { className: "btn", textContent: "Copy all", onclick: () => copyCOE(ROWS) }));
  listCard.append(el("div", { style: "display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap" }, [
    el("h2", { textContent: "COE requests" }),
    el("div", { style: "display:flex;gap:6px;flex-wrap:wrap" }, coeHeadBtns)
  ]));
  listCard.append(el("div", { className: "body" }, [el("div", { className: "coe-edit" }), el("div", { className: "tablewrap" })]));
  view.append(listCard);

  const canManage = IS_ADMIN || IS_MANAGER;   // manager/head office: unlock + edit anytime
  // one employee can have several sites — stored in r.experience; fall back to legacy single columns
  function coeExp(r) {
    if (Array.isArray(r.experience) && r.experience.length) return r.experience;
    if (r.brand || r.position || r.employment_type) return [{ brand: r.brand, position: r.position, employment_type: r.employment_type }];
    return [];
  }
  function coeExpLine(x) { return [x.brand, x.position, x.employment_type].filter(Boolean).join(" · "); }
  // copy helper — puts the COE details on the clipboard for the admin to paste
  function coeRowText(r) {
    const sites = coeExp(r).map(x => "  - " + coeExpLine(x)).join("\n");
    return `Employee: ${r.employee_name || ""}\nEmail: ${r.email || ""}\nSites worked:\n${sites}`;
  }
  async function copyCOE(list) {
    const text = (Array.isArray(list) ? list : [list]).map(coeRowText).join("\n\n");
    try { await navigator.clipboard.writeText(text); }
    catch (e) { const ta = el("textarea", { value: text, style: "position:fixed;opacity:0" }); document.body.append(ta); ta.select(); try { document.execCommand("copy"); } catch (e2) {} ta.remove(); }
  }
  let ROWS = [];
  async function loadList() {
    const tw = listCard.querySelector(".tablewrap");
    tw.innerHTML = "<div class='empty'>Loading…</div>";
    try { await sb.from("coe_requests").delete().lt("created_at", new Date(Date.now() - COE_RETAIN_MS).toISOString()); } catch (e) {}
    let q = sb.from("coe_requests").select("*").order("created_at", { ascending: false }).limit(500);
    const site_id = curSite();
    if (site_id) q = q.eq("site_id", Number(site_id));
    const { data, error } = await q;
    if (error) { tw.innerHTML = `<div class='empty'>${error.message}</div>`; return; }
    ROWS = data || [];
    if (!ROWS.length) { tw.innerHTML = "<div class='empty'>No COE requests yet.</div>"; return; }
    const cols = ["Requested", "Site", "Employee full name", "Sites worked (brand · position · type)", "COE email", "Status", "Locked", "Action"];
    const table = el("table");
    table.append(el("thead", {}, el("tr", {}, cols.map(c => el("th", { textContent: c })))));
    const tb = el("tbody");
    ROWS.forEach(r => {
      const locked = r.locked !== false;   // default locked
      let statusCell;
      if (IS_ADMIN) {
        const sel = el("select");
        COE_STATUS.forEach(s => sel.append(el("option", { value: s, textContent: s })));
        sel.value = r.status || "In Progress";
        sel.onchange = async () => { sel.disabled = true; await sb.from("coe_requests").update({ status: sel.value }).eq("id", r.id); sel.disabled = false; r.status = sel.value; };
        statusCell = el("td", {}, sel);
      } else {
        statusCell = el("td", {}, el("span", { className: "badge " + (r.status === "Completed" ? "ok" : "pending"), textContent: r.status || "In Progress" }));
      }
      const lockCell = el("td", {}, el("span", { className: "badge " + (locked ? "bad" : "ok"), textContent: locked ? "Locked" : "Unlocked" }));
      // actions: manager/admin can lock/unlock + edit anytime; a site login can edit only when unlocked
      const actions = [];
      if (canManage) {
        actions.push(el("button", { className: "btn ghost small", textContent: locked ? "Unlock" : "Lock", onclick: async (e) => { e.target.disabled = true; await sb.from("coe_requests").update({ locked: !locked }).eq("id", r.id); loadList(); } }));
        actions.push(el("button", { className: "btn ghost small", textContent: "Edit", onclick: () => openEdit(r) }));
      } else if (canSubmit) {
        if (!locked) actions.push(el("button", { className: "btn ghost small", textContent: "Edit", onclick: () => openEdit(r) }));
        else actions.push(el("span", { className: "sub", textContent: "Locked — ask your manager to unlock" }));
      }
      if (IS_ADMIN) actions.push(el("button", { className: "btn ghost small", textContent: "Copy", title: "Copy details", onclick: async (e) => { await copyCOE(r); const t = e.target; const o = t.textContent; t.textContent = "Copied ✓"; setTimeout(() => { t.textContent = o; }, 1200); } }));
      const expCell = el("td", {}, el("div", {}, coeExp(r).map(x => el("div", { style: "font-size:13px", textContent: coeExpLine(x) }))));
      tb.append(el("tr", {}, [
        el("td", { textContent: (r.created_at || "").slice(0, 10) }),
        el("td", { textContent: allSiteName(r.site_id) }),
        el("td", { textContent: r.employee_name || "" }),
        expCell,
        el("td", { textContent: r.email || "" }),
        statusCell, lockCell,
        el("td", {}, el("div", { style: "display:flex;gap:4px;flex-wrap:wrap" }, actions))
      ]));
    });
    table.append(tb); tw.innerHTML = ""; tw.append(table);
  }
  function openEdit(r) {
    const host = listCard.querySelector(".coe-edit"); host.innerHTML = "";
    const box = el("div", { className: "card", style: "margin-bottom:10px" }); const b = el("div", { className: "body" });
    b.append(el("div", { style: "font-weight:600;margin-bottom:6px", textContent: "Edit COE request — " + (r.employee_name || "") }));
    const nameI = el("input", { type: "text", value: r.employee_name || "" });
    const emailI = el("input", { type: "email", value: r.email || "" });
    b.append(el("div", { className: "formgrid" }, [fieldWrap("Employee full name", nameI), fieldWrap("Email", emailI)]));
    b.append(el("div", { style: "font-weight:700;margin:10px 0 4px", textContent: "Sites worked" }));
    const eHost = el("div"); b.append(eHost); const eRows = [];
    function eAdd(x) {
      x = x || {};
      const brandI = el("select"); brandI.append(el("option", { value: "", textContent: "— brand —" })); BRANDS.forEach(v => brandI.append(el("option", { value: v, textContent: v }))); brandI.value = x.brand || "";
      const posI = el("input", { type: "text", value: x.position || "", placeholder: "Position" });
      const empI = el("select"); empI.append(el("option", { value: "", textContent: "— type —" })); COE_EMP.forEach(v => empI.append(el("option", { value: v, textContent: v }))); empI.value = x.employment_type || "";
      const ref = { brandI, posI, empI };
      const rm = el("button", { className: "btn ghost small", textContent: "✕", onclick: () => { const i = eRows.indexOf(ref); if (i >= 0) eRows.splice(i, 1); row.remove(); if (!eRows.length) eAdd(); } });
      const row = el("div", { style: "display:flex;gap:8px;flex-wrap:wrap;align-items:flex-end;border-bottom:1px solid #eee;padding:8px 0" }, [fieldWrap("Brand", brandI), fieldWrap("Position", posI), fieldWrap("Employment Type", empI), rm]);
      eRows.push(ref); eHost.append(row);
    }
    const exist = coeExp(r); if (exist.length) exist.forEach(eAdd); else eAdd();
    const m = el("span", { className: "msg" }); const save = el("button", { className: "btn", textContent: "Save changes" });
    const addS = el("button", { className: "btn ghost", textContent: "+ Add site", onclick: () => eAdd() });
    const cancel = el("button", { className: "btn ghost", textContent: "Cancel", onclick: () => { host.innerHTML = ""; } });
    save.onclick = async () => {
      if (!nameI.value.trim()) { m.textContent = "Employee full name is required."; m.className = "msg err"; return; }
      const experience = eRows.map(e => ({ brand: e.brandI.value || null, position: e.posI.value.trim() || null, employment_type: e.empI.value || null })).filter(x => x.brand || x.position || x.employment_type);
      save.disabled = true; m.textContent = "Saving…"; m.className = "msg";
      const { error } = await sb.from("coe_requests").update({ employee_name: nameI.value.trim(), email: emailI.value.trim() || null, experience }).eq("id", r.id);
      save.disabled = false;
      if (error) { m.textContent = error.message; m.className = "msg err"; return; }
      host.innerHTML = ""; loadList();
    };
    b.append(el("div", { className: "actions", style: "margin-top:10px" }, [addS, save, cancel, m]));
    box.append(b); host.append(box);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  function coeCSV() {
    if (!ROWS.length) return;
    const head = ["Requested", "Site", "Employee full name", "Brand", "Position", "Employment Type", "COE email", "Status"];
    const rows = [];
    ROWS.forEach(r => {
      const exp = coeExp(r); const base = [(r.created_at || "").slice(0, 10), allSiteName(r.site_id), r.employee_name || ""];
      if (!exp.length) rows.push([...base, "", "", "", r.email || "", r.status || "In Progress"]);
      else exp.forEach(x => rows.push([...base, x.brand || "", x.position || "", x.employment_type || "", r.email || "", r.status || "In Progress"]));
    });
    const csv = [head, ...rows].map(a => a.map(v => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\r\n");
    const a = el("a", { href: URL.createObjectURL(new Blob([csv], { type: "text/csv" })), download: "coe_requests_" + new Date().toISOString().slice(0, 10) + ".csv" });
    document.body.append(a); a.click(); a.remove();
  }
  loadList();
}

/* ===================== CHANGE REQUEST (coins / notes) ===================== */
const CHG_DENOMS = ["5¢", "10¢", "20¢", "50¢", "$1", "$2", "$5", "$10", "$20", "$50", "$100"];
const CHG_RETAIN_MS = 15 * 24 * 3600 * 1000;   // records removed after 15 days

async function renderChange(view) {
  view.innerHTML = "";
  try { const { data } = await sb.rpc("all_sites"); ALL_SITES = data || []; } catch (e) { ALL_SITES = SITES.slice(); }
  const canPick = IS_ADMIN || IS_FINANCE || IS_VIEWER;
  const canAct = !IS_FINANCE && !IS_VIEWER;   // sites / managers / admin request and complete; finance + viewer view only
  const whoAmI = MY_SITE ? (MY_SITE.code + " · " + MY_SITE.name) : (IS_ADMIN ? "Head office" : "");

  const intro = el("div", { className: "card" });
  intro.append(el("h2", { textContent: "Change Request (coins / notes)" }));
  const cib = el("div", { className: "body" });
  cib.append(el("p", { style: "margin:0 0 10px;font-size:14px;line-height:1.6;color:#333", textContent: "The Change Request module allows each site to formally request coin or note change to be delivered to its premises. For every request, please indicate the denominations required by selecting the relevant tick boxes, and use the note field to specify any particular quantities or instructions, for example a set dollar value in a given denomination. Accurate requests assist in ensuring that each site maintains an adequate float for daily trading." }));
  cib.append(el("p", { style: "margin:0 0 10px;font-size:14px;line-height:1.6;color:#333", textContent: "This module operates as a shared board that is visible to every site. All outstanding and completed requests are displayed together so that sites may coordinate and avoid duplicating a delivery that has already been actioned. Once a request has been fulfilled, the responsible site should mark it as Completed; the system records which site completed the request and the time at which it was actioned, and the entry is then moved to the completed section for reference." }));
  cib.append(el("p", { style: "margin:0;font-size:13px;line-height:1.6;color:#b45309", textContent: "For data-management purposes, entries in this module are retained for 15 days and are then removed automatically." }));
  intro.append(cib);
  view.append(intro);

  // request form
  if (canAct) {
    const fc = el("div", { className: "card" }); fc.append(el("h2", { textContent: "New change request" }));
    const fb = el("div", { className: "body" });
    let siteSel = null;
    if (canPick) {
      siteSel = el("select"); siteSel.append(el("option", { value: "", textContent: "— select site —" }));
      ALL_SITES.forEach(s => siteSel.append(el("option", { value: s.id, textContent: `${s.code} · ${s.name}` })));
      fb.append(el("div", { className: "filters" }, fieldWrap("Site needing change", siteSel)));
    } else {
      fb.append(el("div", { className: "sub", style: "margin-bottom:8px", textContent: MY_SITE ? ("Site: " + MY_SITE.code + " · " + MY_SITE.name) : "No site is linked to your login." }));
    }
    fb.append(el("div", { style: "font-weight:700;margin:6px 0", textContent: "Denominations needed" }));
    const denomBoxes = {};
    const drow = el("div", { style: "display:flex;gap:14px;flex-wrap:wrap" });
    CHG_DENOMS.forEach(d => { const c = el("input", { type: "checkbox" }); denomBoxes[d] = c; drow.append(el("label", { style: "display:flex;gap:4px;align-items:center;font-size:14px" }, [c, el("span", { textContent: d })])); });
    fb.append(drow);
    const noteI = el("input", { type: "text", placeholder: "Note (e.g. $50 worth of $2 coins)", style: "margin-top:10px;width:100%;max-width:420px" });
    fb.append(el("div", {}, noteI));
    const msg = el("span", { className: "msg" }); const save = el("button", { className: "btn", textContent: "Submit request" });
    fb.append(el("div", { className: "actions", style: "margin-top:10px" }, [save, msg]));
    fc.append(fb); view.append(fc);
    save.onclick = async () => {
      const site_id = siteSel ? siteSel.value : (MY_SITE && MY_SITE.id);
      if (!site_id) { msg.textContent = "Select a site first."; msg.className = "msg err"; return; }
      const denoms = CHG_DENOMS.filter(d => denomBoxes[d].checked);
      if (!denoms.length && !noteI.value.trim()) { msg.textContent = "Tick at least one denomination (or add a note)."; msg.className = "msg err"; return; }
      save.disabled = true; msg.textContent = "Submitting…"; msg.className = "msg";
      const { error } = await sb.from("change_requests").insert([{ site_id: Number(site_id), denoms, note: noteI.value.trim() || null, completed: false }]);
      save.disabled = false;
      if (error) { msg.textContent = error.message; msg.className = "msg err"; return; }
      msg.textContent = "Submitted ✓"; msg.className = "msg ok";
      CHG_DENOMS.forEach(d => denomBoxes[d].checked = false); noteI.value = "";
      loadList();
    };
  }

  // shared board
  const listCard = el("div", { className: "card" });
  listCard.append(el("div", { style: "display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap" }, [
    el("h2", { textContent: "All change requests" }),
    el("button", { className: "btn dark", textContent: "Export CSV", onclick: () => chgCSV() })
  ]));
  listCard.append(el("div", { className: "body" }, el("div", { className: "tablewrap" })));
  view.append(listCard);

  let ROWS = [];
  async function loadList() {
    const tw = listCard.querySelector(".tablewrap");
    tw.innerHTML = "<div class='empty'>Loading…</div>";
    try { await sb.from("change_requests").delete().lt("created_at", new Date(Date.now() - CHG_RETAIN_MS).toISOString()); } catch (e) {}
    const { data, error } = await sb.from("change_requests").select("*").order("completed", { ascending: true }).order("created_at", { ascending: false }).limit(500);
    if (error) { tw.innerHTML = `<div class='empty'>${error.message}</div>`; return; }
    ROWS = data || [];
    if (!ROWS.length) { tw.innerHTML = "<div class='empty'>No change requests yet.</div>"; return; }
    const cols = ["Requested", "Site", "Denominations", "Note", "Completed", "Completed by"];
    const table = el("table");
    table.append(el("thead", {}, el("tr", {}, cols.map(c => el("th", { textContent: c })))));
    const tb = el("tbody");
    ROWS.forEach(r => {
      const doneBadge = el("td");
      if (canAct) {
        const c = el("input", { type: "checkbox" }); c.checked = !!r.completed;
        c.onchange = async () => {
          c.disabled = true;
          const patch = c.checked ? { completed: true, completed_by: whoAmI, completed_at: new Date().toISOString() } : { completed: false, completed_by: null, completed_at: null };
          const { error } = await sb.from("change_requests").update(patch).eq("id", r.id);
          c.disabled = false;
          if (error) { c.checked = !c.checked; return; }
          loadList();
        };
        doneBadge.append(c);
      } else {
        doneBadge.append(el("span", { className: "badge " + (r.completed ? "ok" : "pending"), textContent: r.completed ? "Done" : "Pending" }));
      }
      const tr = el("tr", {}, [
        el("td", { textContent: (r.created_at || "").slice(0, 10) }),
        el("td", { textContent: allSiteName(r.site_id) }),
        el("td", { textContent: (r.denoms || []).join(", ") }),
        el("td", { textContent: r.note || "" }),
        doneBadge,
        el("td", { textContent: r.completed ? ((r.completed_by || "") + (r.completed_at ? " · " + fmtWhen(r.completed_at) : "")) : "" })
      ]);
      if (r.completed) tr.style.opacity = "0.6";
      tb.append(tr);
    });
    table.append(tb); tw.innerHTML = ""; tw.append(table);
  }
  function chgCSV() {
    if (!ROWS.length) return;
    const head = ["Requested", "Site", "Denominations", "Note", "Completed", "Completed by", "Completed at"];
    const rows = ROWS.map(r => [(r.created_at || "").slice(0, 10), allSiteName(r.site_id), (r.denoms || []).join(" "), r.note || "", r.completed ? "Yes" : "No", r.completed_by || "", r.completed_at ? fmtWhen(r.completed_at) : ""]);
    const csv = [head, ...rows].map(a => a.map(v => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\r\n");
    const a = el("a", { href: URL.createObjectURL(new Blob([csv], { type: "text/csv" })), download: "change_requests_" + new Date().toISOString().slice(0, 10) + ".csv" });
    document.body.append(a); a.click(); a.remove();
  }
  loadList();
}

/* ===================== USER MANAGEMENT (admin only) ===================== */
const USER_ROLES = [
  { v: "site", label: "Site login" },
  { v: "manager", label: "Manager" },
  { v: "admin", label: "Admin (head office)" },
  { v: "finance", label: "Finance" },
  { v: "viewer", label: "Viewer (read-only)" }
];
function roleLabel(v) { const r = USER_ROLES.find(x => x.v === v); return r ? r.label : (v || "—"); }
async function callUsers(body) {
  try {
    const { data, error } = await sb.functions.invoke("bright-responder", { body });
    if (error) {
      let msg = error.message || "Request failed.";
      try { const c = await error.context.json(); if (c && c.error) msg = c.error; } catch (e) {}
      return { error: msg };
    }
    return data || {};
  } catch (e) { return { error: String(e) }; }
}

async function renderUsers(view) {
  view.innerHTML = "";
  if (!IS_ADMIN) { view.append(el("div", { className: "card" }, el("div", { className: "body" }, el("div", { className: "empty", textContent: "Admins only." })))); return; }
  try { const { data } = await sb.rpc("all_sites"); ALL_SITES = data || []; } catch (e) { ALL_SITES = SITES.slice(); }

  const intro = el("div", { className: "card" });
  intro.append(el("h2", { textContent: "User Management" }));
  intro.append(el("div", { className: "body" }, el("p", { style: "margin:0;font-size:14px;line-height:1.6;color:#333", textContent: "Add new logins, set their role and site, and change a login's email or password — all from here. New logins can sign in immediately with the email and password you set." })));
  view.append(intro);

  function siteSelect(val) {
    const s = el("select"); s.append(el("option", { value: "", textContent: "— site —" }));
    ALL_SITES.forEach(x => s.append(el("option", { value: x.id, textContent: `${x.code} · ${x.name}` })));
    if (val != null) s.value = val;
    return s;
  }
  function roleSelect(val) {
    const s = el("select"); USER_ROLES.forEach(r => s.append(el("option", { value: r.v, textContent: r.label }))); if (val) s.value = val; return s;
  }

  // ---- add new login ----
  const addCard = el("div", { className: "card" }); addCard.append(el("h2", { textContent: "Add a login" }));
  const ab = el("div", { className: "body" }); const ag = el("div", { className: "formgrid" });
  const aEmail = el("input", { type: "email", placeholder: "email@example.com" });
  const aPass = el("input", { type: "text", placeholder: "Password" });
  const aRole = roleSelect("site");
  const aSite = siteSelect();
  const siteWrap = fieldWrap("Site", aSite);
  const syncSite = () => { siteWrap.style.display = (aRole.value === "site" || aRole.value === "manager") ? "" : "none"; };
  aRole.onchange = syncSite; syncSite();
  ag.append(fieldWrap("Email", aEmail), fieldWrap("Password", aPass), fieldWrap("Role", aRole), siteWrap);
  ab.append(ag);
  const aMsg = el("span", { className: "msg" }); const aBtn = el("button", { className: "btn", textContent: "Add login" });
  ab.append(el("div", { className: "actions" }, [aBtn, aMsg]));
  addCard.append(ab); view.append(addCard);
  aBtn.onclick = async () => {
    if (!aEmail.value.trim() || !aPass.value) { aMsg.textContent = "Enter an email and password."; aMsg.className = "msg err"; return; }
    if ((aRole.value === "site" || aRole.value === "manager") && !aSite.value) { aMsg.textContent = "Choose a site for this login."; aMsg.className = "msg err"; return; }
    aBtn.disabled = true; aMsg.textContent = "Creating…"; aMsg.className = "msg";
    const res = await callUsers({ action: "create", email: aEmail.value.trim(), password: aPass.value, role: aRole.value, site_id: aSite.value || null });
    aBtn.disabled = false;
    if (res.error) { aMsg.textContent = res.error; aMsg.className = "msg err"; return; }
    aMsg.textContent = "Added ✓"; aMsg.className = "msg ok"; aEmail.value = ""; aPass.value = "";
    loadUsers();
  };

  // ---- existing logins ----
  const listCard = el("div", { className: "card" });
  listCard.append(el("div", { style: "display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap" }, [
    el("h2", { textContent: "Logins" }),
    el("button", { className: "btn ghost", textContent: "Refresh", onclick: () => loadUsers() })
  ]));
  listCard.append(el("div", { className: "body" }, [el("div", { className: "user-edit" }), el("div", { className: "tablewrap" })]));
  view.append(listCard);

  async function loadUsers() {
    const tw = listCard.querySelector(".tablewrap"); tw.innerHTML = "<div class='empty'>Loading…</div>";
    const res = await callUsers({ action: "list" });
    if (res.error) { tw.innerHTML = ""; tw.append(el("div", { className: "empty", textContent: res.error + "  —  If the function isn't set up yet, follow the one-time setup steps." })); return; }
    const users = (res.users || []).sort((a, b) => (a.email || "").localeCompare(b.email || ""));
    if (!users.length) { tw.innerHTML = "<div class='empty'>No logins found.</div>"; return; }
    const table = el("table");
    table.append(el("thead", {}, el("tr", {}, ["Email", "Role", "Site", "Actions"].map(h => el("th", { textContent: h })))));
    const tb = el("tbody");
    users.forEach(u => {
      tb.append(el("tr", {}, [
        el("td", { textContent: u.email || "" }),
        el("td", { textContent: roleLabel(u.role) }),
        el("td", { textContent: u.site_id ? allSiteName(u.site_id) : "" }),
        el("td", {}, el("button", { className: "btn ghost small", textContent: "Manage", onclick: () => openUser(u) }))
      ]));
    });
    table.append(tb); tw.innerHTML = ""; tw.append(table);
  }

  function openUser(u) {
    const host = listCard.querySelector(".user-edit"); host.innerHTML = "";
    const box = el("div", { className: "card", style: "margin-bottom:10px" }); const b = el("div", { className: "body" });
    b.append(el("div", { style: "font-weight:600;margin-bottom:8px", textContent: "Manage login — " + (u.email || "") }));
    const g = el("div", { className: "formgrid" });
    const eEmail = el("input", { type: "email", value: u.email || "" });
    const ePass = el("input", { type: "text", placeholder: "Leave blank to keep current" });
    const eRole = roleSelect(u.role || "site");
    const eSite = siteSelect(u.site_id || "");
    const sWrap = fieldWrap("Site", eSite);
    const sync = () => { sWrap.style.display = (eRole.value === "site" || eRole.value === "manager") ? "" : "none"; };
    eRole.onchange = sync; sync();
    g.append(fieldWrap("Email", eEmail), fieldWrap("New password", ePass), fieldWrap("Role", eRole), sWrap);
    b.append(g);
    const m = el("span", { className: "msg" });
    const save = el("button", { className: "btn", textContent: "Save changes" });
    const del = el("button", { className: "btn ghost", textContent: "Delete login", style: "color:#b91c1c" });
    const cancel = el("button", { className: "btn ghost", textContent: "Cancel", onclick: () => { host.innerHTML = ""; } });
    save.onclick = async () => {
      save.disabled = true; m.textContent = "Saving…"; m.className = "msg";
      if (eEmail.value.trim() && eEmail.value.trim() !== (u.email || "")) {
        const r1 = await callUsers({ action: "set_email", user_id: u.id, email: eEmail.value.trim() });
        if (r1.error) { save.disabled = false; m.textContent = r1.error; m.className = "msg err"; return; }
      }
      if (ePass.value) {
        const r2 = await callUsers({ action: "set_password", user_id: u.id, password: ePass.value });
        if (r2.error) { save.disabled = false; m.textContent = r2.error; m.className = "msg err"; return; }
      }
      if (eRole.value !== u.role || String(eSite.value || "") !== String(u.site_id || "")) {
        const r3 = await callUsers({ action: "set_role", user_id: u.id, role: eRole.value, site_id: eSite.value || null });
        if (r3.error) { save.disabled = false; m.textContent = r3.error; m.className = "msg err"; return; }
      }
      save.disabled = false; host.innerHTML = ""; loadUsers();
    };
    del.onclick = async () => {
      if (!confirm("Delete the login " + (u.email || "") + "? This cannot be undone.")) return;
      del.disabled = true; m.textContent = "Deleting…"; m.className = "msg";
      const r = await callUsers({ action: "delete", user_id: u.id });
      del.disabled = false;
      if (r.error) { m.textContent = r.error; m.className = "msg err"; return; }
      host.innerHTML = ""; loadUsers();
    };
    b.append(el("div", { className: "actions" }, [save, cancel, del, m]));
    box.append(b); host.append(box);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  loadUsers();
}

/* ===================== USER MANUAL ===================== */
function loadPdfJs() {
  return new Promise((resolve, reject) => {
    if (window.pdfjsLib) return resolve(window.pdfjsLib);
    const s = document.createElement("script");
    s.src = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";
    s.onload = () => { try { window.pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js"; } catch (e) {} resolve(window.pdfjsLib); };
    s.onerror = reject;
    document.head.appendChild(s);
  });
}
async function renderManual(view) {
  view.innerHTML = "";
  // Each role sees only its own manual: site -> site, manager -> manager,
  // admin & finance (and auditor) -> the full Administrator manual.
  let file = "manuals/manual-site.pdf", label = "Site User Manual";
  if (IS_ADMIN || IS_FINANCE || IS_VIEWER) { file = "manuals/manual-master.pdf"; label = "Administrator Manual"; }
  else if (IS_MANAGER) { file = "manuals/manual-manager.pdf"; label = "Manager Manual"; }
  const card = el("div", { className: "card" });
  card.append(el("div", { style: "display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap" }, [
    el("h2", { textContent: "User Manual — " + label }),
    el("a", { className: "sub", href: file, target: "_blank", textContent: "Open in new tab", style: "text-decoration:underline" })
  ]));
  const b = el("div", { className: "body" });
  const scroller = el("div", { style: "max-height:82vh;overflow:auto;-webkit-overflow-scrolling:touch;background:#525659;padding:12px;border-radius:6px" });
  scroller.append(el("div", { className: "sub", style: "color:#e5e5e5;text-align:center;padding:20px", textContent: "Loading manual…" }));
  b.append(scroller); card.append(b); view.append(card);
  try {
    const pdfjsLib = await loadPdfJs();
    const pdf = await pdfjsLib.getDocument(file).promise;
    scroller.innerHTML = "";
    const avail = Math.max(280, (scroller.clientWidth || 800) - 24);
    for (let n = 1; n <= pdf.numPages; n++) {
      const page = await pdf.getPage(n);
      const base = page.getViewport({ scale: 1 });
      const scale = Math.min(2, avail / base.width);
      const vp = page.getViewport({ scale });
      const canvas = el("canvas");
      canvas.width = Math.floor(vp.width); canvas.height = Math.floor(vp.height);
      canvas.style.cssText = "display:block;margin:0 auto 12px;max-width:100%;box-shadow:0 1px 5px rgba(0,0,0,.45);background:#fff";
      scroller.append(canvas);
      await page.render({ canvasContext: canvas.getContext("2d"), viewport: vp }).promise;
    }
  } catch (e) {
    scroller.innerHTML = "";
    const frame = el("iframe", { src: file, style: "width:100%;height:80vh;border:0;background:#fff" });
    frame.setAttribute("title", label);
    scroller.style.padding = "0"; scroller.append(frame);
  }
}
