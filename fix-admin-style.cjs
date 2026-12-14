const fs = require('fs');
let content = fs.readFileSync('src/pages/UserManagement.tsx', 'utf8');

content = content.replace(
  "u.role === 'director' ? 'bg-purple-100 text-purple-800' :",
  "u.role === 'admin' ? 'bg-red-100 text-red-800' :\\n                      u.role === 'director' ? 'bg-purple-100 text-purple-800' :"
);

fs.writeFileSync('src/pages/UserManagement.tsx', content);
