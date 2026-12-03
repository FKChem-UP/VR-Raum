"use strict";

(function () {
  // Public client-side convenience gate, not an authorization boundary.
  const digest = "5d83e679e73eb093fcd3e41f00eb0435182485b13ab6c4ad3f258d468c6253cb";
  const key = "fkc-entry-v1";
  const gate = document.getElementById("room-access");
  const form = document.getElementById("room-access-form");
  const input = document.getElementById("room-access-password");
  const status = document.getElementById("room-access-status");

  function unlock() {
    document.documentElement.classList.remove("fkc-entry-locked");
    gate.hidden = true;
    document.getElementById("room-select")?.focus();
    document.dispatchEvent(new Event("fkc-entry-unlocked"));
  }
  try {
    if (sessionStorage.getItem(key) === "1") { unlock(); return; }
  } catch { /* Private browsing can block storage. */ }

  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (gate.hidden) return;
    const value = input.value;
    input.value = "";
    if (!globalThis.crypto?.subtle) {
      status.textContent = "Bitte über HTTPS oder localhost öffnen.";
      return;
    }
    let bytes;
    try { bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value))); }
    catch { status.textContent = "Passwortprüfung im Browser nicht verfügbar."; return; }
    if (gate.hidden) return;
    if (Array.from(bytes, b => b.toString(16).padStart(2,"0")).join("") !== digest) {
      status.textContent = "Passwort nicht richtig. Bitte erneut versuchen.";
      input.focus(); return;
    }
    try { sessionStorage.setItem(key,"1"); } catch { /* Only unlock this page. */ }
    unlock();
  });
  input.focus();
})();