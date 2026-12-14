import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();

const tempClient = createClient(process.env.VITE_SUPABASE_URL, process.env.VITE_SUPABASE_ANON_KEY, {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
});

async function run() {
  const { data, error } = await tempClient.auth.signUp({
    email: 'newuser123@test.com',
    password: 'password123'
  });
  console.log("Signup error:", error?.message);
  console.log("User:", data?.user?.id);
}
run();
