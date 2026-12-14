const fs = require('fs');

let content = fs.readFileSync('src/pages/UserManagement.tsx', 'utf8');

// Add reset password state
content = content.replace(
  "  const [saving, setSaving] = useState(false);",
  "  const [saving, setSaving] = useState(false);\n  const [resettingPassword, setResettingPassword] = useState(false);\n  const [resetMsg, setResetMsg] = useState('');"
);

// Add handleResetPassword function
const handleResetCode = `
  const handleResetPassword = async () => {
    if (!editingUser) return;
    setResettingPassword(true);
    setResetMsg('');
    const { error } = await supabase.auth.resetPasswordForEmail(editingUser.email);
    if (error) {
      setResetMsg(error.message);
    } else {
      setResetMsg('Password reset email sent!');
    }
    setResettingPassword(false);
  };
`;

content = content.replace(
  "  const handleCreateUser = async () => {",
  handleResetCode + "\n  const handleCreateUser = async () => {"
);

// Add Reset Password button to Edit Modal
const modalButtonsCode = `
            {resetMsg && (
              <div className={\`mt-4 p-3 rounded-md text-sm border \${resetMsg.includes('sent') ? 'bg-green-50 text-green-700 border-green-100' : 'bg-red-50 text-red-700 border-red-100'}\`}>
                {resetMsg}
              </div>
            )}
            
            <div className="flex justify-between items-center mt-6 pt-4 border-t border-gray-200">
              <button
                onClick={handleResetPassword}
                disabled={resettingPassword}
                className="text-sm font-medium text-blue-600 hover:text-blue-800 disabled:opacity-50"
              >
                {resettingPassword ? 'Sending...' : 'Send Reset Password Email'}
              </button>
              
              <div className="flex gap-3">
                <button onClick={() => { setEditingUser(null); setResetMsg(''); }} className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg">Cancel</button>
                <button 
                  onClick={saveEdit}
                  disabled={saving || !editFullName.trim()}
                  className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg disabled:opacity-50 flex items-center"
                >
                  {saving ? 'Saving...' : <><Save className="w-4 h-4 mr-2" /> Save Changes</>}
                </button>
              </div>
            </div>
`;

content = content.replace(
  /            <div className="flex justify-end gap-3 mt-6">[\s\S]*?<\/button>\s*<\/div>/,
  modalButtonsCode
);

fs.writeFileSync('src/pages/UserManagement.tsx', content);
