import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  BellOff,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Eye,
  Flag,
  Globe,
  HelpCircle,
  Layers,
  Lightbulb,
  Maximize2,
  Minimize2,
  Moon,
  PanelRightClose,
  PanelRightOpen,
  Play,
  RotateCcw,
  Send,
  SkipForward,
  Sparkles,
  Sun,
  Type,
  Users,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import { translateCategory, useLanguage } from '../i18n/LanguageContext';
import { useTheme } from '../theme/ThemeContext';
import type {
  GameStatus,
  GuessEntry,
  LevelRules,
  PlayHistoryRecord,
  PuzzleLevel,
  RoundArchiveRecord,
  RuleOverride,
  SessionImageResult,
  TeamModeState,
  TimerSoundMode,
} from '../types/game';
import { buildPatternHint, evaluateGuess } from '../utils/answerMatcher';
import { calculatePuzzleScore } from '../utils/scoring';
import { soundEngine } from '../utils/sound';
import { PuzzleGrid, getCellCoord, type TileFloatingEffect } from './PuzzleGrid';
import { RoundSettlementModal } from './RoundSettlementModal';
import { TeamScoreboardPanel } from './TeamScoreboardPanel';
import { TileZoomModal } from './TileZoomModal';

interface GamePlayViewProps {
  level: PuzzleLevel;
  levelIndex: number;
  totalLevels: number;
  ruleOverride: RuleOverride;
  teamMode: TeamModeState;
  onChangeTeamMode: (next: TeamModeState) => void;
  onSelectPrevLevel: (excludeId?: string) => void;
  onSelectNextLevel: (excludeId?: string) => void;
  onMarkLevelUsed: (levelId: string) => void;
  onOpenRules: () => void;
  onRecordHistory: (record: PlayHistoryRecord) => void;
  onSaveRoundRecord?: (record: RoundArchiveRecord) => void;
}

interface HudScorePulse {
  id: number;
  text: string;
  tone: 'penalty' | 'bonus';
}

function getEffectiveRules(level: PuzzleLevel, override: RuleOverride): LevelRules {
  if (!override.enabled) return level.rules;
  return {
    ...level.rules,
    gridSize: override.gridSize,
    initialRevealed: override.initialRevealed,
    maxReveals: override.maxReveals,
    maxGuesses: override.maxGuesses,
    maxHints: override.maxHints,
    timeLimitSeconds: override.timeLimitSeconds,
    cellMacroZoom: override.cellMacroZoom,
  };
}

function pickInitialCells(gridSize: number, count: number): number[] {
  const total = gridSize * gridSize;
  const clamped = Math.max(0, Math.min(total - 1, count));
  const indices = Array.from({ length: total }, (_, i) => i);
  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }
  return indices.slice(0, clamped);
}

function formatTimeMMSS(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function GamePlayView({
  level,
  levelIndex,
  totalLevels,
  ruleOverride,
  teamMode,
  onChangeTeamMode,
  onSelectPrevLevel,
  onSelectNextLevel,
  onMarkLevelUsed,
  onOpenRules,
  onRecordHistory,
  onSaveRoundRecord,
}: GamePlayViewProps) {
  const { lang, toggleLang, t } = useLanguage();
  const { isDark, toggleTheme } = useTheme();
  const rules = useMemo(() => getEffectiveRules(level, ruleOverride), [level, ruleOverride]);
  const totalCells = rules.gridSize * rules.gridSize;

  const [isRightPanelOpen, setIsRightPanelOpen] = useState(false);
  const [activeConsoleTab, setActiveConsoleTab] = useState<'play' | 'team'>('play');
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [revealedCells, setRevealedCells] = useState<number[]>(() =>
    pickInitialCells(rules.gridSize, rules.initialRevealed)
  );
  const [playerRevealCount, setPlayerRevealCount] = useState(0);
  const [lastRevealedCell, setLastRevealedCell] = useState<number | null>(null);
  const [inspectingCell, setInspectingCell] = useState<number | null>(null);

  const [guessInput, setGuessInput] = useState('');
  const [guesses, setGuesses] = useState<GuessEntry[]>([]);
  const [status, setStatus] = useState<GameStatus>('READY');

  // Visual Effects state
  const [floatingEffects, setFloatingEffects] = useState<TileFloatingEffect[]>([]);
  const [hudPulse, setHudPulse] = useState<HudScorePulse | null>(null);
  const [wrongShakeKey, setWrongShakeKey] = useState(0);
  const [intervalPrompt, setIntervalPrompt] = useState<{
    key: number;
    seconds: number;
  } | null>(null);

  // Hint state
  const [hintsUsed, setHintsUsed] = useState(0);
  const [unlockedClues, setUnlockedClues] = useState<string[]>([]);
  const [revealedCharIndices, setRevealedCharIndices] = useState<number[]>([]);
  const [patternUnlocked, setPatternUnlocked] = useState(false);

  // Timer, reveal limit, round target & audio state
  const [sessionTimeLimit, setSessionTimeLimit] = useState<number | null>(rules.timeLimitSeconds);
  const [sessionMaxReveals, setSessionMaxReveals] = useState<number | null>(rules.maxReveals);
  const [roundTargetImages, setRoundTargetImages] = useState<number | null>(null);
  const [isRoundSizePickerOpen, setIsRoundSizePickerOpen] = useState(false);
  const [customRoundSizeInput, setCustomRoundSizeInput] = useState('');
  const roundPickerRef = useRef<HTMLDivElement | null>(null);
  const [isRoundActive, setIsRoundActive] = useState(false);
  const isRoundActiveRef = useRef(false);
  const roundMaxRevealsRef = useRef<number | null>(rules.maxReveals);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [timerSoundMode, setTimerSoundMode] = useState<TimerSoundMode>('always');
  const [muted, setMuted] = useState(soundEngine.muted);

  const handleUpdateSessionMaxReveals = useCallback((val: number | null) => {
    roundMaxRevealsRef.current = val;
    setSessionMaxReveals(val);
  }, []);

  const handleUpdateRoundTargetImages = useCallback((val: number | null) => {
    setRoundTargetImages(val);
    setIsRoundSizePickerOpen(false);
    setCustomRoundSizeInput(val === null ? '' : String(val));
  }, []);

  // Multi-image session settlement state
  const [sessionResults, setSessionResults] = useState<SessionImageResult[]>([]);
  const [showSettlementModal, setShowSettlementModal] = useState(false);
  const [skipNotice, setSkipNotice] = useState<string | null>(null);
  const [detectedRatio, setDetectedRatio] = useState<number | null>(level.aspectRatio ?? null);

  useEffect(() => {
    if (level.aspectRatio) {
      setDetectedRatio(level.aspectRatio);
      return;
    }
    let active = true;
    const probe = new Image();
    probe.onload = () => {
      if (active && probe.naturalWidth > 0 && probe.naturalHeight > 0) {
        setDetectedRatio(probe.naturalWidth / probe.naturalHeight);
      }
    };
    probe.src = level.imageUrl;
    return () => {
      active = false;
    };
  }, [level.imageUrl, level.aspectRatio]);

  const boardAspectRatio =
    level.imageFit === 'contain' ? (detectedRatio ?? 16 / 9) : 16 / 9;

  const arenaRef = useRef<HTMLDivElement | null>(null);
  const autoStartNextRef = useRef(false);
  const historyRecordedRef = useRef(false);
  const roundLoggedToSessionRef = useRef(false);
  const teamAwardedRef = useRef(false);
  const lastMilestoneRef = useRef<number>(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const activeTeam =
    teamMode.teams.find((t) => t.id === teamMode.activeTeamId) ?? teamMode.teams[0];

  const wrongGuessesCount = guesses.filter((g) => !g.isCorrect).length;

  // Time-integrated scoring formula
  const scoreBreakdown = useMemo(
    () =>
      calculatePuzzleScore({
        rules,
        revealsUsed: playerRevealCount,
        hintsUsed,
        wrongGuesses: wrongGuessesCount,
        elapsedSeconds,
        timeLimitSeconds: sessionTimeLimit,
      }),
    [rules, playerRevealCount, hintsUsed, wrongGuessesCount, elapsedSeconds, sessionTimeLimit]
  );

  const currentScore = scoreBreakdown.finalScore;

  const triggerHudPulse = useCallback((text: string, tone: 'penalty' | 'bonus') => {
    const id = Date.now() + Math.random();
    setHudPulse({ id, text, tone });
    window.setTimeout(() => {
      setHudPulse((curr) => (curr?.id === id ? null : curr));
    }, 1100);
  }, []);

  const triggerCellEffect = useCallback(
    (cellIndex: number, text: string, tone: 'penalty' | 'bonus' = 'penalty') => {
      const id = Date.now() + Math.random();
      setFloatingEffects((prev) => [...prev, { id, cellIndex, text, tone }]);
      window.setTimeout(() => {
        setFloatingEffects((prev) => prev.filter((item) => item.id !== id));
      }, 1050);
    },
    []
  );

  useEffect(() => {
    const handleFsChange = () => {
      if (!document.fullscreenElement && isFullscreen) {
        setIsFullscreen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isRoundSizePickerOpen) {
          setIsRoundSizePickerOpen(false);
          return;
        }
        if (isFullscreen && inspectingCell === null && !showSettlementModal) {
          setIsFullscreen(false);
        }
      }
    };
    const handleClickOutside = (e: MouseEvent) => {
      if (
        isRoundSizePickerOpen &&
        roundPickerRef.current &&
        !roundPickerRef.current.contains(e.target as Node)
      ) {
        setIsRoundSizePickerOpen(false);
      }
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    window.addEventListener('keydown', handleKey);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('fullscreenchange', handleFsChange);
      window.removeEventListener('keydown', handleKey);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isFullscreen, inspectingCell, showSettlementModal, isRoundSizePickerOpen]);

  const handleToggleFullscreen = async () => {
    if (!isFullscreen) {
      setIsFullscreen(true);
      try {
        if (arenaRef.current && arenaRef.current.requestFullscreen) {
          await arenaRef.current.requestFullscreen();
        }
      } catch {
        // Theater fixed fullscreen fallback works inside iframe
      }
    } else {
      setIsFullscreen(false);
      try {
        if (document.fullscreenElement) {
          await document.exitFullscreen();
        }
      } catch {
        // Ignore
      }
    }
  };

  const initLevelState = useCallback(
    (startImmediately: boolean, preserveRoundReveals = false) => {
      setRevealedCells(pickInitialCells(rules.gridSize, rules.initialRevealed));
      setPlayerRevealCount(0);
      setLastRevealedCell(null);
      setInspectingCell(null);
      setGuessInput('');
      setGuesses([]);
      setStatus(startImmediately ? 'PLAYING' : 'READY');
      setFloatingEffects([]);
      setHudPulse(null);
      setIntervalPrompt(null);
      setHintsUsed(0);
      setUnlockedClues([]);
      setRevealedCharIndices([]);
      setPatternUnlocked(false);
      setElapsedSeconds(0);
      setSessionTimeLimit(rules.timeLimitSeconds);
      if (preserveRoundReveals) {
        setSessionMaxReveals(roundMaxRevealsRef.current);
      } else {
        roundMaxRevealsRef.current = rules.maxReveals;
        setSessionMaxReveals(rules.maxReveals);
        isRoundActiveRef.current = false;
        setIsRoundActive(false);
      }
      setIsRightPanelOpen(false);
      setActiveConsoleTab('play');
      historyRecordedRef.current = false;
      roundLoggedToSessionRef.current = false;
      teamAwardedRef.current = false;
      lastMilestoneRef.current = 0;
    },
    [rules.gridSize, rules.initialRevealed, rules.timeLimitSeconds, rules.maxReveals]
  );

  useEffect(() => {
    const startImmediately = autoStartNextRef.current;
    autoStartNextRef.current = false;
    initLevelState(startImmediately, isRoundActiveRef.current);
  }, [
    level.id,
    rules.gridSize,
    rules.initialRevealed,
    rules.timeLimitSeconds,
    rules.maxReveals,
    initLevelState,
  ]);

  const handleStartPlay = () => {
    if (status !== 'READY') return;
    soundEngine.playFlip();
    setIsRoundSizePickerOpen(false);
    isRoundActiveRef.current = true;
    setIsRoundActive(true);
    roundMaxRevealsRef.current = sessionMaxReveals;
    setStatus('PLAYING');
  };

  useEffect(() => {
    if (status !== 'PLAYING') return;
    const timer = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [status]);

  useEffect(() => {
    if (status !== 'PLAYING' || elapsedSeconds === 0) return;

    if (sessionTimeLimit !== null) {
      const remaining = sessionTimeLimit - elapsedSeconds;
      if (remaining <= 0) {
        soundEngine.playTimeoutAlarm();
        setStatus('LOST');
        if (!isFullscreen) setIsRightPanelOpen(true);
        return;
      }

      if (timerSoundMode !== 'off') {
        if (remaining === 10) {
          soundEngine.playTimerWarning();
        } else if (remaining <= 10) {
          soundEngine.playTimerTick(remaining <= 5);
        } else if (timerSoundMode === 'always') {
          soundEngine.playTimerTick(false);
        }
      }
    } else if (timerSoundMode === 'always') {
      soundEngine.playTimerTick(false);
    }

    // Trigger simple time-elapsed reminder every 30 seconds during active gameplay
    if (elapsedSeconds % 30 === 0 && lastMilestoneRef.current !== elapsedSeconds) {
      lastMilestoneRef.current = elapsedSeconds;
      soundEngine.playIntervalChime();
      const key = Date.now();
      setIntervalPrompt({ key, seconds: elapsedSeconds });
      triggerHudPulse(
        t(`⏱️ 已過 ${elapsedSeconds} 秒`, `⏱️ ${elapsedSeconds}s Elapsed`),
        'bonus'
      );
      window.setTimeout(() => {
        setIntervalPrompt((curr) => (curr?.key === key ? null : curr));
      }, 3200);
    }
  }, [elapsedSeconds, sessionTimeLimit, status, timerSoundMode, isFullscreen, t, triggerHudPulse]);

  // Record history, session result, mark used, and award active team on WON/LOST
  useEffect(() => {
    if (status !== 'WON' && status !== 'LOST') return;

    const finalScore = status === 'WON' ? currentScore : 0;
    onMarkLevelUsed(level.id);

    if (!historyRecordedRef.current) {
      historyRecordedRef.current = true;
      onRecordHistory({
        id: `${level.id}-${Date.now()}`,
        levelId: level.id,
        levelTitle: level.title,
        answer: level.answer,
        won: status === 'WON',
        score: finalScore,
        revealsUsed: playerRevealCount,
        hintsUsed,
        guessesUsed: guesses.length,
        elapsedSeconds,
        gridSize: rules.gridSize,
        teamName: teamMode.enabled ? activeTeam?.name : undefined,
        playedAt: Date.now(),
      });
    }

    if (!roundLoggedToSessionRef.current) {
      roundLoggedToSessionRef.current = true;
      setSessionResults((prev) => [
        ...prev,
        {
          id: `${level.id}-${Date.now()}`,
          levelId: level.id,
          levelTitle: level.title,
          answer: level.answer,
          outcome: status,
          score: finalScore,
          revealsUsed: playerRevealCount,
          hintsUsed,
          guessesUsed: guesses.length,
          elapsedSeconds,
          teamName: teamMode.enabled ? activeTeam?.name : undefined,
        },
      ]);
    }

    if (status === 'WON' && teamMode.enabled && activeTeam && !teamAwardedRef.current) {
      teamAwardedRef.current = true;
      soundEngine.playTeamScore();
      onChangeTeamMode({
        ...teamMode,
        teams: teamMode.teams.map((t) =>
          t.id === activeTeam.id
            ? { ...t, score: t.score + currentScore, wins: t.wins + 1 }
            : t
        ),
      });
    }
  }, [
    status,
    level.id,
    level.title,
    level.answer,
    currentScore,
    playerRevealCount,
    hintsUsed,
    guesses.length,
    elapsedSeconds,
    rules.gridSize,
    teamMode,
    activeTeam,
    onChangeTeamMode,
    onMarkLevelUsed,
    onRecordHistory,
  ]);

  const canRevealMore =
    status === 'PLAYING' &&
    revealedCells.length < totalCells &&
    (sessionMaxReveals === null || playerRevealCount < sessionMaxReveals);

  const remainingReveals =
    sessionMaxReveals === null
      ? totalCells - revealedCells.length
      : Math.max(0, Math.min(sessionMaxReveals - playerRevealCount, totalCells - revealedCells.length));

  const remainingGuesses =
    rules.maxGuesses === null ? null : Math.max(0, rules.maxGuesses - wrongGuessesCount);

  const remainingHints = Math.max(0, rules.maxHints - hintsUsed);

  const handleRevealCell = (index: number) => {
    if (!canRevealMore || revealedCells.includes(index)) return;
    soundEngine.playFlip();
    setRevealedCells((prev) => [...prev, index]);
    setPlayerRevealCount((prev) => prev + 1);
    setLastRevealedCell(index);
    if (rules.revealPenalty > 0) {
      triggerCellEffect(index, `-${rules.revealPenalty} ${t('分', 'pts')}`, 'penalty');
      triggerHudPulse(
        t(`翻格 -${rules.revealPenalty} 分`, `Flip -${rules.revealPenalty} pts`),
        'penalty'
      );
    }
  };

  const handleInspectCell = (index: number) => {
    soundEngine.playZoom();
    setInspectingCell(index);
  };

  const handleToggleMute = () => {
    const next = !muted;
    soundEngine.muted = next;
    setMuted(next);
  };

  const handleCycleTimerSound = () => {
    const order: TimerSoundMode[] = ['always', 'final10', 'off'];
    const idx = order.indexOf(timerSoundMode);
    setTimerSoundMode(order[(idx + 1) % order.length]);
  };

  const rotateToNextTeam = () => {
    if (!teamMode.enabled || teamMode.teams.length < 2) return;
    const idx = teamMode.teams.findIndex((tItem) => tItem.id === teamMode.activeTeamId);
    const nextTeam = teamMode.teams[(idx + 1) % teamMode.teams.length];
    onChangeTeamMode({
      ...teamMode,
      activeTeamId: nextTeam.id,
    });
  };

  const handleManualCorrect = () => {
    if (status !== 'PLAYING') return;
    setGuesses((prev) => [
      {
        text: level.answer,
        isCorrect: true,
        feedback: t('主持人判定答對！', 'Marked correct by host!'),
        timestamp: Date.now(),
        teamName: teamMode.enabled ? activeTeam?.name : undefined,
      },
      ...prev,
    ]);
    setStatus('WON');
    triggerHudPulse(t(`過關 +${currentScore} 分`, `Clear +${currentScore} pts`), 'bonus');
    if (!isFullscreen) setIsRightPanelOpen(true);
    soundEngine.playWin();
  };

  const handleSkipLevel = () => {
    if (status !== 'READY' && status !== 'PLAYING') return;
    soundEngine.playWrong();
    onMarkLevelUsed(level.id);

    const willReachTarget =
      roundTargetImages !== null && sessionResults.length + 1 >= roundTargetImages;

    if (!roundLoggedToSessionRef.current) {
      roundLoggedToSessionRef.current = true;
      setSessionResults((prev) => [
        ...prev,
        {
          id: `${level.id}-skip-${Date.now()}`,
          levelId: level.id,
          levelTitle: level.title,
          answer: level.answer,
          outcome: 'SKIPPED',
          score: 0,
          revealsUsed: playerRevealCount,
          hintsUsed,
          guessesUsed: guesses.length,
          elapsedSeconds,
          teamName: teamMode.enabled ? activeTeam?.name : undefined,
        },
      ]);
    }

    if (willReachTarget) {
      isRoundActiveRef.current = false;
      setIsRoundActive(false);
      historyRecordedRef.current = true;
      onRecordHistory({
        id: `${level.id}-${Date.now()}`,
        levelId: level.id,
        levelTitle: level.title,
        answer: level.answer,
        won: false,
        score: 0,
        revealsUsed: playerRevealCount,
        hintsUsed,
        guessesUsed: guesses.length,
        elapsedSeconds,
        gridSize: rules.gridSize,
        teamName: teamMode.enabled ? activeTeam?.name : undefined,
        playedAt: Date.now(),
      });
      setStatus('LOST');
      setShowSettlementModal(true);
      return;
    }

    setSkipNotice(
      t(
        `已跳過上一題（正確答案：${level.answer}）`,
        `Skipped previous puzzle (Answer: ${level.answer})`
      )
    );
    autoStartNextRef.current = status === 'PLAYING' && isRoundActiveRef.current;
    onSelectNextLevel(level.id);
  };

  const handleNextImageInSession = () => {
    if (roundTargetImages !== null && sessionResults.length >= roundTargetImages) {
      handleEndRound();
      return;
    }
    setSkipNotice(null);
    onMarkLevelUsed(level.id);
    autoStartNextRef.current = isRoundActiveRef.current;
    onSelectNextLevel(level.id);
  };

  const handleEndRound = () => {
    isRoundActiveRef.current = false;
    setIsRoundActive(false);
    setIsRoundSizePickerOpen(false);
    if (status === 'PLAYING' && !roundLoggedToSessionRef.current) {
      onMarkLevelUsed(level.id);
      roundLoggedToSessionRef.current = true;
      historyRecordedRef.current = true;
      setSessionResults((prev) => [
        ...prev,
        {
          id: `${level.id}-end-${Date.now()}`,
          levelId: level.id,
          levelTitle: level.title,
          answer: level.answer,
          outcome: 'SKIPPED',
          score: 0,
          revealsUsed: playerRevealCount,
          hintsUsed,
          guessesUsed: guesses.length,
          elapsedSeconds,
          teamName: teamMode.enabled ? activeTeam?.name : undefined,
        },
      ]);
      onRecordHistory({
        id: `${level.id}-${Date.now()}`,
        levelId: level.id,
        levelTitle: level.title,
        answer: level.answer,
        won: false,
        score: 0,
        revealsUsed: playerRevealCount,
        hintsUsed,
        guessesUsed: guesses.length,
        elapsedSeconds,
        gridSize: rules.gridSize,
        teamName: teamMode.enabled ? activeTeam?.name : undefined,
        playedAt: Date.now(),
      });
      setStatus('LOST');
    }
    setShowSettlementModal(true);
  };

  const handleStartNewRound = () => {
    isRoundActiveRef.current = false;
    setIsRoundActive(false);
    setSessionResults([]);
    setShowSettlementModal(false);
    setSkipNotice(null);
    if (status === 'WON' || status === 'LOST') {
      onSelectNextLevel(level.id);
    } else {
      initLevelState(false, false);
    }
  };

  const handleSubmitGuess = (e: React.FormEvent) => {
    e.preventDefault();
    if (status !== 'PLAYING') return;
    const trimmed = guessInput.trim();
    if (!trimmed) return;

    const evaluation = evaluateGuess(trimmed, level.answer, level.aliases, lang);
    const entry: GuessEntry = {
      text: trimmed,
      isCorrect: evaluation.isCorrect,
      feedback: evaluation.feedback,
      timestamp: Date.now(),
      teamName: teamMode.enabled ? activeTeam?.name : undefined,
    };

    const nextGuesses = [entry, ...guesses];
    setGuesses(nextGuesses);
    setGuessInput('');

    if (evaluation.isCorrect) {
      setStatus('WON');
      triggerHudPulse(t(`答對 +${currentScore} 分`, `Correct +${currentScore} pts`), 'bonus');
      if (!isFullscreen) setIsRightPanelOpen(true);
      soundEngine.playWin();
    } else {
      const nextWrong = wrongGuessesCount + 1;
      setWrongShakeKey((k) => k + 1);
      if (rules.wrongGuessPenalty > 0) {
        triggerHudPulse(
          t(`猜錯 -${rules.wrongGuessPenalty} 分`, `Miss -${rules.wrongGuessPenalty} pts`),
          'penalty'
        );
      }
      if (rules.maxGuesses !== null && nextWrong >= rules.maxGuesses) {
        setStatus('LOST');
        if (!isFullscreen) setIsRightPanelOpen(true);
        soundEngine.playLose();
      } else {
        soundEngine.playWrong();
        if (teamMode.enabled && teamMode.autoRotateOnWrong) {
          rotateToNextTeam();
        }
        inputRef.current?.focus();
      }
    }
  };

  const availableCustomClues = useMemo(() => {
    const base = level.hints.filter((h) => h.trim().length > 0);
    if (base.length > 0) return base;
    const charLen = Array.from(level.answer.trim()).length;
    const catLabel = translateCategory(level.category, lang);
    return [
      t(
        `此題目屬於「${catLabel}」分類，答案共有 ${charLen} 個字。`,
        `Category: "${catLabel}". The answer has ${charLen} character(s).`
      ),
      t(
        `仔細觀察已揭露區塊的材質、光影與輪廓比例，試著點開格子全幅放大檢視！`,
        `Look closely at textures, lighting, and proportions — click any revealed tile to zoom in full-screen!`
      ),
    ];
  }, [level.hints, level.category, level.answer, lang, t]);

  const canUseClueHint =
    status === 'PLAYING' &&
    remainingHints > 0 &&
    unlockedClues.length < availableCustomClues.length;

  const handleUseClueHint = (autoExpand = false) => {
    if (!canUseClueHint) {
      if (autoExpand) {
        setActiveConsoleTab('play');
        setIsRightPanelOpen(true);
      }
      return;
    }
    soundEngine.playHint();
    const nextClue = availableCustomClues[unlockedClues.length];
    setUnlockedClues((prev) => [...prev, nextClue]);
    setHintsUsed((prev) => prev + 1);
    if (rules.hintPenalty > 0) {
      triggerHudPulse(t(`線索提示 -${rules.hintPenalty} 分`, `Clue -${rules.hintPenalty} pts`), 'penalty');
    }
    if (autoExpand) {
      setActiveConsoleTab('play');
      setIsRightPanelOpen(true);
    }
  };

  const answerChars = useMemo(() => Array.from(level.answer.trim()), [level.answer]);
  const unrevealedCharPositions = useMemo(
    () =>
      answerChars
        .map((ch, idx) => ({ ch, idx }))
        .filter((item) => item.ch !== ' ' && !revealedCharIndices.includes(item.idx))
        .map((item) => item.idx),
    [answerChars, revealedCharIndices]
  );

  const canUsePatternHint =
    status === 'PLAYING' &&
    remainingHints > 0 &&
    (!patternUnlocked || unrevealedCharPositions.length > 1);

  const handleUsePatternHint = (autoExpand = false) => {
    if (!canUsePatternHint) {
      if (autoExpand) {
        setActiveConsoleTab('play');
        setIsRightPanelOpen(true);
      }
      return;
    }
    soundEngine.playHint();
    if (!patternUnlocked) {
      setPatternUnlocked(true);
      if (unrevealedCharPositions.length > 1) {
        const pick = unrevealedCharPositions[0];
        setRevealedCharIndices((prev) => [...prev, pick]);
      }
    } else if (unrevealedCharPositions.length > 0) {
      const rand =
        unrevealedCharPositions[Math.floor(Math.random() * unrevealedCharPositions.length)];
      setRevealedCharIndices((prev) => [...prev, rand]);
    }
    setHintsUsed((prev) => prev + 1);
    if (rules.hintPenalty > 0) {
      triggerHudPulse(t(`字元提示 -${rules.hintPenalty} 分`, `Letter -${rules.hintPenalty} pts`), 'penalty');
    }
    if (autoExpand) {
      setActiveConsoleTab('play');
      setIsRightPanelOpen(true);
    }
  };

  const unrevealedGridIndices = useMemo(
    () =>
      Array.from({ length: totalCells }, (_, i) => i).filter(
        (i) => !revealedCells.includes(i)
      ),
    [totalCells, revealedCells]
  );

  const canUseLuckyRevealHint =
    status === 'PLAYING' && remainingHints > 0 && unrevealedGridIndices.length > 0;

  const handleUseLuckyReveal = () => {
    if (!canUseLuckyRevealHint) return;
    soundEngine.playFlip();
    const pick =
      unrevealedGridIndices[Math.floor(Math.random() * unrevealedGridIndices.length)];
    setRevealedCells((prev) => [...prev, pick]);
    setLastRevealedCell(pick);
    setHintsUsed((prev) => prev + 1);
    if (rules.hintPenalty > 0) {
      triggerCellEffect(pick, t(`提示 -${rules.hintPenalty}`, `Hint -${rules.hintPenalty}`), 'penalty');
      triggerHudPulse(t(`智慧開格 -${rules.hintPenalty} 分`, `Auto-Reveal -${rules.hintPenalty} pts`), 'penalty');
    }
  };

  const remainingTime =
    sessionTimeLimit !== null ? Math.max(0, sessionTimeLimit - elapsedSeconds) : null;

  const timerSoundLabel =
    timerSoundMode === 'always'
      ? t('滴答聲：全程', 'Tick Sound: Always')
      : timerSoundMode === 'final10'
      ? t('滴答聲：末10秒', 'Tick Sound: Last 10s')
      : t('滴答聲：關閉', 'Tick Sound: Off');

  const sessionWonCount = sessionResults.filter((r) => r.outcome === 'WON').length;

  const arenaWrapperClass = isFullscreen
    ? isDark
      ? 'fixed inset-0 z-40 bg-[#050507]/95 backdrop-blur-2xl text-[#F5F5F7] flex flex-col justify-between p-2 sm:p-4 overflow-y-auto'
      : 'fixed inset-0 z-40 bg-[#F2F2F7]/95 backdrop-blur-2xl text-[#1D1D1F] flex flex-col justify-between p-2 sm:p-4 overflow-y-auto'
    : 'max-w-[1440px] mx-auto px-4 sm:px-6 py-4 sm:py-5 space-y-4';

  const controlBarStyle: React.CSSProperties = {
    width: '100%',
    maxWidth: `min(100%, max(560px, calc((100vh - ${isFullscreen ? 132 : 235}px) * ${boardAspectRatio})))`,
  };

  return (
    <div ref={arenaRef} className={arenaWrapperClass}>
      {/* Top Level Context & Compact HUD */}
      <div
        className={`flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${
          isFullscreen
            ? 'pb-2 border-b border-black/10 dark:border-white/10'
            : 'pb-3 border-b border-black/8 dark:border-white/10'
        }`}
      >
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#6E6E73] dark:text-[#A1A1A6]">
            <span className="font-mono-num">
              {t('關卡', 'Puzzle')} {String(levelIndex + 1).padStart(2, '0')}/
              {String(totalLevels).padStart(2, '0')}
            </span>
            <span aria-hidden="true">·</span>
            <span>{translateCategory(level.category, lang)}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-num">
              {rules.gridSize}×{rules.gridSize} (
              {level.imageFit === 'contain' ? t('原圖比例', 'Original Ratio') : '16:9'})
            </span>
            {roundTargetImages !== null && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num font-semibold text-[#B91C1C] dark:text-[#FF6961]">
                  {t(
                    `回合第 ${Math.min(
                      roundTargetImages,
                      sessionResults.length + (status === 'WON' || status === 'LOST' ? 0 : 1)
                    )}/${roundTargetImages} 張`,
                    `Round ${Math.min(
                      roundTargetImages,
                      sessionResults.length + (status === 'WON' || status === 'LOST' ? 0 : 1)
                    )}/${roundTargetImages}`
                  )}
                </span>
              </>
            )}
            {sessionResults.length > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num font-medium text-[#0F7A52] dark:text-[#34D399]">
                  {t(
                    `已答對 ${sessionWonCount}/${sessionResults.length} 張`,
                    `Solved ${sessionWonCount}/${sessionResults.length}`
                  )}
                </span>
              </>
            )}
            {teamMode.enabled && activeTeam && (
              <>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => {
                    setActiveConsoleTab('team');
                    setIsRightPanelOpen(true);
                  }}
                  className="font-semibold text-[#B91C1C] dark:text-[#E5C77B] hover:underline cursor-pointer"
                >
                  {activeTeam.name} ({activeTeam.score} {t('分', 'pts')})
                </button>
              </>
            )}
            {ruleOverride.enabled && (
              <>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={onOpenRules}
                  className="text-[#B91C1C] dark:text-[#FF6961] underline underline-offset-2 cursor-pointer"
                >
                  {t('全域規則覆寫中', 'Global Rules Active')}
                </button>
              </>
            )}
          </div>
          <h1 className="font-display font-bold tracking-tight text-xl sm:text-2xl text-[#1D1D1F] dark:text-[#F5F5F7]">
            {status === 'WON' || status === 'LOST'
              ? level.title
              : t(
                  `猜圖題目 #${String(levelIndex + 1).padStart(2, '0')}`,
                  `Mystery Image #${String(levelIndex + 1).padStart(2, '0')}`
                )}
          </h1>
        </div>

        {/* Live Telemetry & Fullscreen / Timer Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="apple-glass relative flex flex-wrap items-center gap-3.5 rounded-2xl px-3.5 py-1.5 border text-[#1D1D1F] dark:text-[#F5F5F7]">
            {/* Floating HUD Score Pulse */}
            <AnimatePresence>
              {hudPulse && (
                <motion.div
                  key={hudPulse.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: -16 }}
                  exit={{ opacity: 0, y: -26 }}
                  transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
                  className={`pointer-events-none absolute -top-3 left-2 px-2.5 py-0.5 rounded-full font-mono-num text-[11px] font-bold shadow-md whitespace-nowrap z-30 ${
                    hudPulse.tone === 'penalty'
                      ? 'bg-[#B91C1C] text-white'
                      : 'bg-[#0F7A52] text-white'
                  }`}
                >
                  {hudPulse.text}
                </motion.div>
              )}
            </AnimatePresence>

            <div>
              <div className="text-[10px] text-[#6E6E73] dark:text-[#A1A1A6]">
                {t('即時積分', 'Live Score')}
              </div>
              <div className="font-mono-num text-sm font-semibold flex items-center gap-1">
                <span>{status === 'LOST' ? 0 : currentScore}</span>
                {status !== 'LOST' && scoreBreakdown.timeDelta !== 0 && (
                  <span
                    title={t('計時對積分的動態加成或超時扣分', 'Dynamic time bonus or overtime decay')}
                    className={`text-[10px] font-normal ${
                      scoreBreakdown.timeDelta > 0
                        ? 'text-[#0F7A52] dark:text-[#34D399]'
                        : 'text-[#DC2626] dark:text-[#F87171]'
                    }`}
                  >
                    ({scoreBreakdown.timeDelta > 0 ? `+${scoreBreakdown.timeDelta}` : scoreBreakdown.timeDelta})
                  </span>
                )}
              </div>
            </div>
            <div className="w-px h-5 bg-black/10 dark:bg-white/15" />
            <div className="flex items-center gap-1.5">
              <div>
                <div className="text-[10px] text-[#6E6E73] dark:text-[#A1A1A6]">
                  {t('可翻格', 'Reveals')}
                </div>
                <div className="font-mono-num text-sm font-semibold">
                  {sessionMaxReveals === null
                    ? t(`無限 (${remainingReveals})`, `Unlimited (${remainingReveals})`)
                    : `${remainingReveals}/${sessionMaxReveals}`}
                </div>
              </div>
              {status === 'READY' && !isRoundActive && (
                <select
                  aria-label={t('設定本局可翻格次數', 'Set max reveals for this round')}
                  value={sessionMaxReveals === null ? 'unlimited' : String(sessionMaxReveals)}
                  onChange={(e) =>
                    handleUpdateSessionMaxReveals(
                      e.target.value === 'unlimited' ? null : Number(e.target.value)
                    )
                  }
                  className="apple-glass-subtle px-1.5 py-0.5 text-[11px] font-mono-num rounded-lg border border-black/10 dark:border-white/15 text-[#1D1D1F] dark:text-[#F5F5F7] cursor-pointer"
                >
                  <option value="unlimited">{t('無限', 'Unlimited')}</option>
                  {[4, 6, 8, 10, 12, 16, 20, 25, 30].map((n) => (
                    <option key={n} value={n}>
                      {t(`${n}格`, `${n}`)}
                    </option>
                  ))}
                </select>
              )}
            </div>
            <div className="w-px h-5 bg-black/10 dark:bg-white/15" />
            <div>
              <div className="text-[10px] text-[#6E6E73] dark:text-[#A1A1A6]">
                {t('機會', 'Guesses')}
              </div>
              <div className="font-mono-num text-sm font-semibold">
                {remainingGuesses === null ? t('不限', 'Unlim.') : t(`${remainingGuesses}次`, `${remainingGuesses}`)}
              </div>
            </div>
            <div className="w-px h-5 bg-black/10 dark:bg-white/15" />
            <div className="flex items-center gap-2">
              <div>
                <div className="text-[10px] flex items-center gap-1 text-[#6E6E73] dark:text-[#A1A1A6]">
                  <Clock className="w-3 h-3" />
                  {remainingTime !== null ? t('倒數', 'Countdown') : t('計時', 'Timer')}
                </div>
                <div
                  className={`font-mono-num text-sm font-semibold ${
                    remainingTime !== null && remainingTime <= 10 && status === 'PLAYING'
                      ? 'text-[#DC2626] dark:text-[#F87171]'
                      : ''
                  }`}
                >
                  {remainingTime !== null ? `${remainingTime}s` : formatTimeMMSS(elapsedSeconds)}
                </div>
              </div>
              {(status === 'READY' || status === 'PLAYING') && (
                <select
                  aria-label={t('快速設定本局倒數秒數', 'Quick set countdown seconds')}
                  value={sessionTimeLimit === null ? 'none' : String(sessionTimeLimit)}
                  onChange={(e) => {
                    const val = e.target.value;
                    setElapsedSeconds(0);
                    setSessionTimeLimit(val === 'none' ? null : Number(val));
                  }}
                  className="apple-glass-subtle px-1.5 py-0.5 text-[11px] font-mono-num rounded-lg border border-black/10 dark:border-white/15 text-[#1D1D1F] dark:text-[#F5F5F7] cursor-pointer"
                >
                  <option value="none">{t('正計時', 'Stopwatch')}</option>
                  <option value="30">30s</option>
                  <option value="60">60s</option>
                  <option value="90">90s</option>
                  <option value="120">120s</option>
                </select>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {isFullscreen && (
              <button
                type="button"
                onClick={toggleLang}
                title={t('切換為英文介面', 'Switch to Traditional Chinese')}
                className="apple-glass px-2.5 py-2 rounded-xl border text-[#1D1D1F] dark:text-[#F5F5F7] hover:bg-white/90 dark:hover:bg-white/15 cursor-pointer transition-colors flex items-center gap-1 text-xs font-semibold whitespace-nowrap"
              >
                <Globe className="w-3.5 h-3.5" />
                <span>{lang === 'zh-TW' ? 'EN' : '繁中'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={toggleTheme}
              title={isDark ? t('切換亮色主題', 'Switch to Light Mode') : t('切換暗黑主題', 'Switch to Dark Mode')}
              aria-label={isDark ? t('切換亮色主題', 'Switch to Light Mode') : t('切換暗黑主題', 'Switch to Dark Mode')}
              className="apple-glass p-2 rounded-xl border text-[#1D1D1F] dark:text-[#F5F5F7] hover:bg-white/90 dark:hover:bg-white/15 cursor-pointer transition-colors"
            >
              {isDark ? <Sun className="w-4 h-4 text-[#FBBF24]" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={handleToggleFullscreen}
              title={isFullscreen ? t('退出全螢幕', 'Exit Fullscreen') : t('全螢幕放大遊玩', 'Fullscreen Mode')}
              aria-label={isFullscreen ? t('退出全螢幕', 'Exit Fullscreen') : t('全螢幕放大遊玩', 'Fullscreen Mode')}
              className={`px-3 py-2 rounded-xl border cursor-pointer transition-colors flex items-center gap-1 text-xs font-semibold whitespace-nowrap shadow-xs ${
                isFullscreen
                  ? 'bg-[#B91C1C] border-[#B91C1C] text-white hover:bg-[#991B1B]'
                  : 'bg-[#14452F] border-[#14452F] text-white hover:bg-[#0F3625]'
              }`}
            >
              {isFullscreen ? (
                <>
                  <Minimize2 className="w-3.5 h-3.5" />
                  <span>{t('退出全螢幕', 'Exit Fullscreen')}</span>
                </>
              ) : (
                <>
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>{t('全螢幕', 'Fullscreen')}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleCycleTimerSound}
              title={timerSoundLabel}
              aria-label={timerSoundLabel}
              className="apple-glass px-2.5 py-2 rounded-xl border text-[#1D1D1F] dark:text-[#F5F5F7] hover:bg-white/90 dark:hover:bg-white/15 cursor-pointer transition-colors flex items-center gap-1 text-xs whitespace-nowrap"
            >
              {timerSoundMode === 'off' ? (
                <BellOff className="w-3.5 h-3.5 opacity-60" />
              ) : (
                <Bell className="w-3.5 h-3.5 text-[#C89B3C]" />
              )}
              <span className="hidden xl:inline">
                {timerSoundMode === 'always'
                  ? t('全程滴答', 'Tick: Always')
                  : timerSoundMode === 'final10'
                  ? t('末10秒音', 'Last 10s')
                  : t('計時靜音', 'Tick: Off')}
              </span>
            </button>

            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={muted ? t('開啟音效', 'Unmute audio') : t('靜音', 'Mute audio')}
              title={muted ? t('開啟音效', 'Unmute audio') : t('靜音', 'Mute audio')}
              className="apple-glass p-2 rounded-xl border text-[#1D1D1F] dark:text-[#F5F5F7] hover:bg-white/90 dark:hover:bg-white/15 cursor-pointer transition-colors"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => initLevelState(false, isRoundActive)}
              aria-label={t('重置本題', 'Reset puzzle')}
              title={t('重置本題', 'Reset puzzle')}
              className="apple-glass p-2 rounded-xl border text-[#1D1D1F] dark:text-[#F5F5F7] hover:bg-white/90 dark:hover:bg-white/15 cursor-pointer transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => onSelectPrevLevel()}
              aria-label={t('上一關', 'Previous puzzle')}
              title={t('上一關', 'Previous puzzle')}
              className="apple-glass p-2 rounded-xl border text-[#1D1D1F] dark:text-[#F5F5F7] hover:bg-white/90 dark:hover:bg-white/15 cursor-pointer transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => onSelectNextLevel()}
              aria-label={t('下一關', 'Next puzzle')}
              title={t('下一關', 'Next puzzle')}
              className="apple-glass p-2 rounded-xl border text-[#1D1D1F] dark:text-[#F5F5F7] hover:bg-white/90 dark:hover:bg-white/15 cursor-pointer transition-colors"
            >
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Non-blocking Skip Notice */}
      {skipNotice && (
        <div className="apple-glass px-4 py-2 rounded-xl border text-xs text-[#1D1D1F] dark:text-[#F5F5F7] flex items-center justify-between gap-3">
          <span>{skipNotice}</span>
          <button
            type="button"
            onClick={() => setSkipNotice(null)}
            className="opacity-70 hover:opacity-100 cursor-pointer shrink-0"
          >
            {t('關閉', 'Close')}
          </button>
        </div>
      )}

      {/* Main Arena: Maximized 16:9 Grid + Slim Collapsible Right Rail */}
      <div
        className={`grid grid-cols-1 gap-4 items-start ${
          isFullscreen ? 'flex-1 min-h-0' : ''
        } ${
          isRightPanelOpen
            ? 'lg:grid-cols-[minmax(0,1fr)_360px]'
            : 'lg:grid-cols-[minmax(0,1fr)_64px]'
        }`}
      >
        <div className="space-y-2.5 min-w-0">
          <PuzzleGrid
            imageUrl={level.imageUrl}
            imageFit={level.imageFit}
            boardAspectRatio={boardAspectRatio}
            title={level.title}
            answer={level.answer}
            gridSize={rules.gridSize}
            revealedCells={revealedCells}
            cellMacroZoom={rules.cellMacroZoom}
            status={status}
            canRevealMore={canRevealMore}
            lastRevealedCell={lastRevealedCell}
            floatingEffects={floatingEffects}
            isFullscreen={isFullscreen}
            sessionMaxReveals={sessionMaxReveals}
            onChangeMaxReveals={isRoundActive ? undefined : handleUpdateSessionMaxReveals}
            roundTargetImages={roundTargetImages}
            onChangeRoundTargetImages={isRoundActive ? undefined : handleUpdateRoundTargetImages}
            intervalPrompt={intervalPrompt}
            onStartPlay={handleStartPlay}
            onRevealCell={handleRevealCell}
            onInspectCell={handleInspectCell}
          />

          {/* Manual Control Bar matching board width */}
          <div
            style={controlBarStyle}
            className="apple-glass mx-auto rounded-2xl border p-2.5 flex flex-wrap items-center justify-between gap-2"
          >
            <div className="flex flex-wrap items-center gap-2">
              {status === 'READY' && (
                <button
                  type="button"
                  onClick={handleStartPlay}
                  className="px-4 py-1.5 rounded-xl bg-[#B91C1C] hover:bg-[#991B1B] text-white text-xs sm:text-sm font-semibold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shadow-xs"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  {t('開始遊玩', 'Start Game')}
                </button>
              )}

              {status === 'READY' && !isRoundActive && (
                <div className="relative" ref={roundPickerRef}>
                  <button
                    type="button"
                    onClick={() => setIsRoundSizePickerOpen((prev) => !prev)}
                    aria-expanded={isRoundSizePickerOpen}
                    className={`px-3.5 py-1.5 rounded-xl border text-xs sm:text-sm font-semibold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                      roundTargetImages !== null
                        ? 'bg-[#FEF3C7]/85 dark:bg-[#F59E0B]/20 border-[#D97706]/40 text-[#92400E] dark:text-[#FBBF24] hover:bg-[#FDE68A]/90 dark:hover:bg-[#F59E0B]/30'
                        : 'apple-glass-subtle border-black/10 dark:border-white/15 text-[#1D1D1F] dark:text-[#F5F5F7] hover:bg-white/80 dark:hover:bg-white/15'
                    }`}
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span>
                      {roundTargetImages === null
                        ? t('回合張數：不限', 'Round Size: Unlimited')
                        : t(`回合張數：${roundTargetImages} 張`, `Round Size: ${roundTargetImages}`)}
                    </span>
                    <ChevronDown className="w-3.5 h-3.5 opacity-80" />
                  </button>

                  {isRoundSizePickerOpen && (
                    <div className="apple-glass absolute bottom-full left-0 mb-2 w-72 rounded-2xl border p-3.5 shadow-2xl z-30 space-y-3 text-[#1D1D1F] dark:text-[#F5F5F7]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold">
                          {t('選擇每回合圖片張數', 'Images per Round')}
                        </span>
                        <span className="text-[11px] text-[#6E6E73] dark:text-[#A1A1A6] font-mono-num">
                          {t(`題庫尚餘 ${totalLevels} 張`, `${totalLevels} available`)}
                        </span>
                      </div>

                      <div className="grid grid-cols-5 gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleUpdateRoundTargetImages(null)}
                          className={`col-span-2 px-2 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer transition-colors ${
                            roundTargetImages === null
                              ? 'bg-[#B91C1C] border-[#B91C1C] text-white'
                              : 'apple-glass-subtle border-black/10 dark:border-white/15 text-[#1D1D1F] dark:text-[#F5F5F7] hover:bg-white/80 dark:hover:bg-white/15'
                          }`}
                        >
                          {t('不限', 'Unlimited')}
                        </button>
                        {[1, 2, 3, 5, 8, 10, 12, 15].map((count) => (
                          <button
                            key={count}
                            type="button"
                            onClick={() => handleUpdateRoundTargetImages(count)}
                            className={`px-2 py-1.5 rounded-xl text-xs font-mono-num font-semibold border cursor-pointer transition-colors ${
                              roundTargetImages === count
                                ? 'bg-[#B91C1C] border-[#B91C1C] text-white'
                                : 'apple-glass-subtle border-black/10 dark:border-white/15 text-[#1D1D1F] dark:text-[#F5F5F7] hover:bg-white/80 dark:hover:bg-white/15'
                            }`}
                          >
                            {count}
                          </button>
                        ))}
                      </div>

                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          const parsed = Number.parseInt(customRoundSizeInput, 10);
                          if (!Number.isNaN(parsed) && parsed >= 1 && parsed <= 99) {
                            handleUpdateRoundTargetImages(parsed);
                          }
                        }}
                        className="flex items-center gap-1.5 pt-2 border-t border-black/10 dark:border-white/10"
                      >
                        <input
                          type="number"
                          min={1}
                          max={99}
                          value={customRoundSizeInput}
                          onChange={(e) => setCustomRoundSizeInput(e.target.value)}
                          placeholder={t('自訂張數 (1-99)', 'Custom (1-99)')}
                          className="apple-glass-subtle flex-1 min-w-0 px-2.5 py-1.5 text-xs font-mono-num rounded-xl border border-black/10 dark:border-white/15 text-[#1D1D1F] dark:text-[#F5F5F7] placeholder:text-[#8E8E93] focus:outline-none"
                        />
                        <button
                          type="submit"
                          className="px-3 py-1.5 rounded-xl bg-[#14452F] hover:bg-[#0F3625] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                        >
                          {t('套用', 'Apply')}
                        </button>
                      </form>
                    </div>
                  )}
                </div>
              )}

              {status === 'PLAYING' && (
                <button
                  type="button"
                  onClick={handleManualCorrect}
                  className="px-4 py-1.5 rounded-xl bg-[#0F7A52] hover:bg-[#0B6141] text-white text-xs sm:text-sm font-semibold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shadow-xs"
                >
                  <Check className="w-4 h-4" />
                  {t('答對了', 'Correct')}
                </button>
              )}

              {(status === 'WON' || status === 'LOST') &&
                (roundTargetImages !== null && sessionResults.length >= roundTargetImages ? (
                  <button
                    type="button"
                    onClick={handleEndRound}
                    className="px-4 py-1.5 rounded-xl bg-[#C89B3C] hover:bg-[#B4892E] text-[#111315] text-xs sm:text-sm font-bold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
                  >
                    <Flag className="w-4 h-4" />
                    {t(
                      `查看回合結算 (${sessionResults.length}/${roundTargetImages})`,
                      `Round Summary (${sessionResults.length}/${roundTargetImages})`
                    )}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleNextImageInSession}
                    className="px-4 py-1.5 rounded-xl bg-[#B91C1C] hover:bg-[#991B1B] text-white text-xs sm:text-sm font-semibold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
                  >
                    <ArrowRight className="w-4 h-4" />
                    {roundTargetImages !== null
                      ? t(
                          `下一張圖片 (${Math.min(roundTargetImages, sessionResults.length + 1)}/${roundTargetImages})`,
                          `Next Image (${Math.min(roundTargetImages, sessionResults.length + 1)}/${roundTargetImages})`
                        )
                      : t('下一張圖片', 'Next Image')}
                  </button>
                ))}

              {(status === 'READY' || status === 'PLAYING') && (
                <button
                  type="button"
                  onClick={handleSkipLevel}
                  className="apple-glass-subtle px-3.5 py-1.5 rounded-xl border border-black/10 dark:border-white/15 text-[#1D1D1F] dark:text-[#F5F5F7] hover:bg-white/80 dark:hover:bg-white/15 text-xs sm:text-sm font-medium flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                  {t('跳過', 'Skip')}
                </button>
              )}

              {(status === 'WON' || status === 'LOST') && (
                <button
                  type="button"
                  onClick={() => initLevelState(true, true)}
                  className="apple-glass-subtle px-3.5 py-1.5 rounded-xl border border-black/10 dark:border-white/15 text-[#1D1D1F] dark:text-[#F5F5F7] hover:bg-white/80 dark:hover:bg-white/15 text-xs sm:text-sm font-medium flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  {t('重玩這張', 'Replay')}
                </button>
              )}

              {(status === 'WON' || status === 'LOST') && (
                <span
                  className={`text-xs font-semibold px-2 ${
                    status === 'WON'
                      ? 'text-[#0F7A52] dark:text-[#34D399]'
                      : 'text-[#DC2626] dark:text-[#F87171]'
                  }`}
                >
                  {t('答案：', 'Answer: ')}
                  {level.answer}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={handleEndRound}
              className="px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ml-auto bg-[#14452F] hover:bg-[#0E3322] dark:bg-[#E5C77B] dark:hover:bg-[#D4B568] text-white dark:text-[#111315]"
            >
              <Flag className="w-3.5 h-3.5" />
              {t('結束回合', 'End Round')}
            </button>
          </div>
        </div>

        {/* Slim Minimized Right Dock (Default at Game Start) */}
        {!isRightPanelOpen ? (
          <aside
            aria-label={t('精簡功能工具列', 'Compact toolbar')}
            className="apple-glass rounded-2xl border p-1.5 flex lg:flex-col items-center justify-between lg:justify-start gap-1.5 overflow-x-auto lg:overflow-visible"
          >
            <button
              type="button"
              onClick={() => {
                setActiveConsoleTab('play');
                setIsRightPanelOpen(true);
              }}
              title={t('展開作答與提示面板', 'Expand guess & hints panel')}
              className="w-12 lg:w-full py-2 px-1 rounded-xl bg-[#14452F] text-white hover:bg-[#1B593D] flex flex-col items-center gap-0.5 cursor-pointer transition-colors shrink-0"
            >
              <PanelRightOpen className="w-4 h-4" />
              <span className="text-[10px] font-medium whitespace-nowrap">
                {t('展開', 'Expand')}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveConsoleTab('play');
                setIsRightPanelOpen(true);
                window.setTimeout(() => inputRef.current?.focus(), 60);
              }}
              title={t('輸入答案作答', 'Type an answer')}
              className="w-12 lg:w-full py-2 px-1 rounded-xl bg-[#B91C1C] text-white hover:bg-[#991B1B] flex flex-col items-center gap-0.5 cursor-pointer transition-colors shrink-0"
            >
              <Send className="w-4 h-4" />
              <span className="text-[10px] font-semibold whitespace-nowrap">
                {t('作答', 'Guess')}
              </span>
            </button>

            <div className="w-px h-7 lg:w-full lg:h-px shrink-0 bg-black/10 dark:bg-white/10" />

            <button
              type="button"
              disabled={!canUseClueHint && unlockedClues.length === 0}
              onClick={() => handleUseClueHint(true)}
              title={t(
                `文字線索 (${unlockedClues.length}/${availableCustomClues.length})`,
                `Text Clue (${unlockedClues.length}/${availableCustomClues.length})`
              )}
              className="w-12 lg:w-full py-2 px-1 rounded-xl disabled:opacity-40 flex flex-col items-center gap-0.5 cursor-pointer transition-colors shrink-0 text-[#1D1D1F] dark:text-[#F5F5F7] hover:bg-black/5 dark:hover:bg-white/10"
            >
              <HelpCircle className="w-4 h-4 text-[#B91C1C] dark:text-[#FF6961]" />
              <span className="text-[10px] font-medium whitespace-nowrap">
                {t('線索', 'Clue')}
              </span>
              {unlockedClues.length > 0 && (
                <span className="font-mono-num text-[9px] opacity-75">
                  {unlockedClues.length}/{availableCustomClues.length}
                </span>
              )}
            </button>

            <button
              type="button"
              disabled={!canUsePatternHint && !patternUnlocked}
              onClick={() => handleUsePatternHint(true)}
              title={t('字數與提示字元', 'Word length & letter reveal')}
              className="w-12 lg:w-full py-2 px-1 rounded-xl disabled:opacity-40 flex flex-col items-center gap-0.5 cursor-pointer transition-colors shrink-0 text-[#1D1D1F] dark:text-[#F5F5F7] hover:bg-black/5 dark:hover:bg-white/10"
            >
              <Type className="w-4 h-4 text-[#B91C1C] dark:text-[#FF6961]" />
              <span className="text-[10px] font-medium whitespace-nowrap">
                {t('字數', 'Letters')}
              </span>
            </button>

            <button
              type="button"
              disabled={!canUseLuckyRevealHint}
              onClick={handleUseLuckyReveal}
              title={t(
                `智慧開格（剩餘提示 ${remainingHints} 次）`,
                `Random Tile Reveal (${remainingHints} hints left)`
              )}
              className="w-12 lg:w-full py-2 px-1 rounded-xl disabled:opacity-40 flex flex-col items-center gap-0.5 cursor-pointer transition-colors shrink-0 text-[#1D1D1F] dark:text-[#F5F5F7] hover:bg-black/5 dark:hover:bg-white/10"
            >
              <Sparkles className="w-4 h-4 text-[#C89B3C]" />
              <span className="text-[10px] font-medium whitespace-nowrap">
                {t('開格', 'Reveal')}
              </span>
            </button>

            <div className="w-px h-7 lg:w-full lg:h-px shrink-0 bg-black/10 dark:bg-white/10" />

            <button
              type="button"
              onClick={() => {
                setActiveConsoleTab('team');
                setIsRightPanelOpen(true);
              }}
              title={t('分隊計分板', 'Team Scoreboard')}
              className={`w-12 lg:w-full py-2 px-1 rounded-xl flex flex-col items-center gap-0.5 cursor-pointer transition-colors shrink-0 ${
                teamMode.enabled
                  ? 'bg-[#B91C1C]/15 text-[#B91C1C] dark:text-[#FF6961]'
                  : 'text-[#1D1D1F] dark:text-[#F5F5F7] hover:bg-black/5 dark:hover:bg-white/10'
              }`}
            >
              <Users className="w-4 h-4" />
              <span className="text-[10px] font-medium whitespace-nowrap">
                {t('分隊', 'Teams')}
              </span>
            </button>
          </aside>
        ) : (
          /* Expanded Right Console */
          <aside className="space-y-4 text-[#1D1D1F] dark:text-[#F5F5F7]">
            <div className="apple-glass flex items-center justify-between gap-2 rounded-2xl border p-1.5">
              <div className="flex items-center gap-1 flex-1">
                <button
                  type="button"
                  onClick={() => setActiveConsoleTab('play')}
                  className={`flex-1 py-1.5 px-3 text-xs font-semibold rounded-xl cursor-pointer transition-colors whitespace-nowrap ${
                    activeConsoleTab === 'play'
                      ? 'bg-[#14452F] text-white'
                      : 'text-[#6E6E73] dark:text-[#A1A1A6] hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7]'
                  }`}
                >
                  {t('猜題與提示', 'Guess & Hints')}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveConsoleTab('team')}
                  className={`flex-1 py-1.5 px-3 text-xs font-semibold rounded-xl cursor-pointer transition-colors whitespace-nowrap ${
                    activeConsoleTab === 'team'
                      ? 'bg-[#14452F] text-white'
                      : 'text-[#6E6E73] dark:text-[#A1A1A6] hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7]'
                  }`}
                >
                  {t('分隊計分', 'Teams')} {teamMode.enabled ? `(${teamMode.teams.length})` : ''}
                </button>
              </div>
              <button
                type="button"
                onClick={() => setIsRightPanelOpen(false)}
                title={t('縮至最細工具列', 'Collapse to compact dock')}
                aria-label={t('收合右側面板', 'Collapse right panel')}
                className="p-1.5 rounded-xl text-[#6E6E73] dark:text-[#A1A1A6] hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer transition-colors shrink-0"
              >
                <PanelRightClose className="w-4 h-4" />
              </button>
            </div>

            {activeConsoleTab === 'team' ? (
              <TeamScoreboardPanel
                teamMode={teamMode}
                onChangeTeamMode={onChangeTeamMode}
              />
            ) : (
              <div className="space-y-4">
                {(status === 'WON' || status === 'LOST') && (
                  <div
                    className={`rounded-2xl border p-4 space-y-3 backdrop-blur-2xl ${
                      status === 'WON'
                        ? 'bg-[#ECFDF5]/85 dark:bg-[#064E3B]/60 border-[#A7F3D0] dark:border-[#34D399]/35 text-[#065F46] dark:text-[#D1FAE5]'
                        : 'bg-[#FEF2F2]/85 dark:bg-[#7F1D1D]/55 border-[#FECACA] dark:border-[#F87171]/35 text-[#991B1B] dark:text-[#FEE2E2]'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      {status === 'WON' ? (
                        <CheckCircle2 className="w-5 h-5 shrink-0 text-[#0F7A52] dark:text-[#34D399] mt-0.5" />
                      ) : (
                        <XCircle className="w-5 h-5 shrink-0 text-[#B91C1C] dark:text-[#F87171] mt-0.5" />
                      )}
                      <div className="space-y-1">
                        <h2 className="text-base font-bold">
                          {status === 'WON'
                            ? teamMode.enabled && activeTeam
                              ? t(
                                  `「${activeTeam.name}」猜對了！+${currentScore} 分`,
                                  `"${activeTeam.name}" got it! +${currentScore} pts`
                                )
                              : t('猜對了！成功辨識目標', 'Correct! Image Identified')
                            : remainingTime === 0
                            ? t('時間到！挑戰結束', 'Time Up!')
                            : t('本題結束', 'Puzzle Ended')}
                        </h2>
                        <p className="text-sm opacity-90">
                          {t('正確答案：', 'Answer: ')}
                          <span className="font-bold">{level.answer}</span>
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 pt-2 border-t border-current/15 text-center">
                      <div>
                        <div className="text-[11px] opacity-75">{t('總計得分', 'Score')}</div>
                        <div className="font-mono-num text-sm font-bold">
                          {status === 'WON' ? currentScore : 0}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] opacity-75">{t('時間加減', 'Time Bonus')}</div>
                        <div className="font-mono-num text-sm font-bold">
                          {status === 'WON'
                            ? scoreBreakdown.timeDelta >= 0
                              ? `+${scoreBreakdown.timeDelta}`
                              : scoreBreakdown.timeDelta
                            : 0}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] opacity-75">
                          {t('開格 / 提示', 'Reveals / Hints')}
                        </div>
                        <div className="font-mono-num text-sm font-bold">
                          {t(`${playerRevealCount}格 · ${hintsUsed}次`, `${playerRevealCount} · ${hintsUsed}`)}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Answer Form with Shake Feedback */}
                <motion.div
                  key={wrongShakeKey}
                  animate={wrongShakeKey > 0 ? { x: [0, -6, 6, -4, 4, 0] } : false}
                  transition={{ duration: 0.25 }}
                  className="apple-glass rounded-2xl border p-4 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-[#14452F] dark:text-[#6EE7B7]">
                      {teamMode.enabled && activeTeam
                        ? t(`${activeTeam.name} 作答`, `${activeTeam.name}'s Guess`)
                        : t('輸入你的猜測', 'Enter Your Guess')}
                    </h2>
                    <span className="text-xs text-[#6E6E73] dark:text-[#A1A1A6] font-mono-num">
                      {t(
                        `已開 ${status === 'READY' ? 0 : revealedCells.length}/${totalCells} 格`,
                        `Opened ${status === 'READY' ? 0 : revealedCells.length}/${totalCells}`
                      )}
                    </span>
                  </div>

                  <form onSubmit={handleSubmitGuess} className="flex gap-2">
                    <input
                      ref={inputRef}
                      type="text"
                      value={guessInput}
                      disabled={status !== 'PLAYING'}
                      onChange={(e) => setGuessInput(e.target.value)}
                      placeholder={
                        status === 'READY'
                          ? t('請先按「開始遊玩」', 'Press "Start Game" first')
                          : status === 'PLAYING'
                          ? t('輸入答案名稱…', 'Type answer…')
                          : t('本題已結束', 'Puzzle ended')
                      }
                      className="apple-glass-subtle flex-1 min-w-0 px-3 py-2 text-sm rounded-xl border border-black/10 dark:border-white/15 text-[#1D1D1F] dark:text-[#F5F5F7] placeholder:text-[#8E8E93] focus:outline-none focus:border-[#B91C1C] disabled:opacity-60"
                    />
                    <button
                      type="submit"
                      disabled={status !== 'PLAYING' || !guessInput.trim()}
                      className="px-3.5 py-2 text-sm font-semibold rounded-xl bg-[#B91C1C] text-white hover:bg-[#991B1B] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer transition-colors whitespace-nowrap shrink-0"
                    >
                      {t('猜猜看', 'Submit')}
                    </button>
                  </form>

                  <p className="text-[11px] text-[#6E6E73] dark:text-[#A1A1A6]">
                    {t(
                      `每翻開 1 格扣 ${rules.revealPenalty} 分 · 提示 -${rules.hintPenalty} 分 · `,
                      `-${rules.revealPenalty} pts per flip · Hint -${rules.hintPenalty} pts · `
                    )}
                    {sessionTimeLimit !== null
                      ? t('越早答對享最高 +30% 速度加分', 'Up to +30% speed bonus')
                      : t(
                          `${scoreBreakdown.parSeconds} 秒內答對享最高 +25% 時間加分`,
                          `Up to +25% speed bonus within ${scoreBreakdown.parSeconds}s`
                        )}
                  </p>

                  {guesses.length > 0 && (
                    <div className="pt-2.5 border-t border-black/10 dark:border-white/10 space-y-2 max-h-36 overflow-y-auto">
                      {guesses.map((g, i) => (
                        <div
                          key={`${g.timestamp}-${i}`}
                          className={`px-3 py-2 rounded-xl text-xs border ${
                            g.isCorrect
                              ? 'bg-[#ECFDF5]/85 dark:bg-[#064E3B]/55 border-[#A7F3D0] dark:border-[#34D399]/35 text-[#065F46] dark:text-[#D1FAE5]'
                              : 'apple-glass-subtle border-black/8 dark:border-white/10 text-[#1D1D1F] dark:text-[#F5F5F7]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 font-semibold">
                            <span>
                              {g.teamName ? `[${g.teamName}] ` : ''}
                              {lang === 'en' ? `"${g.text}"` : `「${g.text}」`}
                            </span>
                            <span>{g.isCorrect ? t('命中', 'Hit') : t('未中', 'Miss')}</span>
                          </div>
                          <p className="mt-0.5 text-[11px] opacity-85">{g.feedback}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </motion.div>

                {/* Hint Panel */}
                <div className="apple-glass rounded-2xl border p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-[#14452F] dark:text-[#6EE7B7] flex items-center gap-1.5">
                      <Lightbulb className="w-4 h-4 text-[#B91C1C] dark:text-[#FF6961]" />
                      {t('趣味提示工具箱', 'Hint Toolbox')}
                    </h2>
                    <span className="text-xs text-[#6E6E73] dark:text-[#A1A1A6] font-mono-num">
                      {t(`剩餘 ${remainingHints}/${rules.maxHints} 次`, `${remainingHints}/${rules.maxHints} left`)}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      disabled={!canUseClueHint}
                      onClick={() => handleUseClueHint(false)}
                      className="apple-glass-subtle px-2.5 py-2 rounded-xl border border-black/10 dark:border-white/15 hover:bg-white/80 dark:hover:bg-white/15 disabled:opacity-40 disabled:cursor-not-allowed text-left cursor-pointer transition-colors"
                    >
                      <div className="flex items-center gap-1 text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                        <HelpCircle className="w-3.5 h-3.5 text-[#B91C1C] dark:text-[#FF6961] shrink-0" />
                        <span className="truncate">{t('線索', 'Clue')}</span>
                      </div>
                      <div className="text-[11px] text-[#6E6E73] dark:text-[#A1A1A6] mt-0.5 font-mono-num">
                        {unlockedClues.length}/{availableCustomClues.length}
                      </div>
                    </button>

                    <button
                      type="button"
                      disabled={!canUsePatternHint}
                      onClick={() => handleUsePatternHint(false)}
                      className="apple-glass-subtle px-2.5 py-2 rounded-xl border border-black/10 dark:border-white/15 hover:bg-white/80 dark:hover:bg-white/15 disabled:opacity-40 disabled:cursor-not-allowed text-left cursor-pointer transition-colors"
                    >
                      <div className="flex items-center gap-1 text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                        <Type className="w-3.5 h-3.5 text-[#B91C1C] dark:text-[#FF6961] shrink-0" />
                        <span className="truncate">{t('字元', 'Letters')}</span>
                      </div>
                      <div className="text-[11px] text-[#6E6E73] dark:text-[#A1A1A6] mt-0.5">
                        {patternUnlocked ? t('再顯1字', '+1 Letter') : t('顯示字數', 'Show Length')}
                      </div>
                    </button>

                    <button
                      type="button"
                      disabled={!canUseLuckyRevealHint}
                      onClick={handleUseLuckyReveal}
                      className="apple-glass-subtle px-2.5 py-2 rounded-xl border border-black/10 dark:border-white/15 hover:bg-white/80 dark:hover:bg-white/15 disabled:opacity-40 disabled:cursor-not-allowed text-left cursor-pointer transition-colors"
                    >
                      <div className="flex items-center gap-1 text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                        <Sparkles className="w-3.5 h-3.5 text-[#C89B3C] shrink-0" />
                        <span className="truncate">{t('開格', 'Reveal')}</span>
                      </div>
                      <div className="text-[11px] text-[#6E6E73] dark:text-[#A1A1A6] mt-0.5">
                        {t('隨機翻1格', 'Auto 1 tile')}
                      </div>
                    </button>
                  </div>

                  {(patternUnlocked || unlockedClues.length > 0) && (
                    <div className="pt-2.5 border-t border-black/10 dark:border-white/10 space-y-2">
                      {patternUnlocked && (
                        <div className="apple-glass-subtle px-3 py-2 rounded-xl border border-black/8 dark:border-white/10">
                          <div className="text-[11px] text-[#6E6E73] dark:text-[#A1A1A6] mb-0.5">
                            {t(
                              `字數結構（共 ${answerChars.filter((c) => c !== ' ').length} 字）`,
                              `Pattern (${answerChars.filter((c) => c !== ' ').length} chars)`
                            )}
                          </div>
                          <div className="font-mono-num text-sm font-bold tracking-widest text-[#14452F] dark:text-[#6EE7B7]">
                            {buildPatternHint(level.answer, revealedCharIndices)}
                          </div>
                        </div>
                      )}
                      {unlockedClues.map((clue, idx) => (
                        <div
                          key={idx}
                          className="apple-glass-subtle px-3 py-2 rounded-xl border border-black/8 dark:border-white/10 text-xs text-[#1D1D1F] dark:text-[#F5F5F7] leading-relaxed"
                        >
                          <span className="font-semibold text-[#B91C1C] dark:text-[#FF6961] mr-1">
                            {t(`線索 ${idx + 1}：`, `Clue ${idx + 1}:`)}
                          </span>
                          {clue}
                        </div>
                      ))}
                    </div>
                  )}

                  {status !== 'READY' && revealedCells.length > 0 && (
                    <div className="pt-2.5 border-t border-black/10 dark:border-white/10">
                      <div className="flex items-center gap-1 text-xs text-[#6E6E73] dark:text-[#A1A1A6] mb-1.5">
                        <Eye className="w-3.5 h-3.5" />
                        <span>{t('快速全幅放大已開格', 'Quick Zoom Revealed Tiles')}</span>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {[...revealedCells]
                          .sort((a, b) => a - b)
                          .map((cellIdx) => (
                            <button
                              key={cellIdx}
                              type="button"
                              onClick={() => handleInspectCell(cellIdx)}
                              className="apple-glass-subtle px-2 py-0.5 rounded-lg border border-black/10 dark:border-white/15 hover:bg-[#14452F] hover:text-white font-mono-num text-[11px] text-[#14452F] dark:text-[#6EE7B7] cursor-pointer transition-colors"
                            >
                              {getCellCoord(cellIdx, rules.gridSize)}
                            </button>
                          ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </aside>
        )}
      </div>

      {/* Maximized Full-Viewport Single-Tile Magnifier Modal */}
      {inspectingCell !== null && (
        <TileZoomModal
          imageUrl={level.imageUrl}
          imageFit={level.imageFit}
          boardAspectRatio={boardAspectRatio}
          title={level.title}
          gridSize={rules.gridSize}
          cellIndex={inspectingCell}
          revealedCells={
            status === 'PLAYING'
              ? revealedCells
              : Array.from({ length: totalCells }, (_, i) => i)
          }
          initialMacroZoom={rules.cellMacroZoom}
          onSelectCell={(idx) => setInspectingCell(idx)}
          onClose={() => setInspectingCell(null)}
        />
      )}

      {/* Round Settlement Modal */}
      {showSettlementModal && (
        <RoundSettlementModal
          results={sessionResults}
          teamMode={teamMode}
          roundTargetImages={roundTargetImages}
          onSaveRoundRecord={onSaveRoundRecord}
          onStartNewRound={handleStartNewRound}
          onClose={() => setShowSettlementModal(false)}
        />
      )}
    </div>
  );
}
