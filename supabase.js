/* Supabase client configuration & initialization */

(() => {
  const SUPABASE_URL = "https://yegmmgnehesqzkuzoecu.supabase.co";
  const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_LIbeFA_SaOuR2EljwYJsTg__-iV4X8v";

  let supabaseClient = window.supabaseClient || null;

  if (!supabaseClient) {
    if (window.supabase && typeof window.supabase.createClient === "function") {
      supabaseClient = window.supabase.createClient(
        SUPABASE_URL,
        SUPABASE_PUBLISHABLE_KEY
      );
    } else {
      console.error("Supabase JS SDK failed to load from CDN.");
    }
  }

  window.supabaseClient = supabaseClient;
  window.KeyflowSupabase = {
    url: SUPABASE_URL,
    publishableKey: SUPABASE_PUBLISHABLE_KEY,
    client: supabaseClient
  };
})();
