import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();

const sb = createClient(process.env.VITE_SUPABASE_URL, process.env.VITE_SUPABASE_ANON_KEY);

async function clearStorage() {
  const { data: files, error } = await sb.storage.from('documents').list();
  if (error) {
    console.error('List error:', error);
    return;
  }
  
  if (files && files.length > 0) {
    const paths = files.map(f => f.name);
    console.log('Deleting files:', paths);
    const { data, error: delError } = await sb.storage.from('documents').remove(paths);
    console.log('Delete result:', delError || 'Success');
  } else {
    console.log('No files found at root.');
  }

  // what if they are in subfolders? usually it's `owner_id/filename.pdf`
}
clearStorage();
