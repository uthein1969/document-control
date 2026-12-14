import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();

const sb = createClient(process.env.VITE_SUPABASE_URL, process.env.VITE_SUPABASE_ANON_KEY);

async function promote() {
  const email = process.argv[2];
  if (!email) {
    console.log('Please provide an email: node promote.js <email>');
    return;
  }
  const { data, error } = await sb.from('profiles').update({ role: 'admin' }).eq('email', email);
  console.log('Promote result:', data, error);
}
promote();
