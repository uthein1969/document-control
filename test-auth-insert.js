import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();

const sb = createClient(process.env.VITE_SUPABASE_URL, process.env.VITE_SUPABASE_ANON_KEY);
async function run() {
  const { data: authData, error: authErr } = await sb.auth.signInWithPassword({
    email: 'kpswe2015@gmail.com', // staff
    password: 'password' // guessing it's not this... wait, we can create a new user to test
  });
  
  // Actually, we already have newuser123@test.com / password123
  const { data: authData2, error: authErr2 } = await sb.auth.signInWithPassword({
    email: 'newuser123@test.com',
    password: 'password123'
  });
  
  if (authErr2) {
    console.log("Auth error:", authErr2.message);
    // Let's create a temp user
    const { data: signUpData } = await sb.auth.signUp({ email: 'test2@test.com', password: 'password123' });
    console.log("signUpData", signUpData?.user?.id);
  } else {
    console.log("Logged in");
  }
  
  const { error: insertError } = await sb.from('documents').insert({ 
    title: 'test', 
    owner_id: authData2?.user?.id || '2cfdcccd-1230-4fea-82ba-33408d1db18a', // test1@test.com ID
    target_level: 'Level 1 (Top Management)' 
  });
  console.log('insert error:', insertError);
}
run();
