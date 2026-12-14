const fs = require('fs');
let nd = fs.readFileSync('src/pages/NewDocument.tsx', 'utf8');

nd = nd.replace(
  /<option key=\{m\.id\} value=\{m\.id\}>\{m\.full_name \|\| m\.id\}<\/option>/g,
  "<option key={m.id} value={m.id}>{m.full_name || m.id} {m.role === 'director' ? '(Director)' : ''}</option>"
);

fs.writeFileSync('src/pages/NewDocument.tsx', nd);
