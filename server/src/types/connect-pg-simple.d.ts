declare module 'connect-pg-simple' {
  import type { Store } from 'express-session';
  import type { Pool } from 'pg';

  interface PgStoreOptions {
    pool?: Pool;
    conObject?: Record<string, unknown>;
    conString?: string;
    tableName?: string;
    schemaName?: string;
    createTableIfMissing?: boolean;
    pruneSessionInterval?: number | false;
    ttl?: number;
  }

  interface PgStoreClass {
    new (options?: PgStoreOptions): Store;
  }

  function connectPgSimple(session: {
    Store: abstract new (...args: any[]) => Store;
  }): PgStoreClass;

  export = connectPgSimple;
}
