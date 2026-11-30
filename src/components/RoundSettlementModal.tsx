import { CheckCircle2, Clock, Flag, RotateCcw, SkipForward, Trophy, X, XCircle } from 'lucide-react';
import { useLanguage, type Language } from '../i18n/LanguageContext';
import type { SessionImageResult, TeamModeState } from '../types/game';

interface RoundSettlementModalProps {
  results: SessionImageResult[];
  teamMode: TeamModeState;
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

export function RoundSettlementModal({
  results,
  teamMode,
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

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('回合結算報告', 'Round Summary')}
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[740px] max-h-[90vh] flex flex-col bg-white rounded-2xl border border-[#E2DFD7] shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[#EAE7DF] flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Flag className="w-5 h-5 text-[#D94E28]" />
            <div>
              <h2 className="font-display text-xl font-bold text-[#16181D]">
                {t('回合結算報告', 'Round Summary')}
              </h2>
              <p className="text-xs text-[#5C606B]">
                {t(
                  '本回合時間、答對圖片張數、得分與各題翻格／提示統計',
                  'Total time, solved images, points, and per-puzzle reveals & hints breakdown'
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('關閉結算視窗', 'Close summary dialog')}
            className="w-9 h-9 rounded-lg flex items-center justify-center text-[#5C606B] hover:text-[#16181D] hover:bg-[#F5F4F0] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-6">
          {/* 4-Column KPI Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl border border-[#E2DFD7] bg-[#FAF9F6] p-3.5">
              <div className="text-xs text-[#5C606B] flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                {t('回合總時間', 'Total Time')}
              </div>
              <div className="font-mono-num text-xl font-bold text-[#16181D] mt-1">
                {formatDuration(totalElapsed, lang)}
              </div>
            </div>

            <div className="rounded-xl border border-[#E2DFD7] bg-[#FAF9F6] p-3.5">
              <div className="text-xs text-[#5C606B]">{t('答對圖片張數', 'Solved Images')}</div>
              <div className="font-mono-num text-xl font-bold text-[#0D8A5E] mt-1">
                {wonList.length} / {totalImages} {t('張', '')}
              </div>
            </div>

            <div className="rounded-xl border border-[#E2DFD7] bg-[#FAF9F6] p-3.5">
              <div className="text-xs text-[#5C606B]">{t('回合總分數', 'Total Score')}</div>
              <div className="font-mono-num text-xl font-bold text-[#D94E28] mt-1">
                {totalScore} {t('分', 'pts')}
              </div>
            </div>

            <div className="rounded-xl border border-[#E2DFD7] bg-[#FAF9F6] p-3.5">
              <div className="text-xs text-[#5C606B]">
                {t('累計翻格 / 提示', 'Reveals / Hints')}
              </div>
              <div className="font-mono-num text-xl font-bold text-[#16181D] mt-1">
                {t(`${totalReveals} 格 · ${totalHints} 提示`, `${totalReveals} · ${totalHints}`)}
              </div>
            </div>
          </div>

          {/* Team Standings if enabled */}
          {teamMode.enabled && (
            <div className="rounded-xl border border-[#E2DFD7] p-4 space-y-3">
              <h3 className="text-sm font-semibold text-[#16181D] flex items-center gap-1.5">
                <Trophy className="w-4 h-4 text-[#D97706]" />
                {t('分隊積分排名', 'Team Standings')}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {sortedTeams.map((team, idx) => (
                  <div
                    key={team.id}
                    className={`flex items-center justify-between px-3.5 py-2.5 rounded-lg border ${
                      idx === 0 && team.score > 0
                        ? 'border-[#D94E28] bg-[#FFF8F6]'
                        : 'border-[#EAE7DF] bg-[#FAF9F6]'
                    }`}
                  >
                    <div className="flex items-center gap-2 text-sm font-semibold text-[#16181D]">
                      <span className="font-mono-num text-xs text-[#5C606B]">#{idx + 1}</span>
                      <span>{team.name}</span>
                    </div>
                    <div className="font-mono-num text-sm font-bold text-[#16181D]">
                      {team.score} {t('分', 'pts')}{' '}
                      <span className="text-xs font-normal text-[#5C606B]">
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
              <h3 className="text-sm font-semibold text-[#16181D]">
                {t('各題作答明細', 'Per-Puzzle Breakdown')}
              </h3>
              <span className="text-xs text-[#5C606B] font-mono-num">
                {t(
                  `答對 ${wonList.length} · 跳過 ${skippedList.length} · 未答對 ${totalImages - wonList.length - skippedList.length}`,
                  `Solved ${wonList.length} · Skipped ${skippedList.length} · Missed ${totalImages - wonList.length - skippedList.length}`
                )}
              </span>
            </div>

            {results.length === 0 ? (
              <div className="py-8 text-center text-sm text-[#5C606B] border border-dashed border-[#E2DFD7] rounded-xl">
                {t('本回合尚未完成任何題目。', 'No puzzles completed in this round yet.')}
              </div>
            ) : (
              <div className="overflow-x-auto border border-[#E2DFD7] rounded-xl">
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  <thead>
                    <tr className="bg-[#FAF9F6] border-b border-[#E2DFD7] text-xs text-[#5C606B]">
                      <th className="py-2.5 px-3 font-medium">{t('題目與答案', 'Puzzle & Answer')}</th>
                      <th className="py-2.5 px-3 font-medium">{t('結果', 'Result')}</th>
                      <th className="py-2.5 px-3 font-medium text-right">{t('開格數', 'Reveals')}</th>
                      <th className="py-2.5 px-3 font-medium text-right">{t('提示次數', 'Hints')}</th>
                      <th className="py-2.5 px-3 font-medium text-right">{t('耗時', 'Time')}</th>
                      <th className="py-2.5 px-3 font-medium text-right">{t('得分', 'Score')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAE7DF]">
                    {results.map((item) => (
                      <tr key={item.id} className="hover:bg-[#FAF9F6]">
                        <td className="py-2.5 px-3">
                          <div className="font-medium text-[#16181D]">{item.levelTitle}</div>
                          <div className="text-xs text-[#5C606B]">
                            {t('答案：', 'Answer: ')}
                            {item.answer}
                            {item.teamName ? ` · ${item.teamName}` : ''}
                          </div>
                        </td>
                        <td className="py-2.5 px-3">
                          {item.outcome === 'WON' ? (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0D8A5E]">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              {t('答對', 'Solved')}
                            </span>
                          ) : item.outcome === 'SKIPPED' ? (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#D97706]">
                              <SkipForward className="w-3.5 h-3.5" />
                              {t('跳過', 'Skipped')}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#DC2626]">
                              <XCircle className="w-3.5 h-3.5" />
                              {t('未答對', 'Missed')}
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono-num text-[#16181D]">
                          {item.revealsUsed} {t('格', '')}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono-num text-[#16181D]">
                          {item.hintsUsed} {t('次', '')}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono-num text-[#5C606B]">
                          {item.elapsedSeconds}s
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono-num font-semibold text-[#16181D]">
                          {item.score}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        <div className="px-6 py-4 border-t border-[#EAE7DF] bg-[#FAF9F6] flex flex-wrap items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium rounded-lg border border-[#DCD8CE] bg-white text-[#16181D] hover:bg-[#F5F4F0] cursor-pointer"
          >
            {t('關閉明細', 'Close')}
          </button>
          <button
            type="button"
            onClick={onStartNewRound}
            className="px-5 py-2 text-sm font-semibold rounded-lg bg-[#D94E28] text-white hover:bg-[#C1421E] flex items-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            {t('開始新回合', 'Start New Round')}
          </button>
        </div>
      </div>
    </div>
  );
}
