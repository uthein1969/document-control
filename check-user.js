import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();

const sb = createClient(process.env.VITE_SUPABASE_URL, process.env.VITE_SUPABASE_ANON_KEY);

async function check() {
  const { data } = await sb.from('profiles').select('*').eq('email', 'utheinlwinoo@icloud.com');
  console.log('User:', data);
}
check();
