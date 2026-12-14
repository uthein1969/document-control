const fs = require('fs');
let content = fs.readFileSync('src/pages/Dashboard.tsx', 'utf8');

// Fix query
const oldQuery = `
    // Staff sees their own, Managers see all matching target_level
    if (profile.role === 'staff') {
      query = query.eq('owner_id', profile.id);
    } else if (profile.role === 'manager') {
      if (profile.manager_level) {
        query = query.eq('target_level', profile.manager_level);
      } else {
        query = query.eq('target_level', 'NONE_MATCH'); // Or just eq target_level to null which doesn't match
      }
    }
`;

const newQuery = `
    // Staff sees their own, Managers see documents they are assigned to review
    if (profile.role === 'staff') {
      query = query.eq('owner_id', profile.id);
    } else if (profile.role === 'manager') {
      query = query.ilike('target_level', \`%\${profile.id}%\`);
    }
`;

content = content.replace(oldQuery.trim(), newQuery.trim());

// Fix table rendering
const oldTableHeaders = `
                  <th className="px-6 py-4 font-medium">Owner</th>
                  <th className="px-6 py-4 font-medium">Target Level</th>
`;

const newTableHeaders = `
                  <th className="px-6 py-4 font-medium">Owner</th>
                  <th className="px-6 py-4 font-medium">Required Approvals</th>
`;

content = content.replace(oldTableHeaders.trim(), newTableHeaders.trim());

const oldTableCells = `
                    <td className="px-6 py-4 text-sm text-gray-500">
                      {doc.target_level || '-'}
                    </td>
`;

const newTableCells = `
                    <td className="px-6 py-4 text-sm text-gray-500">
                      {doc.target_level ? doc.target_level.split(',').length : 0} Manager(s)
                    </td>
`;

content = content.replace(oldTableCells.trim(), newTableCells.trim());

fs.writeFileSync('src/pages/Dashboard.tsx', content);
