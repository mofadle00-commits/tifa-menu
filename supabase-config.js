// Paste the project's public URL and publishable key here before deployment.
// The publishable key is safe to expose in a browser; never put a secret/service key here.
window.TIFA_SUPABASE_CONFIG = {
  url: "https://xuqxkyblqjajpwlopnlt.supabase.co",
  publishableKey: "sb_publishable_2hoy_9RhYsNz8Tt262xI1Q_vga4QJwo",
};

const tifaBackendConfig = window.TIFA_SUPABASE_CONFIG;
if (
  tifaBackendConfig.url &&
  tifaBackendConfig.publishableKey &&
  window.supabase?.createClient
) {
  window.tifaSupabase = window.supabase.createClient(
    tifaBackendConfig.url,
    tifaBackendConfig.publishableKey,
    { auth: { autoRefreshToken: true, persistSession: true, detectSessionInUrl: true } }
  );
} else {
  window.tifaSupabase = null;
}
