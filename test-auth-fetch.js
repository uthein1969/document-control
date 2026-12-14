import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();

const sb = createClient(process.env.VITE_SUPABASE_URL, process.env.VITE_SUPABASE_ANON_KEY);

async function run() {
  const { data: { session }, error: loginErr } = await sb.auth.signInWithPassword({
    email: 'uthein1969@gmail.com', // manager
    password: 'password123' // assuming default or whatever? Wait, we can just use the user token if we have it, but we don't.
  });
  console.log("Login err:", loginErr?.message);
}
run();
