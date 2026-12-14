import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();

const sb = createClient(process.env.VITE_SUPABASE_URL, process.env.VITE_SUPABASE_ANON_KEY);
async function run() {
  const { error } = await sb.from('documents').insert({
    title: 'test target',
    owner_id: 'b74b4dd7-a33c-4f45-91bf-ed9d2a5d79ab',
    target_level: 'not-a-uuid-just-some-text'
  });
  console.log("Error:", error);
}
run();
