import type { RowDataPacket } from "mysql2/promise";
import { pool } from "../config/db";

export const MAX_LEVEL = 5;
export const TOP_N = 10;

interface BoardRow extends RowDataPacket {
  name: string;
  completed: number;
}

interface MeRow extends BoardRow {
  reached_at: Date;
}

export type MyRank = { rank: number; name: string; completed: number };

// Simpan nilai TERBESAR per user. Waktu hanya diperbarui kalau nilainya naik.
// Urutan SET penting: reached_at dihitung dulu, sebelum completed diubah.
export async function saveBest(userId: string, completed: number): Promise<number> {
  await pool.execute(
    `INSERT INTO game_progress (user_id, completed, reached_at)
     VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE
       reached_at = IF(VALUES(completed) > completed, VALUES(reached_at), reached_at),
       completed  = GREATEST(completed, VALUES(completed))`,
    [userId, completed, new Date()],
  );
  const [rows] = await pool.execute<RowDataPacket[]>(
    "SELECT completed FROM game_progress WHERE user_id = ?",
    [userId],
  );
  return Number(rows[0]?.completed ?? completed);
}

// 10 teratas: completed terbesar dulu, kalau seri yang lebih dulu mencapai.
export async function top(): Promise<BoardRow[]> {
  const [rows] = await pool.execute<BoardRow[]>(
    `SELECT u.name, g.completed
       FROM game_progress g
       JOIN app_users u ON u.id = g.user_id
      WHERE u.role = 'user' AND g.completed > 0
      ORDER BY g.completed DESC, g.reached_at ASC, g.user_id ASC
      LIMIT ${TOP_N}`,
  );
  return rows;
}

// Posisi akun yang login. null kalau belum punya progres.
export async function mine(userId: string): Promise<MyRank | null> {
  const [rows] = await pool.execute<MeRow[]>(
    `SELECT u.name, g.completed, g.reached_at
       FROM game_progress g
       JOIN app_users u ON u.id = g.user_id
      WHERE g.user_id = ? AND u.role = 'user' AND g.completed > 0`,
    [userId],
  );
  const me = rows[0];
  if (!me) return null;

  // Rank = jumlah orang yang ada di atas dia + 1 (urutan sama dengan top()).
  const [ahead] = await pool.execute<RowDataPacket[]>(
    `SELECT COUNT(*) AS n
       FROM game_progress g
       JOIN app_users u ON u.id = g.user_id
      WHERE u.role = 'user' AND g.completed > 0
        AND (
          g.completed > ?
          OR (g.completed = ? AND g.reached_at < ?)
          OR (g.completed = ? AND g.reached_at = ? AND g.user_id < ?)
        )`,
    [me.completed, me.completed, me.reached_at, me.completed, me.reached_at, userId],
  );

  return { rank: Number(ahead[0]?.n ?? 0) + 1, name: me.name, completed: me.completed };
}