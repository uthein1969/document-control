import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();

const sb = createClient(process.env.VITE_SUPABASE_URL, process.env.VITE_SUPABASE_ANON_KEY);
async function run() {
  const { data: { session }, error: loginErr } = await sb.auth.signInWithPassword({
    email: 'tlofuture@gmail.com',
    password: 'password123'
  });
  if (loginErr) {
    console.log("Login err:", loginErr.message);
    // return;
  }
  
  const { data, error } = await sb.from('documents').select('*');
  console.log("Docs:", data);
  console.log("Error:", error);
}
run();
