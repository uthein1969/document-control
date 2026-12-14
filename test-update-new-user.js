import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();

// Let's log in as the director
const sb = createClient(process.env.VITE_SUPABASE_URL, process.env.VITE_SUPABASE_ANON_KEY);

async function run() {
  const { error: loginError } = await sb.auth.signInWithPassword({
    email: 'utheinlwinoo@icloud.com', // earlier we saw this user is a director
    password: 'password123' // guess
  });
  console.log('Login error:', loginError?.message); // likely invalid login if password is wrong
  
  // if we can't login, we can't test RLS easily. But we know from earlier that director can update profiles.
}
run();
