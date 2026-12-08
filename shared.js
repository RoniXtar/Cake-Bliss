import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getFirestore, collection, getDocs, addDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { firebaseConfig, WHATSAPP_NUMBER } from "./firebase-config.js";

export const $ = id => document.getElementById(id);
export const money = amount => "Rs. " + Number(amount || 0).toLocaleString("en-PK");

export const demoProducts = [
  {id:"demo1",name:"Chocolate Dream Cake",price:2200,category:"Chocolate",description:"Rich chocolate layers with smooth creamy frosting.",image:"https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=700"},
  {id:"demo2",name:"Pink Birthday Cake",price:2800,category:"Birthday",description:"A beautiful pink cake for your special day.",image:"https://images.unsplash.com/photo-1535141192574-5d4897c12636?w=700"},
  {id:"demo3",name:"Strawberry Delight",price:2500,category:"Birthday",description:"Fresh strawberry flavour with delicious cream.",image:"https://images.unsplash.com/photo-1565958011703-44f9829ba187?w=700"},
  {id:"demo4",name:"Wedding Elegance",price:6500,category:"Wedding",description:"Elegant cake for your beautiful celebration.",image:"https://images.unsplash.com/photo-1525257831700-183b9b8beaf0?w=700"},
  {id:"demo5",name:"Classic Vanilla",price:1800,category:"Custom",description:"Soft vanilla sponge with a creamy finish.",image:"https://images.unsplash.com/photo-1464349095431-e9a21285b5f3?w=700"},
  {id:"demo6",name:"Chocolate Fantasy",price:3200,category:"Chocolate",description:"A rich chocolate cake for chocolate lovers.",image:"https://images.unsplash.com/photo-1606313564200-e75d5e30476c?w=700"}
];

export let db = null;
export let auth = null;
export let firebaseReady = false;

function validFirebaseConfig() {
  return firebaseConfig.apiKey && !firebaseConfig.apiKey.includes("YOUR_") &&
    firebaseConfig.projectId && !firebaseConfig.projectId.includes("YOUR_");
}

try {
  if (validFirebaseConfig()) {
    const app = initializeApp(firebaseConfig);
    db = getFirestore(app);
    auth = getAuth(app);
    firebaseReady = true;
  }
} catch (error) {
  console.error("Firebase initialization failed:", error);
  firebaseReady = false;
}

export function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  })[char]);
}

let toastTimer;
export function notify(message) {
  const toast = $("toast");
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2800);
}

export function openModal(id) {
  const el = $(id);
  if (!el) return;
  el.classList.add("show");
  el.setAttribute("aria-hidden", "false");
}

export function closeModal(id) {
  const el = $(id);
  if (!el) return;
  el.classList.remove("show");
  el.setAttribute("aria-hidden", "true");
}

export function closeAllModals() {
  document.querySelectorAll(".modal.show").forEach(modal => closeModal(modal.id));
}

// Cart Management
let cart = readCart();

function readCart() {
  try {
    const saved = JSON.parse(localStorage.getItem("cakeBlissCart") || "[]");
    return Array.isArray(saved) ? saved.filter(x => x && typeof x.id === "string" && Number(x.qty) > 0) : [];
  } catch { return []; }
}

export function saveCart() {
  localStorage.setItem("cakeBlissCart", JSON.stringify(cart));
  const countEl = $("cartCount");
  if (countEl) {
    countEl.textContent = cart.reduce((sum, item) => sum + Number(item.qty || 0), 0);
  }
}

export function addToCart(product) {
  if (!product) return;
  const existing = cart.find(item => item.id === product.id);
  if (existing) existing.qty += 1;
  else cart.push({...product, qty: 1});
  saveCart();
  notify(`${product.name} added to cart!`);
}

export function changeQty(id, amount) {
  const item = cart.find(product => product.id === id);
  if (!item) return;
  item.qty += amount;
  if (item.qty <= 0) cart = cart.filter(product => product.id !== id);
  saveCart();
  renderCart();
}

export function renderCart() {
  const itemsEl = $("cartItems");
  const totalEl = $("cartTotal");
  if (!itemsEl || !totalEl) return;

  itemsEl.innerHTML = cart.length ? cart.map(item => `
    <div class="cart-item">
      <img src="${escapeHTML(item.image)}" alt="${escapeHTML(item.name)}">
      <div class="cart-item-info">
        <b>${escapeHTML(item.name)}</b><div>${money(item.price)}</div>
        <div class="qty">
          <button type="button" data-qty="${escapeHTML(item.id)}" data-change="-1" aria-label="Decrease quantity">−</button>
          <span>${Number(item.qty)}</span>
          <button type="button" data-qty="${escapeHTML(item.id)}" data-change="1" aria-label="Increase quantity">+</button>
          <button type="button" class="table-action" data-remove="${escapeHTML(item.id)}">Remove</button>
        </div>
      </div>
    </div>`).join("") : '<div class="empty">Your cart is empty ♡</div>';

  totalEl.textContent = money(cart.reduce((sum, item) => sum + Number(item.price) * Number(item.qty), 0));
}

export async function fetchProducts() {
  if (!firebaseReady) return [...demoProducts];
  try {
    const snapshot = await getDocs(collection(db, "products"));
    const onlineProducts = snapshot.docs.map(item => ({id: item.id, ...item.data()}));
    return onlineProducts.length ? onlineProducts : [...demoProducts];
  } catch (error) {
    console.error("Product loading failed:", error);
    notify("Online products could not load. Showing sample cakes.");
    return [...demoProducts];
  }
}

export function initSharedUI() {
  const yearEl = $("year");
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  const footerWa = $("footerWhatsapp");
  if (footerWa && /^\d{10,15}$/.test(WHATSAPP_NUMBER)) {
    footerWa.textContent = "+" + WHATSAPP_NUMBER;
    footerWa.href = `https://wa.me/${WHATSAPP_NUMBER}`;
  }

  saveCart();
  renderCart();

  // Mobile Menu
  const menuToggle = $("menuToggle");
  const navLinks = $("navLinks");
  if (menuToggle && navLinks) {
    menuToggle.addEventListener("click", () => {
      const isOpen = navLinks.classList.toggle("open");
      menuToggle.textContent = isOpen ? "✕" : "☰";
      menuToggle.setAttribute("aria-expanded", String(isOpen));
    });
    navLinks.addEventListener("click", event => {
      if (event.target.closest("a")) {
        navLinks.classList.remove("open");
        menuToggle.textContent = "☰";
        menuToggle.setAttribute("aria-expanded", "false");
      }
    });
  }

  // Cart & Checkout Modal Triggers
  const cartOpenBtn = $("cartOpenBtn");
  const orderNowBtn = $("orderNowBtn");
  const checkoutOpenBtn = $("checkoutOpenBtn");

  if (cartOpenBtn) cartOpenBtn.addEventListener("click", () => { renderCart(); openModal("cartModal"); });
  if (orderNowBtn) orderNowBtn.addEventListener("click", () => { renderCart(); openModal("cartModal"); });
  if (checkoutOpenBtn) {
    checkoutOpenBtn.addEventListener("click", () => {
      if (!cart.length) { notify("Your cart is empty!"); return; }
      closeModal("cartModal");
      openModal("checkoutModal");
    });
  }

  const cartItemsEl = $("cartItems");
  if (cartItemsEl) {
    cartItemsEl.addEventListener("click", event => {
      const qtyButton = event.target.closest("[data-qty]");
      const removeButton = event.target.closest("[data-remove]");
      if (qtyButton) changeQty(qtyButton.dataset.qty, Number(qtyButton.dataset.change));
      if (removeButton) {
        cart = cart.filter(item => item.id !== removeButton.dataset.remove);
        saveCart();
        renderCart();
      }
    });
  }

  // Close Modals
  document.querySelectorAll("[data-close]").forEach(button => {
    button.addEventListener("click", () => closeModal(button.dataset.close));
  });
  document.querySelectorAll(".modal").forEach(modal => {
    modal.addEventListener("click", event => {
      if (event.target === modal) closeModal(modal.id);
    });
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape") closeAllModals();
  });

  // Checkout Submission
  const checkoutForm = $("checkoutForm");
  if (checkoutForm) {
    checkoutForm.addEventListener("submit", async event => {
      event.preventDefault();
      if (!cart.length) { notify("Your cart is empty."); return; }
      if (!/^\d{10,15}$/.test(WHATSAPP_NUMBER)) {
        notify("Please set your correct WhatsApp number in firebase-config.js.");
        return;
      }
      const customer = {
        name: $("customerName").value.trim(),
        phone: $("customerPhone").value.trim(),
        address: $("customerAddress").value.trim(),
        deliveryDate: $("deliveryDate").value,
        notes: $("orderNotes").value.trim()
      };
      const items = cart.map(item => ({productId: item.id, name: item.name, price: Number(item.price), qty: Number(item.qty)}));
      const total = items.reduce((sum, item) => sum + item.price * item.qty, 0);
      const order = {customer, items, total, currency: "PKR", status: "New", createdAt: serverTimestamp()};
      let orderId = "LOCAL-" + Date.now();

      if (firebaseReady) {
        try {
          const result = await addDoc(collection(db, "orders"), order);
          orderId = result.id;
        } catch (error) {
          console.error("Order save failed:", error);
          notify("Order was not saved online. Please try again or contact the store.");
          return;
        }
      } else {
        notify("Firebase is not configured. Sending order to WhatsApp.");
      }

      const lines = [
        "*NEW ORDER - CAKE BLISS*",
        `Order: ${orderId}`,
        `Name: ${customer.name}`,
        `Phone: ${customer.phone}`,
        `Address: ${customer.address}`,
        `Delivery: ${customer.deliveryDate || "Not specified"}`,
        "",
        ...items.map(item => `${item.name} x ${item.qty} = ${money(item.price * item.qty)}`),
        "",
        `Total: ${money(total)}`,
        `Notes: ${customer.notes || "None"}`
      ];
      const whatsappUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(lines.join("\n"))}`;
      window.open(whatsappUrl, "_blank", "noopener,noreferrer");
      cart = [];
      saveCart();
      closeModal("checkoutModal");
      checkoutForm.reset();
      notify("Order details prepared for WhatsApp.");
    });
  }
}
