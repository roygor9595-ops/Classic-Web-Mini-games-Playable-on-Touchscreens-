import { RotateCcw, Trash2 } from 'lucide-react';
import { DEFAULT_RULE_OVERRIDE, RULE_PRESETS } from '../data/defaultLevels';
import { getPresetCopy, useLanguage } from '../i18n/LanguageContext';
import type { GridSize, PlayHistoryRecord, RuleOverride, TeamModeState } from '../types/game';
import { TeamScoreboardPanel } from './TeamScoreboardPanel';

interface RulesAndHistoryViewProps {
  ruleOverride: RuleOverride;
  teamMode: TeamModeState;
  history: PlayHistoryRecord[];
  onChangeRuleOverride: (next: RuleOverride) => void;
  onChangeTeamMode: (next: TeamModeState) => void;
  onClearHistory: () => void;
  onBackToPlay: () => void;
}

export function RulesAndHistoryView({
  ruleOverride,
  teamMode,
  history,
  onChangeRuleOverride,
  onChangeTeamMode,
  onClearHistory,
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
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* Global Rule Override Section */}
      <section className="bg-white rounded-xl border border-[#E2DFD7] p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#EAE7DF]">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#16181D]">
              {t('全域挑戰規則覆寫', 'Global Challenge Rule Override')}
            </h1>
            <p className="text-sm text-[#5C606B] mt-1">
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
              className={`px-4 py-2 text-sm font-semibold rounded-lg cursor-pointer transition-colors whitespace-nowrap ${
                ruleOverride.enabled
                  ? 'bg-[#D94E28] text-white'
                  : 'bg-[#EAE7DF] text-[#16181D] hover:bg-[#DDD9CE]'
              }`}
            >
              {ruleOverride.enabled
                ? t('覆寫已啟用（點擊停用）', 'Override Active (Click to Disable)')
                : t('啟用全域規則覆寫', 'Enable Global Override')}
            </button>
            <button
              type="button"
              onClick={onBackToPlay}
              className="px-4 py-2 text-sm font-semibold rounded-lg bg-[#16181D] text-white hover:bg-[#2A2E37] cursor-pointer whitespace-nowrap"
            >
              {t('回到挑戰', 'Back to Play')}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-[#5C606B] mr-1">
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
                className="px-3 py-1.5 text-xs font-medium rounded-lg border border-[#DCD8CE] bg-[#FAF9F6] hover:bg-[#16181D] hover:text-white cursor-pointer transition-colors"
              >
                {copy.label}（{copy.summary}）
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => onChangeRuleOverride({ ...DEFAULT_RULE_OVERRIDE })}
            className="px-3 py-1.5 text-xs font-medium rounded-lg text-[#5C606B] hover:text-[#16181D] flex items-center gap-1 cursor-pointer"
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
            <label className="block text-xs font-medium text-[#374151] mb-1.5">
              {t('網格尺寸（最高 7×7）', 'Grid Size (Up to 7×7)')}
            </label>
            <div className="grid grid-cols-5 gap-1 p-1 bg-[#F5F4F0] rounded-lg">
              {([3, 4, 5, 6, 7] as GridSize[]).map((size) => (
                <button
                  key={size}
                  type="button"
                  onClick={() =>
                    onChangeRuleOverride({ ...ruleOverride, enabled: true, gridSize: size })
                  }
                  className={`py-1.5 text-xs font-mono-num rounded-md cursor-pointer ${
                    ruleOverride.gridSize === size
                      ? 'bg-white text-[#16181D] font-semibold shadow-xs'
                      : 'text-[#5C606B]'
                  }`}
                >
                  {size}×{size}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#374151] mb-1.5">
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
              className="w-full px-3 py-2 text-sm font-mono-num rounded-lg border border-[#DCD8CE] bg-[#FAF9F6]"
            >
              {[0, 1, 2, 3, 4].map((n) => (
                <option key={n} value={n}>
                  {t(`${n} 格`, `${n} tiles`)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#374151] mb-1.5">
              {t('格內微距倍率', 'Tile Macro Zoom')}
            </label>
            <div className="grid grid-cols-4 gap-1 p-1 bg-[#F5F4F0] rounded-lg">
              {[1, 1.4, 1.8, 2.4].map((z) => (
                <button
                  key={z}
                  type="button"
                  onClick={() =>
                    onChangeRuleOverride({ ...ruleOverride, enabled: true, cellMacroZoom: z })
                  }
                  className={`py-1.5 text-xs font-mono-num rounded-md cursor-pointer ${
                    ruleOverride.cellMacroZoom === z
                      ? 'bg-white text-[#16181D] font-semibold shadow-xs'
                      : 'text-[#5C606B]'
                  }`}
                >
                  {z}×
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#374151] mb-1.5">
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
              className="w-full px-3 py-2 text-sm font-mono-num rounded-lg border border-[#DCD8CE] bg-[#FAF9F6]"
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
            <label className="block text-xs font-medium text-[#374151] mb-1.5">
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
                className="px-2.5 py-2 text-xs font-mono-num rounded-lg border border-[#DCD8CE] bg-[#FAF9F6]"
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
                className="px-2.5 py-2 text-xs font-mono-num rounded-lg border border-[#DCD8CE] bg-[#FAF9F6]"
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
            <label className="block text-xs font-medium text-[#374151] mb-1.5">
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
              className="w-full px-3 py-2 text-sm font-mono-num rounded-lg border border-[#DCD8CE] bg-[#FAF9F6]"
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

      {/* Play History Section */}
      <section className="bg-white rounded-xl border border-[#E2DFD7] p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-bold text-[#16181D]">
              {t('遊玩成績紀錄', 'Play History')}
            </h2>
            <p className="text-xs text-[#5C606B] mt-1 font-mono-num">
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
              className="px-3 py-1.5 text-xs font-medium rounded-lg border border-[#DCD8CE] text-[#DC2626] hover:bg-[#FEF2F2] flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {t('清除紀錄', 'Clear History')}
            </button>
          )}
        </div>

        {history.length === 0 ? (
          <div className="py-10 text-center text-sm text-[#5C606B] border border-dashed border-[#E2DFD7] rounded-xl">
            {t('尚無遊玩紀錄，快去挑戰一局猜圖吧！', 'No play history yet. Start a puzzle round!')}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#E2DFD7] text-xs text-[#5C606B]">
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
              <tbody className="divide-y divide-[#EAE7DF]">
                {history.map((rec) => (
                  <tr key={rec.id} className="hover:bg-[#FAF9F6]">
                    <td className="py-3 pr-4 font-medium text-[#16181D]">{rec.levelTitle}</td>
                    <td className="py-3 px-3 text-[#374151]">{rec.answer}</td>
                    <td className="py-3 px-3">
                      <span
                        className={`text-xs font-semibold ${
                          rec.won ? 'text-[#0D8A5E]' : 'text-[#DC2626]'
                        }`}
                      >
                        {rec.teamName ? `${rec.teamName} · ` : ''}
                        {rec.won ? t('猜對過關', 'Solved') : t('挑戰失敗', 'Missed')}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num font-semibold text-[#16181D]">
                      {rec.score}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num text-[#5C606B]">
                      {rec.gridSize}×{rec.gridSize}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num text-[#5C606B]">
                      {rec.revealsUsed} / {rec.hintsUsed}
                    </td>
                    <td className="py-3 pl-3 text-right font-mono-num text-[#5C606B]">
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
