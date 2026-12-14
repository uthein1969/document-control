export type Role = 'staff' | 'manager' | 'director' | 'admin';
export type DocumentStatus = 'pending' | 'approved' | 'rejected';

export interface Profile {
  id: string;
  email: string;
  role: Role;
  full_name: string;
  manager_level?: string | null;
  needs_password_change?: boolean;
  created_at: string;
}

export interface Document {
  id: string;
  title: string;
  description: string;
  owner_id: string;
  target_level?: string;
  created_at: string;
  updated_at: string;
  owner?: Profile;
  versions?: DocumentVersion[];
  latestVersion?: DocumentVersion | null;
}

export interface DocumentVersion {
  id: string;
  document_id: string;
  version_number: number;
  file_path: string;
  file_name?: string | null;
  file_type: string;
  file_size: number;
  status: DocumentStatus;
  reject_reason?: string | null;
  reviewed_by?: string | null;
  reviewed_at?: string | null;
  created_at: string;
  document?: Document;
  reviewer?: Profile;
}

export interface VersionReview {
  id: string;
  version_id: string;
  manager_id: string;
  status: DocumentStatus;
  comment?: string;
  created_at: string;
  manager?: Profile;
}

export interface Notification {
  id: string;
  user_id: string;
  document_id: string;
  message: string;
  is_read: boolean;
  created_at: string;
}
