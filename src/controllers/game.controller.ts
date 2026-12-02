import { currentUser } from "../middleware/verifyToken";
import * as game from "../models/gameProgress.model";
import { AppError } from "../utils/AppError";
import { asyncHandler } from "../utils/asyncHandler";

// "Raja Esa Putra" -> "Raja P."  |  "Chacu" -> "Chacu"
// Nama lengkap tidak dibuka ke pengguna lain.
function shortName(full: string): string {
  const parts = full.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "Sobat";
  if (parts.length === 1) return parts[0];
  const lastInitial = Array.from(parts[parts.length - 1])[0].toUpperCase();
  return `${parts[0]} ${lastInitial}.`;
}

// POST /api/game/progress  (wajib login)
export const saveProgress = asyncHandler(async (req, res) => {
  const user = currentUser(res);
  const completed = (req.body as { completed?: unknown } | undefined)?.completed;

  if (
    typeof completed !== "number" ||
    !Number.isInteger(completed) ||
    completed < 0 ||
    completed > game.MAX_LEVEL
  ) {
    throw new AppError(400, `completed harus bilangan bulat 0-${game.MAX_LEVEL}`);
  }

  const best = await game.saveBest(user.id, completed);
  res.success({ completed: best }, "Progres disimpan");
});

// GET /api/leaderboard  (wajib login)
export const leaderboard = asyncHandler(async (_req, res) => {
  const user = currentUser(res);
  const [rows, me] = await Promise.all([game.top(), game.mine(user.id)]);

  res.success(
    {
      entries: rows.map((r, i) => ({
        rank: i + 1,
        name: shortName(r.name),
        completed: r.completed,
      })),
      me: me ? { rank: me.rank, name: shortName(me.name), completed: me.completed } : null,
    },
    "Leaderboard berhasil diambil",
  );
});