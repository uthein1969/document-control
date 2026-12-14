const fs = require('fs');
let content = fs.readFileSync('src/pages/Dashboard.tsx', 'utf8');

// Add to table headers
content = content.replace(
  '<th className="px-6 py-4 font-medium">Owner</th>',
  '<th className="px-6 py-4 font-medium">Owner</th>\n                  <th className="px-6 py-4 font-medium">Target Level</th>'
);

// Add to table cells
content = content.replace(
  /<td className="px-6 py-4">\s*\{doc\.owner\?\.full_name \|\| 'Unknown'\}\s*<\/td>/,
  `<td className="px-6 py-4">
                      {doc.owner?.full_name || 'Unknown'}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-500">
                      {doc.target_level || '-'}
                    </td>`
);

fs.writeFileSync('src/pages/Dashboard.tsx', content);
