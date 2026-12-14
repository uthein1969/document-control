import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();

const sb = createClient(process.env.VITE_SUPABASE_URL, process.env.VITE_SUPABASE_ANON_KEY);
async function run() {
  const { data: users } = await sb.from('profiles').select('*').eq('role', 'manager');
  console.log("Managers:", users?.length);
  if (users?.length) {
    const m = users[0];
    console.log("Manager:", m.email, m.manager_level);
  }
}
run();
