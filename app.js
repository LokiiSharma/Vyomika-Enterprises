/* ==========================================================================
   Vyomika Enterprises — Storefront Application Logic
   ========================================================================== */

(function () {
  const cfg = window.STORE_CONFIG;
  const products = window.PRODUCTS || [];

  const STORAGE_KEYS = {
    cart: "vyomika_cart_v1",
    wishlist: "vyomika_wishlist_v1",
    promo: "vyomika_promo_v1"
  };

  const state = {
    category: "All",
    search: "",
    sort: "featured",
    cart: loadJSON(STORAGE_KEYS.cart, []),
    wishlist: loadJSON(STORAGE_KEYS.wishlist, []),
    promoCode: loadJSON(STORAGE_KEYS.promo, ""),
    activeProductId: null,
    selectedVariant: ""
  };

  const el = {
    productGrid: document.getElementById("productGrid"),
    emptyState: document.getElementById("emptyState"),
    searchInput: document.getElementById("searchInput"),
    sortSelect: document.getElementById("sortSelect"),
    filterTabs: document.getElementById("filterTabs"),
    categoryCards: document.getElementById("categoryCards"),
    activeFilterInfo: document.getElementById("activeFilterInfo"),
    filterSummaryText: document.getElementById("filterSummaryText"),
    clearFiltersBtn: document.getElementById("clearFiltersBtn"),
    emptyResetBtn: document.getElementById("emptyResetBtn"),
    cartToggleBtn: document.getElementById("cartToggleBtn"),
    closeCartBtn: document.getElementById("closeCartBtn"),
    cartDrawer: document.getElementById("cartDrawer"),
    drawerBackdrop: document.getElementById("drawerBackdrop"),
    cartCountBadge: document.getElementById("cartCountBadge"),
    drawerItemCount: document.getElementById("drawerItemCount"),
    shippingMeter: document.getElementById("shippingMeter"),
    cartItemsContainer: document.getElementById("cartItemsContainer"),
    cartFooter: document.getElementById("cartFooter"),
    promoForm: document.getElementById("promoForm"),
    promoInput: document.getElementById("promoInput"),
    promoFeedback: document.getElementById("promoFeedback"),
    summarySubtotal: document.getElementById("summarySubtotal"),
    discountRow: document.getElementById("discountRow"),
    summaryDiscount: document.getElementById("summaryDiscount"),
    summaryShipping: document.getElementById("summaryShipping"),
    summaryTotal: document.getElementById("summaryTotal"),
    checkoutBtn: document.getElementById("checkoutBtn"),
    wishlistToggleBtn: document.getElementById("wishlistToggleBtn"),
    wishlistBadge: document.getElementById("wishlistBadge"),
    wishlistModal: document.getElementById("wishlistModal"),
    wishlistBody: document.getElementById("wishlistBody"),
    productModal: document.getElementById("productModal"),
    productModalBody: document.getElementById("productModalBody"),
    checkoutModal: document.getElementById("checkoutModal"),
    checkoutForm: document.getElementById("checkoutForm"),
    checkoutItemsList: document.getElementById("checkoutItemsList"),
    checkoutSubtotal: document.getElementById("checkoutSubtotal"),
    checkoutDiscountRow: document.getElementById("checkoutDiscountRow"),
    checkoutDiscount: document.getElementById("checkoutDiscount"),
    checkoutShipping: document.getElementById("checkoutShipping"),
    checkoutTotal: document.getElementById("checkoutTotal"),
    orderConfirmation: document.getElementById("orderConfirmation"),
    inquiryForm: document.getElementById("inquiryForm"),
    inquiryStatus: document.getElementById("inquiryStatus"),
    toast: document.getElementById("toast")
  };

  let toastTimer = null;

  function loadJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function saveJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore storage quota errors in restricted environments
    }
  }

  function formatINR(amount) {
    return "₹" + Number(amount).toLocaleString("en-IN");
  }

  function escapeHTML(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function showToast(message) {
    el.toast.textContent = message;
    el.toast.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.toast.classList.add("hidden");
    }, 2600);
  }

  function getProductSVG(icon, accent) {
    const shapes = {
      headphones: `
        <path d="M22 54V45a26 26 0 0 1 52 0v9" stroke="#fff" stroke-width="5.5" stroke-linecap="round" fill="none"/>
        <rect x="17" y="48" width="12" height="24" rx="6" fill="#fff"/>
        <rect x="67" y="48" width="12" height="24" rx="6" fill="#fff"/>`,
      kettle: `
        <path d="M32 34h26l6 40H26l6-40z" fill="#fff"/>
        <path d="M58 40h10a8 8 0 0 1 0 16H61" stroke="#fff" stroke-width="4.5" fill="none" stroke-linecap="round"/>
        <path d="M28 54L16 38" stroke="#fff" stroke-width="4" stroke-linecap="round"/>
        <rect x="37" y="26" width="16" height="5" rx="2.5" fill="#fff" opacity="0.85"/>`,
      tote: `
        <path d="M36 36v-6a12 12 0 0 1 24 0v6" stroke="#fff" stroke-width="4.5" fill="none" stroke-linecap="round"/>
        <rect x="24" y="36" width="48" height="40" rx="7" fill="#fff"/>
        <line x1="24" y1="48" x2="72" y2="48" stroke="${escapeHTML(accent)}" stroke-width="2.5" opacity="0.4"/>`,
      lamp: `
        <path d="M32 32l24-10 14 14-24 10z" fill="#fff"/>
        <path d="M54 38L44 70" stroke="#fff" stroke-width="4.5" stroke-linecap="round"/>
        <rect x="28" y="70" width="38" height="7" rx="3.5" fill="#fff"/>`,
      bottle: `
        <rect x="39" y="18" width="18" height="9" rx="3" fill="#fff" opacity="0.9"/>
        <rect x="34" y="29" width="28" height="49" rx="10" fill="#fff"/>
        <rect x="34" y="45" width="28" height="10" fill="${escapeHTML(accent)}" opacity="0.22"/>`,
      stand: `
        <path d="M22 60l44-24" stroke="#fff" stroke-width="5.5" stroke-linecap="round"/>
        <path d="M34 54v16h34" stroke="#fff" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`,
      powerbank: `
        <rect x="28" y="20" width="40" height="56" rx="8" fill="#fff"/>
        <path d="M50 35l-8 14h8l-4 13 10-16h-8z" fill="${escapeHTML(accent)}"/>`,
      watch: `
        <rect x="40" y="15" width="16" height="15" rx="3" fill="#fff" opacity="0.8"/>
        <rect x="40" y="66" width="16" height="15" rx="3" fill="#fff" opacity="0.8"/>
        <circle cx="48" cy="48" r="20" fill="#fff"/>
        <path d="M48 37v12l8 5" stroke="${escapeHTML(accent)}" stroke-width="3.2" stroke-linecap="round" fill="none"/>`
    };

    return `
      <svg viewBox="0 0 96 96" aria-hidden="true">
        <circle cx="48" cy="48" r="42" fill="rgba(255,255,255,0.12)"/>
        ${shapes[icon] || shapes.tote}
      </svg>`;
  }

  function getFilteredProducts() {
    const query = state.search.trim().toLowerCase();
    let list = products.filter((item) => {
      const matchesCat = state.category === "All" || item.category === state.category;
      const matchesQuery =
        !query ||
        item.name.toLowerCase().includes(query) ||
        item.category.toLowerCase().includes(query) ||
        item.shortDesc.toLowerCase().includes(query);
      return matchesCat && matchesQuery;
    });

    if (state.sort === "price-asc") {
      list = list.slice().sort((a, b) => a.price - b.price);
    } else if (state.sort === "price-desc") {
      list = list.slice().sort((a, b) => b.price - a.price);
    } else if (state.sort === "rating-desc") {
      list = list.slice().sort((a, b) => b.rating - a.rating);
    }
    return list;
  }

  function syncCategoryActiveUI() {
    document.querySelectorAll("[data-category]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.category === state.category);
    });
  }

  function renderProducts() {
    const items = getFilteredProducts();
    syncCategoryActiveUI();

    const hasFilter = state.category !== "All" || state.search.trim() !== "";
    if (hasFilter) {
      el.activeFilterInfo.classList.remove("hidden");
      const parts = [];
      if (state.category !== "All") parts.push(`Category: ${state.category}`);
      if (state.search.trim()) parts.push(`Search: "${state.search.trim()}"`);
      el.filterSummaryText.textContent = `Showing ${items.length} item(s) (${parts.join(" • ")})`;
    } else {
      el.activeFilterInfo.classList.add("hidden");
    }

    if (items.length === 0) {
      el.productGrid.innerHTML = "";
      el.emptyState.classList.remove("hidden");
      return;
    }

    el.emptyState.classList.add("hidden");
    el.productGrid.innerHTML = items
      .map((item) => {
        const isWished = state.wishlist.includes(item.id);
        const discountPct = item.originalPrice
          ? Math.round(((item.originalPrice - item.price) / item.originalPrice) * 100)
          : 0;

        return `
          <article class="product-card" data-product-id="${escapeHTML(item.id)}">
            <div class="product-media" style="background:${escapeHTML(item.accent)}" data-action="quick-view" data-id="${escapeHTML(item.id)}">
              ${item.badge ? `<span class="product-badge">${escapeHTML(item.badge)}</span>` : ""}
              <button class="wish-btn ${isWished ? "active" : ""}" type="button" data-action="toggle-wish" data-id="${escapeHTML(item.id)}" aria-label="Save ${escapeHTML(item.name)} to wishlist">
                <svg width="17" height="17" viewBox="0 0 24 24" fill="${isWished ? "currentColor" : "none"}" stroke="currentColor" stroke-width="2">
                  <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
                </svg>
              </button>
              ${getProductSVG(item.icon, item.accent)}
            </div>

            <div class="product-body">
              <div class="product-meta-top">
                <span>${escapeHTML(item.category)}</span>
                <span>★ ${item.rating.toFixed(1)} (${item.reviews})</span>
              </div>
              <h3 class="product-title" data-action="quick-view" data-id="${escapeHTML(item.id)}">${escapeHTML(item.name)}</h3>
              <p class="product-desc">${escapeHTML(item.shortDesc)}</p>

              <div class="product-footer">
                <div class="price-block">
                  <strong>${formatINR(item.price)}</strong>
                  ${item.originalPrice ? `<del>${formatINR(item.originalPrice)}</del>` : ""}
                  ${discountPct > 0 ? `<small style="color:var(--success);font-weight:700;display:block;font-size:0.74rem;">Save ${discountPct}%</small>` : ""}
                </div>
                <button class="add-btn" type="button" data-action="add-cart" data-id="${escapeHTML(item.id)}">Add to Cart</button>
              </div>
            </div>
          </article>
        `;
      })
      .join("");
  }

  function findProduct(id) {
    return products.find((p) => p.id === id);
  }

  function addToCart(productId, variant, qty = 1) {
    const product = findProduct(productId);
    if (!product) return;

    const chosenVariant = variant || product.variants[0] || "Standard";
    const existing = state.cart.find(
      (entry) => entry.id === productId && entry.variant === chosenVariant
    );

    if (existing) {
      existing.qty += qty;
    } else {
      state.cart.push({ id: productId, variant: chosenVariant, qty });
    }

    saveJSON(STORAGE_KEYS.cart, state.cart);
    renderCart();
    showToast(`${product.name} added to cart`);
  }

  function updateCartQty(index, delta) {
    const item = state.cart[index];
    if (!item) return;
    item.qty += delta;
    if (item.qty <= 0) {
      state.cart.splice(index, 1);
    }
    saveJSON(STORAGE_KEYS.cart, state.cart);
    renderCart();
  }

  function computeTotals() {
    const detailed = state.cart
      .map((entry, idx) => {
        const product = findProduct(entry.id);
        return product ? { ...entry, product, index: idx } : null;
      })
      .filter(Boolean);

    const subtotal = detailed.reduce((sum, row) => sum + row.product.price * row.qty, 0);
    const totalCount = detailed.reduce((sum, row) => sum + row.qty, 0);

    let discount = 0;
    let promoMessage = "";
    let promoValid = false;

    if (state.promoCode) {
      const rule = cfg.promoCodes[state.promoCode.toUpperCase()];
      if (rule && (!rule.minSubtotal || subtotal >= rule.minSubtotal)) {
        discount = Math.round((subtotal * rule.discountPercent) / 100);
        promoValid = true;
        promoMessage = `${state.promoCode.toUpperCase()} applied (${rule.label})`;
      } else if (rule && rule.minSubtotal) {
        promoMessage = `Add ${formatINR(rule.minSubtotal - subtotal)} more to activate ${state.promoCode.toUpperCase()}`;
      }
    }

    const discountedSubtotal = Math.max(0, subtotal - discount);
    const shipping =
      subtotal === 0 || discountedSubtotal >= cfg.freeShippingThreshold
        ? 0
        : cfg.standardShippingFee;
    const total = discountedSubtotal + shipping;

    return { detailed, subtotal, totalCount, discount, shipping, total, promoMessage, promoValid };
  }

  function renderCart() {
    const totals = computeTotals();
    el.cartCountBadge.textContent = totals.totalCount;
    el.drawerItemCount.textContent = `(${totals.totalCount})`;

    const remaining = Math.max(0, cfg.freeShippingThreshold - Math.max(0, totals.subtotal - totals.discount));
    const progressPct = Math.min(100, Math.round(((totals.subtotal - totals.discount) / cfg.freeShippingThreshold) * 100));

    el.shippingMeter.innerHTML =
      totals.totalCount === 0
        ? `Free Pan-India shipping on orders above <strong>${formatINR(cfg.freeShippingThreshold)}</strong>`
        : remaining === 0
          ? `<strong>Unlocked!</strong> You qualify for free Pan-India shipping.`
          : `Add <strong>${formatINR(remaining)}</strong> more for free shipping.`;

    if (totals.totalCount > 0) {
      el.shippingMeter.innerHTML += `<div class="shipping-bar"><div class="shipping-bar-fill" style="width:${progressPct}%"></div></div>`;
    }

    if (totals.detailed.length === 0) {
      el.cartItemsContainer.innerHTML = `
        <div class="empty-state" style="margin-top:24px;">
          <h3>Your cart is empty</h3>
          <p>Browse our collection and add your favorite items.</p>
          <button class="btn btn-outline btn-sm" type="button" id="emptyCartBrowseBtn">Start Shopping</button>
        </div>
      `;
      const browseBtn = document.getElementById("emptyCartBrowseBtn");
      if (browseBtn) {
        browseBtn.addEventListener("click", closeCart);
      }
      el.cartFooter.classList.add("hidden");
      return;
    }

    el.cartFooter.classList.remove("hidden");
    el.cartItemsContainer.innerHTML = totals.detailed
      .map(
        (row) => `
          <div class="cart-item">
            <div class="cart-thumb" style="background:${escapeHTML(row.product.accent)}">
              ${getProductSVG(row.product.icon, row.product.accent)}
            </div>
            <div>
              <div class="cart-item-head">
                <strong>${escapeHTML(row.product.name)}</strong>
                <strong>${formatINR(row.product.price * row.qty)}</strong>
              </div>
              <div class="cart-variant">${escapeHTML(row.variant)}</div>
              <div class="cart-item-actions">
                <div class="qty-stepper">
                  <button type="button" data-cart-idx="${row.index}" data-delta="-1" aria-label="Decrease quantity">−</button>
                  <span>${row.qty}</span>
                  <button type="button" data-cart-idx="${row.index}" data-delta="1" aria-label="Increase quantity">+</button>
                </div>
                <button class="remove-btn" type="button" data-cart-remove="${row.index}">Remove</button>
              </div>
            </div>
          </div>
        `
      )
      .join("");

    el.summarySubtotal.textContent = formatINR(totals.subtotal);
    el.summaryShipping.textContent = totals.shipping === 0 ? "FREE" : formatINR(totals.shipping);
    el.summaryTotal.textContent = formatINR(totals.total);

    if (totals.discount > 0) {
      el.discountRow.classList.remove("hidden");
      el.summaryDiscount.textContent = `-${formatINR(totals.discount)}`;
    } else {
      el.discountRow.classList.add("hidden");
    }

    if (state.promoCode) {
      el.promoInput.value = state.promoCode;
      el.promoFeedback.textContent = totals.promoMessage;
      el.promoFeedback.classList.remove("hidden", "error");
      if (!totals.promoValid) el.promoFeedback.classList.add("error");
    } else {
      el.promoFeedback.classList.add("hidden");
    }
  }

  function renderWishlistBadge() {
    const count = state.wishlist.length;
    el.wishlistBadge.textContent = count;
    el.wishlistBadge.classList.toggle("hidden", count === 0);
  }

  function toggleWishlist(productId) {
    const idx = state.wishlist.indexOf(productId);
    if (idx === -1) {
      state.wishlist.push(productId);
      showToast("Saved to wishlist");
    } else {
      state.wishlist.splice(idx, 1);
      showToast("Removed from wishlist");
    }
    saveJSON(STORAGE_KEYS.wishlist, state.wishlist);
    renderWishlistBadge();
    renderProducts();
  }

  function openCart() {
    el.cartDrawer.classList.add("open");
    el.cartDrawer.setAttribute("aria-hidden", "false");
    el.drawerBackdrop.classList.remove("hidden");
  }

  function closeCart() {
    el.cartDrawer.classList.remove("open");
    el.cartDrawer.setAttribute("aria-hidden", "true");
    el.drawerBackdrop.classList.add("hidden");
  }

  function openModal(id) {
    const modal = document.getElementById(id);
    if (modal) modal.classList.remove("hidden");
  }

  function closeModal(id) {
    const modal = document.getElementById(id);
    if (modal) modal.classList.add("hidden");
  }

  function closeAllOverlays() {
    closeCart();
    closeModal("wishlistModal");
    closeModal("productModal");
    closeModal("checkoutModal");
  }

  function openProductModal(productId) {
    const p = findProduct(productId);
    if (!p) return;

    state.activeProductId = p.id;
    state.selectedVariant = p.variants[0] || "Standard";

    el.productModalBody.innerHTML = `
      <div class="modal-art-box" style="background:${escapeHTML(p.accent)}">
        ${getProductSVG(p.icon, p.accent)}
      </div>
      <div>
        <span class="eyebrow">${escapeHTML(p.category)} • ★ ${p.rating.toFixed(1)} (${p.reviews} reviews)</span>
        <h2 id="modalProductName" style="font-size:1.7rem;margin-bottom:8px;">${escapeHTML(p.name)}</h2>
        <div style="margin-bottom:14px;">
          <strong style="font-size:1.35rem;">${formatINR(p.price)}</strong>
          ${p.originalPrice ? `<del style="color:var(--ink-muted);margin-left:8px;">${formatINR(p.originalPrice)}</del>` : ""}
        </div>
        <p style="color:var(--ink-muted);margin-top:0;">${escapeHTML(p.description)}</p>

        <div class="spec-tags">
          ${p.specs.map((s) => `<span class="spec-tag">${escapeHTML(s)}</span>`).join("")}
        </div>

        <strong style="font-size:0.84rem;">Select Variant:</strong>
        <div class="variant-pills" id="modalVariantPills">
          ${p.variants
            .map(
              (v, idx) =>
                `<button type="button" class="variant-pill ${idx === 0 ? "active" : ""}" data-variant="${escapeHTML(v)}">${escapeHTML(v)}</button>`
            )
            .join("")}
        </div>

        <div style="display:flex;gap:10px;flex-wrap:wrap;">
          <button id="modalAddToCartBtn" class="btn btn-primary" type="button">Add to Cart — ${formatINR(p.price)}</button>
          <button id="modalWishBtn" class="btn btn-outline" type="button">
            ${state.wishlist.includes(p.id) ? "Saved in Wishlist" : "Save to Wishlist"}
          </button>
        </div>
      </div>
    `;

    el.productModalBody.querySelectorAll(".variant-pill").forEach((pill) => {
      pill.addEventListener("click", () => {
        state.selectedVariant = pill.dataset.variant;
        el.productModalBody.querySelectorAll(".variant-pill").forEach((btn) =>
          btn.classList.toggle("active", btn === pill)
        );
      });
    });

    document.getElementById("modalAddToCartBtn").addEventListener("click", () => {
      addToCart(p.id, state.selectedVariant, 1);
      closeModal("productModal");
      openCart();
    });

    document.getElementById("modalWishBtn").addEventListener("click", (e) => {
      toggleWishlist(p.id);
      e.currentTarget.textContent = state.wishlist.includes(p.id)
        ? "Saved in Wishlist"
        : "Save to Wishlist";
    });

    openModal("productModal");
  }

  function openWishlistModal() {
    const saved = state.wishlist.map(findProduct).filter(Boolean);
    if (saved.length === 0) {
      el.wishlistBody.innerHTML = `<p style="color:var(--ink-muted);text-align:center;padding:24px 0;">You haven't saved any items yet.</p>`;
    } else {
      el.wishlistBody.innerHTML = saved
        .map(
          (item) => `
            <div class="cart-item" style="align-items:center;">
              <div class="cart-thumb" style="background:${escapeHTML(item.accent)}">
                ${getProductSVG(item.icon, item.accent)}
              </div>
              <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;">
                <div>
                  <strong>${escapeHTML(item.name)}</strong>
                  <div style="font-size:0.85rem;color:var(--ink-muted);">${formatINR(item.price)}</div>
                </div>
                <div style="display:flex;gap:8px;">
                  <button class="btn btn-primary btn-sm" type="button" data-wish-add="${escapeHTML(item.id)}">Add to Cart</button>
                  <button class="btn btn-outline btn-sm" type="button" data-wish-del="${escapeHTML(item.id)}">Remove</button>
                </div>
              </div>
            </div>
          `
        )
        .join("");
    }
    openModal("wishlistModal");
  }

  function openCheckoutModal() {
    const totals = computeTotals();
    if (totals.detailed.length === 0) return;

    el.checkoutForm.classList.remove("hidden");
    el.orderConfirmation.classList.add("hidden");

    el.checkoutItemsList.innerHTML = totals.detailed
      .map(
        (row) => `
          <div class="checkout-item-row">
            <span>${escapeHTML(row.product.name)} (${escapeHTML(row.variant)}) × ${row.qty}</span>
            <strong>${formatINR(row.product.price * row.qty)}</strong>
          </div>
        `
      )
      .join("");

    el.checkoutSubtotal.textContent = formatINR(totals.subtotal);
    el.checkoutShipping.textContent = totals.shipping === 0 ? "FREE" : formatINR(totals.shipping);
    el.checkoutTotal.textContent = formatINR(totals.total);

    if (totals.discount > 0) {
      el.checkoutDiscountRow.classList.remove("hidden");
      el.checkoutDiscount.textContent = `-${formatINR(totals.discount)}`;
    } else {
      el.checkoutDiscountRow.classList.add("hidden");
    }

    closeCart();
    openModal("checkoutModal");
  }

  function bindEvents() {
    el.searchInput.addEventListener("input", (e) => {
      state.search = e.target.value;
      renderProducts();
    });

    el.sortSelect.addEventListener("change", (e) => {
      state.sort = e.target.value;
      renderProducts();
    });

    [el.filterTabs, el.categoryCards].forEach((container) => {
      container.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-category]");
        if (!btn) return;
        state.category = btn.dataset.category;
        renderProducts();
      });
    });

    function resetAllFilters() {
      state.category = "All";
      state.search = "";
      state.sort = "featured";
      el.searchInput.value = "";
      el.sortSelect.value = "featured";
      renderProducts();
    }

    el.clearFiltersBtn.addEventListener("click", resetAllFilters);
    el.emptyResetBtn.addEventListener("click", resetAllFilters);

    el.productGrid.addEventListener("click", (e) => {
      const target = e.target.closest("[data-action]");
      if (!target) return;
      const { action, id } = target.dataset;
      if (action === "add-cart") addToCart(id);
      if (action === "toggle-wish") toggleWishlist(id);
      if (action === "quick-view") openProductModal(id);
    });

    el.cartToggleBtn.addEventListener("click", openCart);
    el.closeCartBtn.addEventListener("click", closeCart);
    el.drawerBackdrop.addEventListener("click", closeCart);

    el.cartItemsContainer.addEventListener("click", (e) => {
      const qtyBtn = e.target.closest("[data-cart-idx]");
      if (qtyBtn) {
        updateCartQty(Number(qtyBtn.dataset.cartIdx), Number(qtyBtn.dataset.delta));
        return;
      }
      const removeBtn = e.target.closest("[data-cart-remove]");
      if (removeBtn) {
        state.cart.splice(Number(removeBtn.dataset.cartRemove), 1);
        saveJSON(STORAGE_KEYS.cart, state.cart);
        renderCart();
      }
    });

    el.promoForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const code = el.promoInput.value.trim().toUpperCase();
      if (!code) {
        state.promoCode = "";
        saveJSON(STORAGE_KEYS.promo, "");
        renderCart();
        return;
      }
      if (!cfg.promoCodes[code]) {
        el.promoFeedback.textContent = "Invalid promo code. Try WELCOME10 or VYOMIKA15.";
        el.promoFeedback.classList.remove("hidden");
        el.promoFeedback.classList.add("error");
        return;
      }
      state.promoCode = code;
      saveJSON(STORAGE_KEYS.promo, code);
      renderCart();
      showToast(`Promo code ${code} applied`);
    });

    el.checkoutBtn.addEventListener("click", openCheckoutModal);

    el.wishlistToggleBtn.addEventListener("click", openWishlistModal);
    el.wishlistBody.addEventListener("click", (e) => {
      const addBtn = e.target.closest("[data-wish-add]");
      if (addBtn) {
        addToCart(addBtn.dataset.wishAdd);
        closeModal("wishlistModal");
        openCart();
        return;
      }
      const delBtn = e.target.closest("[data-wish-del]");
      if (delBtn) {
        toggleWishlist(delBtn.dataset.wishDel);
        openWishlistModal();
      }
    });

    document.querySelectorAll(".modal-close").forEach((btn) => {
      btn.addEventListener("click", () => closeModal(btn.dataset.close));
    });

    document.querySelectorAll(".modal").forEach((modal) => {
      modal.addEventListener("click", (e) => {
        if (e.target === modal) modal.classList.add("hidden");
      });
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeAllOverlays();
    });

    el.checkoutForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const totals = computeTotals();
      const fd = new FormData(el.checkoutForm);
      const orderId = "VE-" + Math.floor(100000 + Math.random() * 900000);
      const itemsText = totals.detailed
        .map((r) => `- ${r.product.name} (${r.variant}) x${r.qty} = ${formatINR(r.product.price * r.qty)}`)
        .join("\n");

      const summaryText = [
        `New Order: ${orderId}`,
        `Customer: ${fd.get("customerName")} (${fd.get("customerPhone")})`,
        `Address: ${fd.get("customerAddress")}, ${fd.get("customerCity")} - ${fd.get("customerPin")}`,
        `Payment: ${fd.get("paymentMethod")}`,
        fd.get("gstin") ? `GSTIN: ${fd.get("gstin")}` : null,
        `Items:\n${itemsText}`,
        `Total Payable: ${formatINR(totals.total)}`
      ]
        .filter(Boolean)
        .join("\n");

      const waUrl = `https://wa.me/${cfg.whatsappNumber}?text=${encodeURIComponent(summaryText)}`;

      el.checkoutForm.classList.add("hidden");
      el.orderConfirmation.classList.remove("hidden");
      el.orderConfirmation.innerHTML = `
        <span class="order-id-pill">Order Reference: ${escapeHTML(orderId)}</span>
        <h3 style="margin:6px 0 8px;">Thank you, ${escapeHTML(fd.get("customerName"))}!</h3>
        <p style="color:var(--ink-muted);max-width:46ch;margin:0 auto;">
          Your order summary for <strong>${formatINR(totals.total)}</strong> is ready. Send it via WhatsApp or copy the details for instant dispatch confirmation.
        </p>
        <div class="confirm-actions">
          <a class="btn btn-primary" href="${escapeHTML(waUrl)}" target="_blank" rel="noopener noreferrer">Send Order on WhatsApp</a>
          <button id="copyOrderBtn" class="btn btn-outline" type="button">Copy Order Summary</button>
        </div>
      `;

      document.getElementById("copyOrderBtn").addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(summaryText);
          showToast("Order summary copied");
        } catch {
          showToast("Copy unavailable in this browser");
        }
      });

      state.cart = [];
      state.promoCode = "";
      saveJSON(STORAGE_KEYS.cart, []);
      saveJSON(STORAGE_KEYS.promo, "");
      el.checkoutForm.reset();
      renderCart();
    });

    el.inquiryForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const fd = new FormData(el.inquiryForm);
      el.inquiryStatus.textContent = `Thank you, ${fd.get("name")}! Your ${fd.get("topic")} inquiry has been recorded. Our team will contact you at ${fd.get("phone")}.`;
      el.inquiryStatus.classList.remove("hidden");
      el.inquiryForm.reset();
      showToast("Inquiry submitted");
    });
  }

  function init() {
    document.getElementById("storeEmailDisplay").textContent = cfg.email;
    document.getElementById("storePhoneDisplay").textContent = cfg.phone;
    document.getElementById("currentYear").textContent = String(new Date().getFullYear());
    bindEvents();
    renderProducts();
    renderWishlistBadge();
    renderCart();
  }

  init();
})();
