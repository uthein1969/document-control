import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();
const sb = createClient(process.env.VITE_SUPABASE_URL, process.env.VITE_SUPABASE_ANON_KEY);
async function run() {
  const { data } = await sb.from('profiles').select('*').eq('email', 'newuser123@test.com');
  console.log('Profile:', data);
}
run();
