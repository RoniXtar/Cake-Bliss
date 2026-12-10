
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
  getFirestore, collection, getDocs, addDoc, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { firebaseConfig, WHATSAPP_NUMBER } from "./firebase-config.js";

export const $ = id => document.getElementById(id);
export const money = amount => "Rs. " + Number(amount || 0).toLocaleString("en-PK");

export const demoProducts = [
  {
    id:"demo1",
    name:"Chocolate Dream Cake",
    price:2200,
    category:"Chocolate",
    description:"Rich chocolate layers with smooth creamy frosting.",
    image:"https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=700"
  },
  {
    id:"demo2",
    name:"Pink Birthday Cake",
    price:2800,
    category:"Birthday",
    description:"A beautiful pink cake for your special day.",
    image:"https://images.unsplash.com/photo-1535141192574-5d4897c12636?w=700"
  },
  {
    id:"demo3",
    name:"Strawberry Delight",
    price:2500,
    category:"Birthday",
    description:"Fresh strawberry flavour with delicious cream.",
    image:"https://images.unsplash.com/photo-1565958011703-44f9829ba187?w=700"
  }
];

export let db = null, auth = null, firebaseReady = false;

try {
  if (firebaseConfig.apiKey && !firebaseConfig.apiKey.includes("PASTE_") && firebaseConfig.projectId) {
    const app = initializeApp(firebaseConfig);
    db = getFirestore(app);
    auth = getAuth(app);
    firebaseReady = true;
  }
} catch (e) {
  console.error("Firebase initialization failed:", e);
}

export function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&":"&amp;",
    "<":"&lt;",
    ">":"&gt;",
    '"':"&quot;",
    "'":"&#39;"
  })[c]);
}

let toastTimer;

export function notify(message) {
  const el = $("toast");
  if (!el) {
    alert(message);
    return;
  }

  el.textContent = message;
  el.classList.add("show");
  clearTimeout(toastTimer);

  toastTimer = setTimeout(() => {
    el.classList.remove("show");
  }, 3000);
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
  document.querySelectorAll(".modal.show").forEach(m => closeModal(m.id));
}

let cart = [];

try {
  const saved = JSON.parse(localStorage.getItem("cakeBlissCart") || "[]");

  cart = Array.isArray(saved)
    ? saved.filter(x => x && typeof x.id === "string" && Number(x.qty) > 0)
    : [];
} catch {}

export function saveCart() {
  localStorage.setItem("cakeBlissCart", JSON.stringify(cart));

  const el = $("cartCount");

  if (el) {
    el.textContent = cart.reduce((n, x) => n + Number(x.qty || 0), 0);
  }
}

export function addToCart(product) {
  if (!product) return;

  const old = cart.find(x => x.id === product.id);

  if (old) {
    old.qty++;
  } else {
    cart.push({...product, qty:1});
  }

  saveCart();
  notify(`${product.name} added to cart!`);
}

export function changeQty(id, amount) {
  const item = cart.find(x => x.id === id);

  if (!item) return;

  item.qty += amount;

  if (item.qty <= 0) {
    cart = cart.filter(x => x.id !== id);
  }

  saveCart();
  renderCart();
}

export function renderCart() {
  const list = $("cartItems");
  const total = $("cartTotal");

  if (!list || !total) return;

  list.innerHTML = cart.length
    ? cart.map(x => `
      <div class="cart-item">
        <img src="${escapeHTML(x.image)}" alt="${escapeHTML(x.name)}">

        <div class="cart-item-info">
          <b>${escapeHTML(x.name)}</b>
          <div>${money(x.price)}</div>

          <div class="qty">
            <button type="button" data-qty="${escapeHTML(x.id)}" data-change="-1">−</button>
            <span>${Number(x.qty)}</span>
            <button type="button" data-qty="${escapeHTML(x.id)}" data-change="1">+</button>
            <button type="button" data-remove="${escapeHTML(x.id)}">Remove</button>
          </div>
        </div>
      </div>
    `).join("")
    : '<div class="empty">Your cart is empty ♡</div>';

  total.textContent = money(
    cart.reduce((s, x) => s + Number(x.price) * Number(x.qty), 0)
  );
}

export async function fetchProducts() {
  if (!firebaseReady) return [...demoProducts];

  const snap = await getDocs(collection(db, "products"));

  return snap.docs.map(d => ({
    id: d.id,
    ...d.data()
  }));
}

export async function fetchCategories() {
  if (!firebaseReady) {
    return ["Birthday", "Chocolate", "Wedding", "Custom"]
      .map(name => ({id:name, name}));
  }

  const snap = await getDocs(collection(db, "categories"));

  const cats = snap.docs.map(d => ({
    id: d.id,
    ...d.data()
  }));

  return cats.length
    ? cats
    : ["Birthday", "Chocolate", "Wedding", "Custom"]
        .map(name => ({id:name, name}));
}

export function initSharedUI() {
  const year = $("year");

  if (year) {
    year.textContent = new Date().getFullYear();
  }

  const footer = $("footerWhatsapp");

  if (footer && /^\d{10,15}$/.test(WHATSAPP_NUMBER)) {
    footer.textContent = "+" + WHATSAPP_NUMBER;
    footer.href = `https://wa.me/${WHATSAPP_NUMBER}`;
  }

  saveCart();
  renderCart();

  const toggle = $("menuToggle");
  const nav = $("navLinks");

  if (toggle && nav) {
    toggle.addEventListener("click", () => {
      const open = nav.classList.toggle("open");

      toggle.textContent = open ? "✕" : "☰";
      toggle.setAttribute("aria-expanded", String(open));
    });
  }

  if (nav && toggle) {
    nav.addEventListener("click", e => {
      if (e.target.closest("a")) {
        nav.classList.remove("open");
        toggle.textContent = "☰";
        toggle.setAttribute("aria-expanded", "false");
      }
    });
  }

  if ($("cartOpenBtn")) {
    $("cartOpenBtn").addEventListener("click", () => {
      renderCart();
      openModal("cartModal");
    });
  }

  if ($("orderNowBtn")) {
    $("orderNowBtn").addEventListener("click", () => {
      renderCart();
      openModal("cartModal");
    });
  }

  if ($("checkoutOpenBtn")) {
    $("checkoutOpenBtn").addEventListener("click", () => {
      if (!cart.length) return notify("Your cart is empty!");

      closeModal("cartModal");
      openModal("checkoutModal");
    });
  }

  if ($("cartItems")) {
    $("cartItems").addEventListener("click", e => {
      const q = e.target.closest("[data-qty]");
      const r = e.target.closest("[data-remove]");

      if (q) {
        changeQty(q.dataset.qty, Number(q.dataset.change));
      }

      if (r) {
        cart = cart.filter(x => x.id !== r.dataset.remove);
        saveCart();
        renderCart();
      }
    });
  }

  document.querySelectorAll("[data-close]").forEach(b => {
    b.addEventListener("click", () => closeModal(b.dataset.close));
  });

  document.querySelectorAll(".modal").forEach(m => {
    m.addEventListener("click", e => {
      if (e.target === m) closeModal(m.id);
    });
  });

  document.addEventListener("keydown", e => {
    if (e.key === "Escape") closeAllModals();
  });

  const form = $("checkoutForm");

  if (form) {
    form.addEventListener("submit", async e => {
      e.preventDefault();

      if (!cart.length) return notify("Your cart is empty.");

      if (!/^\d{10,15}$/.test(WHATSAPP_NUMBER)) {
        return notify("Set your WhatsApp number in firebase-config.js.");
      }

      if (!firebaseReady) {
        return notify("Firebase is not configured. Order cannot be saved online.");
      }

      const customer = {
        name: $("customerName").value.trim(),
        phone: $("customerPhone").value.trim(),
        address: $("customerAddress").value.trim(),
        deliveryDate: $("deliveryDate").value,
        notes: $("orderNotes").value.trim()
      };

      const items = cart.map(x => ({
        productId: x.id,
        name: x.name,
        price: Number(x.price),
        qty: Number(x.qty)
      }));

      const total = items.reduce((s, x) => s + x.price * x.qty, 0);

      try {
        const saved = await addDoc(collection(db, "orders"), {
          customer,
          items,
          total,
          currency: "PKR",
          status: "New",
          createdAt: serverTimestamp()
        });

        const lines = [
          "*NEW ORDER - CAKE BLISS*",
          `Order: ${saved.id}`,
          `Name: ${customer.name}`,
          `Phone: ${customer.phone}`,
          `Address: ${customer.address}`,
          `Delivery: ${customer.deliveryDate || "Not specified"}`,
          "",
          ...items.map(x => `${x.name} x ${x.qty} = ${money(x.price * x.qty)}`),
          "",
          `Total: ${money(total)}`,
          `Notes: ${customer.notes || "None"}`
        ];

        window.open(
          `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(lines.join("\n"))}`,
          "_blank",
          "noopener,noreferrer"
        );

        cart = [];
        saveCart();
        closeModal("checkoutModal");
        form.reset();
        notify("Order saved. WhatsApp opened.");

      } catch (err) {
        console.error(err);
        notify("Order could not be saved. Check Firestore rules.");
      }
    });
  }
}
