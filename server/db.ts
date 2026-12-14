import { createClient as createWebClient, type Client } from '@libsql/client/web';

function getTursoConfig() {
  const url = process.env.TURSO_DATABASE_URL?.trim() || '';
  const authToken = process.env.TURSO_AUTH_TOKEN?.trim() || '';
  return { url, authToken };
}

export const isRemoteTurso = Boolean(process.env.TURSO_DATABASE_URL?.trim());

let clientInstance: Client | null = null;
let clientPromise: Promise<Client> | null = null;

async function ensureClient(): Promise<Client> {
  if (clientInstance) return clientInstance;
  if (clientPromise) return clientPromise;

  clientPromise = (async () => {
    const { url, authToken } = getTursoConfig();

    if (!url && process.env.VERCEL) {
      throw new Error(
        'TURSO_DATABASE_URL and TURSO_AUTH_TOKEN must be configured in Vercel Environment Variables.'
      );
    }

    if (url) {
      if (url.startsWith('libsql://') && !authToken) {
        throw new Error(
          'TURSO_AUTH_TOKEN must be configured in Environment Variables for remote Turso connections.'
        );
      }

      // Use pure-JS @libsql/client/web for remote Turso URLs (works reliably on Vercel Serverless without native binaries)
      clientInstance = createWebClient({
        url,
        ...(authToken ? { authToken } : {}),
      });
      return clientInstance;
    }

    // Local development fallback (file:./local-turso.db) using dynamic import so Vercel never traces native binaries
    const localPkg = ['@libsql', 'client'].join('/');
    const mod = (await import(/* @vite-ignore */ localPkg)) as {
      createClient: (config: { url: string }) => Client;
    };
    clientInstance = mod.createClient({ url: 'file:./local-turso.db' });
    return clientInstance;
  })().catch((err) => {
    clientPromise = null;
    throw err;
  });

  return clientPromise;
}

function getClientSync(): Client {
  if (!clientInstance) {
    const { url, authToken } = getTursoConfig();
    if (url) {
      clientInstance = createWebClient({
        url,
        ...(authToken ? { authToken } : {}),
      });
      return clientInstance;
    }
    throw new Error('Database client not initialized. Ensure initDb() completes before querying.');
  }
  return clientInstance;
}

export const db: Client = new Proxy({} as Client, {
  get(_target, prop, receiver) {
    const client = getClientSync();
    const value = Reflect.get(client, prop, receiver);
    return typeof value === 'function' ? value.bind(client) : value;
  },
});

let initPromise: Promise<void> | null = null;

export async function initDb(): Promise<void> {
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const client = await ensureClient();

    try {
      await client.execute('PRAGMA foreign_keys = ON');
    } catch {
      // Ignore PRAGMA errors on remote HTTP/Hrana endpoints that manage foreign keys per-connection
    }

    const statements = [
      `CREATE TABLE IF NOT EXISTS profiles (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL CHECK (role IN ('staff', 'manager', 'director', 'admin')),
        full_name TEXT NOT NULL,
        manager_level TEXT,
        needs_password_change INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS documents (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        description TEXT,
        owner_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
        target_level TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS document_versions (
        id TEXT PRIMARY KEY,
        document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
        version_number INTEGER NOT NULL,
        file_path TEXT NOT NULL,
        file_name TEXT,
        file_type TEXT NOT NULL,
        file_size INTEGER NOT NULL,
        status TEXT NOT NULL CHECK (status IN ('pending', 'approved', 'rejected')),
        reject_reason TEXT,
        reviewed_by TEXT REFERENCES profiles(id) ON DELETE SET NULL,
        reviewed_at TEXT,
        created_at TEXT NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS document_files (
        version_id TEXT PRIMARY KEY REFERENCES document_versions(id) ON DELETE CASCADE,
        file_name TEXT NOT NULL,
        mime_type TEXT NOT NULL,
        data BLOB NOT NULL,
        created_at TEXT NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS version_reviews (
        id TEXT PRIMARY KEY,
        version_id TEXT NOT NULL REFERENCES document_versions(id) ON DELETE CASCADE,
        manager_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
        status TEXT NOT NULL CHECK (status IN ('pending', 'approved', 'rejected')),
        comment TEXT,
        created_at TEXT NOT NULL,
        UNIQUE(version_id, manager_id)
      )`,
      `CREATE TABLE IF NOT EXISTS notifications (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
        document_id TEXT REFERENCES documents(id) ON DELETE CASCADE,
        message TEXT NOT NULL,
        is_read INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      )`,
      `CREATE INDEX IF NOT EXISTS idx_documents_owner_id ON documents(owner_id)`,
      `CREATE INDEX IF NOT EXISTS idx_document_versions_document_id ON document_versions(document_id)`,
      `CREATE INDEX IF NOT EXISTS idx_version_reviews_version_id ON version_reviews(version_id)`,
      `CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON notifications(user_id)`,
    ];

    for (const sql of statements) {
      await client.execute(sql);
    }

    console.log(
      getTursoConfig().url
        ? 'Connected to remote Turso database via web client and initialized schema.'
        : 'TURSO_DATABASE_URL not set; running with local libSQL database (local-turso.db).'
    );
  })().catch((err) => {
    initPromise = null;
    throw err;
  });

  return initPromise;
}
