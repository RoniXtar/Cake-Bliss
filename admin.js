
import {
  collection, getDocs, addDoc, deleteDoc, doc, query, orderBy,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

import {
  signInWithEmailAndPassword, signOut, onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";

import {
  ADMIN_EMAILS, CLOUDINARY_CLOUD_NAME, CLOUDINARY_UPLOAD_PRESET
} from "./firebase-config.js";

import {
  $, money, escapeHTML, notify, db, auth, firebaseReady
} from "./shared.js";

let currentUser = null;
let productsCache = [];
let categoriesCache = [];

const isAdmin = (u = currentUser) =>
  !!u && ADMIN_EMAILS.some(
    x => x.toLowerCase() === (u.email || "").toLowerCase()
  );

function showLogin() {
  $("adminLoginSection").hidden = false;
  $("adminDashboardSection").hidden = true;
}

function showDashboard() {
  if (!isAdmin()) return showLogin();

  $("adminLoginSection").hidden = true;
  $("adminDashboardSection").hidden = false;

  loadAdminData();
}

async function loadAdminData() {
  if (!isAdmin() || !firebaseReady) return;

  try {
    const [ps, cs] = await Promise.all([
      getDocs(collection(db, "products")),
      getDocs(collection(db, "categories"))
    ]);

    productsCache = ps.docs.map(d => ({
      id: d.id,
      ...d.data()
    }));

    categoriesCache = cs.docs.map(d => ({
      id: d.id,
      ...d.data()
    }));

    // First-time migration for existing category names
    if (!categoriesCache.length) {
      const names = [
        ...new Set([
          "Birthday",
          "Chocolate",
          "Wedding",
          "Custom",
          ...productsCache
            .map(p => String(p.category || "").trim())
            .filter(Boolean)
        ])
      ];

      for (const name of names) {
        await addDoc(collection(db, "categories"), {
          name,
          createdAt: serverTimestamp()
        });
      }

      const refreshed = await getDocs(collection(db, "categories"));

      categoriesCache = refreshed.docs.map(d => ({
        id: d.id,
        ...d.data()
      }));
    }

    renderCategorySelect();
    renderCategoryManager();
    renderProducts();

    let os;

    try {
      os = await getDocs(
        query(collection(db, "orders"), orderBy("createdAt", "desc"))
      );
    } catch {
      os = await getDocs(collection(db, "orders"));
    }

    const orders = os.docs.map(d => ({
      id: d.id,
      ...d.data()
    }));

    $("adminOrders").innerHTML = orders.length
      ? `
        <div class="admin-table-wrap">
          <table class="admin-table">
            <thead>
              <tr>
                <th>Order</th>
                <th>Customer</th>
                <th>Phone</th>
                <th>Items</th>
                <th>Total</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              ${orders.map(o => `
                <tr>
                  <td>${escapeHTML(o.id)}</td>
                  <td>
                    ${escapeHTML(o.customer?.name || "—")}
                    <br>
                    <small>${escapeHTML(o.customer?.address || "")}</small>
                  </td>
                  <td>${escapeHTML(o.customer?.phone || "—")}</td>
                  <td>
                    ${(o.items || []).map(i =>
                      `${escapeHTML(i.name)} × ${Number(i.qty)}`
                    ).join("<br>")}
                  </td>
                  <td><b>${money(o.total)}</b></td>
                  <td>${escapeHTML(o.status || "New")}</td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      `
      : "<p class='muted-text'>No customer orders yet.</p>";

  } catch (e) {
    console.error(e);
    notify("Dashboard data could not load. Check Firestore rules.");
  }
}

function renderCategorySelect() {
  const select = $("pCategory");

  select.innerHTML = categoriesCache.length
    ? categoriesCache.map(c => `
        <option value="${escapeHTML(c.name)}">
          ${escapeHTML(c.name)}
        </option>
      `).join("")
    : '<option value="">Create a category first</option>';

  $("saveCakeBtn").disabled = !categoriesCache.length;
}

function renderCategoryManager() {
  $("adminCategories").innerHTML = categoriesCache.length
    ? `
      <div class="admin-table-wrap">
        <table class="admin-table">
          <thead>
            <tr>
              <th>Category</th>
              <th>Products</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            ${categoriesCache.map(c => {
              const count = productsCache.filter(
                p => (p.category || "").toLowerCase() === c.name.toLowerCase()
              ).length;

              return `
                <tr>
                  <td>${escapeHTML(c.name)}</td>
                  <td>${count}</td>
                  <td>
                    <button
                      class="table-action"
                      type="button"
                      data-category-delete="${escapeHTML(c.id)}"
                      ${count ? "disabled title='Category is in use'" : ""}
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              `;
            }).join("")}
          </tbody>
        </table>
      </div>
    `
    : "<p class='muted-text'>No categories created yet.</p>";
}

function renderProducts() {
  $("adminProducts").innerHTML = productsCache.length
    ? `
      <div class="admin-table-wrap">
        <table class="admin-table">
          <thead>
            <tr>
              <th>Image</th>
              <th>Name</th>
              <th>Price</th>
              <th>Category</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            ${productsCache.map(p => `
              <tr>
                <td>
                  <img
                    src="${escapeHTML(p.image || "")}"
                    alt=""
                    style="width:55px;height:48px;object-fit:cover;border-radius:7px"
                  >
                </td>
                <td>${escapeHTML(p.name)}</td>
                <td>${money(p.price)}</td>
                <td>${escapeHTML(p.category)}</td>
                <td>
                  <button
                    class="table-action"
                    type="button"
                    data-product-delete="${escapeHTML(p.id)}"
                  >
                    Delete
                  </button>
                </td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    `
    : "<p class='muted-text'>No products yet.</p>";
}

// Admin Login
$("loginForm").addEventListener("submit", async e => {
  e.preventDefault();

  if (!firebaseReady) {
    return notify("Configure Firebase first.");
  }

  try {
    const c = await signInWithEmailAndPassword(
      auth,
      $("adminEmail").value.trim(),
      $("adminPassword").value
    );

    if (!isAdmin(c.user)) {
      await signOut(auth);
      throw new Error("This email is not authorized as admin.");
    }

    $("loginForm").reset();
    showDashboard();
    notify("Welcome to Cake Bliss Admin!");

  } catch (err) {
    console.error(err);
    notify(err.message || "Login failed.");
  }
});

// Admin Logout
$("logoutBtn").addEventListener("click", async () => {
  await signOut(auth);
  currentUser = null;
  showLogin();
  notify("Logged out.");
});

// Check login session
if (firebaseReady && auth) {
  onAuthStateChanged(auth, u => {
    currentUser = u;
    isAdmin() ? showDashboard() : showLogin();
  });
} else {
  notify("Firebase is not configured. Check firebase-config.js.");
}

// Create Category
$("categoryForm").addEventListener("submit", async e => {
  e.preventDefault();

  if (!isAdmin()) {
    return notify("Admin login required.");
  }

  const name = $("categoryName").value.trim();

  if (!name) return;

  if (
    categoriesCache.some(
      c => c.name.toLowerCase() === name.toLowerCase()
    )
  ) {
    return notify("This category already exists.");
  }

  try {
    await addDoc(collection(db, "categories"), {
      name,
      createdAt: serverTimestamp()
    });

    $("categoryForm").reset();

    await loadAdminData();

    notify("Category created successfully.");

  } catch (err) {
    console.error(err);
    notify("Category could not be saved. Check Firestore rules.");
  }
});

// Delete Category — only if no product uses it
$("adminCategories").addEventListener("click", async e => {
  const b = e.target.closest("[data-category-delete]");

  if (!b || !isAdmin()) return;

  const cat = categoriesCache.find(
    c => c.id === b.dataset.categoryDelete
  );

  if (!cat) return;

  try {
    const snap = await getDocs(collection(db, "products"));

    const used = snap.docs.some(
      d => (d.data().category || "").toLowerCase() === cat.name.toLowerCase()
    );

    if (used) {
      notify("Cannot delete: this category is attached to one or more products.");
      return;
    }

    if (!confirm(`Delete category "${cat.name}"?`)) return;

    await deleteDoc(doc(db, "categories", cat.id));

    await loadAdminData();

    notify("Category deleted.");

  } catch (err) {
    console.error(err);
    notify("Category could not be deleted. Check Firestore rules.");
  }
});

// Add Cake with Cloudinary image upload
$("productForm").addEventListener("submit", async e => {
  e.preventDefault();

  if (!isAdmin()) {
    return notify("Admin login required.");
  }

  const file = $("pImageFile").files[0];

  if (!file) {
    return notify("Please choose a cake image.");
  }

  if (
    !CLOUDINARY_CLOUD_NAME ||
    CLOUDINARY_CLOUD_NAME.includes("PASTE_") ||
    !CLOUDINARY_UPLOAD_PRESET ||
    CLOUDINARY_UPLOAD_PRESET.includes("PASTE_")
  ) {
    return notify("Set Cloudinary cloud name and unsigned upload preset in firebase-config.js.");
  }

  const product = {
    name: $("pName").value.trim(),
    price: Number($("pPrice").value),
    category: $("pCategory").value,
    description: $("pDescription").value.trim()
  };

  if (
    !product.name ||
    !Number.isFinite(product.price) ||
    product.price <= 0 ||
    !product.category
  ) {
    return notify("Enter valid cake details and select a category.");
  }

  const btn = $("saveCakeBtn");

  btn.disabled = true;
  btn.textContent = "Uploading image...";

  try {
    const data = new FormData();

    data.append("file", file);
    data.append("upload_preset", CLOUDINARY_UPLOAD_PRESET);
    data.append("folder", "cake-bliss/products");

    const response = await fetch(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(CLOUDINARY_CLOUD_NAME)}/image/upload`,
      {
        method: "POST",
        body: data
      }
    );

    const uploaded = await response.json();

    if (!response.ok || !uploaded.secure_url) {
      throw new Error(
        uploaded.error?.message || "Cloudinary upload failed."
      );
    }

    await addDoc(collection(db, "products"), {
      ...product,
      image: uploaded.secure_url,
      imagePublicId: uploaded.public_id,
      createdAt: serverTimestamp()
    });

    $("productForm").reset();

    await loadAdminData();

    notify("Cake saved successfully!");

  } catch (err) {
    console.error(err);
    notify(err.message || "Cake could not be saved.");

  } finally {
    btn.disabled = false;
    btn.textContent = "Save Cake";
  }
});

// Delete Product
$("adminProducts").addEventListener("click", async e => {
  const b = e.target.closest("[data-product-delete]");

  if (!b || !isAdmin()) return;

  if (!confirm("Delete this cake?")) return;

  try {
    await deleteDoc(doc(db, "products", b.dataset.productDelete));

    await loadAdminData();

    notify("Cake deleted.");

  } catch (err) {
    console.error(err);
    notify("Could not delete cake. Check Firestore rules.");
  }
});

$("year").textContent = new Date().getFullYear();
