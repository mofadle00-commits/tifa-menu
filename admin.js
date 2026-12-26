(function () {
  const client = window.tifaSupabase;
  const managerAuthEmails = {
    boka: "boka@tifa-admin.example",
    atif: "atif@tifa-admin.example",
  };
  const clone = (value) => JSON.parse(JSON.stringify(value));
  const state = {
    data: clone(window.TIFA_DATA),
    user: null,
    categoryId: "",
    itemId: "",
    localMode: false,
  };
  const LOCAL_DRAFT_KEY = "tifa_menu_local_draft_v1";
  const isLocalEnvironment = location.protocol === "file:" || ["localhost", "127.0.0.1"].includes(location.hostname);
  const byId = (id) => document.getElementById(id);
  const escapeHtml = (value) => String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

  function message(text, isError = false) {
    const target = byId("admin-message");
    target.textContent = text;
    target.classList.toggle("notice-warning", isError);
    target.hidden = false;
    clearTimeout(message.timer);
    message.timer = setTimeout(() => { target.hidden = true; }, 5000);
  }

  function loginMessage(text) {
    byId("admin-login-message").textContent = text;
  }

  function selectedCategory() {
    return state.data.categories.find((category) => category.id === state.categoryId) || null;
  }

  function selectedItem() {
    return selectedCategory()?.items.find((item) => item.id === state.itemId) || null;
  }

  function fillOptions(select, rows, selectedId) {
    select.innerHTML = rows.map((row) => `<option value="${escapeHtml(row.id)}">${escapeHtml(row.name.ar || row.id)}</option>`).join("");
    if (rows.some((row) => row.id === selectedId)) select.value = selectedId;
  }

  function renderPrices(prices = []) {
    byId("product-prices").innerHTML = prices.map((price, index) => `
      <div class="price-row-editor" data-price-index="${index}">
        <label>الاختيار بالعربية<input data-price-label-ar value="${escapeHtml(price.label?.ar || "")}" /></label>
        <label>Option in English<input data-price-label-en dir="ltr" value="${escapeHtml(price.label?.en || "")}" /></label>
        <label>السعر بالجنيه<input data-price-amount type="number" min="0" step="1" value="${price.amount ?? ""}" /></label>
        <button class="price-remove" type="button" data-remove-price="${index}" aria-label="حذف السعر">×</button>
      </div>`).join("");
    byId("product-prices").querySelectorAll("[data-remove-price]").forEach((button) => {
      button.addEventListener("click", () => {
        const rows = readPrices();
        rows.splice(Number(button.dataset.removePrice), 1);
        renderPrices(rows);
      });
    });
  }

  function readPrices() {
    return Array.from(byId("product-prices").querySelectorAll(".price-row-editor")).map((row) => {
      const rawAmount = row.querySelector("[data-price-amount]").value.trim();
      return {
        label: {
          ar: row.querySelector("[data-price-label-ar]").value.trim(),
          en: row.querySelector("[data-price-label-en]").value.trim(),
        },
        amount: rawAmount === "" ? null : Number(rawAmount),
      };
    });
  }

  function renderProduct() {
    const item = selectedItem();
    const form = byId("product-form");
    form.hidden = !item;
    if (!item) return;
    form.elements.nameAr.value = item.name?.ar || "";
    form.elements.nameEn.value = item.name?.en || "";
    form.elements.descriptionAr.value = item.description?.ar || "";
    form.elements.descriptionEn.value = item.description?.en || "";
    renderPrices(item.prices || []);
  }

  function renderProducts() {
    const categorySelect = byId("product-category-select");
    fillOptions(categorySelect, state.data.categories, state.categoryId);
    const category = selectedCategory();
    if (!category) {
      byId("product-select").innerHTML = "";
      renderProduct();
      return;
    }
    fillOptions(byId("product-select"), category.items, state.itemId);
    state.itemId = byId("product-select").value || "";
    renderProduct();
  }

  function renderCategory() {
    fillOptions(byId("category-select"), state.data.categories, state.categoryId);
    const category = selectedCategory();
    const form = byId("category-form");
    form.hidden = !category;
    if (!category) return;
    form.elements.nameAr.value = category.name?.ar || "";
    form.elements.nameEn.value = category.name?.en || "";
    form.elements.noteAr.value = category.note?.ar || "";
    form.elements.noteEn.value = category.note?.en || "";
  }

  function renderBusiness() {
    const brand = state.data.brand;
    const branch = brand.branches?.[0] || { name: brand.fullName, address: { ar: "", en: "" }, mapsUrl: "" };
    const form = byId("business-form");
    form.elements.fullNameAr.value = brand.fullName?.ar || "";
    form.elements.fullNameEn.value = brand.fullName?.en || "";
    form.elements.taglineAr.value = brand.tagline?.ar || "";
    form.elements.taglineEn.value = brand.tagline?.en || "";
    form.elements.phones.value = (brand.phones || []).join(", ");
    form.elements.feedbackWhatsapp.value = brand.feedbackWhatsapp || "";
    form.elements.hoursAr.value = brand.openingHours?.ar || "";
    form.elements.hoursEn.value = brand.openingHours?.en || "";
    form.elements.addressAr.value = branch.address?.ar || "";
    form.elements.addressEn.value = branch.address?.en || "";
    form.elements.mapsUrl.value = branch.mapsUrl || "";
    form.elements.website.value = brand.website || "";
    form.elements.socials.value = (brand.socials || []).map((social) =>
      [social.id, social.label, social.handle, social.url].join(" | ")
    ).join("\n");
  }

  function renderVisualMenu() {
    const brandName = state.data.brand?.name || {};
    const visibleBrandName = brandName.ar || "مطعم تيفا";
    byId("visual-menu-brand").textContent = /^مطعم\s*TIFA$/i.test(visibleBrandName) ? "مطعم تيفا" : visibleBrandName;
    byId("visual-menu-tagline").textContent = state.data.brand?.tagline?.ar || "";
    byId("visual-menu-preview").innerHTML = state.data.categories.map((category) => `
      <section class="preview-menu-section">
        <header class="preview-section-heading">
          <div><h3>${escapeHtml(category.name?.ar || "قسم جديد")}</h3><button class="edit-pencil" type="button" data-visual-edit="category-name" data-category-id="${escapeHtml(category.id)}" aria-label="تعديل اسم القسم">✎</button>
            ${category.note?.ar ? `<p>${escapeHtml(category.note.ar)} <button class="edit-pencil" type="button" data-visual-edit="category-note" data-category-id="${escapeHtml(category.id)}" aria-label="تعديل وصف القسم">✎</button></p>` : `<button class="edit-pencil edit-note-add" type="button" data-visual-edit="category-note" data-category-id="${escapeHtml(category.id)}">＋ إضافة وصف</button>`}
          </div><button class="button button-outline preview-add-product" type="button" data-add-product-category="${escapeHtml(category.id)}">＋ إضافة منتج</button>
        </header>
        <div class="preview-items-grid">
          ${category.items.map((item) => `<article class="preview-product-card">
            <div class="preview-product-title"><h4>${escapeHtml(item.name?.ar || "منتج جديد")}</h4><button class="edit-pencil" type="button" data-visual-edit="item-name" data-category-id="${escapeHtml(category.id)}" data-item-id="${escapeHtml(item.id)}" aria-label="تعديل اسم المنتج">✎</button></div>
            ${item.description?.ar ? `<div class="preview-product-description"><p>${escapeHtml(item.description.ar)}</p><button class="edit-pencil" type="button" data-visual-edit="item-description" data-category-id="${escapeHtml(category.id)}" data-item-id="${escapeHtml(item.id)}" aria-label="تعديل وصف المنتج">✎</button></div>` : `<button class="edit-pencil edit-note-add" type="button" data-visual-edit="item-description" data-category-id="${escapeHtml(category.id)}" data-item-id="${escapeHtml(item.id)}">＋ إضافة وصف</button>`}
            <div class="preview-product-prices">${(item.prices || []).map((price, index) => `<div class="preview-price"><span>${escapeHtml(price.label?.ar || "سعر")}</span><strong>${price.amount === null || price.amount === undefined ? "يحدد السعر" : `${price.amount} ج.م`}</strong><button class="edit-pencil" type="button" data-visual-edit="item-price" data-category-id="${escapeHtml(category.id)}" data-item-id="${escapeHtml(item.id)}" data-price-index="${index}" aria-label="تعديل السعر">✎</button></div>`).join("")}</div>
          </article>`).join("")}
          <button class="preview-add-card" type="button" data-add-product-category="${escapeHtml(category.id)}"><span class="preview-add-mark">＋</span><strong>إضافة منتج</strong></button>
        </div>
      </section>`).join("");
  }

  function openVisualEditor(button) {
    const kind = button.dataset.visualEdit;
    const category = state.data.categories.find((row) => row.id === button.dataset.categoryId);
    const item = category?.items.find((row) => row.id === button.dataset.itemId);
    const isPrice = kind === "item-price";
    let record;
    if (kind === "brand-name") record = state.data.brand.name;
    else if (kind === "tagline") record = state.data.brand.tagline;
    else if (kind === "category-name") record = category?.name;
    else if (kind === "category-note") record = category?.note;
    else if (kind === "item-name") record = item?.name;
    else if (kind === "item-description") record = item?.description;
    else if (isPrice) record = item?.prices?.[Number(button.dataset.priceIndex)];
    if (!record) return;
    state.visualEdit = { kind, category, item, priceIndex: Number(button.dataset.priceIndex) };
    const isName = ["brand-name", "category-name", "item-name"].includes(kind);
    byId("inline-edit-title").textContent = isPrice ? "تعديل السعر والاختيار" : isName ? "تعديل الاسم" : "تعديل الوصف";
    byId("inline-label-ar").firstChild.textContent = isPrice ? "الاختيار بالعربية" : isName ? "الاسم بالعربية" : "الوصف بالعربية";
    byId("inline-label-en").firstChild.textContent = isPrice ? "الاختيار بالإنجليزية" : isName ? "الاسم بالإنجليزية" : "الوصف بالإنجليزية";
    byId("inline-value-ar").value = isPrice ? record.label?.ar || "" : record.ar || "";
    byId("inline-value-en").value = isPrice ? record.label?.en || "" : record.en || "";
    byId("inline-label-amount").hidden = !isPrice;
    byId("inline-value-amount").value = isPrice && record.amount !== null ? record.amount : "";
    byId("inline-edit-dialog").hidden = false;
    byId("inline-value-ar").focus();
  }

  function renderAllEditors() {
    if (!state.categoryId || !state.data.categories.some((category) => category.id === state.categoryId)) {
      state.categoryId = state.data.categories[0]?.id || "";
    }
    const category = selectedCategory();
    if (!category?.items.some((item) => item.id === state.itemId)) state.itemId = category?.items[0]?.id || "";
    renderProducts();
    renderCategory();
    renderBusiness();
    renderVisualMenu();
  }

  function setWorkspace(user) {
    state.user = user;
    byId("admin-login").hidden = true;
    byId("admin-workspace").hidden = false;
    byId("admin-signout").hidden = false;
    byId("admin-session-label").textContent = state.userLabel || user.email || "";
    if (state.localMode) byId("publish-menu").textContent = "حفظ المسودة المحلية";
    renderAllEditors();
  }

  async function authorizeAndLoad(user) {
    const managerId = Object.keys(managerAuthEmails).find((id) => managerAuthEmails[id] === user.email);
    if (!managerId) {
      await client.auth.signOut();
      loginMessage("هذا المستخدم غير موجود ضمن اختيارات الإدارة.");
      return;
    }
    state.userLabel = managerId === "boka" ? "بوكا" : "عاطف";
    const { data: adminRow, error: adminError } = await client
      .from("menu_admins")
      .select("user_id")
      .eq("user_id", user.id)
      .maybeSingle();
    if (adminError || !adminRow) {
      await client.auth.signOut();
      loginMessage("هذا الحساب غير مصرح له بإدارة المنيو.");
      return;
    }
    const { data: savedMenu, error: menuError } = await client
      .from("menu_config")
      .select("menu_data")
      .eq("id", "main")
      .maybeSingle();
    if (menuError) {
      loginMessage("تعذر تحميل بيانات المنيو. راجع إعداد قاعدة البيانات.");
      return;
    }
    state.data = savedMenu?.menu_data ? clone(savedMenu.menu_data) : clone(window.TIFA_DATA);
    setWorkspace(user);
    if (!savedMenu) message("المنيو الحالي جاهز. احفظه للنشر بعد التأكد من البيانات.");
  }

  byId("admin-login-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!client) return loginMessage("إعداد قاعدة البيانات غير مكتمل.");
    const managerId = byId("admin-manager").value;
    const email = managerAuthEmails[managerId];
    if (!email) return loginMessage("اختَر اسم المدير وحاول مرة أخرى.");
    const password = byId("admin-password").value;
    const { data, error } = await client.auth.signInWithPassword({ email, password });
    if (error || !data.user) return loginMessage("تعذر تسجيل الدخول. تحقق من البيانات ثم حاول مرة أخرى.");
    state.userLabel = byId("admin-manager").selectedOptions[0]?.textContent || "مدير";
    await authorizeAndLoad(data.user);
  });

  byId("admin-signout").addEventListener("click", async () => {
    if (client && !state.localMode) await client.auth.signOut();
    window.location.reload();
  });

  byId("admin-local-mode").addEventListener("click", () => {
    try {
      const saved = localStorage.getItem(LOCAL_DRAFT_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && Array.isArray(parsed.categories) && parsed.brand) state.data = parsed;
      }
    } catch {
      loginMessage("تعذر قراءة المسودة المحلية. امسح بيانات الموقع ثم أعد فتح الصفحة.");
      return;
    }
    state.localMode = true;
    setWorkspace({ email: "إدارة محلية — هذا الجهاز فقط" });
    message("أنت في الوضع المحلي. الحفظ يظهر على هذا الجهاز فقط ولا ينشر التعديلات للعملاء.");
  });

  byId("product-category-select").addEventListener("change", (event) => {
    state.categoryId = event.target.value;
    state.itemId = selectedCategory()?.items[0]?.id || "";
    renderProducts();
  });
  byId("product-select").addEventListener("change", (event) => {
    state.itemId = event.target.value;
    renderProduct();
  });
  byId("category-select").addEventListener("change", (event) => {
    state.categoryId = event.target.value;
    renderCategory();
  });

  byId("add-price").addEventListener("click", () => {
    const prices = readPrices();
    prices.push({ label: { ar: "", en: "" }, amount: null });
    renderPrices(prices);
  });

  byId("product-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const item = selectedItem();
    if (!item) return;
    const form = event.currentTarget;
    item.name = { ar: form.elements.nameAr.value.trim(), en: form.elements.nameEn.value.trim() };
    item.description = { ar: form.elements.descriptionAr.value.trim(), en: form.elements.descriptionEn.value.trim() };
    item.prices = readPrices().filter((price) => price.label.ar || price.label.en || price.amount !== null);
    renderProducts();
    message("تم تطبيق تعديلات المنتج على المسودة. اضغط حفظ ونشر لتحديث المنيو للعملاء.");
  });

  byId("add-product").addEventListener("click", () => {
    const category = selectedCategory();
    if (!category) return;
    const item = {
      id: `item-${Date.now()}`,
      name: { ar: "منتج جديد", en: "New item" },
      description: { ar: "", en: "" },
      theme: category.theme || "extra",
      prices: [{ label: { ar: "سعر", en: "Price" }, amount: null }],
    };
    category.items.push(item);
    state.itemId = item.id;
    renderProducts();
    renderVisualMenu();
    const editButton = byId("visual-menu-preview").querySelector(`[data-visual-edit="item-name"][data-item-id="${item.id}"]`);
    if (editButton) openVisualEditor(editButton);
  });

  byId("delete-product").addEventListener("click", () => {
    const category = selectedCategory();
    const item = selectedItem();
    if (!category || !item || !window.confirm(`حذف «${item.name.ar}» من المسودة؟`)) return;
    category.items = category.items.filter((row) => row.id !== item.id);
    state.itemId = category.items[0]?.id || "";
    renderProducts();
    message("تم حذف المنتج من المسودة. اضغط حفظ ونشر لتأكيد الحذف.");
  });

  byId("category-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const category = selectedCategory();
    if (!category) return;
    const form = event.currentTarget;
    category.name = { ar: form.elements.nameAr.value.trim(), en: form.elements.nameEn.value.trim() };
    category.note = { ar: form.elements.noteAr.value.trim(), en: form.elements.noteEn.value.trim() };
    renderAllEditors();
    message("تم تطبيق تعديلات القسم على المسودة. اضغط حفظ ونشر لتحديث المنيو للعملاء.");
  });

  byId("add-category").addEventListener("click", () => {
    const category = {
      id: `category-${Date.now()}`,
      name: { ar: "قسم جديد", en: "New category" },
      note: { ar: "", en: "" },
      theme: "extra",
      items: [],
    };
    state.data.categories.push(category);
    state.categoryId = category.id;
    state.itemId = "";
    renderAllEditors();
    const editButton = byId("visual-menu-preview").querySelector(`[data-visual-edit="category-name"][data-category-id="${category.id}"]`);
    if (editButton) openVisualEditor(editButton);
  });

  byId("delete-category").addEventListener("click", () => {
    const category = selectedCategory();
    if (!category || !window.confirm(`حذف قسم «${category.name.ar}» وكل منتجاته من المسودة؟`)) return;
    state.data.categories = state.data.categories.filter((row) => row.id !== category.id);
    state.categoryId = state.data.categories[0]?.id || "";
    state.itemId = "";
    renderAllEditors();
    message("تم حذف القسم من المسودة. اضغط حفظ ونشر لتأكيد الحذف.");
  });

  byId("business-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const brand = state.data.brand;
    brand.fullName = { ar: form.elements.fullNameAr.value.trim(), en: form.elements.fullNameEn.value.trim() };
    brand.name = { ar: brand.fullName.ar, en: brand.fullName.en };
    brand.tagline = { ar: form.elements.taglineAr.value.trim(), en: form.elements.taglineEn.value.trim() };
    brand.phones = form.elements.phones.value.split(/[،,]/).map((phone) => phone.trim()).filter(Boolean);
    brand.hotline = brand.phones[0] || "";
    brand.feedbackWhatsapp = form.elements.feedbackWhatsapp.value.replace(/\D/g, "");
    brand.openingHours = { ar: form.elements.hoursAr.value.trim(), en: form.elements.hoursEn.value.trim() };
    brand.website = form.elements.website.value.trim();
    const branch = brand.branches?.[0] || { name: brand.fullName };
    branch.name = brand.fullName;
    branch.address = { ar: form.elements.addressAr.value.trim(), en: form.elements.addressEn.value.trim() };
    branch.mapsUrl = form.elements.mapsUrl.value.trim();
    brand.branches = [branch];
    brand.socials = form.elements.socials.value.split(/\r?\n/).map((line) => line.split("|").map((part) => part.trim()))
      .filter((parts) => parts.length >= 4 && parts[3])
      .map(([id, label, handle, url]) => ({ id, label, handle, url }));
    message("تم تطبيق معلومات المطعم والروابط على المسودة. اضغط حفظ ونشر لتحديث المنيو للعملاء.");
  });

  document.querySelectorAll("[data-admin-tab]").forEach((tab) => {
    tab.addEventListener("click", () => {
      document.querySelectorAll("[data-admin-tab]").forEach((button) => button.classList.toggle("active", button === tab));
      document.querySelectorAll(".admin-panel").forEach((panel) => { panel.hidden = panel.id !== `admin-panel-${tab.dataset.adminTab}`; });
    });
  });

  byId("visual-menu-preview").addEventListener("click", (event) => {
    const editButton = event.target.closest("[data-visual-edit]");
    if (editButton) return openVisualEditor(editButton);
    const addButton = event.target.closest("[data-add-product-category]");
    if (!addButton) return;
    state.categoryId = addButton.dataset.addProductCategory;
    state.itemId = "";
    byId("add-product").click();
  });

  byId("visual-add-category").addEventListener("click", () => byId("add-category").click());
  byId("visual-menu-brand").nextElementSibling.addEventListener("click", (event) => openVisualEditor(event.currentTarget));
  byId("visual-menu-tagline").nextElementSibling.addEventListener("click", (event) => openVisualEditor(event.currentTarget));
  byId("inline-edit-close").addEventListener("click", () => { byId("inline-edit-dialog").hidden = true; });
  byId("inline-edit-cancel").addEventListener("click", () => { byId("inline-edit-dialog").hidden = true; });
  byId("inline-edit-dialog").addEventListener("click", (event) => {
    if (event.target === byId("inline-edit-dialog")) byId("inline-edit-dialog").hidden = true;
  });
  byId("inline-edit-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const target = state.visualEdit;
    if (!target) return;
    const ar = byId("inline-value-ar").value.trim();
    const en = byId("inline-value-en").value.trim();
    const pair = { ar, en };
    if (target.kind === "brand-name") state.data.brand.name = pair;
    else if (target.kind === "tagline") state.data.brand.tagline = pair;
    else if (target.kind === "category-name") target.category.name = pair;
    else if (target.kind === "category-note") target.category.note = pair;
    else if (target.kind === "item-name") target.item.name = pair;
    else if (target.kind === "item-description") target.item.description = pair;
    else if (target.kind === "item-price") {
      const price = target.item.prices[target.priceIndex];
      price.label = pair;
      const amount = byId("inline-value-amount").value.trim();
      price.amount = amount === "" ? null : Number(amount);
    }
    byId("inline-edit-dialog").hidden = true;
    renderAllEditors();
    message("تم تعديل العنصر في المنيو. اضغط حفظ ونشر لتظهر التغييرات للعملاء.");
  });

  byId("publish-menu").addEventListener("click", async () => {
    if (state.localMode) {
      try {
        localStorage.setItem(LOCAL_DRAFT_KEY, JSON.stringify(state.data));
        message("تم حفظ المسودة على هذا الجهاز. لن تظهر التعديلات للعملاء قبل إعداد Supabase والنشر.");
      } catch {
        message("تعذر الحفظ المحلي. تحقق من مساحة التخزين أو أذونات المتصفح.", true);
      }
      return;
    }
    if (!client || !state.user) return message("يلزم تسجيل الدخول إلى قاعدة البيانات قبل النشر.", true);
    const button = byId("publish-menu");
    button.disabled = true;
    button.textContent = "جارٍ الحفظ…";
    const { error } = await client.from("menu_config").upsert({
      id: "main",
      menu_data: state.data,
      updated_at: new Date().toISOString(),
    }, { onConflict: "id" });
    button.disabled = false;
    button.textContent = "حفظ ونشر التغييرات";
    if (error) return message("تعذر النشر. تحقق من صلاحيات الإدارة وإعداد قاعدة البيانات.", true);
    message("تم حفظ المنيو ونشر التغييرات للعملاء.");
  });

  document.querySelectorAll("[data-admin-tab]").forEach(() => {});
  if (!client) {
    byId("admin-config-warning").hidden = false;
    byId("admin-config-warning").textContent = isLocalEnvironment
      ? "اتصال Supabase غير مضبوط. يمكنك تعديل نسخة محلية على هذا الجهاز، أما النشر للعملاء فيحتاج إعداد Supabase."
      : "اتصال Supabase غير مضبوط. الإدارة والنشر متوقفان حتى توصيل مشروع Supabase معتمد.";
    byId("admin-login-form").hidden = true;
    byId("login-title").textContent = isLocalEnvironment ? "إدارة نسخة هذا الجهاز" : "إعداد اتصال الإدارة";
    byId("login-title").nextElementSibling.textContent = isLocalEnvironment
      ? "استخدم الوضع المحلي لمعاينة تعديلات المنتجات والأقسام. التغييرات محفوظة في متصفحك فقط."
      : "يحتاج تسجيل الدخول إلى إعداد مشروع Supabase وصلاحية مدير معتمد.";
    byId("admin-local-mode").hidden = !isLocalEnvironment;
  } else {
    client.auth.getSession().then(({ data }) => {
      if (data.session?.user) authorizeAndLoad(data.session.user);
    });
  }
})();
