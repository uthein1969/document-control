const fs = require('fs');
let content = fs.readFileSync('src/pages/Dashboard.tsx', 'utf8');
content = content.replace('{documents.filter(d => d.latestVersion?.status === \'pending\'}).length}', '{documents.filter(d => d.latestVersion?.status === \'pending\').length}');
content = content.replace('                  </tr>\n                  </tbody>', '                  </tr>\n                ))}\n              </tbody>');
fs.writeFileSync('src/pages/Dashboard.tsx', content);
