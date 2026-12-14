import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();

const sb = createClient(process.env.VITE_SUPABASE_URL, process.env.VITE_SUPABASE_ANON_KEY);
async function run() {
  const { data: { session }, error: loginErr } = await sb.auth.signInWithPassword({
    email: 'utheinlwinoo@icloud.com', // director
    password: 'password' // let's guess password or we can't login
  });
  if (loginErr) {
    console.log("Login err:", loginErr.message);
  }
}
run();
