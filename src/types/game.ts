export type GridSize = 3 | 4 | 5 | 6 | 7;

export type ImageFitMode = 'cover' | 'contain';

export type AppView = 'PLAY' | 'CATALOG' | 'STUDIO' | 'RULES_HISTORY';

export type GameStatus = 'READY' | 'PLAYING' | 'WON' | 'LOST';

export type TimerSoundMode = 'always' | 'final10' | 'off';

export interface SessionImageResult {
  id: string;
  levelId: string;
  levelTitle: string;
  answer: string;
  outcome: 'WON' | 'SKIPPED' | 'LOST';
  score: number;
  revealsUsed: number;
  hintsUsed: number;
  guessesUsed: number;
  elapsedSeconds: number;
  teamName?: string;
}

export interface LevelRules {
  gridSize: GridSize;
  initialRevealed: number;
  maxReveals: number | null; // null = unlimited
  maxGuesses: number | null; // null = unlimited
  maxHints: number;
  timeLimitSeconds: number | null; // null = unlimited
  cellMacroZoom: number; // 1 = standard crop, 1.4 = light macro, 1.8 = macro, 2.4 = ultra macro
  baseScore: number;
  revealPenalty: number;
  hintPenalty: number;
  wrongGuessPenalty: number;
}

export interface PuzzleLevel {
  id: string;
  title: string;
  category: string;
  imageUrl: string;
  imageFit: ImageFitMode;
  aspectRatio?: number;
  answer: string;
  aliases: string[];
  hints: string[];
  rules: LevelRules;
  isBuiltIn: boolean;
  createdAt: number;
}

export interface RuleOverride {
  enabled: boolean;
  gridSize: GridSize;
  initialRevealed: number;
  maxReveals: number | null;
  maxGuesses: number | null;
  maxHints: number;
  timeLimitSeconds: number | null;
  cellMacroZoom: number;
}

export interface TeamItem {
  id: string;
  name: string;
  score: number;
  wins: number;
}

export interface TeamModeState {
  enabled: boolean;
  autoRotateOnWrong: boolean;
  activeTeamId: string;
  teams: TeamItem[];
}

export interface GuessEntry {
  text: string;
  isCorrect: boolean;
  feedback: string;
  timestamp: number;
  teamName?: string;
}

export interface PlayHistoryRecord {
  id: string;
  levelId: string;
  levelTitle: string;
  answer: string;
  won: boolean;
  score: number;
  revealsUsed: number;
  hintsUsed: number;
  guessesUsed: number;
  elapsedSeconds: number;
  gridSize: GridSize;
  teamName?: string;
  playedAt: number;
}

export interface RoundArchiveRecord {
  id: string;
  fileName: string;
  totalScore: number;
  wonCount: number;
  totalImages: number;
  totalElapsedSeconds: number;
  totalReveals: number;
  totalHints: number;
  teamStandings?: { name: string; score: number; wins: number }[];
  results: SessionImageResult[];
  endedAt: number;
}

