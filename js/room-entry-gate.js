"use strict";

(function () {
  // Public client-side convenience gate, not an authorization boundary.
  const digest = "5d83e679e73eb093fcd3e41f00eb0435182485b13ab6c4ad3f258d468c6253cb";
  let pageCode = null;
  const key = "fkc-remembered-room-v1";
  // Only the shared room credential can be remembered, never the lead code.
  window.FKCRoomAccess = Object.freeze({code:()=>pageCode});
  const gate = document.getElementById("room-access");
  const form = document.getElementById("room-access-form");
  const input = document.getElementById("room-access-password");
  const status = document.getElementById("room-access-status");
  const remember = document.getElementById("room-access-remember");

  async function matches(value) {
    const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
    return Array.from(bytes, b => b.toString(16).padStart(2,"0")).join("") === digest;
  }

  function unlock() {
    document.documentElement.classList.remove("fkc-entry-locked");
    gate.hidden = true;
    document.getElementById("single-entry")?.focus({preventScroll:true});
    const sidebar=document.getElementById("panel");
    if(sidebar)sidebar.scrollTop=0;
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
    let valid;
    try { valid = await matches(value); }
    catch { status.textContent = "Passwortprüfung im Browser nicht verfügbar."; return; }
    if (gate.hidden) return;
    if (!valid) {
      status.textContent = "Passwort nicht richtig. Bitte erneut versuchen.";
      input.focus(); return;
    }
    pageCode = value;
    try {
      if (remember?.checked) localStorage.setItem(key, JSON.stringify({code:value}));
      else localStorage.removeItem(key);
    } catch { /* Storage may be unavailable in private browsing. */ }
    unlock();
  });
  document.getElementById("room-access-forget")?.addEventListener("click", () => {
    try { localStorage.removeItem(key); } catch { /* No stored access. */ }
    window.location.reload();
  });

  async function restore() {
    try {
      const saved = JSON.parse(localStorage.getItem(key));
      if (!saved) return;
      if (typeof saved.code === "string" && saved.code.length <= 128 && await matches(saved.code)) {
        if (gate.hidden) return;
        pageCode = saved.code;
        unlock();
      } else if (!gate.hidden) localStorage.removeItem(key);
    } catch { /* Leave the regular password form available. */ }
  }
  restore();
  input.focus();
})();