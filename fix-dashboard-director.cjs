const fs = require('fs');

let content = fs.readFileSync('src/pages/Dashboard.tsx', 'utf8');

// Ensure director sees everything explicitly if we want to be safe, but they already do because no filter is applied.
// Let's just make it clear.
const oldQuery = `
    // Staff sees their own, Managers see documents they are assigned to review
    if (profile.role === 'staff') {
      query = query.eq('owner_id', profile.id);
    } else if (profile.role === 'manager') {
      query = query.ilike('target_level', \`%\${profile.id}%\`);
    }
`;

const newQuery = `
    // Staff sees their own, Managers see documents they are assigned to review
    if (profile.role === 'staff') {
      query = query.eq('owner_id', profile.id);
    } else if (profile.role === 'manager') {
      query = query.ilike('target_level', \`%\${profile.id}%\`);
    } else if (profile.role === 'director') {
      // Directors see all documents, no filter needed
    }
`;

content = content.replace(oldQuery.trim(), newQuery.trim());
fs.writeFileSync('src/pages/Dashboard.tsx', content);
