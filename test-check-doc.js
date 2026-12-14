import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();

const sb = createClient(process.env.VITE_SUPABASE_URL, process.env.VITE_SUPABASE_ANON_KEY);
async function run() {
  const { data: authData } = await sb.auth.signInWithPassword({
    email: 'newuser123@test.com',
    password: 'password123'
  });
  
  const { data, error } = await sb.from('documents').select('*');
  console.log('Docs:', data);
}
run();
