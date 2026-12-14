import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();

const sb = createClient(process.env.VITE_SUPABASE_URL, process.env.VITE_SUPABASE_ANON_KEY);
async function run() {
  const { data: docs, error } = await sb.from('documents').select('*');
  console.log("Docs without auth:", docs, error?.message);
}
run();
