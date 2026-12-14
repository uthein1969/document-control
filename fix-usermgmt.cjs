const fs = require('fs');

const content = `import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { createClient } from '@supabase/supabase-js';
import { useAuth } from '../contexts/AuthContext';
import { Profile, Role } from '../types';
import { Users, Edit2, X, Save, ShieldCheck, UserPlus } from 'lucide-react';
import { format } from 'date-fns';

export default function UserManagement() {
  const { profile } = useAuth();
  const [users, setUsers] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);

  // Edit State
  const [editingUser, setEditingUser] = useState<Profile | null>(null);
  const [editFullName, setEditFullName] = useState('');
  const [editRole, setEditRole] = useState<Role>('staff');
  const [editManagerLevel, setEditManagerLevel] = useState('');
  const [saving, setSaving] = useState(false);

  // Create State
  const [creatingUser, setCreatingUser] = useState(false);
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newFullName, setNewFullName] = useState('');
  const [newRole, setNewRole] = useState<Role>('staff');
  const [newManagerLevel, setNewManagerLevel] = useState('Level 3 (Operation)');
  const [createError, setCreateError] = useState('');

  useEffect(() => {
    if (profile?.role === 'director') {
      fetchUsers();
    }
  }, [profile]);

  const fetchUsers = async () => {
    setLoading(true);
    const { data } = await supabase.from('profiles').select('*').order('created_at', { ascending: false });
    if (data) setUsers(data as Profile[]);
    setLoading(false);
  };

  const openEdit = (u: Profile) => {
    setEditingUser(u);
    setEditFullName(u.full_name || '');
    setEditRole(u.role);
    setEditManagerLevel(u.manager_level || 'Level 3 (Operation)');
  };

  const saveEdit = async () => {
    if (!editingUser) return;
    setSaving(true);

    const updates: any = { full_name: editFullName, role: editRole };
    if (editRole === 'manager') {
      updates.manager_level = editManagerLevel;
    } else {
      updates.manager_level = null;
    }

    const {error} = await supabase.from('profiles').update(updates).eq('id', editingUser.id);
    if (error) console.error("Update error:", error);
    
    await fetchUsers();
    setEditingUser(null);
    setSaving(false);
  };

  const handleCreateUser = async () => {
    setSaving(true);
    setCreateError('');
    try {
      // Use a temporary client so it doesn't log the admin out
      const tempClient = createClient(
        import.meta.env.VITE_SUPABASE_URL,
        import.meta.env.VITE_SUPABASE_ANON_KEY,
        { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } }
      );

      const { data, error } = await tempClient.auth.signUp({
        email: newEmail,
        password: newPassword,
      });

      if (error) throw error;
      if (!data.user) throw new Error("Failed to create user");

      // The trigger creates the profile. Now update it with our main authenticated client.
      const updates: any = { full_name: newFullName, role: newRole };
      if (newRole === 'manager') {
        updates.manager_level = newManagerLevel;
      } else {
        updates.manager_level = null;
      }

      const { error: updateError } = await supabase.from('profiles').update(updates).eq('id', data.user.id);
      
      if (updateError) throw updateError;
      
      await fetchUsers();
      setCreatingUser(false);
      
      // Reset form
      setNewEmail('');
      setNewPassword('');
      setNewFullName('');
      setNewRole('staff');
      setNewManagerLevel('Level 3 (Operation)');
      
    } catch (err: any) {
      setCreateError(err.message || "Failed to create user");
    } finally {
      setSaving(false);
    }
  };

  if (profile?.role !== 'director') {
    return (
      <div className="flex flex-col items-center justify-center p-12 text-center">
        <ShieldCheck className="w-16 h-16 text-red-500 mb-4" />
        <h2 className="text-2xl font-bold text-gray-900">Access Denied</h2>
        <p className="text-gray-500 mt-2">Only System Administrators can access this page.</p>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">User Management</h1>
          <p className="text-gray-500 mt-1">Manage all registered accounts, roles, and access levels.</p>
        </div>
        <div className="flex gap-4">
          <div className="bg-blue-50 text-blue-700 px-4 py-2 rounded-lg text-sm font-medium border border-blue-200 flex items-center gap-2">
            <Users className="w-4 h-4" />
            Total Users: {users.length}
          </div>
          <button 
            onClick={() => setCreatingUser(true)}
            className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700 flex items-center gap-2 transition-colors"
          >
            <UserPlus className="w-4 h-4" />
            Create User
          </button>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">User</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Role</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Manager Level</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Joined</th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {loading ? (
                <tr><td colSpan={5} className="px-6 py-8 text-center text-sm text-gray-500">Loading users...</td></tr>
              ) : users.map((u) => (
                <tr key={u.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center">
                      <div className="flex-shrink-0 h-10 w-10 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center font-bold">
                        {u.full_name?.charAt(0).toUpperCase() || '?'}
                      </div>
                      <div className="ml-4">
                        <div className="text-sm font-medium text-gray-900">{u.full_name || 'No Name'}</div>
                        <div className="text-sm text-gray-500">{u.email}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={\`px-2 inline-flex text-xs leading-5 font-semibold rounded-full capitalize \${
                      u.role === 'director' ? 'bg-purple-100 text-purple-800' :
                      u.role === 'manager' ? 'bg-green-100 text-green-800' :
                      'bg-blue-100 text-blue-800'
                    }\`}>
                      {u.role}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {u.manager_level || '-'}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {format(new Date(u.created_at), 'MMM d, yyyy')}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                    <button onClick={() => openEdit(u)} className="text-blue-600 hover:text-blue-900 bg-blue-50 p-2 rounded-lg transition-colors">
                      <Edit2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit Modal */}
      {editingUser && (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-bold text-gray-900">Edit User</h3>
              <button onClick={() => setEditingUser(null)} className="text-gray-400 hover:text-gray-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                <input type="text" disabled value={editingUser.email} className="w-full px-3 py-2 border border-gray-200 bg-gray-50 text-gray-500 rounded-lg" />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Full Name</label>
                <input 
                  type="text" 
                  value={editFullName}
                  onChange={(e) => setEditFullName(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" 
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Role</label>
                <select 
                  value={editRole}
                  onChange={(e) => setEditRole(e.target.value as Role)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="staff">Staff (Submit Documents)</option>
                  <option value="manager">Manager (Approve Documents)</option>
                  <option value="director">Director (System Administrator)</option>
                </select>
              </div>

              {editRole === 'manager' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Manager Level</label>
                  <select 
                    value={editManagerLevel}
                    onChange={(e) => setEditManagerLevel(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="Level 1 (Top Management)">Level 1 (Top Management)</option>
                    <option value="Level 2 (Middle Management)">Level 2 (Middle Management)</option>
                    <option value="Level 3 (Operation)">Level 3 (Operation)</option>
                  </select>
                </div>
              )}
            </div>
            
            <div className="flex justify-end gap-3 mt-6">
              <button onClick={() => setEditingUser(null)} className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg">Cancel</button>
              <button 
                onClick={saveEdit}
                disabled={saving || !editFullName.trim()}
                className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg disabled:opacity-50 flex items-center"
              >
                {saving ? 'Saving...' : <><Save className="w-4 h-4 mr-2" /> Save Changes</>}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create Modal */}
      {creatingUser && (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-bold text-gray-900">Create New User</h3>
              <button onClick={() => setCreatingUser(false)} className="text-gray-400 hover:text-gray-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            
            {createError && (
              <div className="mb-4 bg-red-50 text-red-700 p-3 rounded-md text-sm border border-red-100">
                {createError}
              </div>
            )}
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Email Address</label>
                <input 
                  type="email" 
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="user@example.com"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" 
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Temporary Password</label>
                <input 
                  type="password" 
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" 
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Full Name</label>
                <input 
                  type="text" 
                  value={newFullName}
                  onChange={(e) => setNewFullName(e.target.value)}
                  placeholder="John Doe"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" 
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Role</label>
                <select 
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as Role)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="staff">Staff (Submit Documents)</option>
                  <option value="manager">Manager (Approve Documents)</option>
                  <option value="director">Director (System Administrator)</option>
                </select>
              </div>

              {newRole === 'manager' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Manager Level</label>
                  <select 
                    value={newManagerLevel}
                    onChange={(e) => setNewManagerLevel(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="Level 1 (Top Management)">Level 1 (Top Management)</option>
                    <option value="Level 2 (Middle Management)">Level 2 (Middle Management)</option>
                    <option value="Level 3 (Operation)">Level 3 (Operation)</option>
                  </select>
                </div>
              )}
            </div>
            
            <div className="flex justify-end gap-3 mt-6">
              <button onClick={() => setCreatingUser(false)} className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg">Cancel</button>
              <button 
                onClick={handleCreateUser}
                disabled={saving || !newEmail || !newPassword || !newFullName}
                className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg disabled:opacity-50 flex items-center"
              >
                {saving ? 'Creating...' : <><UserPlus className="w-4 h-4 mr-2" /> Create User</>}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
`;
fs.writeFileSync('src/pages/UserManagement.tsx', content);
