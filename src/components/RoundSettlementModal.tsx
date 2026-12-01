import { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  Flag,
  RotateCcw,
  Save,
  SkipForward,
  Trophy,
  X,
  XCircle,
} from 'lucide-react';
import { useLanguage, type Language } from '../i18n/LanguageContext';
import type { RoundArchiveRecord, SessionImageResult, TeamModeState } from '../types/game';

interface RoundSettlementModalProps {
  results: SessionImageResult[];
  teamMode: TeamModeState;
  roundTargetImages?: number | null;
  onSaveRoundRecord?: (record: RoundArchiveRecord) => void;
  onStartNewRound: () => void;
  onClose: () => void;
}

function formatDuration(totalSeconds: number, lang: Language): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  if (lang === 'en') {
    if (mins === 0) return `${secs}s`;
    return `${mins}m ${String(secs).padStart(2, '0')}s`;
  }
  if (mins === 0) return `${secs} 秒`;
  return `${mins} 分 ${String(secs).padStart(2, '0')} 秒`;
}

function formatDefaultFileName(lang: Language): string {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return lang === 'en'
    ? `Christmas_Round_${yyyy}${mm}${dd}_${hh}${min}`
    : `聖誕猜圖回合_${yyyy}${mm}${dd}_${hh}${min}`;
}

export function RoundSettlementModal({
  results,
  teamMode,
  roundTargetImages = null,
  onSaveRoundRecord,
  onStartNewRound,
  onClose,
}: RoundSettlementModalProps) {
  const { lang, t } = useLanguage();
  const totalImages = results.length;
  const wonList = results.filter((r) => r.outcome === 'WON');
  const skippedList = results.filter((r) => r.outcome === 'SKIPPED');
  const totalScore = results.reduce((sum, r) => sum + r.score, 0);
  const totalElapsed = results.reduce((sum, r) => sum + r.elapsedSeconds, 0);
  const totalReveals = results.reduce((sum, r) => sum + r.revealsUsed, 0);
  const totalHints = results.reduce((sum, r) => sum + r.hintsUsed, 0);

  const sortedTeams = [...teamMode.teams].sort((a, b) => b.score - a.score);

  const [recordId] = useState(() => `round-${Date.now()}`);
  const [fileName, setFileName] = useState(() => formatDefaultFileName(lang));
  const [hasSaved, setHasSaved] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  const buildRecord = (): RoundArchiveRecord => {
    const cleanName = fileName.trim() || formatDefaultFileName(lang);
    return {
      id: recordId,
      fileName: cleanName,
      totalScore,
      wonCount: wonList.length,
      totalImages,
      totalElapsedSeconds: totalElapsed,
      totalReveals,
      totalHints,
      teamStandings: teamMode.enabled
        ? sortedTeams.map((team) => ({ name: team.name, score: team.score, wins: team.wins }))
        : undefined,
      results,
      endedAt: Date.now(),
    };
  };

  const handleSaveRecord = () => {
    const record = buildRecord();
    onSaveRoundRecord?.(record);
    setHasSaved(true);
    setSaveMessage(
      t(
        `已儲存「${record.fileName}」（回合總分 ${record.totalScore} 分）`,
        `Saved "${record.fileName}" (Total Score: ${record.totalScore} pts)`
      )
    );
  };

  const handleDownloadJson = () => {
    const record = buildRecord();
    onSaveRoundRecord?.(record);
    setHasSaved(true);
    const safeFile = record.fileName.replace(/[\\/:*?"<>|]/g, '_') || 'round-record';
    const blob = new Blob([JSON.stringify(record, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${safeFile}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setSaveMessage(
      t(
        `已儲存並匯出檔案「${safeFile}.json」`,
        `Saved & downloaded "${safeFile}.json"`
      )
    );
  };

  const ensureSavedIfNonEmpty = () => {
    if (!hasSaved && results.length > 0 && onSaveRoundRecord) {
      onSaveRoundRecord(buildRecord());
      setHasSaved(true);
    }
  };

  const handleCloseModal = () => {
    ensureSavedIfNonEmpty();
    onClose();
  };

  const handleConfirmNewRound = () => {
    ensureSavedIfNonEmpty();
    onStartNewRound();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('回合結算報告', 'Round Summary')}
      className="fixed inset-0 z-50 bg-black/45 dark:bg-black/65 backdrop-blur-md flex items-center justify-center p-4"
      onClick={handleCloseModal}
    >
      <div
        className="apple-glass w-full max-w-[740px] max-h-[90vh] flex flex-col rounded-3xl border shadow-2xl overflow-hidden text-[#1D1D1F] dark:text-[#F5F5F7]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-black/8 dark:border-white/10 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Flag className="w-5 h-5 text-[#B91C1C] dark:text-[#FF6961]" />
            <div>
              <h2 className="font-display text-xl font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
                {t('回合結算報告', 'Round Summary')}
                {roundTargetImages !== null && (
                  <span className="ml-2 text-sm font-mono-num font-semibold text-[#0F7A52] dark:text-[#34D399]">
                    ({totalImages}/{roundTargetImages} {t('張', 'images')})
                  </span>
                )}
              </h2>
              <p className="text-xs text-[#6E6E73] dark:text-[#A1A1A6]">
                {t(
                  '本回合時間、答對圖片張數、得分與各題翻格／提示統計',
                  'Total time, solved images, points, and per-puzzle reveals & hints breakdown'
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleCloseModal}
            aria-label={t('關閉結算視窗', 'Close summary dialog')}
            className="w-9 h-9 rounded-xl flex items-center justify-center text-[#6E6E73] dark:text-[#A1A1A6] hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-6">
          {/* 4-Column KPI Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="apple-glass-subtle rounded-2xl border border-black/8 dark:border-white/12 p-3.5">
              <div className="text-xs text-[#6E6E73] dark:text-[#A1A1A6] flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                {t('回合總時間', 'Total Time')}
              </div>
              <div className="font-mono-num text-xl font-bold text-[#1D1D1F] dark:text-[#F5F5F7] mt-1">
                {formatDuration(totalElapsed, lang)}
              </div>
            </div>

            <div className="apple-glass-subtle rounded-2xl border border-black/8 dark:border-white/12 p-3.5">
              <div className="text-xs text-[#6E6E73] dark:text-[#A1A1A6]">{t('答對圖片張數', 'Solved Images')}</div>
              <div className="font-mono-num text-xl font-bold text-[#0F7A52] dark:text-[#34D399] mt-1">
                {wonList.length} / {totalImages} {t('張', '')}
              </div>
            </div>

            <div className="apple-glass-subtle rounded-2xl border border-black/8 dark:border-white/12 p-3.5">
              <div className="text-xs text-[#6E6E73] dark:text-[#A1A1A6]">{t('回合總分數', 'Total Score')}</div>
              <div className="font-mono-num text-xl font-bold text-[#B91C1C] dark:text-[#FF6961] mt-1">
                {totalScore} {t('分', 'pts')}
              </div>
            </div>

            <div className="apple-glass-subtle rounded-2xl border border-black/8 dark:border-white/12 p-3.5">
              <div className="text-xs text-[#6E6E73] dark:text-[#A1A1A6]">
                {t('累計翻格 / 提示', 'Reveals / Hints')}
              </div>
              <div className="font-mono-num text-xl font-bold text-[#1D1D1F] dark:text-[#F5F5F7] mt-1">
                {t(`${totalReveals} 格 · ${totalHints} 提示`, `${totalReveals} · ${totalHints}`)}
              </div>
            </div>
          </div>

          {/* Team Standings if enabled */}
          {teamMode.enabled && (
            <div className="apple-glass-subtle rounded-2xl border border-black/8 dark:border-white/12 p-4 space-y-3">
              <h3 className="text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] flex items-center gap-1.5">
                <Trophy className="w-4 h-4 text-[#D97706] dark:text-[#FBBF24]" />
                {t('分隊積分排名', 'Team Standings')}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {sortedTeams.map((team, idx) => (
                  <div
                    key={team.id}
                    className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl border ${
                      idx === 0 && team.score > 0
                        ? 'border-[#B91C1C]/45 bg-[#FFF1F2]/75 dark:bg-[#B91C1C]/20'
                        : 'border-black/8 dark:border-white/10 bg-white/45 dark:bg-white/5'
                    }`}
                  >
                    <div className="flex items-center gap-2 text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                      <span className="font-mono-num text-xs text-[#6E6E73] dark:text-[#A1A1A6]">#{idx + 1}</span>
                      <span>{team.name}</span>
                    </div>
                    <div className="font-mono-num text-sm font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
                      {team.score} {t('分', 'pts')}{' '}
                      <span className="text-xs font-normal text-[#6E6E73] dark:text-[#A1A1A6]">
                        ({team.wins} {t('勝', 'wins')})
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Per-Image Breakdown */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                {t('各題作答明細', 'Per-Puzzle Breakdown')}
              </h3>
              <span className="text-xs text-[#6E6E73] dark:text-[#A1A1A6] font-mono-num">
                {t(
                  `答對 ${wonList.length} · 跳過 ${skippedList.length} · 未答對 ${totalImages - wonList.length - skippedList.length}`,
                  `Solved ${wonList.length} · Skipped ${skippedList.length} · Missed ${totalImages - wonList.length - skippedList.length}`
                )}
              </span>
            </div>

            {results.length === 0 ? (
              <div className="py-8 text-center text-sm text-[#6E6E73] dark:text-[#A1A1A6] border border-dashed border-black/15 dark:border-white/15 rounded-2xl">
                {t('本回合尚未完成任何題目。', 'No puzzles completed in this round yet.')}
              </div>
            ) : (
              <div className="apple-glass-subtle overflow-x-auto border border-black/8 dark:border-white/12 rounded-2xl">
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  <thead>
                    <tr className="bg-black/4 dark:bg-white/5 border-b border-black/8 dark:border-white/10 text-xs text-[#6E6E73] dark:text-[#A1A1A6]">
                      <th className="py-2.5 px-3 font-medium">{t('題目與答案', 'Puzzle & Answer')}</th>
                      <th className="py-2.5 px-3 font-medium">{t('結果', 'Result')}</th>
                      <th className="py-2.5 px-3 font-medium text-right">{t('開格數', 'Reveals')}</th>
                      <th className="py-2.5 px-3 font-medium text-right">{t('提示次數', 'Hints')}</th>
                      <th className="py-2.5 px-3 font-medium text-right">{t('耗時', 'Time')}</th>
                      <th className="py-2.5 px-3 font-medium text-right">{t('得分', 'Score')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/6 dark:divide-white/8">
                    {results.map((item) => (
                      <tr key={item.id} className="hover:bg-black/3 dark:hover:bg-white/5 transition-colors">
                        <td className="py-2.5 px-3">
                          <div className="font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">{item.levelTitle}</div>
                          <div className="text-xs text-[#6E6E73] dark:text-[#A1A1A6]">
                            {t('答案：', 'Answer: ')}
                            {item.answer}
                            {item.teamName ? ` · ${item.teamName}` : ''}
                          </div>
                        </td>
                        <td className="py-2.5 px-3">
                          {item.outcome === 'WON' ? (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F7A52] dark:text-[#34D399]">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              {t('答對', 'Solved')}
                            </span>
                          ) : item.outcome === 'SKIPPED' ? (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#D97706] dark:text-[#FBBF24]">
                              <SkipForward className="w-3.5 h-3.5" />
                              {t('跳過', 'Skipped')}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#DC2626] dark:text-[#F87171]">
                              <XCircle className="w-3.5 h-3.5" />
                              {t('未答對', 'Missed')}
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono-num text-[#1D1D1F] dark:text-[#F5F5F7]">
                          {item.revealsUsed} {t('格', '')}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono-num text-[#1D1D1F] dark:text-[#F5F5F7]">
                          {item.hintsUsed} {t('次', '')}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono-num text-[#6E6E73] dark:text-[#A1A1A6]">
                          {item.elapsedSeconds}s
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono-num font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                          {item.score}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Manual Round Score Archive / File Name Input */}
          <div className="apple-glass-subtle rounded-2xl border border-black/8 dark:border-white/12 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="round-record-filename"
                className="text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] flex items-center gap-1.5"
              >
                <FileText className="w-4 h-4 text-[#B91C1C] dark:text-[#FF6961]" />
                {t('記錄本回合總分與檔案名稱', 'Save Round Total & Record Name')}
              </label>
              <span className="font-mono-num text-xs font-bold text-[#B91C1C] dark:text-[#FF6961]">
                {t(`本回合總分：${totalScore} 分`, `Total: ${totalScore} pts`)}
              </span>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                id="round-record-filename"
                type="text"
                value={fileName}
                onChange={(e) => {
                  setFileName(e.target.value);
                  setHasSaved(false);
                  setSaveMessage(null);
                }}
                placeholder={t(
                  '請手動輸入本回合紀錄檔案名稱（例如：聖誕派對第一輪）',
                  'Enter file / record name (e.g. Christmas Party Round 1)'
                )}
                className="flex-1 min-w-0 px-3 py-2 text-sm rounded-xl border border-black/10 dark:border-white/15 bg-white/75 dark:bg-black/30 text-[#1D1D1F] dark:text-[#F5F5F7] placeholder:text-[#8E8E93] focus:outline-none focus:border-[#14452F]"
              />
              <button
                type="button"
                onClick={handleSaveRecord}
                className="px-4 py-2 text-xs sm:text-sm font-semibold rounded-xl bg-[#14452F] hover:bg-[#0F3524] text-white flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
              >
                {hasSaved ? <Check className="w-4 h-4" /> : <Save className="w-4 h-4" />}
                {hasSaved ? t('已儲存紀錄', 'Saved') : t('儲存總分紀錄', 'Save Record')}
              </button>
              <button
                type="button"
                onClick={handleDownloadJson}
                className="apple-glass-subtle px-3.5 py-2 text-xs sm:text-sm font-medium rounded-xl border border-black/10 dark:border-white/15 hover:bg-white/80 dark:hover:bg-white/15 text-[#1D1D1F] dark:text-[#F5F5F7] flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
              >
                <Download className="w-4 h-4" />
                {t('下載檔案', 'Download .json')}
              </button>
            </div>

            {saveMessage && (
              <p className="text-xs font-medium text-[#0F7A52] dark:text-[#34D399]">{saveMessage}</p>
            )}
          </div>
        </div>

        <div className="px-6 py-4 border-t border-black/8 dark:border-white/10 bg-black/3 dark:bg-white/4 flex flex-wrap items-center justify-end gap-3">
          <button
            type="button"
            onClick={handleCloseModal}
            className="apple-glass-subtle px-4 py-2 text-sm font-medium rounded-xl border border-black/10 dark:border-white/15 text-[#1D1D1F] dark:text-[#F5F5F7] hover:bg-white/80 dark:hover:bg-white/15 cursor-pointer transition-colors"
          >
            {t('關閉明細', 'Close')}
          </button>
          <button
            type="button"
            onClick={handleConfirmNewRound}
            className="px-5 py-2 text-sm font-semibold rounded-xl bg-[#B91C1C] text-white hover:bg-[#991B1B] flex items-center gap-2 cursor-pointer transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            {t('開始新回合', 'Start New Round')}
          </button>
        </div>
      </div>
    </div>
  );
}
