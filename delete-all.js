import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();

const sb = createClient(process.env.VITE_SUPABASE_URL, process.env.VITE_SUPABASE_ANON_KEY);

async function clearData() {
  console.log('Clearing document_reviews...');
  let r1 = await sb.from('document_reviews').delete().neq('id', '00000000-0000-0000-0000-000000000000');
  console.log(r1.error);

  console.log('Clearing document_versions...');
  let r2 = await sb.from('document_versions').delete().neq('id', '00000000-0000-0000-0000-000000000000');
  console.log(r2.error);

  console.log('Clearing notifications...');
  let r3 = await sb.from('notifications').delete().neq('id', '00000000-0000-0000-0000-000000000000');
  console.log(r3.error);

  console.log('Clearing documents...');
  let r4 = await sb.from('documents').delete().neq('id', '00000000-0000-0000-0000-000000000000');
  console.log(r4.error);

  console.log('Clearing profiles...');
  let r5 = await sb.from('profiles').delete().neq('id', '00000000-0000-0000-0000-000000000000');
  console.log(r5.error);
}

clearData();
