const fs = require('fs');
let content = fs.readFileSync('src/pages/Dashboard.tsx', 'utf8');

// Fix line 89
content = content.replace(/{documents\.filter\(d => d\.latestVersion\?\.status === 'pending'\)\}\.length}/g, '{documents.filter(d => d.latestVersion?.status === \'pending\').length}');
content = content.replace(/{documents\.filter\(d => d\.latestVersion\?\.status === 'pending'\)\}\)\.length}/g, '{documents.filter(d => d.latestVersion?.status === \'pending\').length}');
content = content.replace(/{documents\.filter\(d => d\.latestVersion\?\.status === 'pending'\)\.length}/g, '{documents.filter(d => d.latestVersion?.status === \'pending\').length}');
content = content.replace(/{documents\.filter\(d => d\.latestVersion\?\.status === 'pending'\)\}\.length}/g, '{documents.filter(d => d.latestVersion?.status === \'pending\').length}');
content = content.replace(/{documents\.filter\(d => d\.latestVersion\?\.status === 'pending'\)\.length}/g, '{documents.filter(d => d.latestVersion?.status === \'pending\').length}');

// Re-write the bottom entirely to be safe
const parts = content.split('                  </tr>');
if (parts.length > 1) {
    const top = parts.slice(0, parts.length - 1).join('                  </tr>');
    content = top + '                  </tr>\n                ))}\n              </tbody>\n            </table>\n          </div>\n        )}\n      </div>\n    </div>\n  );\n}';
}
fs.writeFileSync('src/pages/Dashboard.tsx', content);
