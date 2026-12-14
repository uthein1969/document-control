import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();

const sb = createClient(process.env.VITE_SUPABASE_URL, process.env.VITE_SUPABASE_ANON_KEY);
async function run() {
  const { data, error } = await sb.from('documents').select('target_level').limit(1);
  console.log("Data:", data, "Error:", error);
  // insert a dummy document to see if it fails due to target_level
  const { error: insertError } = await sb.from('documents').insert({ title: 'test', owner_id: 'b8479af2-4612-431c-932c-342bdc2c5196', target_level: 'Level 1 (Top Management)' });
  console.log("Insert Error:", insertError);
}
run();
