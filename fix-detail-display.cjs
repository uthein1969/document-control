const fs = require('fs');

let dd = fs.readFileSync('src/pages/DocumentDetail.tsx', 'utf8');
dd = dd.replace(
  "{m.full_name} ({m.manager_level?.split(' ')[0]})",
  "{m.full_name} ({m.role === 'director' ? 'Director' : 'Manager'})"
);

fs.writeFileSync('src/pages/DocumentDetail.tsx', dd);
