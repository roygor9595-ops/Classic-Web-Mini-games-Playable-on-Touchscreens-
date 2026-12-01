import { Download, FileText, RotateCcw, Trash2 } from 'lucide-react';
import { DEFAULT_RULE_OVERRIDE, RULE_PRESETS } from '../data/defaultLevels';
import { getPresetCopy, useLanguage } from '../i18n/LanguageContext';
import type {
  GridSize,
  PlayHistoryRecord,
  RoundArchiveRecord,
  RuleOverride,
  TeamModeState,
} from '../types/game';
import { TeamScoreboardPanel } from './TeamScoreboardPanel';

interface RulesAndHistoryViewProps {
  ruleOverride: RuleOverride;
  teamMode: TeamModeState;
  history: PlayHistoryRecord[];
  roundRecords: RoundArchiveRecord[];
  onChangeRuleOverride: (next: RuleOverride) => void;
  onChangeTeamMode: (next: TeamModeState) => void;
  onClearHistory: () => void;
  onDeleteRoundRecord: (id: string) => void;
  onClearRoundRecords: () => void;
  onBackToPlay: () => void;
}

export function RulesAndHistoryView({
  ruleOverride,
  teamMode,
  history,
  roundRecords,
  onChangeRuleOverride,
  onChangeTeamMode,
  onClearHistory,
  onDeleteRoundRecord,
  onClearRoundRecords,
  onBackToPlay,
}: RulesAndHistoryViewProps) {
  const { lang, t } = useLanguage();
  const totalPlayed = history.length;
  const totalWon = history.filter((r) => r.won).length;
  const avgScore =
    totalWon > 0
      ? Math.round(history.filter((r) => r.won).reduce((s, r) => s + r.score, 0) / totalWon)
      : 0;

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 space-y-8 text-[#1D1D1F] dark:text-[#F5F5F7]">
      {/* Global Rule Override Section */}
      <section className="apple-glass rounded-3xl border p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-black/8 dark:border-white/10">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
              {t('全域挑戰規則覆寫', 'Global Challenge Rule Override')}
            </h1>
            <p className="text-sm text-[#6E6E73] dark:text-[#A1A1A6] mt-1">
              {t(
                '開啟覆寫後，所有關卡都會依你自訂的網格（最高 7×7）、微距倍率與倒數計時進行遊玩。',
                'When enabled, all puzzles use your custom grid size (up to 7×7), macro zoom, and countdown timer.'
              )}
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() =>
                onChangeRuleOverride({ ...ruleOverride, enabled: !ruleOverride.enabled })
              }
              className={`px-4 py-2 text-sm font-semibold rounded-xl cursor-pointer transition-colors whitespace-nowrap ${
                ruleOverride.enabled
                  ? 'bg-[#B91C1C] text-white'
                  : 'apple-glass-subtle border border-black/10 dark:border-white/15 text-[#1D1D1F] dark:text-[#F5F5F7] hover:bg-white/80 dark:hover:bg-white/15'
              }`}
            >
              {ruleOverride.enabled
                ? t('覆寫已啟用（點擊停用）', 'Override Active (Click to Disable)')
                : t('啟用全域規則覆寫', 'Enable Global Override')}
            </button>
            <button
              type="button"
              onClick={onBackToPlay}
              className="px-4 py-2 text-sm font-semibold rounded-xl bg-[#14452F] text-white hover:bg-[#0E3322] dark:bg-[#F5F5F7] dark:text-[#1D1D1F] dark:hover:bg-white cursor-pointer whitespace-nowrap transition-colors"
            >
              {t('回到挑戰', 'Back to Play')}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-[#6E6E73] dark:text-[#A1A1A6] mr-1">
            {t('快速套用難度範本：', 'Quick Presets:')}
          </span>
          {(['relaxed', 'standard', 'extreme', 'master7'] as const).map((key) => {
            const copy = getPresetCopy(key, lang);
            return (
              <button
                key={key}
                type="button"
                onClick={() => {
                  const preset = RULE_PRESETS[key].rules;
                  onChangeRuleOverride({
                    enabled: true,
                    gridSize: preset.gridSize,
                    initialRevealed: preset.initialRevealed,
                    maxReveals: preset.maxReveals,
                    maxGuesses: preset.maxGuesses,
                    maxHints: preset.maxHints,
                    timeLimitSeconds: preset.timeLimitSeconds,
                    cellMacroZoom: preset.cellMacroZoom,
                  });
                }}
                className="apple-glass-subtle px-3 py-1.5 text-xs font-medium rounded-xl border border-black/10 dark:border-white/15 hover:bg-[#14452F] hover:text-white cursor-pointer transition-colors"
              >
                {copy.label}（{copy.summary}）
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => onChangeRuleOverride({ ...DEFAULT_RULE_OVERRIDE })}
            className="px-3 py-1.5 text-xs font-medium rounded-xl text-[#6E6E73] dark:text-[#A1A1A6] hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7] flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {t('恢復預設', 'Reset Defaults')}
          </button>
        </div>

        <div
          className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 transition-opacity ${
            ruleOverride.enabled ? 'opacity-100' : 'opacity-55'
          }`}
        >
          <div>
            <label className="block text-xs font-medium text-[#1D1D1F] dark:text-[#F5F5F7] mb-1.5">
              {t('網格尺寸（最高 7×7）', 'Grid Size (Up to 7×7)')}
            </label>
            <div className="apple-glass-subtle grid grid-cols-5 gap-1 p-1 rounded-xl border border-black/8 dark:border-white/12">
              {([3, 4, 5, 6, 7] as GridSize[]).map((size) => (
                <button
                  key={size}
                  type="button"
                  onClick={() =>
                    onChangeRuleOverride({ ...ruleOverride, enabled: true, gridSize: size })
                  }
                  className={`py-1.5 text-xs font-mono-num rounded-lg cursor-pointer transition-colors ${
                    ruleOverride.gridSize === size
                      ? 'bg-white dark:bg-white/20 text-[#1D1D1F] dark:text-white font-semibold shadow-xs'
                      : 'text-[#6E6E73] dark:text-[#A1A1A6]'
                  }`}
                >
                  {size}×{size}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#1D1D1F] dark:text-[#F5F5F7] mb-1.5">
              {t('開局預開格數', 'Initial Revealed Tiles')}
            </label>
            <select
              value={ruleOverride.initialRevealed}
              onChange={(e) =>
                onChangeRuleOverride({
                  ...ruleOverride,
                  enabled: true,
                  initialRevealed: Number(e.target.value),
                })
              }
              className="apple-glass-subtle w-full px-3 py-2 text-sm font-mono-num rounded-xl border border-black/10 dark:border-white/15 text-[#1D1D1F] dark:text-[#F5F5F7]"
            >
              {[0, 1, 2, 3, 4].map((n) => (
                <option key={n} value={n}>
                  {t(`${n} 格`, `${n} tiles`)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#1D1D1F] dark:text-[#F5F5F7] mb-1.5">
              {t('格內微距倍率', 'Tile Macro Zoom')}
            </label>
            <div className="apple-glass-subtle grid grid-cols-4 gap-1 p-1 rounded-xl border border-black/8 dark:border-white/12">
              {[1, 1.4, 1.8, 2.4].map((z) => (
                <button
                  key={z}
                  type="button"
                  onClick={() =>
                    onChangeRuleOverride({ ...ruleOverride, enabled: true, cellMacroZoom: z })
                  }
                  className={`py-1.5 text-xs font-mono-num rounded-lg cursor-pointer transition-colors ${
                    ruleOverride.cellMacroZoom === z
                      ? 'bg-white dark:bg-white/20 text-[#1D1D1F] dark:text-white font-semibold shadow-xs'
                      : 'text-[#6E6E73] dark:text-[#A1A1A6]'
                  }`}
                >
                  {z}×
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#1D1D1F] dark:text-[#F5F5F7] mb-1.5">
              {t('翻格次數上限', 'Max Reveals')}
            </label>
            <select
              value={ruleOverride.maxReveals === null ? 'unlimited' : String(ruleOverride.maxReveals)}
              onChange={(e) =>
                onChangeRuleOverride({
                  ...ruleOverride,
                  enabled: true,
                  maxReveals: e.target.value === 'unlimited' ? null : Number(e.target.value),
                })
              }
              className="apple-glass-subtle w-full px-3 py-2 text-sm font-mono-num rounded-xl border border-black/10 dark:border-white/15 text-[#1D1D1F] dark:text-[#F5F5F7]"
            >
              <option value="unlimited">{t('不限格數', 'Unlimited')}</option>
              {[4, 6, 8, 10, 12, 16, 20, 25].map((n) => (
                <option key={n} value={n}>
                  {t(`最多 ${n} 格`, `Up to ${n}`)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#1D1D1F] dark:text-[#F5F5F7] mb-1.5">
              {t('作答與提示上限', 'Max Guesses & Hints')}
            </label>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={
                  ruleOverride.maxGuesses === null ? 'unlimited' : String(ruleOverride.maxGuesses)
                }
                onChange={(e) =>
                  onChangeRuleOverride({
                    ...ruleOverride,
                    enabled: true,
                    maxGuesses: e.target.value === 'unlimited' ? null : Number(e.target.value),
                  })
                }
                className="apple-glass-subtle px-2.5 py-2 text-xs font-mono-num rounded-xl border border-black/10 dark:border-white/15 text-[#1D1D1F] dark:text-[#F5F5F7]"
              >
                <option value="unlimited">{t('不限猜題', 'Unlimited')}</option>
                {[3, 5, 8].map((n) => (
                  <option key={n} value={n}>
                    {t(`猜題 ${n} 次`, `${n} guesses`)}
                  </option>
                ))}
              </select>

              <select
                value={ruleOverride.maxHints}
                onChange={(e) =>
                  onChangeRuleOverride({
                    ...ruleOverride,
                    enabled: true,
                    maxHints: Number(e.target.value),
                  })
                }
                className="apple-glass-subtle px-2.5 py-2 text-xs font-mono-num rounded-xl border border-black/10 dark:border-white/15 text-[#1D1D1F] dark:text-[#F5F5F7]"
              >
                {[0, 1, 2, 3, 5].map((n) => (
                  <option key={n} value={n}>
                    {t(`提示 ${n} 次`, `${n} hints`)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#1D1D1F] dark:text-[#F5F5F7] mb-1.5">
              {t('限時挑戰（含倒數音效）', 'Time Limit (with Audio)')}
            </label>
            <select
              value={
                ruleOverride.timeLimitSeconds === null
                  ? 'unlimited'
                  : String(ruleOverride.timeLimitSeconds)
              }
              onChange={(e) =>
                onChangeRuleOverride({
                  ...ruleOverride,
                  enabled: true,
                  timeLimitSeconds:
                    e.target.value === 'unlimited' ? null : Number(e.target.value),
                })
              }
              className="apple-glass-subtle w-full px-3 py-2 text-sm font-mono-num rounded-xl border border-black/10 dark:border-white/15 text-[#1D1D1F] dark:text-[#F5F5F7]"
            >
              <option value="unlimited">{t('不限時間', 'No Time Limit')}</option>
              {[30, 45, 60, 90, 120].map((sec) => (
                <option key={sec} value={sec}>
                  {t(`限時 ${sec} 秒`, `${sec}s limit`)}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* Team Scoreboard Management */}
      <section>
        <TeamScoreboardPanel teamMode={teamMode} onChangeTeamMode={onChangeTeamMode} />
      </section>

      {/* Saved Round Total Score Records */}
      <section className="apple-glass rounded-3xl border p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-bold text-[#1D1D1F] dark:text-[#F5F5F7] flex items-center gap-2">
              <FileText className="w-5 h-5 text-[#B91C1C] dark:text-[#FF6961]" />
              {t('回合總分存檔紀錄', 'Saved Round Score Records')}
            </h2>
            <p className="text-xs text-[#6E6E73] dark:text-[#A1A1A6] mt-1 font-mono-num">
              {t(
                `已儲存 ${roundRecords.length} 筆回合總分檔案`,
                `${roundRecords.length} saved round record(s)`
              )}
            </p>
          </div>

          {roundRecords.length > 0 && (
            <button
              type="button"
              onClick={onClearRoundRecords}
              className="apple-glass-subtle px-3 py-1.5 text-xs font-medium rounded-xl border border-black/10 dark:border-white/15 text-[#DC2626] dark:text-[#F87171] hover:bg-[#FEF2F2] dark:hover:bg-[#7F1D1D]/40 flex items-center gap-1.5 cursor-pointer self-start sm:self-auto transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {t('清除回合紀錄', 'Clear Round Records')}
            </button>
          )}
        </div>

        {roundRecords.length === 0 ? (
          <div className="py-8 text-center text-sm text-[#6E6E73] dark:text-[#A1A1A6] border border-dashed border-black/15 dark:border-white/15 rounded-2xl">
            {t(
              '尚未儲存任何回合總分紀錄。每次按下「結束回合」時可寫上檔案名稱並儲存總分。',
              'No round records saved yet. Enter a file name when ending a round to save its total score.'
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-black/8 dark:border-white/10 text-xs text-[#6E6E73] dark:text-[#A1A1A6]">
                  <th className="py-2.5 pr-4 font-medium">{t('檔案名稱', 'File Name')}</th>
                  <th className="py-2.5 px-3 font-medium text-right">{t('回合總分', 'Total Score')}</th>
                  <th className="py-2.5 px-3 font-medium text-right">{t('答對張數', 'Solved')}</th>
                  <th className="py-2.5 px-3 font-medium text-right">{t('翻格 / 提示', 'Reveals / Hints')}</th>
                  <th className="py-2.5 px-3 font-medium text-right">{t('總耗時', 'Time')}</th>
                  <th className="py-2.5 px-3 font-medium text-right">{t('紀錄時間', 'Saved At')}</th>
                  <th className="py-2.5 pl-3 font-medium text-right">{t('操作', 'Actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/6 dark:divide-white/8">
                {roundRecords.map((rec) => (
                  <tr key={rec.id} className="hover:bg-black/3 dark:hover:bg-white/5 transition-colors">
                    <td className="py-3 pr-4">
                      <div className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">{rec.fileName}</div>
                      {rec.teamStandings && rec.teamStandings.length > 0 && (
                        <div className="text-xs text-[#6E6E73] dark:text-[#A1A1A6] mt-0.5">
                          {rec.teamStandings.map((team) => `${team.name}: ${team.score}`).join(' · ')}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num font-bold text-[#B91C1C] dark:text-[#FF6961]">
                      {rec.totalScore} {t('分', 'pts')}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num text-[#0F7A52] dark:text-[#34D399] font-medium">
                      {rec.wonCount} / {rec.totalImages}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num text-[#6E6E73] dark:text-[#A1A1A6]">
                      {rec.totalReveals} / {rec.totalHints}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num text-[#6E6E73] dark:text-[#A1A1A6]">
                      {rec.totalElapsedSeconds}s
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num text-xs text-[#6E6E73] dark:text-[#A1A1A6] whitespace-nowrap">
                      {new Date(rec.endedAt).toLocaleString()}
                    </td>
                    <td className="py-3 pl-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            const safeName =
                              rec.fileName.replace(/[\\/:*?"<>|]/g, '_') || 'round-record';
                            const blob = new Blob([JSON.stringify(rec, null, 2)], {
                              type: 'application/json',
                            });
                            const url = URL.createObjectURL(blob);
                            const a = document.createElement('a');
                            a.href = url;
                            a.download = `${safeName}.json`;
                            a.click();
                            URL.revokeObjectURL(url);
                          }}
                          title={t('下載此回合 JSON 檔案', 'Download JSON file')}
                          aria-label={t('下載此回合 JSON 檔案', 'Download JSON file')}
                          className="apple-glass-subtle p-1.5 rounded-xl border border-black/10 dark:border-white/15 text-[#1D1D1F] dark:text-[#F5F5F7] hover:bg-white/80 dark:hover:bg-white/15 cursor-pointer transition-colors"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteRoundRecord(rec.id)}
                          title={t('刪除此筆回合紀錄', 'Delete round record')}
                          aria-label={t('刪除此筆回合紀錄', 'Delete round record')}
                          className="apple-glass-subtle p-1.5 rounded-xl border border-black/10 dark:border-white/15 text-[#DC2626] dark:text-[#F87171] hover:bg-[#FEF2F2] dark:hover:bg-[#7F1D1D]/40 cursor-pointer transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Play History Section */}
      <section className="apple-glass rounded-3xl border p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
              {t('遊玩成績紀錄', 'Play History')}
            </h2>
            <p className="text-xs text-[#6E6E73] dark:text-[#A1A1A6] mt-1 font-mono-num">
              {t(
                `累計挑戰 ${totalPlayed} 局 · 成功辨識 ${totalWon} 局 · 平均得分 ${avgScore} 分`,
                `${totalPlayed} played · ${totalWon} solved · Avg ${avgScore} pts`
              )}
            </p>
          </div>

          {history.length > 0 && (
            <button
              type="button"
              onClick={onClearHistory}
              className="apple-glass-subtle px-3 py-1.5 text-xs font-medium rounded-xl border border-black/10 dark:border-white/15 text-[#DC2626] dark:text-[#F87171] hover:bg-[#FEF2F2] dark:hover:bg-[#7F1D1D]/40 flex items-center gap-1.5 cursor-pointer self-start sm:self-auto transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {t('清除紀錄', 'Clear History')}
            </button>
          )}
        </div>

        {history.length === 0 ? (
          <div className="py-10 text-center text-sm text-[#6E6E73] dark:text-[#A1A1A6] border border-dashed border-black/15 dark:border-white/15 rounded-2xl">
            {t('尚無遊玩紀錄，快去挑戰一局猜圖吧！', 'No play history yet. Start a puzzle round!')}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-black/8 dark:border-white/10 text-xs text-[#6E6E73] dark:text-[#A1A1A6]">
                  <th className="py-2.5 pr-4 font-medium">{t('關卡名稱', 'Puzzle')}</th>
                  <th className="py-2.5 px-3 font-medium">{t('答案', 'Answer')}</th>
                  <th className="py-2.5 px-3 font-medium">{t('隊伍 / 結果', 'Team / Result')}</th>
                  <th className="py-2.5 px-3 font-medium text-right">{t('得分', 'Score')}</th>
                  <th className="py-2.5 px-3 font-medium text-right">{t('網格', 'Grid')}</th>
                  <th className="py-2.5 px-3 font-medium text-right">
                    {t('翻格 / 提示', 'Reveals / Hints')}
                  </th>
                  <th className="py-2.5 pl-3 font-medium text-right">{t('耗時', 'Time')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/6 dark:divide-white/8">
                {history.map((rec) => (
                  <tr key={rec.id} className="hover:bg-black/3 dark:hover:bg-white/5 transition-colors">
                    <td className="py-3 pr-4 font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">{rec.levelTitle}</td>
                    <td className="py-3 px-3 text-[#6E6E73] dark:text-[#A1A1A6]">{rec.answer}</td>
                    <td className="py-3 px-3">
                      <span
                        className={`text-xs font-semibold ${
                          rec.won ? 'text-[#0F7A52] dark:text-[#34D399]' : 'text-[#DC2626] dark:text-[#F87171]'
                        }`}
                      >
                        {rec.teamName ? `${rec.teamName} · ` : ''}
                        {rec.won ? t('猜對過關', 'Solved') : t('挑戰失敗', 'Missed')}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                      {rec.score}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num text-[#6E6E73] dark:text-[#A1A1A6]">
                      {rec.gridSize}×{rec.gridSize}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num text-[#6E6E73] dark:text-[#A1A1A6]">
                      {rec.revealsUsed} / {rec.hintsUsed}
                    </td>
                    <td className="py-3 pl-3 text-right font-mono-num text-[#6E6E73] dark:text-[#A1A1A6]">
                      {rec.elapsedSeconds}s
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
