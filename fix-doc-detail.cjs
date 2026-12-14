const fs = require('fs');

let content = fs.readFileSync('src/pages/DocumentDetail.tsx', 'utf8');

// Fix managers fetching logic
const oldManagersFetch = `
      // Fetch managers for multi-approver logic
      const { data: managersData } = await supabase
        .from('profiles')
        .select('*')
        .eq('role', 'manager')
        .eq('manager_level', docData.target_level);
      if (managersData) setManagers(managersData as Profile[]);
`;

const newManagersFetch = `
      // Fetch specifically selected managers for multi-approver logic
      const targetIds = docData.target_level ? docData.target_level.split(',') : [];
      if (targetIds.length > 0) {
        const { data: managersData } = await supabase
          .from('profiles')
          .select('*')
          .in('id', targetIds);
        if (managersData) setManagers(managersData as Profile[]);
      } else {
        setManagers([]);
      }
`;

content = content.replace(oldManagersFetch.trim(), newManagersFetch.trim());

// Fix notification logic on new version upload
const oldNotify = `
      // Notify managers
      const { data: managers } = await supabase.from('profiles').select('id').eq('role', 'manager').eq('manager_level', doc.target_level);
      if (managers && managers.length > 0) {
        const notifications = managers.map(m => ({
          user_id: m.id,
          document_id: doc.id,
          message: \`\${profile.full_name} submitted a new version (v\${nextVersionNum}) for: "\${doc.title}"\`
        }));
        await supabase.from('notifications').insert(notifications);
      }
`;

const newNotify = `
      // Notify specifically selected managers
      const targetIds = doc.target_level ? doc.target_level.split(',') : [];
      if (targetIds.length > 0) {
        const notifications = targetIds.map(id => ({
          user_id: id,
          document_id: doc.id,
          message: \`\${profile.full_name} submitted a new version (v\${nextVersionNum}) for: "\${doc.title}"\`
        }));
        await supabase.from('notifications').insert(notifications);
      }
`;

content = content.replace(oldNotify.trim(), newNotify.trim());

// Fix canApprove logic
const oldCanApprove = `
  const canApprove = profile?.role === 'manager' && profile?.manager_level === doc.target_level && myReview?.status !== 'approved' && selectedVersion.status !== 'rejected';
`;

const newCanApprove = `
  const targetIds = doc?.target_level ? doc.target_level.split(',') : [];
  const canApprove = profile?.role === 'manager' && targetIds.includes(profile.id) && myReview?.status !== 'approved' && selectedVersion.status !== 'rejected';
`;

content = content.replace(oldCanApprove.trim(), newCanApprove.trim());

// Remove Target: from UI since it's just UUIDs now, we'll list the approvers instead.
const oldUI = `
              {doc.target_level && (
                <span className="inline-block mt-3 px-2.5 py-1 bg-blue-50 text-blue-700 text-xs font-medium rounded-md border border-blue-200">
                  Target: {doc.target_level}
                </span>
              )}
`;

const newUI = `
              {managers.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {managers.map(m => (
                    <span key={m.id} className="inline-block px-2.5 py-1 bg-blue-50 text-blue-700 text-xs font-medium rounded-md border border-blue-200">
                      {m.full_name} ({m.manager_level?.split(' ')[0]})
                    </span>
                  ))}
                </div>
              )}
`;

content = content.replace(oldUI.trim(), newUI.trim());

fs.writeFileSync('src/pages/DocumentDetail.tsx', content);
