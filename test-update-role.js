import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();

const sb = createClient(process.env.VITE_SUPABASE_URL, process.env.VITE_SUPABASE_ANON_KEY);
async function run() {
  const { error } = await sb.from('profiles').update({ role: 'admin' }).eq('email', 'utheinlwinoo@icloud.com');
  console.log("Error:", error);
}
run();
