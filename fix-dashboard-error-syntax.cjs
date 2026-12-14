const fs = require('fs');
let content = fs.readFileSync('src/pages/Dashboard.tsx', 'utf8');

content = content.replace(
  "        ) : (\n          {fetchError && (",
  "        ) : (\n          <>\n          {fetchError && ("
);

fs.writeFileSync('src/pages/Dashboard.tsx', content);
