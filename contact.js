import { WHATSAPP_NUMBER } from "./firebase-config.js";
import { $, notify, initSharedUI } from "./shared.js";

initSharedUI();

const contactWaLink = $("contactWaLink");
if (contactWaLink && /^\d{10,15}$/.test(WHATSAPP_NUMBER)) {
  contactWaLink.textContent = "+" + WHATSAPP_NUMBER;
  contactWaLink.href = `https://wa.me/${WHATSAPP_NUMBER}`;
}

const contactForm = $("contactForm");
if (contactForm) {
  contactForm.addEventListener("submit", event => {
    event.preventDefault();
    if (!/^\d{10,15}$/.test(WHATSAPP_NUMBER)) {
      notify("Please configure WhatsApp number in firebase-config.js");
      return;
    }
    const name = $("cName").value.trim();
    const phone = $("cPhone").value.trim();
    const subject = $("cSubject").value;
    const message = $("cMessage").value.trim();

    const text = [
      "*NEW INQUIRY - CAKE BLISS*",
      `Name: ${name}`,
      `Phone: ${phone}`,
      `Topic: ${subject}`,
      "",
      `Message: ${message}`
    ].join("\n");

    window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
    contactForm.reset();
    notify("Opening WhatsApp to send your message...");
  });
}
