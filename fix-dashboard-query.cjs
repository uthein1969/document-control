const fs = require('fs');

let content = fs.readFileSync('src/pages/Dashboard.tsx', 'utf8');

const oldQuery = `
    // Staff sees their own, Managers see documents they are assigned to review
    if (profile.role === 'staff') {
      query = query.eq('owner_id', profile.id);
    } else if (profile.role === 'manager') {
      query = query.ilike('target_level', \`%\${profile.id}%\`);
    } else if (profile.role === 'director') {
      // Directors see all documents, no filter needed
    }
`;

const newQuery = `
    // Fetch appropriate documents
    if (profile.role === 'staff') {
      query = query.eq('owner_id', profile.id);
    } 
    // For managers, we fetch all and filter in memory to avoid postgREST ilike issues on comma separated lists
`;

content = content.replace(oldQuery.trim(), newQuery.trim());

const oldFilter = `
    if (error) {
      console.error(error);
      setFetchError(error.message || 'Failed to load documents');
    } else if (data) {
      // Post-process to get the latest version for display
      const processed = data.map((doc: any) => {
`;

const newFilter = `
    if (error) {
      console.error(error);
      setFetchError(error.message || 'Failed to load documents');
    } else if (data) {
      // Filter for managers in memory to ensure we don't miss anything due to query syntax
      let visibleData = data;
      if (profile.role === 'manager') {
        visibleData = data.filter((doc: any) => doc.target_level && doc.target_level.includes(profile.id));
      }

      // Post-process to get the latest version for display
      const processed = visibleData.map((doc: any) => {
`;

content = content.replace(oldFilter.trim(), newFilter.trim());
fs.writeFileSync('src/pages/Dashboard.tsx', content);
