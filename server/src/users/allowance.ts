import { query } from '../db/pool.js';

export interface AllowanceAdjustment {
  adjustment: number;
  carried_over: number;
}

export async function getAdjustment(
  userId: number,
  year: number,
): Promise<AllowanceAdjustment> {
  const { rows } = await query<{ adjustment: string; carried_over: string }>(
    'SELECT adjustment, carried_over FROM user_allowance_adjustments WHERE user_id=$1 AND year=$2',
    [userId, year],
  );
  if (!rows[0]) return { adjustment: 0, carried_over: 0 };
  return {
    adjustment: Number(rows[0].adjustment),
    carried_over: Number(rows[0].carried_over),
  };
}

export async function setAdjustment(
  userId: number,
  year: number,
  adjustment: number,
): Promise<void> {
  await query(
    `INSERT INTO user_allowance_adjustments (user_id, year, adjustment)
     VALUES ($1,$2,$3)
     ON CONFLICT (user_id, year) DO UPDATE SET adjustment=EXCLUDED.adjustment`,
    [userId, year, adjustment],
  );
}

export async function setCarriedOver(
  userId: number,
  year: number,
  carried: number,
): Promise<void> {
  await query(
    `INSERT INTO user_allowance_adjustments (user_id, year, carried_over)
     VALUES ($1,$2,$3)
     ON CONFLICT (user_id, year) DO UPDATE SET carried_over=EXCLUDED.carried_over`,
    [userId, year, carried],
  );
}
