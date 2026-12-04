"use strict";

(function () {
  // Public client-side convenience gate, not an authorization boundary.
  const digest = "5d83e679e73eb093fcd3e41f00eb0435182485b13ab6c4ad3f258d468c6253cb";
  let pageCode = null;
  // Keep the shared room credential in memory only. The optional lead code
  // is never handled by this public, client-side gate.
  window.FKCRoomAccess = Object.freeze({code:()=>pageCode});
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
    pageCode = value;
    unlock();
  });
  input.focus();
})();