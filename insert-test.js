import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();

const sb = createClient(process.env.VITE_SUPABASE_URL, process.env.VITE_SUPABASE_ANON_KEY);
async function run() {
  const { data, error } = await sb.from('documents').insert({
    title: 'Test doc',
    description: 'Test desc',
    owner_id: 'b74b4dd7-a33c-4f45-91bf-ed9d2a5d79ab',
    target_level: 'b74b4dd7-a33c-4f45-91bf-ed9d2a5d79ab'
  }).select();
  console.log(data, error);
}
run();
