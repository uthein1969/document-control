import React, { useState, useEffect } from 'react';
import { apiRequest } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import { UploadCloud, File, AlertCircle, Plus, X } from 'lucide-react';

interface ApproverOption {
  id: string;
  full_name: string;
  manager_level: string | null;
  role: string;
}

export default function NewDocument() {
  const { profile } = useAuth();
  const navigate = useNavigate();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [allApprovers, setAllApprovers] = useState<ApproverOption[]>([]);
  const [selectedApprovers, setSelectedApprovers] = useState<string[]>(['', '', '']);

  useEffect(() => {
    fetchManagers();
  }, []);

  const fetchManagers = async () => {
    try {
      const data = await apiRequest<{ approvers: ApproverOption[] }>('/api/approvers');
      setAllApprovers(data.approvers || []);
    } catch (err) {
      console.error('Failed to load approvers:', err);
    }
  };

  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const allowedTypes = [
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'image/jpeg',
    'image/jpg',
  ];

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const selectedFile = e.target.files[0];

      if (!allowedTypes.includes(selectedFile.type)) {
        setError('Invalid file type. Only PDF, DOCX, XLSX, and JPG are allowed.');
        setFile(null);
        return;
      }

      if (selectedFile.size > 10 * 1024 * 1024) {
        setError('File is too large. Maximum size is 10MB.');
        setFile(null);
        return;
      }

      setError('');
      setFile(selectedFile);
    }
  };

  const handleAddApprover = () => {
    setSelectedApprovers([...selectedApprovers, '']);
  };

  const handleRemoveApprover = (index: number) => {
    const newArr = selectedApprovers.filter((_, i) => i !== index);
    setSelectedApprovers(newArr);
  };

  const handleApproverChange = (index: number, value: string) => {
    const newArr = [...selectedApprovers];
    newArr[index] = value;
    setSelectedApprovers(newArr);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file || !profile) return;

    setUploading(true);
    setError('');

    try {
      const uniqueApprovers = Array.from(new Set(selectedApprovers.filter(Boolean)));
      const formData = new FormData();
      formData.append('title', title);
      formData.append('description', description);
      formData.append('approvers', JSON.stringify(uniqueApprovers));
      formData.append('file', file);

      const data = await apiRequest<{ id: string }>('/api/documents', {
        method: 'POST',
        body: formData,
      });

      navigate(`/documents/${data.id}`);
    } catch (err: any) {
      setError(err.message || 'An error occurred while uploading.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto">
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="px-6 py-5 border-b border-gray-200 bg-gray-50">
          <h2 className="text-lg font-semibold text-gray-800">Upload New Document</h2>
          <p className="text-sm text-gray-500 mt-1">Submit a document for manager approval.</p>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {error && (
            <div className="flex items-center gap-2 p-4 text-sm text-red-800 border border-red-200 rounded-lg bg-red-50">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <p>{error}</p>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Document Title</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              placeholder="e.g. Q3 Financial Report"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Description (Optional)</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              placeholder="Briefly describe the contents of this document..."
            />
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between border-b pb-2">
              <h3 className="text-sm font-medium text-gray-900">Target Management Approvers</h3>
              <button
                type="button"
                onClick={handleAddApprover}
                className="flex items-center text-xs font-medium text-blue-600 hover:text-blue-700 bg-blue-50 hover:bg-blue-100 px-2 py-1 rounded transition-colors"
              >
                <Plus className="w-3 h-3 mr-1" /> Add Approver
              </button>
            </div>

            {selectedApprovers.map((approverId, index) => (
              <div key={index} className="flex items-end gap-2">
                <div className="flex-1">
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Approver {index + 1}
                  </label>
                  <select
                    value={approverId}
                    onChange={(e) => handleApproverChange(index, e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  >
                    <option value="">-- None --</option>
                    {allApprovers.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.full_name || m.id} {m.role === 'director' ? '(Director)' : '(Manager)'}
                      </option>
                    ))}
                  </select>
                </div>
                {selectedApprovers.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleRemoveApprover(index)}
                    className="mb-1 p-2 text-red-500 hover:bg-red-50 rounded-lg border border-transparent hover:border-red-200 transition-colors"
                    title="Remove Approver"
                  >
                    <X className="w-5 h-5" />
                  </button>
                )}
              </div>
            ))}

            <p className="text-xs text-gray-500 mt-1">
              Select the approvers required to review this document.
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">File</label>
            <div className="mt-1 flex justify-center px-6 pt-5 pb-6 border-2 border-gray-300 border-dashed rounded-lg hover:bg-gray-50 transition-colors">
              <div className="space-y-1 text-center">
                <UploadCloud className="mx-auto h-12 w-12 text-gray-400" />
                <div className="flex text-sm text-gray-600 justify-center">
                  <label
                    htmlFor="file-upload"
                    className="relative cursor-pointer bg-white rounded-md font-medium text-blue-600 hover:text-blue-500 focus-within:outline-none focus-within:ring-2 focus-within:ring-offset-2 focus-within:ring-blue-500"
                  >
                    <span>Upload a file</span>
                    <input
                      id="file-upload"
                      name="file-upload"
                      type="file"
                      className="sr-only"
                      onChange={handleFileChange}
                      accept=".pdf,.docx,.xlsx,.jpg,.jpeg"
                    />
                  </label>
                  <p className="pl-1">or drag and drop</p>
                </div>
                <p className="text-xs text-gray-500">PDF, DOCX, XLSX, JPG up to 10MB</p>
              </div>
            </div>

            {file && (
              <div className="mt-4 flex items-center p-3 bg-blue-50 border border-blue-100 rounded-lg">
                <File className="w-5 h-5 text-blue-500 mr-2" />
                <span className="text-sm font-medium text-blue-900 truncate">{file.name}</span>
                <span className="ml-auto text-xs text-blue-500">
                  {(file.size / 1024 / 1024).toFixed(2)} MB
                </span>
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-gray-100 flex justify-end">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 mr-3"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={uploading || !file || !title}
              className="px-6 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 flex items-center"
            >
              {uploading ? (
                <>
                  <svg
                    className="animate-spin -ml-1 mr-2 h-4 w-4 text-white"
                    fill="none"
                    viewBox="0 0 24 24"
                  >
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                    ></circle>
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                    ></path>
                  </svg>
                  Uploading...
                </>
              ) : (
                'Submit Document'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
