import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || '';
const supabaseKey =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  '';

const isKeyValid = Boolean(supabaseKey) && (
  supabaseKey.startsWith('eyJ') ||
  supabaseKey.startsWith('sb_') ||
  supabaseKey.length > 20
);

if (!supabaseUrl || !isKeyValid) {
  console.error(
    '[Supabase] ❌ Invalid config.\n' +
    'URL:', supabaseUrl ? '✅' : '❌ Missing', '\n' +
    'KEY:', isKeyValid ? '✅ Valid Supabase key' : `❌ Invalid (got: ${(supabaseKey || '').slice(0, 20)}...)`
  );
}

export const supabase = (supabaseUrl && isKeyValid)
  ? createClient(supabaseUrl, supabaseKey)
  : null;

if (supabase) {
  console.log('[Supabase] ✅ Connected to:', supabaseUrl);
} else {
  console.warn('[Supabase] ⚠️ Offline mode — data will NOT be saved.');
}

