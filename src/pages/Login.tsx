import React, { useEffect, useState } from 'react';
import { apiRequest } from '../lib/api';
import { ShieldCheck } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { Navigate } from 'react-router-dom';

type AuthMode = 'login' | 'register' | 'bootstrap';

export default function Login() {
  const [mode, setMode] = useState<AuthMode>('login');
  const [needsAdminSetup, setNeedsAdminSetup] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState<'staff' | 'manager' | 'director'>('staff');
  const [managerLevel, setManagerLevel] = useState('Level 3 (Operation)');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const { profile, loading: authLoading, signIn, register, bootstrapAdmin } = useAuth();

  useEffect(() => {
    let active = true;
    apiRequest<{ needsAdminSetup: boolean }>('/api/auth/setup-status')
      .then((data) => {
        if (!active) return;
        setNeedsAdminSetup(Boolean(data.needsAdminSetup));
        if (data.needsAdminSetup) {
          setMode('bootstrap');
        }
      })
      .catch(() => {
        // Ignore status lookup failure; login form still works
      });
    return () => {
      active = false;
    };
  }, []);

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (profile) {
    return <Navigate to="/" replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      if (mode === 'bootstrap') {
        await bootstrapAdmin({
          email,
          password,
          full_name: fullName,
        });
      } else if (mode === 'login') {
        await signIn(email, password);
      } else {
        await register({
          email,
          password,
          full_name: fullName,
          role,
          manager_level: role === 'manager' ? managerLevel : undefined,
        });
      }
    } catch (err: any) {
      setError(err.message || 'An error occurred during authentication.');
    } finally {
      setLoading(false);
    }
  };

  const heading =
    mode === 'bootstrap'
      ? 'Set up System Administrator'
      : mode === 'login'
        ? 'Sign in to your account'
        : 'Create a new account';

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="flex justify-center">
          <ShieldCheck className="w-12 h-12 text-blue-600" />
        </div>
        <h2 className="mt-6 text-center text-3xl font-extrabold text-gray-900">
          {heading}
        </h2>
        <p className="mt-2 text-center text-sm text-gray-600">
          Document Control System
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-4 shadow sm:rounded-lg sm:px-10 border border-gray-100">
          {mode === 'bootstrap' && (
            <div className="mb-6 bg-blue-50 text-blue-800 p-3.5 rounded-md text-sm border border-blue-100">
              No System Administrator exists yet. Create the first administrator account below to unlock User Management.
            </div>
          )}

          <form className="space-y-6" onSubmit={handleSubmit}>
            {error && (
              <div className="bg-red-50 text-red-700 p-3 rounded-md text-sm border border-red-100">
                {error}
              </div>
            )}

            {(mode === 'register' || mode === 'bootstrap') && (
              <div>
                <label className="block text-sm font-medium text-gray-700">Full Name</label>
                <div className="mt-1">
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="appearance-none block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                  />
                </div>
              </div>
            )}

            {mode === 'register' && (
              <>
                <div>
                  <label className="block text-sm font-medium text-gray-700">Role</label>
                  <div className="mt-1">
                    <select
                      value={role}
                      onChange={(e) => setRole(e.target.value as 'staff' | 'manager' | 'director')}
                      className="block w-full pl-3 pr-10 py-2 text-base border border-gray-300 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm rounded-md"
                    >
                      <option value="staff">Staff (Submit Documents)</option>
                      <option value="manager">Manager (Approve Documents)</option>
                      <option value="director">Director</option>
                    </select>
                  </div>
                </div>
                {role === 'manager' && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Manager Level</label>
                    <div className="mt-1">
                      <select
                        value={managerLevel}
                        onChange={(e) => setManagerLevel(e.target.value)}
                        className="block w-full pl-3 pr-10 py-2 text-base border border-gray-300 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm rounded-md"
                      >
                        <option value="Level 1 (Top Management)">Level 1 (Top Management)</option>
                        <option value="Level 2 (Middle Management)">Level 2 (Middle Management)</option>
                        <option value="Level 3 (Operation)">Level 3 (Operation)</option>
                      </select>
                    </div>
                  </div>
                )}
              </>
            )}

            <div>
              <label className="block text-sm font-medium text-gray-700">Email address</label>
              <div className="mt-1">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="appearance-none block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700">Password</label>
              <div className="mt-1">
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="appearance-none block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                />
              </div>
            </div>

            <div>
              <button
                type="submit"
                disabled={loading}
                className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50"
              >
                {loading
                  ? 'Processing...'
                  : mode === 'bootstrap'
                    ? 'Create Administrator Account'
                    : mode === 'login'
                      ? 'Sign In'
                      : 'Sign Up'}
              </button>
            </div>
          </form>

          <div className="mt-6">
            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-gray-300" />
              </div>
              <div className="relative flex justify-center text-sm">
                <span className="px-2 bg-white text-gray-500">Or</span>
              </div>
            </div>

            <div className="mt-6 space-y-2">
              {mode !== 'login' && (
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setMode('login');
                  }}
                  className="w-full flex justify-center py-2 px-4 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
                >
                  Sign in to existing account
                </button>
              )}
              {mode !== 'register' && (
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setMode('register');
                  }}
                  className="w-full flex justify-center py-2 px-4 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
                >
                  Create a new account
                </button>
              )}
              {needsAdminSetup && mode !== 'bootstrap' && (
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setMode('bootstrap');
                  }}
                  className="w-full flex justify-center py-2 px-4 border border-blue-200 rounded-md shadow-sm text-sm font-medium text-blue-700 bg-blue-50 hover:bg-blue-100"
                >
                  First-run System Administrator Setup
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
