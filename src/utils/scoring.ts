import type { GridSize, LevelRules } from '../types/game';

export interface ScoreBreakdown {
  actionScore: number;
  timeDelta: number; // positive = speed bonus, negative = overtime decay
  finalScore: number;
  parSeconds: number;
}

export function getParSeconds(gridSize: GridSize): number {
  // 3x3 -> 50s, 4x4 -> 60s, 5x5 -> 70s, 6x6 -> 80s, 7x7 -> 90s
  return 20 + gridSize * 10;
}

export function calculatePuzzleScore(params: {
  rules: LevelRules;
  revealsUsed: number;
  hintsUsed: number;
  wrongGuesses: number;
  elapsedSeconds: number;
  timeLimitSeconds: number | null;
}): ScoreBreakdown {
  const {
    rules,
    revealsUsed,
    hintsUsed,
    wrongGuesses,
    elapsedSeconds,
    timeLimitSeconds,
  } = params;

  const rawAction =
    rules.baseScore -
    revealsUsed * rules.revealPenalty -
    hintsUsed * rules.hintPenalty -
    wrongGuesses * rules.wrongGuessPenalty;

  const actionScore = Math.max(0, rawAction);
  const parSeconds = getParSeconds(rules.gridSize);

  let timeDelta = 0;

  if (timeLimitSeconds !== null && timeLimitSeconds > 0) {
    // Timed mode: reward remaining time up to +30% of baseScore
    const remaining = Math.max(0, timeLimitSeconds - elapsedSeconds);
    const ratio = remaining / timeLimitSeconds;
    timeDelta = Math.round(rules.baseScore * 0.3 * ratio);
  } else {
    // Untimed mode: fast completion <= parSeconds earns up to +25% bonus;
    // exceeding parSeconds gently deducts 15 pts per extra 10s (capped at -40% baseScore)
    if (elapsedSeconds <= parSeconds) {
      const fastWindow = Math.max(10, parSeconds - 10);
      const ratio = Math.max(0, Math.min(1, (parSeconds - elapsedSeconds) / fastWindow));
      timeDelta = Math.round(rules.baseScore * 0.25 * ratio);
    } else {
      const overtime = elapsedSeconds - parSeconds;
      const steps = Math.floor(overtime / 10);
      const maxDecay = Math.round(rules.baseScore * 0.4);
      timeDelta = -Math.min(maxDecay, steps * 15);
    }
  }

  const finalScore = Math.max(0, actionScore + timeDelta);

  return {
    actionScore,
    timeDelta,
    finalScore,
    parSeconds,
  };
}
