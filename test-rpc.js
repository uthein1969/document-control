import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();

const sb = createClient(process.env.VITE_SUPABASE_URL, process.env.VITE_SUPABASE_ANON_KEY);
async function run() {
  const { data, error } = await sb.rpc('exec_sql', { query: "SELECT 1" });
  console.log("RPC Data:", data);
  console.log("RPC Error:", error?.message);
}
run();
