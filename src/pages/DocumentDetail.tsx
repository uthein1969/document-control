import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { apiRequest, apiFetchBlob } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
import { Document, DocumentVersion, Profile, VersionReview } from '../types';
import { format } from 'date-fns';
import {
  Check,
  X,
  Download,
  FileText,
  UploadCloud,
  AlertCircle,
  Clock,
  CheckCircle,
  XCircle,
} from 'lucide-react';
import { formatFileSize } from '../lib/utils';

interface DocumentDetailResponse {
  document: Document;
  managers: Profile[];
  versions: DocumentVersion[];
  reviewsByVersion: Record<string, VersionReview[]>;
}

export default function DocumentDetail() {
  const { id } = useParams<{ id: string }>();
  const { profile } = useAuth();
  const [doc, setDoc] = useState<Document | null>(null);
  const [versions, setVersions] = useState<DocumentVersion[]>([]);
  const [selectedVersion, setSelectedVersion] = useState<DocumentVersion | null>(null);
  const [managers, setManagers] = useState<Profile[]>([]);
  const [reviewsByVersion, setReviewsByVersion] = useState<Record<string, VersionReview[]>>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Authenticated file preview blob URL
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  // Approval states
  const [rejectReason, setRejectReason] = useState('');
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState('');

  // New version upload state
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [newFile, setNewFile] = useState<File | null>(null);
  const [uploadError, setUploadError] = useState('');

  const fetchDocument = async () => {
    if (!id) return;
    setLoading(true);
    setLoadError('');
    try {
      const data = await apiRequest<DocumentDetailResponse>(
        `/api/documents/${encodeURIComponent(id)}`
      );
      setDoc(data.document);
      setManagers(data.managers || []);
      setVersions(data.versions || []);
      setReviewsByVersion(data.reviewsByVersion || {});
      if (data.versions && data.versions.length > 0) {
        setSelectedVersion(data.versions[0]);
      } else {
        setSelectedVersion(null);
      }
    } catch (err: any) {
      setLoadError(err.message || 'Document not found.');
      setDoc(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDocument();
  }, [id]);

  // Fetch authenticated file blob whenever selectedVersion changes
  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;

    if (!selectedVersion) {
      setPreviewUrl(null);
      return;
    }

    setPreviewLoading(true);
    apiFetchBlob(`/api/files/${encodeURIComponent(selectedVersion.id)}`)
      .then(({ blob }) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        setPreviewUrl(objectUrl);
      })
      .catch((err) => {
        console.error('Preview fetch error:', err);
        if (active) setPreviewUrl(null);
      })
      .finally(() => {
        if (active) setPreviewLoading(false);
      });

    return () => {
      active = false;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [selectedVersion?.id]);

  const handleDownload = async () => {
    if (!selectedVersion) return;
    try {
      const { blob, fileName } = await apiFetchBlob(
        `/api/files/${encodeURIComponent(selectedVersion.id)}?download=1`
      );
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = fileName || selectedVersion.file_name || `document-v${selectedVersion.version_number}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      setActionError(err.message || 'Download failed.');
    }
  };

  const handleAction = async (status: 'approved' | 'rejected') => {
    if (!selectedVersion || !profile || !doc) return;
    setActionLoading(true);
    setActionError('');

    try {
      await apiRequest(
        `/api/documents/${encodeURIComponent(doc.id)}/versions/${encodeURIComponent(selectedVersion.id)}/review`,
        {
          method: 'POST',
          body: JSON.stringify({
            status,
            comment: status === 'rejected' ? rejectReason : null,
          }),
        }
      );

      setShowRejectModal(false);
      setRejectReason('');
      await fetchDocument();
    } catch (err: any) {
      console.error(err);
      setActionError(err.message || 'Action failed.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleUploadNewVersion = async () => {
    if (!newFile || !profile || !doc) return;
    setActionLoading(true);
    setUploadError('');

    try {
      const formData = new FormData();
      formData.append('file', newFile);

      await apiRequest(`/api/documents/${encodeURIComponent(doc.id)}/versions`, {
        method: 'POST',
        body: formData,
      });

      setShowUploadModal(false);
      setNewFile(null);
      await fetchDocument();
    } catch (err: any) {
      setUploadError(err.message || 'Upload failed');
    } finally {
      setActionLoading(false);
    }
  };

  const renderPreview = (version: DocumentVersion) => {
    const isImage = version.file_type.startsWith('image/');
    const isPDF = version.file_type === 'application/pdf';

    if (previewLoading) {
      return (
        <div className="flex items-center justify-center min-h-[400px] text-gray-500 text-sm">
          Loading document preview...
        </div>
      );
    }

    if (isImage && previewUrl) {
      return (
        <img
          src={previewUrl}
          alt="Document preview"
          className="max-w-full h-auto rounded shadow-sm mx-auto"
        />
      );
    }

    if (isPDF && previewUrl) {
      return (
        <div className="flex flex-col h-full w-full">
          <div className="bg-blue-50 text-blue-800 text-sm p-3 mb-3 rounded-lg border border-blue-200 flex justify-between items-center">
            <span>If the preview does not render inline, you can download the PDF directly.</span>
            <button
              type="button"
              onClick={handleDownload}
              className="bg-blue-600 text-white px-3 py-1.5 rounded-md text-xs font-medium hover:bg-blue-700 transition-colors whitespace-nowrap ml-4"
            >
              Download PDF
            </button>
          </div>
          <iframe
            src={previewUrl}
            className="w-full min-h-[600px] rounded-lg border border-gray-200 bg-white"
            title="Document Preview"
          />
        </div>
      );
    }

    return (
      <div className="flex flex-col items-center justify-center min-h-[360px] text-center p-8 bg-white rounded-lg border border-gray-200">
        <FileText className="w-12 h-12 text-blue-500 mb-3" />
        <p className="text-base font-medium text-gray-900">
          {version.file_name || `Version ${version.version_number}`}
        </p>
        <p className="text-sm text-gray-500 mt-1">
          Inline preview is available for PDF and image files. Download this file to open it locally.
        </p>
        <button
          type="button"
          onClick={handleDownload}
          className="mt-4 inline-flex items-center px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors"
        >
          <Download className="w-4 h-4 mr-2" />
          Download File
        </button>
      </div>
    );
  };

  if (loading) return <div className="text-center p-10">Loading...</div>;
  if (loadError || !doc || !selectedVersion) {
    return <div className="text-center p-10 text-gray-600">{loadError || 'Document not found.'}</div>;
  }

  const isLatestVersion = selectedVersion.id === versions[0].id;
  const reviews = reviewsByVersion[selectedVersion.id] || [];

  const myReview = reviews.find((r) => r.manager_id === profile?.id);
  const targetIds = doc?.target_level
    ? doc.target_level.split(',').map((s) => s.trim()).filter(Boolean)
    : [];
  const canApprove =
    (profile?.role === 'manager' || profile?.role === 'director') &&
    targetIds.includes(profile.id) &&
    myReview?.status !== 'approved' &&
    selectedVersion.status !== 'rejected';

  const canUploadNew =
    profile?.id === doc.owner_id && selectedVersion.status === 'rejected' && isLatestVersion;

  const approverStatuses = managers.map((m) => {
    const review = reviews.find((r) => r.manager_id === m.id);
    return {
      manager: m,
      status: review ? review.status : 'pending',
      comment: review?.comment,
    };
  });

  return (
    <div className="flex flex-col lg:flex-row gap-8">
      {/* Main Content Area */}
      <div className="flex-1 space-y-6">
        {actionError && (
          <div className="p-4 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{actionError}</span>
          </div>
        )}

        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
          <div className="flex justify-between items-start mb-4">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">{doc.title}</h1>
              <p className="text-gray-500 mt-1">{doc.description}</p>
              {managers.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {managers.map((m) => (
                    <span
                      key={m.id}
                      className="inline-block px-2.5 py-1 bg-blue-50 text-blue-700 text-xs font-medium rounded-md border border-blue-200"
                    >
                      {m.full_name} ({m.role === 'director' ? 'Director' : 'Manager'})
                    </span>
                  ))}
                </div>
              )}
            </div>
            <div
              className={`px-3 py-1 rounded-full text-sm font-medium capitalize border ${
                selectedVersion.status === 'approved'
                  ? 'bg-green-50 text-green-700 border-green-200'
                  : selectedVersion.status === 'rejected'
                    ? 'bg-red-50 text-red-700 border-red-200'
                    : 'bg-amber-50 text-amber-700 border-amber-200'
              }`}
            >
              {selectedVersion.status}
            </div>
          </div>

          {selectedVersion.status === 'rejected' && selectedVersion.reject_reason && (
            <div className="mb-6 p-4 bg-red-50 border border-red-100 rounded-lg">
              <h4 className="text-sm font-semibold text-red-800 flex items-center gap-2">
                <AlertCircle className="w-4 h-4" />
                Rejection Reason
              </h4>
              <p className="text-sm text-red-700 mt-1 ml-6">{selectedVersion.reject_reason}</p>
              {selectedVersion.reviewer?.full_name && (
                <p className="text-xs text-red-500 mt-2 ml-6">
                  — Reviewed by {selectedVersion.reviewer.full_name}
                </p>
              )}
            </div>
          )}

          <div className="border-t border-gray-100 pt-6">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-medium text-gray-900">
                Document Preview (v{selectedVersion.version_number})
              </h3>
              <button
                type="button"
                onClick={handleDownload}
                className="flex items-center text-sm font-medium text-blue-600 hover:text-blue-800 bg-blue-50 px-3 py-1.5 rounded-lg transition-colors"
              >
                <Download className="w-4 h-4 mr-2" />
                Download
              </button>
            </div>
            <div className="bg-gray-100 rounded-lg p-2 min-h-[400px]">
              {renderPreview(selectedVersion)}
            </div>
          </div>
        </div>
      </div>

      {/* Sidebar Area */}
      <div className="w-full lg:w-80 space-y-6">
        {(canApprove || canUploadNew) && (
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
            <h3 className="text-sm font-semibold text-gray-800 uppercase tracking-wider mb-4">
              Actions
            </h3>

            {canApprove && (
              <div className="space-y-3">
                <button
                  onClick={() => handleAction('approved')}
                  disabled={actionLoading}
                  className="w-full flex items-center justify-center py-2 px-4 border border-transparent rounded-lg shadow-sm text-sm font-medium text-white bg-green-600 hover:bg-green-700 disabled:opacity-50 transition-colors"
                >
                  <Check className="w-4 h-4 mr-2" /> Approve Document
                </button>
                <button
                  onClick={() => setShowRejectModal(true)}
                  disabled={actionLoading}
                  className="w-full flex items-center justify-center py-2 px-4 border border-red-200 rounded-lg shadow-sm text-sm font-medium text-red-700 bg-red-50 hover:bg-red-100 disabled:opacity-50 transition-colors"
                >
                  <X className="w-4 h-4 mr-2" /> Reject Document
                </button>
              </div>
            )}

            {canUploadNew && (
              <button
                onClick={() => setShowUploadModal(true)}
                className="w-full flex items-center justify-center py-2 px-4 border border-transparent rounded-lg shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 transition-colors"
              >
                <UploadCloud className="w-4 h-4 mr-2" /> Upload New Version
              </button>
            )}
          </div>
        )}

        {/* Info panel */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
          <h3 className="text-sm font-semibold text-gray-800 uppercase tracking-wider mb-4">
            Details
          </h3>
          <dl className="space-y-3 text-sm">
            <div className="grid grid-cols-3 gap-2">
              <dt className="text-gray-500">Owner</dt>
              <dd className="text-gray-900 font-medium col-span-2">{doc.owner?.full_name}</dd>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <dt className="text-gray-500">Size</dt>
              <dd className="text-gray-900 col-span-2">
                {formatFileSize(selectedVersion.file_size)}
              </dd>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <dt className="text-gray-500">Type</dt>
              <dd className="text-gray-900 col-span-2 truncate">
                {selectedVersion.file_type.split('/').pop()?.toUpperCase()}
              </dd>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <dt className="text-gray-500">Uploaded</dt>
              <dd className="text-gray-900 col-span-2">
                {format(new Date(selectedVersion.created_at), 'MMM d, yyyy')}
              </dd>
            </div>
          </dl>
        </div>

        {/* Approvers Status */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
          <h3 className="text-sm font-semibold text-gray-800 uppercase tracking-wider mb-4">
            Approval Status
          </h3>
          <div className="space-y-4">
            {approverStatuses.length === 0 ? (
              <p className="text-xs text-gray-500">No approvers assigned.</p>
            ) : (
              approverStatuses.map((as, idx) => (
                <div key={idx} className="flex flex-col">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-gray-900">
                      {as.manager.full_name}
                    </span>
                    {as.status === 'approved' && (
                      <span className="flex items-center text-xs font-medium text-green-600 bg-green-50 px-2 py-0.5 rounded-full">
                        <CheckCircle className="w-3 h-3 mr-1" /> Approved
                      </span>
                    )}
                    {as.status === 'rejected' && (
                      <span className="flex items-center text-xs font-medium text-red-600 bg-red-50 px-2 py-0.5 rounded-full">
                        <XCircle className="w-3 h-3 mr-1" /> Rejected
                      </span>
                    )}
                    {as.status === 'pending' && (
                      <span className="flex items-center text-xs font-medium text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full">
                        <Clock className="w-3 h-3 mr-1" /> Pending
                      </span>
                    )}
                  </div>
                  {as.comment && (
                    <p className="text-xs text-gray-600 mt-2 pl-3 border-l-2 border-gray-200 bg-gray-50 p-2 rounded-r">
                      "{as.comment}"
                    </p>
                  )}
                </div>
              ))
            )}
          </div>
        </div>

        {/* Version History */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
          <h3 className="text-sm font-semibold text-gray-800 uppercase tracking-wider mb-4">
            Version History
          </h3>
          <div className="space-y-4">
            {versions.map((ver) => (
              <button
                key={ver.id}
                onClick={() => setSelectedVersion(ver)}
                className={`w-full text-left p-3 rounded-lg border transition-all ${
                  selectedVersion.id === ver.id
                    ? 'bg-blue-50 border-blue-200 ring-1 ring-blue-500'
                    : 'bg-white border-gray-100 hover:border-gray-300 hover:bg-gray-50'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-semibold text-gray-900">
                    Version {ver.version_number}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded text-xs font-medium capitalize ${
                      ver.status === 'approved'
                        ? 'bg-green-100 text-green-700'
                        : ver.status === 'rejected'
                          ? 'bg-red-100 text-red-700'
                          : 'bg-amber-100 text-amber-700'
                    }`}
                  >
                    {ver.status}
                  </span>
                </div>
                <div className="text-xs text-gray-500 flex justify-between">
                  <span>{format(new Date(ver.created_at), 'MMM d, HH:mm')}</span>
                  <span>{formatFileSize(ver.file_size)}</span>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Reject Modal */}
      {showRejectModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6">
            <h3 className="text-lg font-bold text-gray-900 mb-2">Reject Document</h3>
            <p className="text-sm text-gray-500 mb-4">
              Please provide a reason for rejecting this document version.
            </p>
            <textarea
              rows={4}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="e.g. Missing signature on page 2..."
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-red-500 mb-4 text-sm"
            />
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setShowRejectModal(false)}
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg"
              >
                Cancel
              </button>
              <button
                onClick={() => handleAction('rejected')}
                disabled={!rejectReason.trim() || actionLoading}
                className="px-4 py-2 text-sm font-medium text-white bg-red-600 hover:bg-red-700 rounded-lg disabled:opacity-50"
              >
                Confirm Rejection
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Upload New Version Modal */}
      {showUploadModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6">
            <h3 className="text-lg font-bold text-gray-900 mb-2">
              Upload Version {versions[0].version_number + 1}
            </h3>
            <p className="text-sm text-gray-500 mb-4">
              Upload a revised version to address the rejection feedback.
            </p>

            {uploadError && <p className="text-xs text-red-600 mb-3">{uploadError}</p>}

            <input
              type="file"
              accept=".pdf,.docx,.xlsx,.jpg,.jpeg"
              onChange={(e) => setNewFile(e.target.files ? e.target.files[0] : null)}
              className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 mb-6"
            />

            <div className="flex justify-end gap-3">
              <button
                onClick={() => setShowUploadModal(false)}
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg"
              >
                Cancel
              </button>
              <button
                onClick={handleUploadNewVersion}
                disabled={!newFile || actionLoading}
                className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg disabled:opacity-50 flex items-center"
              >
                {actionLoading ? 'Uploading...' : 'Upload Version'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
