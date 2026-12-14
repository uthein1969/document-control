import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import crypto from 'crypto';
import path from 'path';
import multer from 'multer';
import { createServer as createViteServer } from 'vite';
import { db, initDb, isRemoteTurso } from './server/db.ts';
import { hashPassword, verifyPassword, createSessionToken, verifySessionToken } from './server/auth.ts';

type Role = 'staff' | 'manager' | 'director' | 'admin';

interface SafeProfile {
  id: string;
  email: string;
  role: Role;
  full_name: string;
  manager_level: string | null;
  needs_password_change: boolean;
  created_at: string;
}

interface AuthenticatedRequest extends Request {
  currentUser?: SafeProfile;
}

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'image/jpeg',
  'image/jpg',
]);

const ALLOWED_EXTENSIONS = new Set(['.pdf', '.docx', '.xlsx', '.jpg', '.jpeg']);
const VALID_ROLES = new Set<Role>(['staff', 'manager', 'director', 'admin']);
const PUBLIC_ROLES = new Set<Role>(['staff', 'manager', 'director']);
const VALID_MANAGER_LEVELS = new Set([
  'Level 1 (Top Management)',
  'Level 2 (Middle Management)',
  'Level 3 (Operation)',
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
  },
});

function rowToProfile(row: Record<string, unknown>): SafeProfile {
  return {
    id: String(row.id),
    email: String(row.email),
    role: String(row.role) as Role,
    full_name: String(row.full_name || ''),
    manager_level: row.manager_level ? String(row.manager_level) : null,
    needs_password_change: Number(row.needs_password_change) === 1,
    created_at: String(row.created_at),
  };
}

function parseTargetIds(targetLevel: unknown): string[] {
  if (typeof targetLevel !== 'string' || !targetLevel.trim()) return [];
  return Array.from(
    new Set(
      targetLevel
        .split(',')
        .map((id) => id.trim())
        .filter(Boolean)
    )
  );
}

function sanitizeFileName(rawName: string): string {
  const base = path.basename(rawName || 'document');
  return base.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 150) || 'document';
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function validateUploadedFile(file: Express.Multer.File | undefined): string | null {
  if (!file) return 'Please select a file to upload.';
  const ext = path.extname(file.originalname || '').toLowerCase();
  if (!ALLOWED_MIME_TYPES.has(file.mimetype) || !ALLOWED_EXTENSIONS.has(ext)) {
    return 'Invalid file type. Only PDF, DOCX, XLSX, and JPG are allowed.';
  }
  if (file.size > 10 * 1024 * 1024) {
    return 'File is too large. Maximum size is 10MB.';
  }
  return null;
}

function canUserAccessDocument(user: SafeProfile, ownerId: string, targetLevel: string | null): boolean {
  if (user.role === 'admin') return true;
  if (ownerId === user.id) return true;
  if (user.role === 'manager' || user.role === 'director') {
    const targetIds = parseTargetIds(targetLevel);
    return targetIds.includes(user.id);
  }
  return false;
}

async function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

  if (!token) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const payload = verifySessionToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
    return;
  }

  try {
    const result = await db.execute({
      sql: 'SELECT id, email, role, full_name, manager_level, needs_password_change, created_at FROM profiles WHERE id = ?',
      args: [payload.sub],
    });
    if (result.rows.length === 0) {
      res.status(401).json({ error: 'Account not found.' });
      return;
    }
    req.currentUser = rowToProfile(result.rows[0] as Record<string, unknown>);
    next();
  } catch (err) {
    console.error('Auth lookup error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  }
}

function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  if (!req.currentUser || req.currentUser.role !== 'admin') {
    res.status(403).json({ error: 'Only System Administrators can perform this action.' });
    return;
  }
  next();
}

async function startServer() {
  await initDb();

  const app = express();
  app.use(express.json({ limit: '2mb' }));

  // ============================================
  // AUTH ROUTES
  // ============================================

  app.get('/api/auth/setup-status', async (_req: Request, res: Response) => {
    try {
      const result = await db.execute({
        sql: "SELECT COUNT(*) AS admin_count FROM profiles WHERE role = 'admin'",
        args: [],
      });
      const adminCount = Number((result.rows[0] as Record<string, unknown>)?.admin_count || 0);
      res.json({
        needsAdminSetup: adminCount === 0,
        dbMode: isRemoteTurso ? 'turso' : 'local',
      });
    } catch (err) {
      console.error('Setup status error:', err);
      res.status(500).json({ error: 'Failed to check setup status.' });
    }
  });

  app.post('/api/auth/bootstrap-admin', async (req: Request, res: Response) => {
    try {
      const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      const fullName = typeof req.body?.full_name === 'string' ? req.body.full_name.trim() : '';

      if (!isValidEmail(email)) {
        res.status(400).json({ error: 'Please enter a valid email address.' });
        return;
      }
      if (!fullName || fullName.length > 120) {
        res.status(400).json({ error: 'Full name is required.' });
        return;
      }
      if (password.length < 6) {
        res.status(400).json({ error: 'Password must be at least 6 characters long.' });
        return;
      }

      const id = crypto.randomUUID();
      const passwordHash = await hashPassword(password);
      const createdAt = new Date().toISOString();

      const tx = await db.transaction('write');
      try {
        const existingAdmins = await tx.execute({
          sql: "SELECT COUNT(*) AS admin_count FROM profiles WHERE role = 'admin'",
          args: [],
        });
        const adminCount = Number((existingAdmins.rows[0] as Record<string, unknown>)?.admin_count || 0);
        if (adminCount > 0) {
          await tx.rollback();
          res.status(403).json({ error: 'System Administrator account has already been configured.' });
          return;
        }

        const emailCheck = await tx.execute({
          sql: 'SELECT id FROM profiles WHERE email = ?',
          args: [email],
        });
        if (emailCheck.rows.length > 0) {
          await tx.rollback();
          res.status(409).json({ error: 'An account with this email already exists.' });
          return;
        }

        await tx.execute({
          sql: `INSERT INTO profiles (id, email, password_hash, role, full_name, manager_level, needs_password_change, created_at)
                VALUES (?, ?, ?, 'admin', ?, NULL, 0, ?)`,
          args: [id, email, passwordHash, fullName, createdAt],
        });
        await tx.commit();
      } catch (txErr) {
        await tx.rollback().catch(() => {});
        throw txErr;
      }

      const profile: SafeProfile = {
        id,
        email,
        role: 'admin',
        full_name: fullName,
        manager_level: null,
        needs_password_change: false,
        created_at: createdAt,
      };
      const token = createSessionToken(profile);
      res.status(201).json({ token, profile });
    } catch (err: unknown) {
      console.error('Bootstrap admin error:', err);
      res.status(500).json({ error: 'Failed to create System Administrator account.' });
    }
  });

  app.post('/api/auth/register', async (req: Request, res: Response) => {
    try {
      const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      const fullName = typeof req.body?.full_name === 'string' ? req.body.full_name.trim() : '';
      const role = typeof req.body?.role === 'string' ? (req.body.role as Role) : 'staff';
      const rawManagerLevel = typeof req.body?.manager_level === 'string' ? req.body.manager_level : null;

      if (!isValidEmail(email)) {
        res.status(400).json({ error: 'Please enter a valid email address.' });
        return;
      }
      if (!fullName || fullName.length > 120) {
        res.status(400).json({ error: 'Full name is required.' });
        return;
      }
      if (password.length < 6) {
        res.status(400).json({ error: 'Password must be at least 6 characters long.' });
        return;
      }
      if (!PUBLIC_ROLES.has(role)) {
        res.status(400).json({ error: 'Invalid role selected for registration.' });
        return;
      }

      const managerLevel =
        role === 'manager' && rawManagerLevel && VALID_MANAGER_LEVELS.has(rawManagerLevel)
          ? rawManagerLevel
          : role === 'manager'
            ? 'Level 3 (Operation)'
            : null;

      const existing = await db.execute({
        sql: 'SELECT id FROM profiles WHERE email = ?',
        args: [email],
      });
      if (existing.rows.length > 0) {
        res.status(409).json({ error: 'An account with this email already exists.' });
        return;
      }

      const id = crypto.randomUUID();
      const passwordHash = await hashPassword(password);
      const createdAt = new Date().toISOString();

      await db.execute({
        sql: `INSERT INTO profiles (id, email, password_hash, role, full_name, manager_level, needs_password_change, created_at)
              VALUES (?, ?, ?, ?, ?, ?, 0, ?)`,
        args: [id, email, passwordHash, role, fullName, managerLevel, createdAt],
      });

      const profile: SafeProfile = {
        id,
        email,
        role,
        full_name: fullName,
        manager_level: managerLevel,
        needs_password_change: false,
        created_at: createdAt,
      };
      const token = createSessionToken(profile);
      res.status(201).json({ token, profile });
    } catch (err) {
      console.error('Register error:', err);
      res.status(500).json({ error: 'Registration failed.' });
    }
  });

  app.post('/api/auth/login', async (req: Request, res: Response) => {
    try {
      const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
      const password = typeof req.body?.password === 'string' ? req.body.password : '';

      if (!email || !password) {
        res.status(400).json({ error: 'Email and password are required.' });
        return;
      }

      const result = await db.execute({
        sql: 'SELECT id, email, password_hash, role, full_name, manager_level, needs_password_change, created_at FROM profiles WHERE email = ?',
        args: [email],
      });

      if (result.rows.length === 0) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }

      const row = result.rows[0] as Record<string, unknown>;
      const valid = await verifyPassword(password, String(row.password_hash || ''));
      if (!valid) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }

      const profile = rowToProfile(row);
      const token = createSessionToken(profile);
      res.json({ token, profile });
    } catch (err) {
      console.error('Login error:', err);
      res.status(500).json({ error: 'Sign in failed.' });
    }
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    res.json({ profile: req.currentUser });
  });

  app.post('/api/auth/change-password', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.currentUser!;
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      if (password.length < 6) {
        res.status(400).json({ error: 'Password must be at least 6 characters long.' });
        return;
      }

      const passwordHash = await hashPassword(password);
      await db.execute({
        sql: 'UPDATE profiles SET password_hash = ?, needs_password_change = 0 WHERE id = ?',
        args: [passwordHash, user.id],
      });

      res.json({ success: true });
    } catch (err) {
      console.error('Change password error:', err);
      res.status(500).json({ error: 'Failed to update password.' });
    }
  });

  // ============================================
  // APPROVERS & USER MANAGEMENT ROUTES
  // ============================================

  app.get('/api/approvers', requireAuth, async (_req: AuthenticatedRequest, res: Response) => {
    try {
      const result = await db.execute({
        sql: "SELECT id, full_name, manager_level, role FROM profiles WHERE role IN ('manager', 'director') ORDER BY full_name ASC",
        args: [],
      });
      res.json({
        approvers: result.rows.map((r) => {
          const row = r as Record<string, unknown>;
          return {
            id: String(row.id),
            full_name: String(row.full_name || ''),
            manager_level: row.manager_level ? String(row.manager_level) : null,
            role: String(row.role),
          };
        }),
      });
    } catch (err) {
      console.error('Approvers error:', err);
      res.status(500).json({ error: 'Failed to load approvers.' });
    }
  });

  app.get('/api/users', requireAuth, requireAdmin, async (_req: AuthenticatedRequest, res: Response) => {
    try {
      const result = await db.execute({
        sql: 'SELECT id, email, role, full_name, manager_level, needs_password_change, created_at FROM profiles ORDER BY created_at DESC',
        args: [],
      });
      res.json({
        users: result.rows.map((r) => rowToProfile(r as Record<string, unknown>)),
      });
    } catch (err) {
      console.error('Fetch users error:', err);
      res.status(500).json({ error: 'Failed to load users.' });
    }
  });

  app.post('/api/users', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      const fullName = typeof req.body?.full_name === 'string' ? req.body.full_name.trim() : '';
      const role = typeof req.body?.role === 'string' ? (req.body.role as Role) : 'staff';
      const rawManagerLevel = typeof req.body?.manager_level === 'string' ? req.body.manager_level : null;

      if (!isValidEmail(email)) {
        res.status(400).json({ error: 'Please enter a valid email address.' });
        return;
      }
      if (!fullName || fullName.length > 120) {
        res.status(400).json({ error: 'Full name is required.' });
        return;
      }
      if (password.length < 6) {
        res.status(400).json({ error: 'Temporary password must be at least 6 characters long.' });
        return;
      }
      if (!VALID_ROLES.has(role)) {
        res.status(400).json({ error: 'Invalid role selected.' });
        return;
      }

      const managerLevel =
        (role === 'manager' || role === 'director') && rawManagerLevel && VALID_MANAGER_LEVELS.has(rawManagerLevel)
          ? rawManagerLevel
          : role === 'manager' || role === 'director'
            ? 'Level 3 (Operation)'
            : null;

      const existing = await db.execute({
        sql: 'SELECT id FROM profiles WHERE email = ?',
        args: [email],
      });
      if (existing.rows.length > 0) {
        res.status(409).json({ error: 'A user with this email already exists.' });
        return;
      }

      const id = crypto.randomUUID();
      const passwordHash = await hashPassword(password);
      const createdAt = new Date().toISOString();

      await db.execute({
        sql: `INSERT INTO profiles (id, email, password_hash, role, full_name, manager_level, needs_password_change, created_at)
              VALUES (?, ?, ?, ?, ?, ?, 1, ?)`,
        args: [id, email, passwordHash, role, fullName, managerLevel, createdAt],
      });

      res.status(201).json({
        user: {
          id,
          email,
          role,
          full_name: fullName,
          manager_level: managerLevel,
          needs_password_change: true,
          created_at: createdAt,
        },
      });
    } catch (err) {
      console.error('Create user error:', err);
      res.status(500).json({ error: 'Failed to create user.' });
    }
  });

  app.patch('/api/users/:id', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const targetId = String(req.params.id || '');
      const fullName = typeof req.body?.full_name === 'string' ? req.body.full_name.trim() : '';
      const role = typeof req.body?.role === 'string' ? (req.body.role as Role) : null;
      const rawManagerLevel = typeof req.body?.manager_level === 'string' ? req.body.manager_level : null;

      if (!fullName || fullName.length > 120) {
        res.status(400).json({ error: 'Full name is required.' });
        return;
      }
      if (!role || !VALID_ROLES.has(role)) {
        res.status(400).json({ error: 'Invalid role selected.' });
        return;
      }

      const existing = await db.execute({
        sql: 'SELECT id, role FROM profiles WHERE id = ?',
        args: [targetId],
      });
      if (existing.rows.length === 0) {
        res.status(404).json({ error: 'User not found.' });
        return;
      }

      const previousRole = String((existing.rows[0] as Record<string, unknown>).role);
      if (previousRole === 'admin' && role !== 'admin') {
        const adminCountRes = await db.execute({
          sql: "SELECT COUNT(*) AS count FROM profiles WHERE role = 'admin'",
          args: [],
        });
        const adminCount = Number((adminCountRes.rows[0] as Record<string, unknown>)?.count || 0);
        if (adminCount <= 1) {
          res.status(400).json({ error: 'Cannot remove the last System Administrator role.' });
          return;
        }
      }

      const managerLevel =
        (role === 'manager' || role === 'director') && rawManagerLevel && VALID_MANAGER_LEVELS.has(rawManagerLevel)
          ? rawManagerLevel
          : role === 'manager' || role === 'director'
            ? 'Level 3 (Operation)'
            : null;

      await db.execute({
        sql: 'UPDATE profiles SET full_name = ?, role = ?, manager_level = ? WHERE id = ?',
        args: [fullName, role, managerLevel, targetId],
      });

      const updated = await db.execute({
        sql: 'SELECT id, email, role, full_name, manager_level, needs_password_change, created_at FROM profiles WHERE id = ?',
        args: [targetId],
      });

      res.json({ user: rowToProfile(updated.rows[0] as Record<string, unknown>) });
    } catch (err) {
      console.error('Update user error:', err);
      res.status(500).json({ error: 'Failed to update user.' });
    }
  });

  app.post('/api/users/:id/reset-password', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const targetId = String(req.params.id || '');
      const tempPassword = typeof req.body?.password === 'string' ? req.body.password : '';

      if (tempPassword.length < 6) {
        res.status(400).json({ error: 'Temporary password must be at least 6 characters long.' });
        return;
      }

      const existing = await db.execute({
        sql: 'SELECT id FROM profiles WHERE id = ?',
        args: [targetId],
      });
      if (existing.rows.length === 0) {
        res.status(404).json({ error: 'User not found.' });
        return;
      }

      const passwordHash = await hashPassword(tempPassword);
      await db.execute({
        sql: 'UPDATE profiles SET password_hash = ?, needs_password_change = 1 WHERE id = ?',
        args: [passwordHash, targetId],
      });

      res.json({ success: true });
    } catch (err) {
      console.error('Reset password error:', err);
      res.status(500).json({ error: 'Failed to reset user password.' });
    }
  });

  // ============================================
  // DOCUMENTS ROUTES
  // ============================================

  app.get('/api/documents', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.currentUser!;

      let docsResult;
      if (user.role === 'staff') {
        docsResult = await db.execute({
          sql: `SELECT d.*, p.full_name AS owner_full_name, p.email AS owner_email
                FROM documents d
                LEFT JOIN profiles p ON p.id = d.owner_id
                WHERE d.owner_id = ?
                ORDER BY d.created_at DESC`,
          args: [user.id],
        });
      } else {
        docsResult = await db.execute({
          sql: `SELECT d.*, p.full_name AS owner_full_name, p.email AS owner_email
                FROM documents d
                LEFT JOIN profiles p ON p.id = d.owner_id
                ORDER BY d.created_at DESC`,
          args: [],
        });
      }

      let docs = docsResult.rows.map((r) => r as Record<string, unknown>);
      if (user.role === 'manager' || user.role === 'director') {
        docs = docs.filter((doc) =>
          canUserAccessDocument(
            user,
            String(doc.owner_id),
            doc.target_level ? String(doc.target_level) : null
          )
        );
      }

      const docIds = docs.map((d) => String(d.id));
      const versionsByDoc = new Map<string, Record<string, unknown>[]>();

      if (docIds.length > 0) {
        const placeholders = docIds.map(() => '?').join(', ');
        const versionsRes = await db.execute({
          sql: `SELECT id, document_id, version_number, status, created_at
                FROM document_versions
                WHERE document_id IN (${placeholders})
                ORDER BY version_number DESC`,
          args: docIds,
        });

        for (const vRow of versionsRes.rows) {
          const v = vRow as Record<string, unknown>;
          const dId = String(v.document_id);
          const list = versionsByDoc.get(dId) || [];
          list.push({
            id: String(v.id),
            document_id: dId,
            version_number: Number(v.version_number),
            status: String(v.status),
            created_at: String(v.created_at),
          });
          versionsByDoc.set(dId, list);
        }
      }

      const formatted = docs.map((d) => {
        const id = String(d.id);
        const versions = versionsByDoc.get(id) || [];
        return {
          id,
          title: String(d.title),
          description: d.description ? String(d.description) : '',
          owner_id: String(d.owner_id),
          target_level: d.target_level ? String(d.target_level) : '',
          created_at: String(d.created_at),
          updated_at: String(d.updated_at),
          owner: {
            full_name: d.owner_full_name ? String(d.owner_full_name) : 'Unknown',
            email: d.owner_email ? String(d.owner_email) : '',
          },
          versions,
          latestVersion: versions[0] || null,
        };
      });

      res.json({ documents: formatted });
    } catch (err) {
      console.error('List documents error:', err);
      res.status(500).json({ error: 'Failed to load documents.' });
    }
  });

  app.post(
    '/api/documents',
    requireAuth,
    upload.single('file'),
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const user = req.currentUser!;
        const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
        const description = typeof req.body?.description === 'string' ? req.body.description.trim() : '';
        const rawApprovers = typeof req.body?.approvers === 'string' ? req.body.approvers : '[]';

        if (!title || title.length > 255) {
          res.status(400).json({ error: 'Document title is required.' });
          return;
        }

        const fileValidationError = validateUploadedFile(req.file);
        if (fileValidationError) {
          res.status(400).json({ error: fileValidationError });
          return;
        }

        let parsedApproverIds: string[] = [];
        try {
          const arr = JSON.parse(rawApprovers);
          if (Array.isArray(arr)) {
            parsedApproverIds = Array.from(
              new Set(arr.filter((v): v is string => typeof v === 'string' && v.trim().length > 0))
            );
          }
        } catch {
          res.status(400).json({ error: 'Invalid approver selection.' });
          return;
        }

        // Verify selected approvers actually exist as manager/director
        let validApproverIds: string[] = [];
        if (parsedApproverIds.length > 0) {
          const placeholders = parsedApproverIds.map(() => '?').join(', ');
          const approverCheck = await db.execute({
            sql: `SELECT id FROM profiles WHERE role IN ('manager', 'director') AND id IN (${placeholders})`,
            args: parsedApproverIds,
          });
          validApproverIds = approverCheck.rows.map((r) => String((r as Record<string, unknown>).id));
        }

        const file = req.file!;
        const safeName = sanitizeFileName(file.originalname);
        const docId = crypto.randomUUID();
        const versionId = crypto.randomUUID();
        const now = new Date().toISOString();
        const filePath = `${user.id}/${versionId}_${safeName}`;

        await db.execute({
          sql: `INSERT INTO documents (id, title, description, owner_id, target_level, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?)`,
          args: [docId, title, description, user.id, validApproverIds.join(','), now, now],
        });

        await db.execute({
          sql: `INSERT INTO document_versions (id, document_id, version_number, file_path, file_name, file_type, file_size, status, created_at)
                VALUES (?, ?, 1, ?, ?, ?, ?, 'pending', ?)`,
          args: [versionId, docId, filePath, safeName, file.mimetype, file.size, now],
        });

        await db.execute({
          sql: `INSERT INTO document_files (version_id, file_name, mime_type, data, created_at)
                VALUES (?, ?, ?, ?, ?)`,
          args: [versionId, safeName, file.mimetype, new Uint8Array(file.buffer), now],
        });

        for (const approverId of validApproverIds) {
          await db.execute({
            sql: `INSERT INTO notifications (id, user_id, document_id, message, is_read, created_at)
                  VALUES (?, ?, ?, ?, 0, ?)`,
            args: [
              crypto.randomUUID(),
              approverId,
              docId,
              `${user.full_name} submitted a new document: "${title}" for your review`,
              now,
            ],
          });
        }

        res.status(201).json({ id: docId });
      } catch (err) {
        console.error('Create document error:', err);
        res.status(500).json({ error: 'An error occurred while uploading.' });
      }
    }
  );

  app.get('/api/documents/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.currentUser!;
      const docId = String(req.params.id || '');

      const docRes = await db.execute({
        sql: `SELECT d.*, p.full_name AS owner_full_name, p.email AS owner_email
              FROM documents d
              LEFT JOIN profiles p ON p.id = d.owner_id
              WHERE d.id = ?`,
        args: [docId],
      });

      if (docRes.rows.length === 0) {
        res.status(404).json({ error: 'Document not found.' });
        return;
      }

      const dRow = docRes.rows[0] as Record<string, unknown>;
      const targetLevel = dRow.target_level ? String(dRow.target_level) : '';
      const ownerId = String(dRow.owner_id);

      if (!canUserAccessDocument(user, ownerId, targetLevel)) {
        res.status(403).json({ error: 'You do not have permission to view this document.' });
        return;
      }

      const targetIds = parseTargetIds(targetLevel);
      let managers: SafeProfile[] = [];
      if (targetIds.length > 0) {
        const placeholders = targetIds.map(() => '?').join(', ');
        const mRes = await db.execute({
          sql: `SELECT id, email, role, full_name, manager_level, needs_password_change, created_at
                FROM profiles WHERE id IN (${placeholders})`,
          args: targetIds,
        });
        managers = mRes.rows.map((r) => rowToProfile(r as Record<string, unknown>));
      }

      const versionsRes = await db.execute({
        sql: `SELECT v.*, r.full_name AS reviewer_full_name
              FROM document_versions v
              LEFT JOIN profiles r ON r.id = v.reviewed_by
              WHERE v.document_id = ?
              ORDER BY v.version_number DESC`,
        args: [docId],
      });

      const versions = versionsRes.rows.map((vRow) => {
        const v = vRow as Record<string, unknown>;
        return {
          id: String(v.id),
          document_id: String(v.document_id),
          version_number: Number(v.version_number),
          file_path: String(v.file_path),
          file_name: v.file_name ? String(v.file_name) : null,
          file_type: String(v.file_type),
          file_size: Number(v.file_size),
          status: String(v.status),
          reject_reason: v.reject_reason ? String(v.reject_reason) : null,
          reviewed_by: v.reviewed_by ? String(v.reviewed_by) : null,
          reviewed_at: v.reviewed_at ? String(v.reviewed_at) : null,
          created_at: String(v.created_at),
          reviewer: v.reviewer_full_name ? { full_name: String(v.reviewer_full_name) } : undefined,
        };
      });

      const versionIds = versions.map((v) => v.id);
      const reviewsByVersion: Record<string, unknown[]> = {};
      if (versionIds.length > 0) {
        const placeholders = versionIds.map(() => '?').join(', ');
        const revRes = await db.execute({
          sql: `SELECT vr.*, m.full_name AS manager_full_name
                FROM version_reviews vr
                LEFT JOIN profiles m ON m.id = vr.manager_id
                WHERE vr.version_id IN (${placeholders})`,
          args: versionIds,
        });

        for (const rRow of revRes.rows) {
          const r = rRow as Record<string, unknown>;
          const vId = String(r.version_id);
          if (!reviewsByVersion[vId]) reviewsByVersion[vId] = [];
          reviewsByVersion[vId].push({
            id: String(r.id),
            version_id: vId,
            manager_id: String(r.manager_id),
            status: String(r.status),
            comment: r.comment ? String(r.comment) : null,
            created_at: String(r.created_at),
            manager: r.manager_full_name ? { full_name: String(r.manager_full_name) } : undefined,
          });
        }
      }

      res.json({
        document: {
          id: String(dRow.id),
          title: String(dRow.title),
          description: dRow.description ? String(dRow.description) : '',
          owner_id: ownerId,
          target_level: targetLevel,
          created_at: String(dRow.created_at),
          updated_at: String(dRow.updated_at),
          owner: {
            full_name: dRow.owner_full_name ? String(dRow.owner_full_name) : 'Unknown',
            email: dRow.owner_email ? String(dRow.owner_email) : '',
          },
        },
        managers,
        versions,
        reviewsByVersion,
      });
    } catch (err) {
      console.error('Get document error:', err);
      res.status(500).json({ error: 'Failed to load document.' });
    }
  });

  app.post(
    '/api/documents/:id/versions',
    requireAuth,
    upload.single('file'),
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const user = req.currentUser!;
        const docId = String(req.params.id || '');

        const docRes = await db.execute({
          sql: 'SELECT id, title, owner_id, target_level FROM documents WHERE id = ?',
          args: [docId],
        });
        if (docRes.rows.length === 0) {
          res.status(404).json({ error: 'Document not found.' });
          return;
        }
        const doc = docRes.rows[0] as Record<string, unknown>;
        if (String(doc.owner_id) !== user.id) {
          res.status(403).json({ error: 'Only the document owner can upload a new version.' });
          return;
        }

        const latestRes = await db.execute({
          sql: 'SELECT version_number, status FROM document_versions WHERE document_id = ? ORDER BY version_number DESC LIMIT 1',
          args: [docId],
        });
        const latest = latestRes.rows[0] as Record<string, unknown> | undefined;
        if (latest && String(latest.status) !== 'rejected') {
          res.status(400).json({ error: 'A new version can only be uploaded when the latest version is rejected.' });
          return;
        }

        const fileValidationError = validateUploadedFile(req.file);
        if (fileValidationError) {
          res.status(400).json({ error: fileValidationError });
          return;
        }

        const file = req.file!;
        const nextVersionNum = latest ? Number(latest.version_number) + 1 : 1;
        const safeName = sanitizeFileName(file.originalname);
        const versionId = crypto.randomUUID();
        const now = new Date().toISOString();
        const filePath = `${user.id}/${versionId}_v${nextVersionNum}_${safeName}`;

        await db.execute({
          sql: `INSERT INTO document_versions (id, document_id, version_number, file_path, file_name, file_type, file_size, status, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?)`,
          args: [versionId, docId, nextVersionNum, filePath, safeName, file.mimetype, file.size, now],
        });

        await db.execute({
          sql: `INSERT INTO document_files (version_id, file_name, mime_type, data, created_at)
                VALUES (?, ?, ?, ?, ?)`,
          args: [versionId, safeName, file.mimetype, new Uint8Array(file.buffer), now],
        });

        await db.execute({
          sql: 'UPDATE documents SET updated_at = ? WHERE id = ?',
          args: [now, docId],
        });

        const targetIds = parseTargetIds(doc.target_level);
        for (const approverId of targetIds) {
          await db.execute({
            sql: `INSERT INTO notifications (id, user_id, document_id, message, is_read, created_at)
                  VALUES (?, ?, ?, ?, 0, ?)`,
            args: [
              crypto.randomUUID(),
              approverId,
              docId,
              `${user.full_name} submitted a new version (v${nextVersionNum}) for: "${String(doc.title)}"`,
              now,
            ],
          });
        }

        res.status(201).json({ versionId, versionNumber: nextVersionNum });
      } catch (err) {
        console.error('Upload new version error:', err);
        res.status(500).json({ error: 'Upload failed.' });
      }
    }
  );

  app.post(
    '/api/documents/:id/versions/:versionId/review',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const user = req.currentUser!;
        const docId = String(req.params.id || '');
        const versionId = String(req.params.versionId || '');
        const status = req.body?.status === 'approved' || req.body?.status === 'rejected' ? req.body.status : null;
        const comment = typeof req.body?.comment === 'string' ? req.body.comment.trim() : null;

        if (!status) {
          res.status(400).json({ error: 'Invalid review status.' });
          return;
        }
        if (status === 'rejected' && !comment) {
          res.status(400).json({ error: 'Please provide a reason for rejection.' });
          return;
        }
        if (user.role !== 'manager' && user.role !== 'director') {
          res.status(403).json({ error: 'Only assigned managers or directors can review documents.' });
          return;
        }

        const docRes = await db.execute({
          sql: 'SELECT id, title, owner_id, target_level FROM documents WHERE id = ?',
          args: [docId],
        });
        if (docRes.rows.length === 0) {
          res.status(404).json({ error: 'Document not found.' });
          return;
        }
        const doc = docRes.rows[0] as Record<string, unknown>;
        const targetIds = parseTargetIds(doc.target_level);
        if (!targetIds.includes(user.id)) {
          res.status(403).json({ error: 'You are not assigned as an approver for this document.' });
          return;
        }

        const verRes = await db.execute({
          sql: 'SELECT id, version_number, status FROM document_versions WHERE id = ? AND document_id = ?',
          args: [versionId, docId],
        });
        if (verRes.rows.length === 0) {
          res.status(404).json({ error: 'Document version not found.' });
          return;
        }
        const version = verRes.rows[0] as Record<string, unknown>;
        if (String(version.status) === 'rejected') {
          res.status(400).json({ error: 'This version has already been rejected.' });
          return;
        }

        const now = new Date().toISOString();
        await db.execute({
          sql: `INSERT INTO version_reviews (id, version_id, manager_id, status, comment, created_at)
                VALUES (?, ?, ?, ?, ?, ?)
                ON CONFLICT(version_id, manager_id)
                DO UPDATE SET status = excluded.status, comment = excluded.comment, created_at = excluded.created_at`,
          args: [crypto.randomUUID(), versionId, user.id, status, status === 'rejected' ? comment : null, now],
        });

        // Recompute overall status authoritatively on server
        const allReviewsRes = await db.execute({
          sql: 'SELECT manager_id, status FROM version_reviews WHERE version_id = ?',
          args: [versionId],
        });
        const allReviews = allReviewsRes.rows.map((r) => ({
          manager_id: String((r as Record<string, unknown>).manager_id),
          status: String((r as Record<string, unknown>).status),
        }));

        const isRejected = allReviews.some((r) => r.status === 'rejected');
        const isFullyApproved =
          targetIds.length > 0 &&
          targetIds.every((mId) => allReviews.some((r) => r.manager_id === mId && r.status === 'approved'));

        const overallStatus = isRejected ? 'rejected' : isFullyApproved ? 'approved' : 'pending';

        await db.execute({
          sql: `UPDATE document_versions
                SET status = ?, reject_reason = ?, reviewed_by = ?, reviewed_at = ?
                WHERE id = ?`,
          args: [overallStatus, status === 'rejected' ? comment : null, user.id, now, versionId],
        });

        await db.execute({
          sql: 'UPDATE documents SET updated_at = ? WHERE id = ?',
          args: [now, docId],
        });

        let notificationMessage = `${user.full_name} has ${status} your document "${String(doc.title)}" (v${Number(version.version_number)}).`;
        if (status === 'rejected' && comment) {
          notificationMessage += ` Reason: "${comment}"`;
        }

        await db.execute({
          sql: `INSERT INTO notifications (id, user_id, document_id, message, is_read, created_at)
                VALUES (?, ?, ?, ?, 0, ?)`,
          args: [crypto.randomUUID(), String(doc.owner_id), docId, notificationMessage, now],
        });

        res.json({ success: true, overallStatus });
      } catch (err) {
        console.error('Review action error:', err);
        res.status(500).json({ error: 'Action failed.' });
      }
    }
  );

  // ============================================
  // FILE DOWNLOAD / PREVIEW ROUTE
  // ============================================

  app.get('/api/files/:versionId', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.currentUser!;
      const versionId = String(req.params.versionId || '');

      const infoRes = await db.execute({
        sql: `SELECT f.file_name, f.mime_type, f.data, d.owner_id, d.target_level
              FROM document_files f
              INNER JOIN document_versions v ON v.id = f.version_id
              INNER JOIN documents d ON d.id = v.document_id
              WHERE f.version_id = ?`,
        args: [versionId],
      });

      if (infoRes.rows.length === 0) {
        res.status(404).json({ error: 'File not found.' });
        return;
      }

      const row = infoRes.rows[0] as Record<string, unknown>;
      if (
        !canUserAccessDocument(
          user,
          String(row.owner_id),
          row.target_level ? String(row.target_level) : null
        )
      ) {
        res.status(403).json({ error: 'Access denied.' });
        return;
      }

      const rawData = row.data;
      let buffer: Buffer;
      if (rawData instanceof Uint8Array) {
        buffer = Buffer.from(rawData);
      } else if (rawData instanceof ArrayBuffer) {
        buffer = Buffer.from(new Uint8Array(rawData));
      } else if (Buffer.isBuffer(rawData)) {
        buffer = rawData;
      } else {
        res.status(500).json({ error: 'Corrupted file data.' });
        return;
      }

      const mimeType = ALLOWED_MIME_TYPES.has(String(row.mime_type))
        ? String(row.mime_type)
        : 'application/octet-stream';
      const safeName = sanitizeFileName(String(row.file_name || 'document'));
      const downloadMode = req.query.download === '1' ? 'attachment' : 'inline';

      res.setHeader('Content-Type', mimeType);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Disposition', `${downloadMode}; filename="${safeName}"`);
      res.setHeader('Cache-Control', 'private, no-store');
      res.send(buffer);
    } catch (err) {
      console.error('File download error:', err);
      res.status(500).json({ error: 'Failed to retrieve file.' });
    }
  });

  // ============================================
  // NOTIFICATIONS ROUTES
  // ============================================

  app.get('/api/notifications', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.currentUser!;
      const result = await db.execute({
        sql: `SELECT id, user_id, document_id, message, is_read, created_at
              FROM notifications
              WHERE user_id = ?
              ORDER BY created_at DESC
              LIMIT 10`,
        args: [user.id],
      });

      res.json({
        notifications: result.rows.map((r) => {
          const row = r as Record<string, unknown>;
          return {
            id: String(row.id),
            user_id: String(row.user_id),
            document_id: row.document_id ? String(row.document_id) : '',
            message: String(row.message),
            is_read: Number(row.is_read) === 1,
            created_at: String(row.created_at),
          };
        }),
      });
    } catch (err) {
      console.error('Fetch notifications error:', err);
      res.status(500).json({ error: 'Failed to load notifications.' });
    }
  });

  app.patch('/api/notifications/read-all', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.currentUser!;
      await db.execute({
        sql: 'UPDATE notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0',
        args: [user.id],
      });
      res.json({ success: true });
    } catch (err) {
      console.error('Mark all notifications error:', err);
      res.status(500).json({ error: 'Failed to update notifications.' });
    }
  });

  app.patch('/api/notifications/:id/read', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.currentUser!;
      const notifId = String(req.params.id || '');
      await db.execute({
        sql: 'UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?',
        args: [notifId, user.id],
      });
      res.json({ success: true });
    } catch (err) {
      console.error('Mark notification read error:', err);
      res.status(500).json({ error: 'Failed to update notification.' });
    }
  });

  // Multer & global API error handler
  app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        res.status(400).json({ error: 'File is too large. Maximum size is 10MB.' });
        return;
      }
      res.status(400).json({ error: err.message });
      return;
    }
    if (req.path.startsWith('/api/')) {
      console.error('Unhandled API error:', err);
      res.status(500).json({ error: 'Internal server error.' });
      return;
    }
    next(err);
  });

  // Mount Vite middleware in dev or serve static dist in production
  const isProduction = process.env.NODE_ENV === 'production';
  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.use((_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`DocuFlow Control server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
