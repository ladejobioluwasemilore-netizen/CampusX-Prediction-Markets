// CampusX 2.0 API base URL (empty string = same-origin Node/Express server; set full URL if frontend is hosted separately on Vercel)
window.CAMPUSX_API_URL = window.CAMPUSX_API_URL || "";
// CampusX Supabase settings (browser-public values only — never a service-role key).
window.CAMPUSX_SUPABASE = {
  url: "https://curwpzacuhdxdptgucxz.supabase.co",
  key: "sb_publishable_4IcOLLY-g3v9tYdIZlMdvQ_5OLnqnkx"
};
// Payment provider configuration (enable once your server/Edge Function checkout is connected).
window.CAMPUSX_PAYMENTS = {
  enabled: false,
  provider: "",
  mode: "test",
  currency: "NGN",
  supportedChannels: ["Card / Gateway", "Bank transfer", "USSD"],
  checkoutEdgeFunction: "",
  verifyCheckoutEdgeFunction: "",
  resolveBankEdgeFunction: "",
  payoutEdgeFunction: "",
  minDeposit: 100,
  minWithdrawal: 100,
  maxWithdrawal: 5000000,
  depositFeePercent: 0,
  depositFeeCap: 0,
  withdrawFeeFlat: 0
};
window.CampusXBackendReady = new Promise(function (resolve) { window.__cxResolveBackend = resolve; });
