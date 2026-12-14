import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();
const supabase = createClient(process.env.VITE_SUPABASE_URL, process.env.VITE_SUPABASE_ANON_KEY);
async function run() {
  const { data, error } = await supabase.from('profiles').update({ full_name: 'Mg Mg' }).eq('email', 'empa8078@gmail.com').select();
  console.log('Update result:', data, error);
}
run();
