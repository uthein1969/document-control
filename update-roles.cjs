const fs = require('fs');

// Update UserManagement.tsx
let um = fs.readFileSync('src/pages/UserManagement.tsx', 'utf8');
um = um.replace(
  "if (editRole === 'manager') {",
  "if (editRole === 'manager' || editRole === 'director') {"
);
um = um.replace(
  "{editRole === 'manager' && (",
  "{(editRole === 'manager' || editRole === 'director') && ("
);
um = um.replace(
  "if (newRole === 'manager') {",
  "if (newRole === 'manager' || newRole === 'director') {"
);
um = um.replace(
  "{newRole === 'manager' && (",
  "{(newRole === 'manager' || newRole === 'director') && ("
);
fs.writeFileSync('src/pages/UserManagement.tsx', um);

// Update NewDocument.tsx
let nd = fs.readFileSync('src/pages/NewDocument.tsx', 'utf8');
nd = nd.replace(
  ".eq('role', 'manager');",
  ".in('role', ['manager', 'director']);"
);
// Also directors might have null manager_level right now, let's include them in Top Management by default if it's null, or we can just rely on the manager_level. 
// Actually, let's include directors with null manager_level in all dropdowns so they can be selected, or just Top Management.
// "get manager and director level" 
nd = nd.replace(
  "setOpManagers(data.filter(m => m.manager_level === 'Level 3 (Operation)'));",
  "setOpManagers(data.filter(m => m.manager_level === 'Level 3 (Operation)' || (m.role === 'director' && !m.manager_level)));"
);
nd = nd.replace(
  "setMidManagers(data.filter(m => m.manager_level === 'Level 2 (Middle Management)'));",
  "setMidManagers(data.filter(m => m.manager_level === 'Level 2 (Middle Management)' || (m.role === 'director' && !m.manager_level)));"
);
nd = nd.replace(
  "setTopManagers(data.filter(m => m.manager_level === 'Level 1 (Top Management)'));",
  "setTopManagers(data.filter(m => m.manager_level === 'Level 1 (Top Management)' || (m.role === 'director' && !m.manager_level)));"
);

fs.writeFileSync('src/pages/NewDocument.tsx', nd);

