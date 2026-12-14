import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();

const sb = createClient(process.env.VITE_SUPABASE_URL, process.env.VITE_SUPABASE_ANON_KEY);
async function run() {
  const { data, error } = await sb.from('documents').select('*').ilike('target_level', '%b8479af2-4612-431c-932c-342bdc2c5196%');
  console.log("Data:", data, "Error:", error);
}
run();
