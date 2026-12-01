import { Plus, RotateCcw, Trash2, Trophy, Users } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import type { TeamModeState } from '../types/game';

interface TeamScoreboardPanelProps {
  teamMode: TeamModeState;
  onChangeTeamMode: (next: TeamModeState) => void;
}

export function TeamScoreboardPanel({
  teamMode,
  onChangeTeamMode,
}: TeamScoreboardPanelProps) {
  const { lang, t } = useLanguage();

  const handleToggleEnabled = () => {
    onChangeTeamMode({
      ...teamMode,
      enabled: !teamMode.enabled,
    });
  };

  const handleSelectActiveTeam = (id: string) => {
    onChangeTeamMode({
      ...teamMode,
      activeTeamId: id,
    });
  };

  const handleRenameTeam = (id: string, name: string) => {
    onChangeTeamMode({
      ...teamMode,
      teams: teamMode.teams.map((tItem) => (tItem.id === id ? { ...tItem, name } : tItem)),
    });
  };

  const handleAdjustScore = (id: string, delta: number) => {
    onChangeTeamMode({
      ...teamMode,
      teams: teamMode.teams.map((tItem) =>
        tItem.id === id ? { ...tItem, score: Math.max(0, tItem.score + delta) } : tItem
      ),
    });
  };

  const handleAddTeam = () => {
    if (teamMode.teams.length >= 6) return;
    const nextNum = teamMode.teams.length + 1;
    const defaultNames =
      lang === 'en'
        ? ['Red Team', 'Blue Team', 'Green Team', 'Gold Team', 'Purple Team', 'Orange Team']
        : ['紅隊', '藍隊', '綠隊', '黃隊', '紫隊', '橘隊'];
    const name = defaultNames[nextNum - 1] ?? (lang === 'en' ? `Team ${nextNum}` : `第 ${nextNum} 隊`);
    const newTeam = {
      id: `team-${Date.now()}`,
      name,
      score: 0,
      wins: 0,
    };
    onChangeTeamMode({
      ...teamMode,
      enabled: true,
      teams: [...teamMode.teams, newTeam],
    });
  };

  const handleRemoveTeam = (id: string) => {
    if (teamMode.teams.length <= 2) return;
    const remaining = teamMode.teams.filter((tItem) => tItem.id !== id);
    const nextActive =
      teamMode.activeTeamId === id ? remaining[0].id : teamMode.activeTeamId;
    onChangeTeamMode({
      ...teamMode,
      activeTeamId: nextActive,
      teams: remaining,
    });
  };

  const handleResetScores = () => {
    onChangeTeamMode({
      ...teamMode,
      teams: teamMode.teams.map((tItem) => ({ ...tItem, score: 0, wins: 0 })),
    });
  };

  const sortedLeader = [...teamMode.teams].sort((a, b) => b.score - a.score);
  const topScore = sortedLeader[0]?.score ?? 0;

  return (
    <div className="apple-glass rounded-2xl border p-4 space-y-3.5 text-[#1D1D1F] dark:text-[#F5F5F7]">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] flex items-center gap-1.5">
          <Users className="w-4 h-4 text-[#B91C1C] dark:text-[#FF6961]" />
          {t('分隊計分板', 'Team Scoreboard')}
        </h3>
        <button
          type="button"
          onClick={handleToggleEnabled}
          className={`px-3 py-1 text-xs font-semibold rounded-xl cursor-pointer transition-colors whitespace-nowrap ${
            teamMode.enabled
              ? 'bg-[#B91C1C] text-white'
              : 'apple-glass-subtle border border-black/10 dark:border-white/15 text-[#1D1D1F] dark:text-[#F5F5F7] hover:bg-white/80 dark:hover:bg-white/15'
          }`}
        >
          {teamMode.enabled ? t('分隊模式開啟中', 'Teams Active') : t('開啟分隊計分', 'Enable Teams')}
        </button>
      </div>

      {!teamMode.enabled ? (
        <p className="text-xs text-[#6E6E73] dark:text-[#A1A1A6] leading-relaxed">
          {t(
            '適合課堂互動或朋友派對輪流猜題！開啟後可設定 2 至 6 支隊伍，答對自動累積隊伍積分與勝場。',
            'Great for classrooms or party play! Enable to manage 2 to 6 teams with automatic points and win tracking.'
          )}
        </p>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2 text-xs">
            <label className="flex items-center gap-2 text-[#1D1D1F] dark:text-[#F5F5F7] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={teamMode.autoRotateOnWrong}
                onChange={(e) =>
                  onChangeTeamMode({
                    ...teamMode,
                    autoRotateOnWrong: e.target.checked,
                  })
                }
                className="accent-[#B91C1C] rounded cursor-pointer"
              />
              <span>{t('猜錯自動輪換下一隊', 'Auto-rotate team on miss')}</span>
            </label>

            <button
              type="button"
              onClick={handleResetScores}
              className="text-[#6E6E73] dark:text-[#A1A1A6] hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7] flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              {t('分數歸零', 'Reset Scores')}
            </button>
          </div>

          <div className="space-y-2">
            {teamMode.teams.map((team) => {
              const isActive = team.id === teamMode.activeTeamId;
              const isLeading = topScore > 0 && team.score === topScore;

              return (
                <div
                  key={team.id}
                  className={`rounded-xl border p-2.5 transition-colors ${
                    isActive
                      ? 'border-[#B91C1C]/60 bg-[#FFF1F2]/75 dark:bg-[#B91C1C]/20'
                      : 'apple-glass-subtle border-black/8 dark:border-white/10'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => handleSelectActiveTeam(team.id)}
                        className={`px-2 py-0.5 text-[11px] font-semibold rounded-lg cursor-pointer shrink-0 transition-colors ${
                          isActive
                            ? 'bg-[#B91C1C] text-white'
                            : 'apple-glass-subtle border border-black/10 dark:border-white/15 text-[#6E6E73] dark:text-[#A1A1A6] hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7]'
                        }`}
                      >
                        {isActive ? t('本輪作答', 'Active') : t('切換', 'Select')}
                      </button>

                      <input
                        type="text"
                        value={team.name}
                        maxLength={14}
                        onChange={(e) => handleRenameTeam(team.id, e.target.value)}
                        aria-label={t('隊伍名稱', 'Team name')}
                        className="min-w-0 flex-1 bg-transparent text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] border-b border-transparent focus:border-[#B91C1C] focus:outline-none py-0.5"
                      />
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {isLeading && (
                        <Trophy
                          className="w-3.5 h-3.5 text-[#D97706] dark:text-[#FBBF24]"
                          aria-label={t('目前領先', 'Leading')}
                        />
                      )}
                      <span className="font-mono-num text-sm font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
                        {team.score}
                      </span>
                      <span className="text-[11px] text-[#6E6E73] dark:text-[#A1A1A6]">{t('分', 'pts')}</span>
                    </div>
                  </div>

                  <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-[#6E6E73] dark:text-[#A1A1A6]">
                    <span className="font-mono-num">
                      {t(`勝場：${team.wins} 局`, `Wins: ${team.wins}`)}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleAdjustScore(team.id, -50)}
                        className="apple-glass-subtle px-1.5 py-0.5 rounded-lg border border-black/10 dark:border-white/15 hover:bg-white/80 dark:hover:bg-white/15 font-mono-num text-[#1D1D1F] dark:text-[#F5F5F7] cursor-pointer"
                      >
                        -50
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAdjustScore(team.id, 50)}
                        className="apple-glass-subtle px-1.5 py-0.5 rounded-lg border border-black/10 dark:border-white/15 hover:bg-white/80 dark:hover:bg-white/15 font-mono-num text-[#1D1D1F] dark:text-[#F5F5F7] cursor-pointer"
                      >
                        +50
                      </button>
                      {teamMode.teams.length > 2 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveTeam(team.id)}
                          aria-label={t(`移除 ${team.name}`, `Remove ${team.name}`)}
                          className="p-1 text-[#DC2626] dark:text-[#F87171] hover:bg-[#FEF2F2] dark:hover:bg-[#7F1D1D]/40 rounded-lg cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {teamMode.teams.length < 6 && (
            <button
              type="button"
              onClick={handleAddTeam}
              className="w-full py-2 text-xs font-medium rounded-xl border border-dashed border-black/15 dark:border-white/20 text-[#1D1D1F] dark:text-[#F5F5F7] hover:bg-white/50 dark:hover:bg-white/10 flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              {t('新增隊伍（最多 6 隊）', 'Add Team (Max 6)')}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
