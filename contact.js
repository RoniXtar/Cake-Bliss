
import { WHATSAPP_NUMBER } from "./firebase-config.js";
import { $, notify, initSharedUI } from "./shared.js";

initSharedUI();

const link = $("contactWaLink");

if (link && /^\d{10,15}$/.test(WHATSAPP_NUMBER)) {
  link.textContent = "+" + WHATSAPP_NUMBER;
  link.href = `https://wa.me/${WHATSAPP_NUMBER}`;
}

$("contactForm")?.addEventListener("submit", e => {
  e.preventDefault();

  if (!/^\d{10,15}$/.test(WHATSAPP_NUMBER)) {
    return notify(
      "Configure WhatsApp number in firebase-config.js."
    );
  }

  const text = [
    "*NEW INQUIRY - CAKE BLISS*",
    `Name: ${$("cName").value.trim()}`,
    `Phone: ${$("cPhone").value.trim()}`,
    `Topic: ${$("cSubject").value}`,
    `Message: ${$("cMessage").value.trim()}`
  ].join("\n");

  window.open(
    `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`,
    "_blank",
    "noopener,noreferrer"
  );

  $("contactForm").reset();
  notify("Opening WhatsApp...");
});
