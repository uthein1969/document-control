import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();

const sb = createClient(process.env.VITE_SUPABASE_URL, process.env.VITE_SUPABASE_ANON_KEY);
async function run() {
  const { data } = await sb.rpc('exec_sql', { query: "SELECT relname, relrowsecurity FROM pg_class WHERE relname = 'documents';" });
  console.log("Documents RLS:", data);
}
run();
