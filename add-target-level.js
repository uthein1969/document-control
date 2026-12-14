import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();

const sb = createClient(process.env.VITE_SUPABASE_URL, process.env.VITE_SUPABASE_ANON_KEY);
// we don't have service role key easily available in .env? Let's check keys.
console.log(Object.keys(process.env).filter(k => k.includes('SUPABASE')));
