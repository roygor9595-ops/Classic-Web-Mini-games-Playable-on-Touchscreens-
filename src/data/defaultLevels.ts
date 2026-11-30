import type { LevelRules, RuleOverride, TeamModeState } from '../types/game';

export const DEFAULT_LEVEL_RULES: LevelRules = {
  gridSize: 4,
  initialRevealed: 1,
  maxReveals: null,
  maxGuesses: 5,
  maxHints: 3,
  timeLimitSeconds: null,
  cellMacroZoom: 1,
  baseScore: 1000,
  revealPenalty: 60,
  hintPenalty: 100,
  wrongGuessPenalty: 50,
};

export const DEFAULT_TEAM_MODE: TeamModeState = {
  enabled: false,
  autoRotateOnWrong: true,
  activeTeamId: 'team-1',
  teams: [
    { id: 'team-1', name: '馴鹿紅隊', score: 0, wins: 0 },
    { id: 'team-2', name: '雪松綠隊', score: 0, wins: 0 },
  ],
};

export const RULE_PRESETS: Record<
  'relaxed' | 'standard' | 'extreme' | 'master7',
  { label: string; summary: string; rules: LevelRules }
> = {
  relaxed: {
    label: '輕鬆探索',
    summary: '3×3 網格 · 無限翻格 · 不限猜題與時間',
    rules: {
      gridSize: 3,
      initialRevealed: 1,
      maxReveals: null,
      maxGuesses: null,
      maxHints: 3,
      timeLimitSeconds: null,
      cellMacroZoom: 1,
      baseScore: 800,
      revealPenalty: 40,
      hintPenalty: 80,
      wrongGuessPenalty: 20,
    },
  },
  standard: {
    label: '標準挑戰',
    summary: '4×4 網格 · 無限翻格 · 5 次作答',
    rules: { ...DEFAULT_LEVEL_RULES },
  },
  extreme: {
    label: '極限微距',
    summary: '5×5 網格 · 無限翻格 · 1.8× 微距 · 限時 90 秒',
    rules: {
      gridSize: 5,
      initialRevealed: 1,
      maxReveals: null,
      maxGuesses: 3,
      maxHints: 2,
      timeLimitSeconds: 90,
      cellMacroZoom: 1.8,
      baseScore: 1500,
      revealPenalty: 80,
      hintPenalty: 150,
      wrongGuessPenalty: 100,
    },
  },
  master7: {
    label: '7×7 顯微大師',
    summary: '7×7 網格 · 無限翻格 · 限時 120 秒',
    rules: {
      gridSize: 7,
      initialRevealed: 2,
      maxReveals: null,
      maxGuesses: 5,
      maxHints: 3,
      timeLimitSeconds: 120,
      cellMacroZoom: 1.4,
      baseScore: 2000,
      revealPenalty: 70,
      hintPenalty: 150,
      wrongGuessPenalty: 80,
    },
  },
};

export const DEFAULT_RULE_OVERRIDE: RuleOverride = {
  enabled: false,
  gridSize: 4,
  initialRevealed: 1,
  maxReveals: null,
  maxGuesses: 5,
  maxHints: 3,
  timeLimitSeconds: null,
  cellMacroZoom: 1,
};
