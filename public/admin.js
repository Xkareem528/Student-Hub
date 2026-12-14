const API = "https://student-hub.kareemahmedhussein4.workers.dev";
let adminToken = "";

const $ = (selector) => document.querySelector(selector);
const statusLabels = {
  pending: "في انتظار مراجعة الدفع",
  approved: "تم قبول الدفع",
  rejected: "تم رفض الدفع",
  processing: "جاري التنفيذ",
  completed: "مكتمل"
};
const statusOptions = Object.entries(statusLabels);

async function api(path, options = {}) {
  const headers = new Headers(options.headers || {});
  if (adminToken) headers.set("Authorization", "Bearer " + adminToken);
  const response = await fetch(API + path, { ...options, headers, cache: "no-store" });
  const contentType = response.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) {
    if (!response.ok) throw new Error("تعذر الاتصال بالخادم (" + response.status + ")");
    return response;
  }
  const data = await response.json();
  if (!response.ok || data.ok === false) throw new Error(data.message || "حدث خطأ غير متوقع.");
  return data;
}

function showMessage(target, message, isError = false) {
  target.textContent = message;
  target.classList.toggle("error", isError);
}

function make(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function renderOrder(order) {
  const card = make("article", "order");
  const top = make("div", "order-top");
  const identity = make("div", "order-identity");
  identity.append(
    make("strong", "", order.subject + (order.bundle ? " · باقة" : "")),
    make("small", "", "رقم الطلب: " + order.id),
    make("small", "", new Date(order.created_at.replace(" ", "T") + "Z").toLocaleString("ar-EG"))
  );
  const badge = make("span", "status-badge status-" + order.status, statusLabels[order.status] || order.status);
  top.append(identity, badge);

  const details = make("div", "order-details");
  [
    ["النوع والصف", order.type + " · " + order.grade],
    ["رقم الهاتف", order.phone],
    ["كود الطالب", order.student_code],
    ["المبلغ", order.amount + " جنيه"],
    ["كوبون الخصم", order.coupon_code || "—"],
    ["قيمة الخصم", (order.discount_amount || 0) + " جنيه"],
    ["وسيلة الدفع", order.payment_method],
    ["رقم المحوّل", order.sender_phone],
    ["إشعار Telegram", order.telegram_status === "sent" ? "تم الإرسال" : order.telegram_status === "failed" ? "تعذر الإرسال" : "قيد الإرسال"]
  ].forEach(([label, value]) => {
    const item = make("div", "detail");
    item.append(make("span", "", label), make("b", "", String(value ?? "—")));
    details.append(item);
  });

  const actions = make("div", "order-actions");
  const receiptNote = make("span", "receipt-note", "صورة الإيصال موجودة في رسالة Telegram الخاصة بهذا الطلب");
  const select = document.createElement("select");
  select.setAttribute("aria-label", "تغيير حالة الطلب");
  statusOptions.forEach(([value, label]) => {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = label;
    option.selected = value === order.status;
    select.append(option);
  });
  select.addEventListener("change", async () => {
    select.disabled = true;
    try {
      const result = await api("/api/admin/orders/" + encodeURIComponent(order.id) + "/status", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: select.value })
      });
      showMessage($("#dashboard-message"),
        result.telegramNotified ? "تم تحديث الحالة وإرسال إشعار Telegram." : "تم تحديث الحالة، لكن تعذر إرسال إشعار Telegram.");
      await loadOrders();
    } catch (error) {
      showMessage($("#dashboard-message"), error.message, true);
      select.value = order.status;
      select.disabled = false;
    }
  });
  actions.append(receiptNote, select);
  card.append(top, details, actions);
  return card;
}

async function loadOrders() {
  const params = new URLSearchParams();
  const query = $("#search").value.trim();
  const status = $("#status-filter").value;
  if (query) params.set("q", query);
  if (status) params.set("status", status);
  const data = await api("/api/admin/orders?" + params.toString());
  $("#stat-total").textContent = data.stats.total ?? 0;
  $("#stat-pending").textContent = data.stats.pending ?? 0;
  $("#stat-completed").textContent = data.stats.completed ?? 0;
  $("#stat-revenue").textContent = Number(data.stats.revenue ?? 0).toLocaleString("ar-EG");
  $("#orders-count").textContent = (data.orders || []).length + " طلب";
  const container = $("#orders");
  container.replaceChildren();
  if (!data.orders?.length) {
    container.append(make("p", "empty", "لا توجد طلبات مطابقة."));
    return;
  }
  data.orders.forEach(order => container.append(renderOrder(order)));
}


function fillSettings(settings) {
  const form = $("#site-settings-form");
  if (!form) return;
  form.elements["price-q"].value = settings.prices["JavaScript (QUREO)"];
  form.elements["price-single"].value = settings.prices.JavaScript;
  form.elements["price-bundle"].value = settings.prices.bundle;
  form.elements["price-original"].value = settings.prices.bundleOriginal;
  form.elements["offer-enabled"].checked = settings.offer.enabled;
  form.elements["offer-title"].value = settings.offer.title;
  form.elements["offer-description"].value = settings.offer.description;
  form.elements["maintenance-enabled"].checked = settings.maintenance.enabled;
  form.elements["maintenance-message"].value = settings.maintenance.message;
  form.elements["announcement-enabled"].checked = settings.announcement.enabled;
  form.elements["announcement-type"].value = settings.announcement.type;
  form.elements["announcement-message"].value = settings.announcement.message;
}

async function loadSettings() {
  const data = await api("/api/admin/settings");
  fillSettings(data.settings);
}

$("#site-settings-form").addEventListener("submit", async event => {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector('button[type="submit"]');
  const value = name => form.elements[name].value;
  const settings = {
    prices: {
      "JavaScript (QUREO)": Number(value("price-q")),
      JavaScript: Number(value("price-single")),
      Python: Number(value("price-single")),
      "ثقافة مالية": Number(value("price-single")),
      "Financial Literacy": Number(value("price-single")),
      bundle: Number(value("price-bundle")),
      bundleOriginal: Number(value("price-original"))
    },
    offer: {
      enabled: form.elements["offer-enabled"].checked,
      title: value("offer-title").trim(),
      description: value("offer-description").trim(),
      price: Number(value("price-bundle")),
      originalPrice: Number(value("price-original"))
    },
    maintenance: {
      enabled: form.elements["maintenance-enabled"].checked,
      message: value("maintenance-message").trim()
    },
    announcement: {
      enabled: form.elements["announcement-enabled"].checked,
      type: value("announcement-type"),
      message: value("announcement-message").trim()
    }
  };
  button.disabled = true;
  showMessage($("#settings-message"), "جاري حفظ الإعدادات...");
  try {
    const data = await api("/api/admin/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ settings })
    });
    fillSettings(data.settings);
    showMessage($("#settings-message"), "تم حفظ الإعدادات بنجاح.");
  } catch (error) {
    showMessage($("#settings-message"), error.message, true);
  } finally {
    button.disabled = false;
  }
});

function renderCoupon(coupon) {
  const card = make("article", "coupon-item"), info = make("div", "coupon-info");
  info.append(make("strong", "", coupon.code), make("small", "", (coupon.discount_type === "percent" ? coupon.discount_value + "% خصم" : coupon.discount_value + " جنيه خصم") + " · الاستخدامات: " + coupon.used_count + (coupon.max_uses ? " / " + coupon.max_uses : " / غير محدود") + (coupon.expires_at ? " · ينتهي " + coupon.expires_at : "")), make("span", "coupon-state", coupon.active ? "مفعّل" : "متوقف"));
  const toggle = make("button", "ghost", coupon.active ? "إيقاف" : "تفعيل"); toggle.type = "button";
  toggle.addEventListener("click", async () => { toggle.disabled = true; try { await api("/api/admin/coupons/" + encodeURIComponent(coupon.id), { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ active: !coupon.active }) }); await loadCoupons(); } catch (error) { showMessage($("#coupon-form-message"), error.message, true); toggle.disabled = false; } });
  card.append(info, toggle); return card;
}
async function loadCoupons() {
  const data = await api("/api/admin/coupons"), list = $("#coupons-list"); list.replaceChildren();
  if (!data.coupons?.length) { list.append(make("p", "empty", "لا توجد كوبونات حتى الآن.")); return; }
  data.coupons.forEach(coupon => list.append(renderCoupon(coupon)));
}
$("#coupon-form").addEventListener("submit", async event => {
  event.preventDefault(); const form = event.currentTarget, button = form.querySelector('button[type="submit"]'), value = name => form.elements[name].value;
  button.disabled = true; showMessage($("#coupon-form-message"), "جاري إنشاء الكوبون...");
  try {
    await api("/api/admin/coupons", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: value("code").trim().toUpperCase(), discountType: value("discount-type"), discountValue: Number(value("discount-value")), maxUses: value("max-uses"), expiresAt: value("expires-at") }) });
    form.reset(); showMessage($("#coupon-form-message"), "تم إنشاء الكوبون بنجاح."); await loadCoupons();
  } catch (error) { showMessage($("#coupon-form-message"), error.message, true); } finally { button.disabled = false; }
});
$("#coupon-form").elements["discount-type"].addEventListener("change", event => { $("#coupon-form").elements["discount-value"].max = event.target.value === "percent" ? "100" : "100000"; });

async function refresh() {
  try {
    await loadOrders();
    await loadCoupons();
    await loadTofasCodes();
    showMessage($("#dashboard-message"), "تم تحديث البيانات.");
  } catch (error) {
    showMessage($("#dashboard-message"), error.message, true);
  }
}

$("#login-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = event.currentTarget.querySelector("button");
  button.disabled = true;
  showMessage($("#login-message"), "جاري التحقق...");
  try {
    const response = await fetch(API + "/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: $("#admin-password").value })
    });
    const data = await response.json();
    if (!response.ok || !data.ok) throw new Error(data.message || "تعذر تسجيل الدخول.");
    adminToken = data.token;
    $("#admin-password").value = "";
    $("#login-card").hidden = true;
    $("#dashboard").hidden = false;
    $("#logout").hidden = false;
    await loadOrders();
    await loadSettings();
    await loadCoupons();
    await loadTofasCodes();
  } catch (error) {
    showMessage($("#login-message"), error.message, true);
  } finally {
    button.disabled = false;
  }
});

$("#logout").addEventListener("click", () => {
  adminToken = "";
  $("#dashboard").hidden = true;
  $("#logout").hidden = true;
  $("#login-card").hidden = false;
  showMessage($("#login-message"), "تم تسجيل الخروج.");
});
$("#refresh").addEventListener("click", refresh);
$("#search-button").addEventListener("click", refresh);
$("#status-filter").addEventListener("change", refresh);
$("#search").addEventListener("keydown", event => {
  if (event.key === "Enter") refresh();
});


function renderTofasCode(item) {
  const card = make("article", "coupon-item"), info = make("div", "coupon-info");
  info.append(make("strong", "", item.label || "كود TOFAS"), make("small", "", new Date(item.created_at.replace(" ", "T") + "Z").toLocaleString("ar-EG")), make("span", "coupon-state", item.active ? "مفعّل" : "متوقف"));
  const toggle = make("button", "ghost", item.active ? "إيقاف" : "تفعيل"); toggle.type = "button";
  toggle.addEventListener("click", async () => { toggle.disabled = true; try { await api("/api/admin/tofas/codes/" + encodeURIComponent(item.id), { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ active: !item.active }) }); await loadTofasCodes(); } catch (error) { showMessage($("#tofas-code-message"), error.message, true); toggle.disabled = false; } });
  card.append(info, toggle); return card;
}
async function loadTofasCodes() {
  const data = await api("/api/admin/tofas/codes"), list = $("#tofas-codes-list"); list.replaceChildren();
  if (!data.codes?.length) { list.append(make("p", "empty", "لم يتم إنشاء كلمات مرور بعد.")); return; }
  data.codes.forEach(item => list.append(renderTofasCode(item)));
}
$("#tofas-code-form").addEventListener("submit", async event => {
  event.preventDefault(); const form = event.currentTarget, button = form.querySelector('button[type="submit"]');
  button.disabled = true; showMessage($("#tofas-code-message"), "جاري إنشاء كلمة المرور...");
  try {
    await api("/api/admin/tofas/codes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: form.elements.code.value.trim(), label: form.elements.label.value.trim() }) });
    form.reset(); showMessage($("#tofas-code-message"), "تم إنشاء كلمة المرور. احتفظ بها؛ لن تظهر مرة أخرى."); await loadTofasCodes();
  } catch (error) { showMessage($("#tofas-code-message"), error.message, true); } finally { button.disabled = false; }
});
