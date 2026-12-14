const fs = require('fs');
let content = fs.readFileSync('src/pages/UserManagement.tsx', 'utf8');

// The dropdowns have:
// <option value="staff">Staff (Submit Documents)</option>
// <option value="manager">Manager (Approve Documents)</option>
// <option value="director">Director (System Administrator)</option>

content = content.replace(/<option value="director">Director \(System Administrator\)<\/option>/g, '<option value="director">Director</option>\n                  <option value="admin">System Administrator</option>');

// Also update the condition for showing Manager Level
// {(editRole === 'manager' || editRole === 'director') && (
content = content.replace(/\{\(editRole === 'manager' \|\| editRole === 'director'\) && \(/g, '{(editRole === \'manager\' || editRole === \'director\') && (');
content = content.replace(/\{\(newRole === 'manager' \|\| newRole === 'director'\) && \(/g, '{(newRole === \'manager\' || newRole === \'director\') && (');

fs.writeFileSync('src/pages/UserManagement.tsx', content);
