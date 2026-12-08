import { $, money, escapeHTML, addToCart, fetchProducts, initSharedUI } from "./shared.js";

let allProducts = [];
let currentCategory = "All";

function renderProductCards(list, containerId) {
  const grid = $(containerId);
  if (!grid) return;

  grid.innerHTML = list.length ? list.map(product => `
    <article class="product">
      <div class="product-img">
        <img src="${escapeHTML(product.image)}" alt="${escapeHTML(product.name)}" loading="lazy"
          onerror="this.onerror=null;this.src='https://placehold.co/600x400/f8e8e8/432b30?text=Cake+Bliss'">
        <span class="product-tag">${escapeHTML(product.category)}</span>
      </div>
      <div class="product-info">
        <h3>${escapeHTML(product.name)}</h3>
        <p>${escapeHTML(product.description || "Freshly baked with love.")}</p>
        <div class="product-bottom">
          <span class="price">${money(product.price)}</span>
          <button class="add-btn" type="button" data-add="${escapeHTML(product.id)}">+ Add</button>
        </div>
      </div>
    </article>`).join("") : '<div class="empty">No cakes found. Try another search.</div>';
}

function filterAndRenderShop() {
  const searchInput = $("searchInput");
  const term = searchInput ? searchInput.value.trim().toLowerCase() : "";
  const filtered = allProducts.filter(product =>
    (currentCategory === "All" || product.category === currentCategory) &&
    `${product.name || ""} ${product.description || ""}`.toLowerCase().includes(term)
  );
  renderProductCards(filtered, "productsGrid");
}

function setCategory(category) {
  currentCategory = category;
  document.querySelectorAll(".filter").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.filter === category);
  });
  filterAndRenderShop();
}

async function initStore() {
  initSharedUI();
  allProducts = await fetchProducts();

  // If on Home Page (featuredGrid exists)
  if ($("featuredGrid")) {
    renderProductCards(allProducts.slice(0, 3), "featuredGrid");
  }

  // If on Shop Page (productsGrid exists)
  if ($("productsGrid")) {
    const params = new URLSearchParams(window.location.search);
    const catParam = params.get("category");
    if (catParam) {
      currentCategory = catParam;
      document.querySelectorAll(".filter").forEach(btn => {
        btn.classList.toggle("active", btn.dataset.filter === catParam);
      });
    }
    filterAndRenderShop();
  }

  const searchInput = $("searchInput");
  if (searchInput) {
    searchInput.addEventListener("input", filterAndRenderShop);
  }

  document.querySelectorAll("[data-filter]").forEach(btn => {
    btn.addEventListener("click", () => setCategory(btn.dataset.filter));
  });

  // Event delegation for "+ Add" buttons across Home & Shop grids
  document.body.addEventListener("click", event => {
    const btn = event.target.closest("[data-add]");
    if (btn) {
      const product = allProducts.find(item => item.id === btn.dataset.add);
      if (product) addToCart(product);
    }
  });
}

initStore();
