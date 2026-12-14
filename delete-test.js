import { createClient } from '@supabase/supabase-js';
const sb = createClient(process.env.VITE_SUPABASE_URL, process.env.VITE_SUPABASE_ANON_KEY);
async function run() {
  console.log('Testing delete...');
  const { data, error } = await sb.from('notifications').delete().neq('id', '00000000-0000-0000-0000-000000000000');
  console.log('Notifications delete result:', error);
}
run();
