import { collection, getDocs, addDoc, deleteDoc, doc, query, orderBy, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { signInWithEmailAndPassword, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { ADMIN_EMAILS } from "./firebase-config.js";
import { $, money, escapeHTML, notify, db, auth, firebaseReady } from "./shared.js";

let currentUser = null;

function isAdmin(user = currentUser) {
  return !!user && ADMIN_EMAILS.map(x => x.toLowerCase()).includes((user.email || "").toLowerCase());
}

function showLoginScreen() {
  $("adminLoginSection").hidden = false;
  $("adminDashboardSection").hidden = true;
}

function showDashboardScreen() {
  if (!isAdmin()) {
    showLoginScreen();
    return;
  }
  $("adminLoginSection").hidden = true;
  $("adminDashboardSection").hidden = false;
  loadAdminData();
}

async function loadAdminData() {
  if (!isAdmin() || !firebaseReady) return;
  try {
    const productSnapshot = await getDocs(collection(db, "products"));
    const allProducts = productSnapshot.docs.map(item => ({id: item.id, ...item.data()}));
    $("adminProducts").innerHTML = allProducts.length ? `
      <div class="admin-table-wrap"><table class="admin-table">
        <thead><tr><th>Name</th><th>Price</th><th>Category</th><th>Action</th></tr></thead>
        <tbody>${allProducts.map(item => `<tr>
          <td>${escapeHTML(item.name)}</td><td>${money(item.price)}</td><td>${escapeHTML(item.category)}</td>
          <td><button class="table-action" type="button" data-delete="${escapeHTML(item.id)}">Delete</button></td>
        </tr>`).join("")}</tbody>
      </table></div>` : "<p class='muted-text'>No online products yet. Add your first cake above!</p>";

    let orderSnapshot;
    try {
      orderSnapshot = await getDocs(query(collection(db, "orders"), orderBy("createdAt", "desc")));
    } catch {
      orderSnapshot = await getDocs(collection(db, "orders"));
    }
    const orderRows = orderSnapshot.docs.map(item => ({id: item.id, ...item.data()}));
    $("adminOrders").innerHTML = orderRows.length ? `
      <div class="admin-table-wrap"><table class="admin-table">
        <thead><tr><th>Order ID</th><th>Customer</th><th>Phone</th><th>Items</th><th>Total</th><th>Status</th></tr></thead>
        <tbody>${orderRows.map(order => `<tr>
          <td>${escapeHTML(order.id)}</td>
          <td>${escapeHTML(order.customer?.name || "—")}<br><small>${escapeHTML(order.customer?.address || "")}</small></td>
          <td>${escapeHTML(order.customer?.phone || "—")}</td>
          <td>${(order.items || []).map(item => `${escapeHTML(item.name)} × ${Number(item.qty)}`).join("<br>")}</td>
          <td><b>${money(order.total)}</b></td><td><span class="status-badge">${escapeHTML(order.status || "New")}</span></td>
        </tr>`).join("")}</tbody>
      </table></div>` : "<p class='muted-text'>No customer orders yet.</p>";
  } catch (error) {
    console.error("Admin data loading failed:", error);
    $("adminProducts").textContent = "Could not load products. Check Firestore rules.";
    $("adminOrders").textContent = "Could not load orders. Check Firestore rules.";
  }
}

// Auth State Observer
if (firebaseReady && auth) {
  onAuthStateChanged(auth, user => {
    currentUser = user;
    if (isAdmin()) {
      showDashboardScreen();
    } else {
      showLoginScreen();
    }
  });
} else {
  notify("Firebase is not configured. Check firebase-config.js.");
}

// Login Form
$("loginForm").addEventListener("submit", async event => {
  event.preventDefault();
  if (!firebaseReady) { notify("Configure Firebase before admin login."); return; }
  try {
    const credential = await signInWithEmailAndPassword(auth, $("adminEmail").value.trim(), $("adminPassword").value);
    if (!isAdmin(credential.user)) {
      await signOut(auth);
      throw new Error("This account is not on the authorized admin email list.");
    }
    showDashboardScreen();
    notify("Welcome to Cake Bliss Admin!");
    $("loginForm").reset();
  } catch (error) {
    console.error(error);
    notify(error.message || "Login failed. Check email and password.");
  }
});

// Logout Button
$("logoutBtn").addEventListener("click", async () => {
  try {
    await signOut(auth);
    currentUser = null;
    showLoginScreen();
    notify("Logged out successfully.");
  } catch (error) {
    console.error(error);
    notify("Logout failed. Please try again.");
  }
});

// Add Product Form
$("productForm").addEventListener("submit", async event => {
  event.preventDefault();
  if (!isAdmin()) { notify("Admin login required."); return; }
  const imageUrl = $("pImage").value.trim();
  let parsedUrl;
  try { parsedUrl = new URL(imageUrl); } catch { notify("Enter a valid public image URL."); return; }
  if (parsedUrl.protocol !== "https:") { notify("Image URL must start with https://"); return; }

  const product = {
    name: $("pName").value.trim(),
    price: Number($("pPrice").value),
    category: $("pCategory").value,
    image: imageUrl,
    description: $("pDescription").value.trim(),
    createdAt: serverTimestamp()
  };

  if (!product.name || !Number.isFinite(product.price) || product.price <= 0) {
    notify("Enter a valid cake name and price.");
    return;
  }

  try {
    await addDoc(collection(db, "products"), product);
    $("productForm").reset();
    notify("Cake added successfully!");
    await loadAdminData();
  } catch (error) {
    console.error(error);
    notify("Cake could not be saved. Check Firestore rules.");
  }
});

// Delete Product
$("adminProducts").addEventListener("click", async event => {
  const button = event.target.closest("[data-delete]");
  if (!button || !isAdmin()) return;
  if (!confirm("Are you sure you want to delete this cake?")) return;
  try {
    await deleteDoc(doc(db, "products", button.dataset.delete));
    await loadAdminData();
    notify("Cake deleted.");
  } catch (error) {
    console.error(error);
    notify("Could not delete cake. Check Firestore rules.");
  }
});

$("year").textContent = new Date().getFullYear();
