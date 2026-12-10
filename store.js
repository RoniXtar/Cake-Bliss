
import {
  $, money, escapeHTML, addToCart,
  fetchProducts, fetchCategories, initSharedUI
} from "./shared.js";

let allProducts = [];
let allCategories = [];
let currentCategory = "All";

function renderProductCards(list, id) {
  const grid = $(id);
  if (!grid) return;

  grid.innerHTML = list.length
    ? list.map(p => `
      <article class="product">
        <div class="product-img">
          <img
            src="${escapeHTML(p.image || "")}"
            alt="${escapeHTML(p.name)}"
            loading="lazy"
            onerror="this.onerror=null;this.src='https://placehold.co/600x400/f8e8e8/432b30?text=Cake+Bliss'"
          >
          <span class="product-tag">${escapeHTML(p.category)}</span>
        </div>

        <div class="product-info">
          <h3>${escapeHTML(p.name)}</h3>
          <p>${escapeHTML(p.description || "Freshly baked with love.")}</p>

          <div class="product-bottom">
            <span class="price">${money(p.price)}</span>
            <button
              class="add-btn"
              type="button"
              data-add="${escapeHTML(p.id)}"
            >
              + Add
            </button>
          </div>
        </div>
      </article>
    `).join("")
    : '<div class="empty">No cakes found.</div>';
}

function renderCategoryLinks() {
  const box = $("dynamicCategories");
  if (!box) return;

  box.innerHTML = allCategories.map(c => `
    <a
      class="category"
      href="shop.html?category=${encodeURIComponent(c.name)}"
    >
      <span class="emoji">🎂</span>
      <span>${escapeHTML(c.name)}</span>
    </a>
  `).join("");
}

function renderFilters() {
  const box = $("dynamicFilters");
  if (!box) return;

  box.innerHTML = [
    {name:"All"},
    ...allCategories
  ].map(c => `
    <button
      class="filter ${c.name === currentCategory ? "active" : ""}"
      type="button"
      data-filter="${escapeHTML(c.name)}"
    >
      ${escapeHTML(c.name)}
    </button>
  `).join("");
}

function filterShop() {
  const term = ($("searchInput")?.value || "")
    .trim()
    .toLowerCase();

  const filtered = allProducts.filter(p => {
    const categoryMatch =
      currentCategory === "All" ||
      p.category === currentCategory;

    const searchMatch =
      `${p.name || ""} ${p.description || ""}`
        .toLowerCase()
        .includes(term);

    return categoryMatch && searchMatch;
  });

  renderProductCards(filtered, "productsGrid");
}

async function init() {
  initSharedUI();

  try {
    [allProducts, allCategories] = await Promise.all([
      fetchProducts(),
      fetchCategories()
    ]);
  } catch (e) {
    console.error(e);
    allProducts = [];
    allCategories = [];
  }

  renderCategoryLinks();
  renderFilters();

  if ($("featuredGrid")) {
    renderProductCards(
      allProducts.slice(0, 3),
      "featuredGrid"
    );
  }

  if ($("productsGrid")) {
    const wanted =
      new URLSearchParams(location.search).get("category");

    if (wanted && allCategories.some(c => c.name === wanted)) {
      currentCategory = wanted;
    }

    renderFilters();
    filterShop();

    $("searchInput")?.addEventListener("input", filterShop);

    $("dynamicFilters")?.addEventListener("click", e => {
      const b = e.target.closest("[data-filter]");
      if (!b) return;

      currentCategory = b.dataset.filter;
      renderFilters();
      filterShop();
    });
  }

  document.body.addEventListener("click", e => {
    const b = e.target.closest("[data-add]");
    if (!b) return;

    const product = allProducts.find(
      x => x.id === b.dataset.add
    );

    if (product) addToCart(product);
  });
}

init();
