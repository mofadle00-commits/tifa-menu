(function () {
  let DATA = window.TIFA_DATA;
  const STORAGE_FAVS = "tifa_menu_favs_v1";
  const STORAGE_LANG = "tifa_menu_lang_v1";
  let drawerReturnFocus = null;
  let itemModalReturnFocus = null;
  let favoritesModalReturnFocus = null;

  function readStorage(key, fallback) {
    try {
      const value = localStorage.getItem(key);
      return value === null ? fallback : value;
    } catch {
      return fallback;
    }
  }

  function writeStorage(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch {
      // The menu remains usable when browser storage is disabled or full.
    }
  }

  try {
    const localMenuDraft = localStorage.getItem("tifa_menu_local_draft_v1");
    if (localMenuDraft) {
      const parsedDraft = JSON.parse(localMenuDraft);
      if (parsedDraft && Array.isArray(parsedDraft.categories) && parsedDraft.brand && parsedDraft.ui) DATA = parsedDraft;
    }
  } catch {
    // Ignore an unavailable or invalid local draft and keep the bundled menu.
  }

  function readFavorites() {
    try {
      const parsed = JSON.parse(readStorage(STORAGE_FAVS, "[]"));
      return Array.isArray(parsed) ? parsed.filter((id) => typeof id === "string") : [];
    } catch {
      return [];
    }
  }

  const state = {
    lang: readStorage(STORAGE_LANG, "ar") === "en" ? "en" : "ar",
    route: "home",
    prevRoute: "home",
    searchOpen: false,
    searchQuery: "",
    activeCategoryId: DATA.categories[0]?.id || "",
    favorites: new Set(readFavorites()),
    selectedItemId: null,
    ratings: { overall: 0, quality: 0, service: 0, cleanliness: 0 },
  };

  // Lookup map for all items
  let itemsMap = new Map();
  function rebuildItemsMap() {
    itemsMap = new Map();
    DATA.categories.forEach((cat) => {
      cat.items.forEach((item) => {
        itemsMap.set(item.id, { ...item, categoryId: cat.id });
      });
    });
  }

  // Helpers
  const t = (key) => DATA.ui[state.lang][key] ?? key;
  const loc = (obj) => (typeof obj === "string" ? obj : obj?.[state.lang] || obj?.en || "");
  const formatPrice = (prices) => {
    const cur = DATA.brand.currency;
    if (!prices || !prices.length) return t("tbdPrice");
    const valid = prices.map((p) => p.amount).filter((a) => typeof a === "number");
    if (!valid.length) return t("tbdPrice");
    if (valid.length === 1) return `${cur} ${valid[0]}`;
    const min = Math.min(...valid);
    const max = Math.max(...valid);
    return min === max ? `${cur} ${min}` : `${cur} ${min} - ${cur} ${max}`;
  };

  const escapeHtml = (str) =>
    String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

  function socialSvg(id) {
    if (id === "instagram") {
      return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="20" height="20" rx="5" ry="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/></svg>`;
    }
    if (id === "tiktok") {
      return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 12a4 4 0 1 0 4 4V4a5 5 0 0 0 5 5"/></svg>`;
    }
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/></svg>`;
  }

  function showToast(msg) {
    const el = document.getElementById("toast");
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => {
      el.hidden = true;
    }, 2400);
  }

  function saveFavorites() {
    writeStorage(STORAGE_FAVS, JSON.stringify(Array.from(state.favorites)));
  }

  function syncLangToDom() {
    document.documentElement.lang = state.lang;
    document.documentElement.dir = state.lang === "ar" ? "rtl" : "ltr";
    document.title = `${loc(DATA.brand.fullName)} — ${t("mainMenu")}`;
    document.querySelectorAll(".lang-native-select").forEach((sel) => {
      sel.value = state.lang;
    });
  }

  function setRoute(route, pushHash = true) {
    if (route !== state.route) {
      state.prevRoute = state.route;
      state.route = route;
    }
    if (pushHash) {
      window.location.hash = `#/${state.lang}/${route}`;
    }
    renderAll();
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  function parseHash() {
    const raw = window.location.hash.replace(/^#\/?/, "");
    const parts = raw.split("/").filter(Boolean);
    if (parts[0] === "ar" || parts[0] === "en") {
      state.lang = parts[0];
      writeStorage(STORAGE_LANG, state.lang);
    }
    const r = parts[1];
    if (["home", "menu", "about", "feedback"].includes(r)) {
      state.route = r;
    } else {
      state.route = "home";
    }
  }

  function updateViewVisibility() {
    ["home", "menu", "about", "feedback"].forEach((name) => {
      const el = document.getElementById(`view-${name}`);
      if (el) el.hidden = state.route !== name;
    });
  }

  function updateFavHeader() {
    const btn = document.getElementById("btn-favorites");
    const badge = document.getElementById("fav-badge");
    const count = state.favorites.size;
    btn.hidden = count === 0;
    badge.textContent = count;
  }

  function renderHome() {
    const brandName = document.getElementById("home-brand-name");
    const localizedBrandName = loc(DATA.brand.name);
    brandName.textContent = localizedBrandName || "مطعم TIFA";
    brandName.dataset.wordmark = "TIFA";
    document.getElementById("home-brand-sub").textContent = loc(DATA.brand.tagline);
    document.getElementById("btn-main-menu").textContent = t("mainMenu");
    document.getElementById("btn-home-feedback").textContent = t("feedbackCta");

    const socialsWrap = document.getElementById("home-socials");
    socialsWrap.innerHTML = DATA.brand.socials
      .map(
        (s) =>
          `<a class="social-icon-link" href="${escapeHtml(s.url)}" target="_blank" rel="noopener noreferrer" aria-label="${escapeHtml(s.label)}">${socialSvg(s.id)}</a>`
      )
      .join("");

    const home = document.querySelector(".home-center");
    if (home && !home.dataset.liquidBound && window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
      home.dataset.liquidBound = "true";
      let frame = 0;
      let pointerX = 0;
      let pointerY = 0;
      home.addEventListener("pointermove", (event) => {
        const rect = home.getBoundingClientRect();
        pointerX = (event.clientX - rect.left) / rect.width * 2 - 1;
        pointerY = (event.clientY - rect.top) / rect.height * 2 - 1;
        if (frame) return;
        frame = requestAnimationFrame(() => {
          home.style.setProperty("--pointer-x", `${(pointerX * 7).toFixed(1)}px`);
          home.style.setProperty("--pointer-y", `${(pointerY * 5).toFixed(1)}px`);
          home.style.setProperty("--pointer-glow-x", `${((pointerX + 1) * 50).toFixed(1)}%`);
          home.style.setProperty("--pointer-glow-y", `${((pointerY + 1) * 50).toFixed(1)}%`);
          frame = 0;
        });
      }, { passive: true });
      home.addEventListener("pointerleave", () => {
        home.style.setProperty("--pointer-x", "0px");
        home.style.setProperty("--pointer-y", "0px");
        home.style.setProperty("--pointer-glow-x", "50%");
        home.style.setProperty("--pointer-glow-y", "50%");
      }, { passive: true });
    }
  }

  function getFilteredCategories() {
    const q = state.searchQuery.trim().toLowerCase();
    if (!q) return DATA.categories;
    return DATA.categories
      .map((cat) => {
        const catMatches =
          cat.name.ar.toLowerCase().includes(q) || cat.name.en.toLowerCase().includes(q);
        const matchedItems = cat.items.filter((item) => {
          return (
            catMatches ||
            item.name.ar.toLowerCase().includes(q) ||
            item.name.en.toLowerCase().includes(q) ||
            item.description.ar.toLowerCase().includes(q) ||
            item.description.en.toLowerCase().includes(q)
          );
        });
        return { ...cat, items: matchedItems };
      })
      .filter((cat) => cat.items.length > 0);
  }

  function renderMenu() {
    const searchInput = document.getElementById("search-input");
    searchInput.placeholder = t("searchPlaceholder");
    document.getElementById("empty-search-text").textContent = t("noResults");
    document.getElementById("footer-brand-link").textContent = loc(DATA.brand.fullName);

    // Menu notice
    const noticeEl = document.getElementById("menu-notice");
    noticeEl.innerHTML = DATA.ui[state.lang].noticeLines
      .map((line) => `<p>${escapeHtml(line)}</p>`)
      .join("");

    const filtered = getFilteredCategories();

    // Ensure activeCategoryId is valid
    if (filtered.length && !filtered.some((c) => c.id === state.activeCategoryId)) {
      state.activeCategoryId = filtered[0].id;
    }

    // Category Pills
    const pillsEl = document.getElementById("category-pills");
    pillsEl.innerHTML = filtered
      .map(
        (cat) =>
          `<button type="button" role="tab" class="category-pill${cat.id === state.activeCategoryId ? " active" : ""}" data-cat-id="${escapeHtml(cat.id)}">${escapeHtml(loc(cat.name))}</button>`
      )
      .join("");

    // Category Sections
    const sectionsEl = document.getElementById("menu-sections");
    const emptyEl = document.getElementById("empty-search");

    if (!filtered.length) {
      sectionsEl.innerHTML = "";
      emptyEl.hidden = false;
      return;
    }
    emptyEl.hidden = true;

    sectionsEl.innerHTML = filtered
      .map((cat) => {
        const noteText = loc(cat.note);
        const cardsHtml = cat.items
          .map((item) => {
            const isFav = state.favorites.has(item.id);
            const desc = loc(item.description);
            return `
              <button type="button" class="item-card" data-item-id="${escapeHtml(item.id)}">
                <div class="item-accent-bar dish-theme-${escapeHtml(item.theme || cat.theme || "meat")}" aria-hidden="true"></div>
                <div class="item-card-meta">
                  <span class="item-card-mark dish-theme-${escapeHtml(item.theme || cat.theme || "meat")}" aria-hidden="true"></span>
                  <span class="item-category-label">${escapeHtml(loc(cat.name))}</span>
                  ${isFav ? `<span class="fav-dot" aria-label="Favorite"><svg viewBox="0 0 24 24"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg></span>` : ""}
                  ${item.isNew ? `<span class="new-badge new-badge-corner">${escapeHtml(t("newBadge"))}</span>` : ""}
                </div>
                <div class="item-body">
                  <div>
                    <h3 class="item-title">${escapeHtml(loc(item.name))}</h3>
                    ${desc ? `<p class="item-desc">${escapeHtml(desc)}</p>` : ""}
                  </div>
                  <p class="item-price">${escapeHtml(formatPrice(item.prices))}</p>
                </div>
              </button>`;
          })
          .join("");

        return `
          <section class="menu-section" id="section-${escapeHtml(cat.id)}" data-section-id="${escapeHtml(cat.id)}" data-menu-theme="${escapeHtml(cat.theme || "meat")}">
            <div class="section-header">
              <h2 class="section-title">${escapeHtml(loc(cat.name))}</h2>
              ${noteText ? `<p class="section-note">${escapeHtml(noteText)}</p>` : ""}
            </div>
            <div class="items-grid">${cardsHtml}</div>
          </section>`;
      })
      .join("");

    // Drawer list
    document.getElementById("drawer-title").textContent = t("allCategories");
    document.getElementById("drawer-list").innerHTML = DATA.categories
      .map(
        (cat) => `
        <button type="button" class="drawer-cat-card" data-drawer-cat="${escapeHtml(cat.id)}">
          <span class="drawer-cat-mark dish-theme-${escapeHtml(cat.theme || "meat")}" aria-hidden="true"></span>
          <span class="drawer-cat-label">${escapeHtml(loc(cat.name))}</span>
        </button>`
      )
      .join("");
  }

  function renderAbout() {
    const b = DATA.brand;
    const branchesHtml = b.branches
      .map(
        (br) => `
        <div class="info-row">
          <div>
            <strong>${escapeHtml(loc(br.name))}</strong>
            <div style="font-size:0.85rem;color:var(--text-subtle);">${escapeHtml(loc(br.address))}</div>
          </div>
          <a class="info-link" href="${escapeHtml(br.mapsUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(t("viewOnMap"))}</a>
        </div>`
      )
      .join("");

    const socialsHtml = (b.socials || [])
      .map(
        (s) => `
        <div class="info-row">
          <span>${escapeHtml(s.label)}</span>
          <a class="info-link" href="${escapeHtml(s.url)}" target="_blank" rel="noopener noreferrer" dir="ltr">${escapeHtml(s.handle)}</a>
        </div>`
      )
      .join("");

    const phones = b.phones && b.phones.length ? b.phones : [b.hotline];
    const phonesHtml = phones
      .map(
        (ph) => `
        <div class="info-row">
          <span>${escapeHtml(t("hotlineLabel"))}</span>
          <a class="info-link" href="tel:${escapeHtml(ph)}" dir="ltr">${escapeHtml(ph)}</a>
        </div>`
      )
      .join("");

    const websiteRow = b.website
      ? `<div class="info-row">
          <span>${escapeHtml(t("websiteLabel"))}</span>
          <a class="info-link" href="${escapeHtml(b.website)}" target="_blank" rel="noopener noreferrer" dir="ltr">${escapeHtml(b.website.replace("https://", ""))}</a>
        </div>`
      : "";

    document.getElementById("about-content").innerHTML = `
      <div class="about-hero">
        <img src="${escapeHtml(b.logo)}" alt="${escapeHtml(loc(b.fullName))}" class="about-logo" style="border-radius:18px;box-shadow:0 8px 24px rgba(217,4,22,0.2);" />
        <h1 class="about-title">${escapeHtml(loc(b.fullName))}</h1>
        <p class="about-subtitle">${escapeHtml(t("aboutWelcome"))}</p>
      </div>

      <div class="info-card">
        <h3>${escapeHtml(t("openingHoursLabel"))}</h3>
        <div class="info-row"><span>${escapeHtml(loc(b.openingHours))}</span></div>
      </div>

      <div class="info-card">
        <h3>${escapeHtml(t("branchesLabel"))}</h3>
        ${branchesHtml}
      </div>

      <div class="info-card">
        <h3>${escapeHtml(t("contactLabel"))}</h3>
        ${phonesHtml}
        ${websiteRow}
      </div>

      ${socialsHtml ? `<div class="info-card"><h3>${escapeHtml(t("socialsLabel"))}</h3>${socialsHtml}</div>` : ""}
    `;
  }

  function renderFeedback() {
    const rows = [
      { key: "overall", label: t("rateOverall") },
      { key: "quality", label: t("rateQuality") },
      { key: "service", label: t("rateService") },
      { key: "cleanliness", label: t("rateCleanliness") },
    ];

    const starSvg = `<svg viewBox="0 0 24 24"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`;

    const ratingHtml = rows
      .map((r) => {
        const current = state.ratings[r.key] || 0;
        const stars = [1, 2, 3, 4, 5]
          .map(
            (n) =>
              `<button type="button" class="star-btn${n <= current ? " active" : ""}" data-rate-key="${r.key}" data-rate-val="${n}" aria-label="${n} ${escapeHtml(n === 1 ? t("starLabel") : t("starsLabel"))}" aria-pressed="${n === current}">${starSvg}</button>`
          )
          .join("");
        return `
          <div class="rating-row">
            <span class="rating-label">${escapeHtml(r.label)}</span>
            <div class="stars">${stars}</div>
          </div>`;
      })
      .join("");

    document.getElementById("feedback-content").innerHTML = `
      <h1 class="feedback-heading">${escapeHtml(t("feedbackTitle"))}</h1>
      <p class="feedback-sub">${escapeHtml(t("feedbackSub"))}</p>

      <form id="feedback-form">
        <div class="info-card">${ratingHtml}</div>

        <div class="info-card">
          <div class="form-field">
            <label for="fb-comment">${escapeHtml(t("commentLabel"))}</label>
            <textarea id="fb-comment" name="comment" class="form-control"></textarea>
          </div>
          <div class="form-field">
            <label for="fb-issue">${escapeHtml(t("issueLabel"))}</label>
            <textarea id="fb-issue" name="issue" class="form-control"></textarea>
          </div>
          <div class="form-field">
            <label for="fb-phone">${escapeHtml(t("phoneLabel"))}</label>
            <input id="fb-phone" name="phone" type="tel" class="form-control" dir="ltr" />
          </div>
          <div class="form-field" style="margin-bottom:0">
            <label for="fb-email">${escapeHtml(t("emailLabel"))}</label>
            <input id="fb-email" name="email" type="email" class="form-control" dir="ltr" />
          </div>
        </div>

        <button type="submit" class="pill-btn pill-btn-primary">${escapeHtml(t("submitFeedback"))}</button>
      </form>
    `;
  }

  function renderAll() {
    syncLangToDom();
    updateViewVisibility();
    updateFavHeader();
    renderHome();
    renderMenu();
    renderAbout();
    renderFeedback();
  }

  // ==================== MODAL / DRAWER ====================
  function openItemModal(itemId) {
    const item = itemsMap.get(itemId);
    if (!item) return;
    state.selectedItemId = itemId;

    document.getElementById("modal-title").textContent = loc(item.name);
    document.getElementById("modal-desc").textContent = loc(item.description);

    const newBadge = document.getElementById("modal-new-badge");
    newBadge.textContent = t("newBadge");
    newBadge.hidden = !item.isNew;

    const pricesEl = document.getElementById("modal-prices");
    pricesEl.innerHTML = item.prices
      .map(
        (p) => `
        <div class="price-row">
          <span class="price-row-label">${escapeHtml(loc(p.label))}</span>
          <span class="price-row-value">${typeof p.amount === "number" ? `${escapeHtml(DATA.brand.currency)} ${p.amount}` : escapeHtml(t("tbdPrice"))}</span>
        </div>`
      )
      .join("");

    const favBtn = document.getElementById("modal-fav-btn");
    favBtn.classList.toggle("is-fav", state.favorites.has(itemId));

    const modal = document.getElementById("item-modal");
    itemModalReturnFocus = document.activeElement;
    modal.hidden = false;
    document.body.style.overflow = "hidden";
    modal.querySelector("[data-action='close-modal']").focus();

    const scrollEl = document.getElementById("modal-scroll");
    scrollEl.scrollTop = 0;
    document.getElementById("more-below-text").textContent = t("moreBelow");
    requestAnimationFrame(updateMoreBelow);
  }

  function updateMoreBelow() {
    const scrollEl = document.getElementById("modal-scroll");
    const pill = document.getElementById("more-below-pill");
    const hasMore = scrollEl.scrollHeight - scrollEl.scrollTop - scrollEl.clientHeight > 16;
    pill.hidden = !hasMore;
  }

  function closeItemModal() {
    document.getElementById("item-modal").hidden = true;
    document.body.style.overflow = "";
    state.selectedItemId = null;
    itemModalReturnFocus?.focus();
    itemModalReturnFocus = null;
  }

  function openFavoritesModal() {
    const modal = document.getElementById("fav-modal");
    favoritesModalReturnFocus = document.activeElement;
    document.getElementById("fav-modal-title").textContent = t("favoritesTitle");
    const listEl = document.getElementById("fav-modal-list");

    const favItems = Array.from(state.favorites)
      .map((id) => itemsMap.get(id))
      .filter(Boolean);

    if (!favItems.length) {
      listEl.innerHTML = `<div class="empty-state" style="padding:32px 12px;"><p>${escapeHtml(t("noFavorites"))}</p></div>`;
    } else {
      listEl.innerHTML = favItems
        .map(
          (item) => `
          <div class="fav-item-row" data-fav-open="${escapeHtml(item.id)}">
            <span class="fav-item-mark dish-theme-${escapeHtml(item.theme || "meat")}" aria-hidden="true"></span>
            <div class="fav-item-info">
              <p class="fav-item-title">${escapeHtml(loc(item.name))}</p>
              <p class="fav-item-price">${escapeHtml(formatPrice(item.prices))}</p>
            </div>
            <button type="button" class="fav-remove-btn" data-fav-remove="${escapeHtml(item.id)}" aria-label="Remove">&times;</button>
          </div>`
        )
        .join("");
    }
    modal.hidden = false;
    document.body.style.overflow = "hidden";
    modal.querySelector("[data-action='close-fav-modal']").focus();
  }

  function closeFavoritesModal() {
    document.getElementById("fav-modal").hidden = true;
    document.body.style.overflow = "";
    favoritesModalReturnFocus?.focus();
    favoritesModalReturnFocus = null;
  }

  function openDrawer() {
    const drawer = document.getElementById("category-drawer");
    drawerReturnFocus = document.activeElement;
    drawer.hidden = false;
    document.body.style.overflow = "hidden";
    drawer.querySelector("[data-action='close-drawer']").focus();
  }

  function closeDrawer() {
    document.getElementById("category-drawer").hidden = true;
    document.body.style.overflow = "";
    drawerReturnFocus?.focus();
    drawerReturnFocus = null;
  }

  function scrollToCategory(catId) {
    state.activeCategoryId = catId;
    document.querySelectorAll(".category-pill").forEach((pill) => {
      const active = pill.dataset.catId === catId;
      pill.classList.toggle("active", active);
      if (active) {
        pill.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
      }
    });
    const section = document.getElementById(`section-${catId}`);
    if (section) {
      section.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  // ==================== EVENTS ====================
  document.addEventListener("click", (e) => {
    const actionBtn = e.target.closest("[data-action]");
    if (actionBtn) {
      const act = actionBtn.dataset.action;
      if (act === "go-home") setRoute("home");
      else if (act === "go-menu") setRoute("menu");
      else if (act === "go-about") setRoute("about");
      else if (act === "go-feedback") setRoute("feedback");
      else if (act === "go-back") setRoute(state.prevRoute === state.route ? "home" : state.prevRoute);
      else if (act === "open-drawer") openDrawer();
      else if (act === "close-drawer") closeDrawer();
      else if (act === "close-modal") closeItemModal();
      else if (act === "open-favorites") openFavoritesModal();
      else if (act === "close-fav-modal") closeFavoritesModal();
      else if (act === "scroll-top") window.scrollTo({ top: 0, behavior: "smooth" });
      else if (act === "toggle-search") {
        state.searchOpen = !state.searchOpen;
        const wrap = document.getElementById("search-expand");
        wrap.hidden = !state.searchOpen;
        if (state.searchOpen) {
          document.getElementById("search-input").focus();
        } else {
          state.searchQuery = "";
          document.getElementById("search-input").value = "";
          renderMenu();
        }
      } else if (act === "toggle-modal-fav" && state.selectedItemId) {
        const id = state.selectedItemId;
        if (state.favorites.has(id)) {
          state.favorites.delete(id);
          showToast(t("removedFav"));
        } else {
          state.favorites.add(id);
          showToast(t("addedFav"));
        }
        saveFavorites();
        updateFavHeader();
        actionBtn.classList.toggle("is-fav", state.favorites.has(id));
        renderMenu();
      }
      return;
    }

    const catPill = e.target.closest("[data-cat-id]");
    if (catPill) {
      scrollToCategory(catPill.dataset.catId);
      return;
    }

    const drawerCat = e.target.closest("[data-drawer-cat]");
    if (drawerCat) {
      closeDrawer();
      scrollToCategory(drawerCat.dataset.drawerCat);
      return;
    }

    const itemCard = e.target.closest("[data-item-id]");
    if (itemCard) {
      openItemModal(itemCard.dataset.itemId);
      return;
    }

    const favRemove = e.target.closest("[data-fav-remove]");
    if (favRemove) {
      e.stopPropagation();
      state.favorites.delete(favRemove.dataset.favRemove);
      saveFavorites();
      updateFavHeader();
      renderMenu();
      openFavoritesModal();
      showToast(t("removedFav"));
      return;
    }

    const favOpen = e.target.closest("[data-fav-open]");
    if (favOpen) {
      closeFavoritesModal();
      openItemModal(favOpen.dataset.favOpen);
      return;
    }

    const starBtn = e.target.closest("[data-rate-key]");
    if (starBtn) {
      state.ratings[starBtn.dataset.rateKey] = Number(starBtn.dataset.rateVal);
      renderFeedback();
      return;
    }

    // Close modals/drawer on backdrop click
    if (e.target.id === "category-drawer") closeDrawer();
    if (e.target.id === "item-modal") closeItemModal();
    if (e.target.id === "fav-modal") closeFavoritesModal();
  });

  document.addEventListener("change", (e) => {
    if (e.target.matches("[data-action='change-lang']")) {
      state.lang = e.target.value;
      writeStorage(STORAGE_LANG, state.lang);
      window.location.hash = `#/${state.lang}/${state.route}`;
      renderAll();
    }
  });

  document.getElementById("search-input").addEventListener("input", (e) => {
    state.searchQuery = e.target.value;
    renderMenu();
  });

  document.getElementById("search-clear").addEventListener("click", () => {
    state.searchQuery = "";
    const input = document.getElementById("search-input");
    input.value = "";
    renderMenu();
    input.focus();
  });

  document.getElementById("modal-scroll").addEventListener("scroll", updateMoreBelow);

  document.addEventListener("submit", (e) => {
    if (e.target.id === "feedback-form") {
      e.preventDefault();
      const anyRating = Object.values(state.ratings).some((v) => v > 0);
      if (!anyRating) {
        showToast(t("feedbackError"));
        return;
      }
      const form = new FormData(e.target);
      const ratingLabels = {
        overall: t("rateOverall"),
        quality: t("rateQuality"),
        service: t("rateService"),
        cleanliness: t("rateCleanliness"),
      };
      const lines = [t("feedbackTitle"), ...Object.entries(state.ratings)
        .filter(([, value]) => value > 0)
        .map(([key, value]) => `${ratingLabels[key]}: ${value}/5`)];
      const comment = String(form.get("comment") || "").trim();
      const issue = String(form.get("issue") || "").trim();
      const phone = String(form.get("phone") || "").trim();
      const email = String(form.get("email") || "").trim();
      if (comment) lines.push(`${t("commentLabel")}: ${comment}`);
      if (issue) lines.push(`${t("issueLabel")}: ${issue}`);
      if (phone) lines.push(`${t("phoneLabel")}: ${phone}`);
      if (email) lines.push(`${t("emailLabel")}: ${email}`);
      const whatsappNumber = String(DATA.brand.feedbackWhatsapp || "").replace(/\D/g, "");
      if (!whatsappNumber) {
        showToast(t("feedbackOpenFailed"));
        return;
      }
      const url = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(lines.join("\n"))}`;
      const whatsappWindow = window.open(url, "_blank");
      if (whatsappWindow) {
        whatsappWindow.opener = null;
        showToast(t("feedbackReady"));
      } else {
        showToast(t("feedbackOpenFailed"));
      }
    }
  });

  document.addEventListener("keydown", (e) => {
    const activeDialog = document.querySelector("[role='dialog']:not([hidden])");
    if (e.key === "Escape") {
      if (activeDialog?.id === "item-modal") closeItemModal();
      else if (activeDialog?.id === "fav-modal") closeFavoritesModal();
      else if (activeDialog?.id === "category-drawer") closeDrawer();
      return;
    }
    if (e.key === "Tab" && activeDialog) {
      const focusable = Array.from(activeDialog.querySelectorAll(
        "a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])"
      )).filter((element) => !element.hidden && element.getClientRects().length > 0);
      if (!focusable.length) {
        e.preventDefault();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && (document.activeElement === first || !activeDialog.contains(document.activeElement))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (document.activeElement === last || !activeDialog.contains(document.activeElement))) {
        e.preventDefault();
        first.focus();
      }
    }
  });

  // Scroll spy & Scroll-to-top button visibility
  window.addEventListener(
    "scroll",
    () => {
      const topBtn = document.getElementById("scroll-top-btn");
      topBtn.classList.toggle("visible", window.scrollY > 360);

      if (state.route !== "menu") return;
      const sections = document.querySelectorAll(".menu-section");
      let currentId = state.activeCategoryId;
      for (const sec of sections) {
        const rect = sec.getBoundingClientRect();
        if (rect.top <= 180) {
          currentId = sec.dataset.sectionId;
        }
      }
      if (currentId && currentId !== state.activeCategoryId) {
        state.activeCategoryId = currentId;
        document.querySelectorAll(".category-pill").forEach((pill) => {
          const active = pill.dataset.catId === currentId;
          pill.classList.toggle("active", active);
          if (active) {
            pill.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
          }
        });
      }
    },
    { passive: true }
  );

  window.addEventListener("hashchange", () => {
    parseHash();
    renderAll();
  });

  // Load the published menu when a backend is configured; keep the bundled menu as fallback.
  async function boot() {
    const client = window.tifaSupabase;
    if (client) {
      try {
        const { data, error } = await client
          .from("menu_config")
          .select("menu_data")
          .eq("id", "main")
          .maybeSingle();
        if (!error && data?.menu_data?.categories && data?.menu_data?.brand && data?.menu_data?.ui) {
          DATA = data.menu_data;
        }
      } catch {
        // A published static copy remains available when the backend is temporarily unreachable.
      }
    }
    rebuildItemsMap();
    parseHash();
    if (!window.location.hash) {
      window.location.hash = `#/${state.lang}/${state.route}`;
    }
    renderAll();
  }

  boot();
})();
