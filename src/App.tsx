import React from 'react';
import { HashRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import Layout from './components/Layout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import NewDocument from './pages/NewDocument';
import DocumentDetail from './pages/DocumentDetail';
import UserManagement from './pages/UserManagement';

export default function App() {
  return (
    <HashRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/" element={<Layout />}>
            <Route index element={<Dashboard />} />
            <Route path="documents" element={<Dashboard />} />
            <Route path="upload" element={<NewDocument />} />
            <Route path="documents/:id" element={<DocumentDetail />} />
            <Route path="users" element={<UserManagement />} />
          </Route>
        </Routes>
      </AuthProvider>
    </HashRouter>
  );
}
