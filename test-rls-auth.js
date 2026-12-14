import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();

const supabase = createClient(process.env.VITE_SUPABASE_URL, process.env.VITE_SUPABASE_ANON_KEY);

async function run() {
  // Let's try to sign in
  const { data, error } = await supabase.auth.signInWithPassword({
    email: 'tlofuture@gmail.com',
    password: 'password123' // guess? No.
  });
  console.log('Login:', data.user ? 'success' : error?.message);
}
run();
