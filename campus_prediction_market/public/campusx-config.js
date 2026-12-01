// CampusX Supabase settings (browser-public values only — never a service-role key).
window.CAMPUSX_SUPABASE = {
  url: "https://curwpzacuhdxdptgucxz.supabase.co",
  key: "sb_publishable_4IcOLLY-g3v9tYdIZlMdvQ_5OLnqnkx"
};
// Payment provider configuration (enable once your server/Edge Function checkout is connected).
window.CAMPUSX_PAYMENTS = {
  enabled: false,
  provider: "",
  checkoutEdgeFunction: "",
  resolveBankEdgeFunction: ""
};
window.CampusXBackendReady = new Promise(function (resolve) { window.__cxResolveBackend = resolve; });
