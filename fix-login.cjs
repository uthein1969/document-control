const fs = require('fs');
let content = fs.readFileSync('src/pages/Login.tsx', 'utf8');

content = content.replace(
  "const [role, setRole] = useState<'staff' | 'manager' | 'director'>('staff');",
  "const [role, setRole] = useState<'staff' | 'manager' | 'director' | 'admin'>('staff');"
);

content = content.replace(
  /<option value="director">Director \(System Administrator\)<\/option>/g,
  '<option value="director">Director</option>\n                      <option value="admin">System Administrator</option>'
);

content = content.replace(
  /role === 'manager' \|\| role === 'director'/g,
  "role === 'manager' || role === 'director'"
);

fs.writeFileSync('src/pages/Login.tsx', content);
