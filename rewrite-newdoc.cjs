const fs = require('fs');

let content = fs.readFileSync('src/pages/NewDocument.tsx', 'utf8');

// Import useEffect
content = content.replace("import React, { useState }", "import React, { useState, useEffect }");

// Add state for managers
const managerStateCode = `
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
    const { data } = await supabase.from('profiles').select('id, full_name, manager_level').eq('role', 'manager');
    if (data) {
      setOpManagers(data.filter(m => m.manager_level === 'Level 3 (Operation)'));
      setMidManagers(data.filter(m => m.manager_level === 'Level 2 (Middle Management)'));
      setTopManagers(data.filter(m => m.manager_level === 'Level 1 (Top Management)'));
    }
  };
`;

content = content.replace(
  "  const [targetLevel, setTargetLevel] = useState('Level 3 (Operation)');",
  managerStateCode
);

// Replace document submission logic
content = content.replace(
  "target_level: targetLevel",
  "target_level: [selectedOpManager, selectedMidManager, selectedTopManager].filter(Boolean).join(',')"
);

// Replace notification logic
const oldNotify = `
      // 4. Notify Managers
      const { data: managers } = await supabase.from('profiles').select('id').eq('role', 'manager').eq('manager_level', targetLevel);
      if (managers && managers.length > 0) {
        const notifications = managers.map(m => ({
          user_id: m.id,
          document_id: docData.id,
          message: \`\${profile.full_name} submitted a new document: "\${title}" for \${targetLevel}\`
        }));
        await supabase.from('notifications').insert(notifications);
      }
`;

const newNotify = `
      // 4. Notify Selected Managers
      const selectedManagers = [selectedOpManager, selectedMidManager, selectedTopManager].filter(Boolean);
      if (selectedManagers.length > 0) {
        const notifications = selectedManagers.map(id => ({
          user_id: id,
          document_id: docData.id,
          message: \`\${profile.full_name} submitted a new document: "\${title}" for your review\`
        }));
        await supabase.from('notifications').insert(notifications);
      }
`;

content = content.replace(oldNotify.trim(), newNotify.trim());

// Replace UI Dropdown
const oldDropdown = `
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Target Management Level</label>
            <select
              value={targetLevel}
              onChange={(e) => setTargetLevel(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="Level 1 (Top Management)">Level 1 (Top Management)</option>
              <option value="Level 2 (Middle Management)">Level 2 (Middle Management)</option>
              <option value="Level 3 (Operation)">Level 3 (Operation)</option>
            </select>
          </div>
`;

const newDropdowns = `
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
                  <option key={m.id} value={m.id}>{m.full_name || m.id}</option>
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
                  <option key={m.id} value={m.id}>{m.full_name || m.id}</option>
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
                  <option key={m.id} value={m.id}>{m.full_name || m.id}</option>
                ))}
              </select>
            </div>
            
            <p className="text-xs text-gray-500 mt-1">Select at least one manager to review this document.</p>
          </div>
`;

content = content.replace(oldDropdown.trim(), newDropdowns.trim());

fs.writeFileSync('src/pages/NewDocument.tsx', content);
