import { query } from '../db/pool.js';

export interface AuditEntry {
  entityType: string; // USER | LEAVE | COMPANY | DEPARTMENT
  entityId: number;
  attribute: string;
  oldValue?: unknown;
  newValue?: unknown;
  byUserId?: number | null;
}

function str(v: unknown): string | null {
  if (v === undefined || v === null) return null;
  return typeof v === 'object' ? JSON.stringify(v) : String(v);
}

export async function recordAudit(e: AuditEntry): Promise<void> {
  await query(
    `INSERT INTO audit (entity_type, entity_id, attribute, old_value, new_value, by_user_id)
     VALUES ($1,$2,$3,$4,$5,$6)`,
    [e.entityType, e.entityId, e.attribute, str(e.oldValue), str(e.newValue), e.byUserId ?? null],
  );
}

/**
 * Diff two flat objects and record an audit row per changed attribute.
 * Only keys present in `fields` are compared.
 */
export async function auditChanges(
  entityType: string,
  entityId: number,
  before: Record<string, unknown>,
  after: Record<string, unknown>,
  fields: string[],
  byUserId?: number | null,
): Promise<void> {
  for (const f of fields) {
    const o = before[f];
    const n = after[f];
    if (str(o) !== str(n)) {
      await recordAudit({
        entityType,
        entityId,
        attribute: f,
        oldValue: o,
        newValue: n,
        byUserId,
      });
    }
  }
}

export interface AuditRow {
  id: number;
  entity_type: string;
  entity_id: number;
  attribute: string;
  old_value: string | null;
  new_value: string | null;
  by_user_id: number | null;
  by_user_name: string | null;
  created_at: string;
}

export async function listAudit(opts: {
  entityType?: string;
  limit?: number;
  offset?: number;
} = {}): Promise<AuditRow[]> {
  const where: string[] = [];
  const params: unknown[] = [];
  if (opts.entityType) {
    params.push(opts.entityType);
    where.push(`a.entity_type = $${params.length}`);
  }
  params.push(opts.limit ?? 100);
  const limitIdx = params.length;
  params.push(opts.offset ?? 0);
  const offsetIdx = params.length;
  const { rows } = await query<AuditRow>(
    `SELECT a.*, u.name AS by_user_name
       FROM audit a LEFT JOIN users u ON u.id = a.by_user_id
      ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
      ORDER BY a.created_at DESC
      LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
    params,
  );
  return rows;
}
