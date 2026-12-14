const fs = require('fs');
let content = fs.readFileSync('src/pages/NewDocument.tsx', 'utf8');

// Imports & Setup
content = content.replace(
  "import { UploadCloud, File, AlertCircle } from 'lucide-react';",
  "import { UploadCloud, File, AlertCircle, Plus, X } from 'lucide-react';"
);

// State replacement
content = content.replace(
  "const [selectedApprover1, setSelectedApprover1] = useState('');",
  "const [selectedApprovers, setSelectedApprovers] = useState<string[]>(['', '', '']);"
);
content = content.replace("  const [selectedApprover2, setSelectedApprover2] = useState('');\n", "");
content = content.replace("  const [selectedApprover3, setSelectedApprover3] = useState('');\n", "");

// Handle submit unique approvers
content = content.replace(
  "const uniqueApprovers = Array.from(new Set([selectedApprover1, selectedApprover2, selectedApprover3].filter(Boolean)));",
  "const uniqueApprovers = Array.from(new Set(selectedApprovers.filter(Boolean)));"
);

// Form UI replacement
const oldFormUi = `          <div className="space-y-4">
            <h3 className="text-sm font-medium text-gray-900 border-b pb-2">Target Management Approvers</h3>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Approver 1</label>
              <select
                value={selectedApprover1}
                onChange={(e) => setSelectedApprover1(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="">-- None --</option>
                {allApprovers.map(m => (
                  <option key={m.id} value={m.id}>{m.full_name || m.id} {m.role === 'director' ? '(Director)' : '(Manager)'}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Approver 2</label>
              <select
                value={selectedApprover2}
                onChange={(e) => setSelectedApprover2(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="">-- None --</option>
                {allApprovers.map(m => (
                  <option key={m.id} value={m.id}>{m.full_name || m.id} {m.role === 'director' ? '(Director)' : '(Manager)'}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Approver 3</label>
              <select
                value={selectedApprover3}
                onChange={(e) => setSelectedApprover3(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="">-- None --</option>
                {allApprovers.map(m => (
                  <option key={m.id} value={m.id}>{m.full_name || m.id} {m.role === 'director' ? '(Director)' : '(Manager)'}</option>
                ))}
              </select>
            </div>
            
            <p className="text-xs text-gray-500 mt-1">Select up to three approvers to review this document.</p>
          </div>`;

const newFormUi = `          <div className="space-y-4">
            <div className="flex items-center justify-between border-b pb-2">
              <h3 className="text-sm font-medium text-gray-900">Target Management Approvers</h3>
              {profile?.role === 'admin' && (
                <button
                  type="button"
                  onClick={() => setSelectedApprovers([...selectedApprovers, ''])}
                  className="flex items-center text-xs font-medium text-blue-600 hover:text-blue-700 bg-blue-50 hover:bg-blue-100 px-2 py-1 rounded"
                >
                  <Plus className="w-3 h-3 mr-1" /> Add Approver
                </button>
              )}
            </div>
            
            {selectedApprovers.map((approver, index) => (
              <div key={index} className="flex items-end gap-2">
                <div className="flex-1">
                  <label className="block text-sm font-medium text-gray-700 mb-1">Approver {index + 1}</label>
                  <select
                    value={approver}
                    onChange={(e) => {
                      const newArr = [...selectedApprovers];
                      newArr[index] = e.target.value;
                      setSelectedApprovers(newArr);
                    }}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  >
                    <option value="">-- None --</option>
                    {allApprovers.map(m => (
                      <option key={m.id} value={m.id}>{m.full_name || m.id} {m.role === 'director' ? '(Director)' : '(Manager)'}</option>
                    ))}
                  </select>
                </div>
                {profile?.role === 'admin' && selectedApprovers.length > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      const newArr = selectedApprovers.filter((_, i) => i !== index);
                      setSelectedApprovers(newArr);
                    }}
                    className="mb-1 p-2 text-red-500 hover:bg-red-50 rounded-lg border border-transparent hover:border-red-200 transition-colors"
                  >
                    <X className="w-5 h-5" />
                  </button>
                )}
              </div>
            ))}
            
            <p className="text-xs text-gray-500 mt-1">Select the approvers required to review this document.</p>
          </div>`;

content = content.replace(oldFormUi, newFormUi);

fs.writeFileSync('src/pages/NewDocument.tsx', content);
