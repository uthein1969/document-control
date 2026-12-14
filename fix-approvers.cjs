const fs = require('fs');

let nd = fs.readFileSync('src/pages/NewDocument.tsx', 'utf8');

// Change state variables and fetch logic
const oldFetchLogic = `
  const [opManagers, setOpManagers] = useState<any[]>([]);
  const [midManagers, setMidManagers] = useState<any[]>([]);
  const [topManagers, setTopManagers] = useState<any[]>([]);

  const [selectedOpManager, setSelectedOpManager] = useState('');
  const [selectedMidManager, setSelectedMidManager] = useState('');
  const [selectedTopManager, setSelectedTopManager] = useState('');

  useEffect(() => {
    fetchManagers();
  }, []);

  const fetchManagers = async () => {
    const { data } = await supabase.from('profiles').select('id, full_name, manager_level, role').in('role', ['manager', 'director']);
    if (data) {
      setOpManagers(data.filter(m => m.manager_level === 'Level 3 (Operation)' || (m.role === 'director' && !m.manager_level)));
      setMidManagers(data.filter(m => m.manager_level === 'Level 2 (Middle Management)' || (m.role === 'director' && !m.manager_level)));
      setTopManagers(data.filter(m => m.manager_level === 'Level 1 (Top Management)' || (m.role === 'director' && !m.manager_level)));
    }
  };
`;

const newFetchLogic = `
  const [allApprovers, setAllApprovers] = useState<any[]>([]);

  const [selectedApprover1, setSelectedApprover1] = useState('');
  const [selectedApprover2, setSelectedApprover2] = useState('');
  const [selectedApprover3, setSelectedApprover3] = useState('');

  useEffect(() => {
    fetchManagers();
  }, []);

  const fetchManagers = async () => {
    const { data } = await supabase.from('profiles').select('id, full_name, manager_level, role').in('role', ['manager', 'director']);
    if (data) {
      setAllApprovers(data);
    }
  };
`;

nd = nd.replace(oldFetchLogic.trim(), newFetchLogic.trim());

// Update document submission target_level logic
nd = nd.replace(
  "target_level: [selectedOpManager, selectedMidManager, selectedTopManager].filter(Boolean).join(',')",
  "target_level: [selectedApprover1, selectedApprover2, selectedApprover3].filter(Boolean).join(',')"
);

// Update document submission notification logic
nd = nd.replace(
  "const selectedManagers = [selectedOpManager, selectedMidManager, selectedTopManager].filter(Boolean);",
  "const selectedManagers = [selectedApprover1, selectedApprover2, selectedApprover3].filter(Boolean);"
);

// Update dropdown UI
const oldDropdownUI = `
          <div className="space-y-4">
            <h3 className="text-sm font-medium text-gray-900 border-b pb-2">Target Management Approvers</h3>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Level 3 (Operation) Approver</label>
              <select
                value={selectedOpManager}
                onChange={(e) => setSelectedOpManager(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="">-- None --</option>
                {opManagers.map(m => (
                  <option key={m.id} value={m.id}>{m.full_name || m.id} {m.role === 'director' ? '(Director)' : ''}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Level 2 (Middle Management) Approver</label>
              <select
                value={selectedMidManager}
                onChange={(e) => setSelectedMidManager(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="">-- None --</option>
                {midManagers.map(m => (
                  <option key={m.id} value={m.id}>{m.full_name || m.id} {m.role === 'director' ? '(Director)' : ''}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Level 1 (Top Management) Approver</label>
              <select
                value={selectedTopManager}
                onChange={(e) => setSelectedTopManager(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="">-- None --</option>
                {topManagers.map(m => (
                  <option key={m.id} value={m.id}>{m.full_name || m.id} {m.role === 'director' ? '(Director)' : ''}</option>
                ))}
              </select>
            </div>
            
            <p className="text-xs text-gray-500 mt-1">Select at least one manager to review this document.</p>
          </div>
`;

const newDropdownUI = `
          <div className="space-y-4">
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
          </div>
`;

nd = nd.replace(oldDropdownUI.trim(), newDropdownUI.trim());

fs.writeFileSync('src/pages/NewDocument.tsx', nd);
