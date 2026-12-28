import { useEffect, useMemo, useState } from 'react';
import { RefreshCw, Search, Trophy, Wand2, X } from 'lucide-react';
import type { StarPlayer } from '../../shared/types';
import { cn, getClubEnergyAccent, getPlayerInitials, safeExternalUrl } from '../lib/utils';

type TotsFormation = '4-3-3' | '4-2-3-1' | '3-5-2' | '4-4-2';
type PosGroup = 'GK' | 'DEF' | 'MID' | 'FWD';

interface PitchSlot {
  slotId: string;
  role: string;
  pos: PosGroup;
  x: number;
  y: number;
}

const TOTS_FORMATIONS: Record<TotsFormation, PitchSlot[]> = {
  '4-3-3': [
    { slotId: 'gk', role: 'GK', pos: 'GK', x: 50, y: 89 },
    { slotId: 'lb', role: 'LB', pos: 'DEF', x: 16, y: 71 },
    { slotId: 'lcb', role: 'CB', pos: 'DEF', x: 38, y: 74 },
    { slotId: 'rcb', role: 'CB', pos: 'DEF', x: 62, y: 74 },
    { slotId: 'rb', role: 'RB', pos: 'DEF', x: 84, y: 71 },
    { slotId: 'lcm', role: 'CM', pos: 'MID', x: 28, y: 49 },
    { slotId: 'cm', role: 'DM', pos: 'MID', x: 50, y: 54 },
    { slotId: 'rcm', role: 'CM', pos: 'MID', x: 72, y: 49 },
    { slotId: 'lw', role: 'LW', pos: 'FWD', x: 20, y: 24 },
    { slotId: 'st', role: 'ST', pos: 'FWD', x: 50, y: 17 },
    { slotId: 'rw', role: 'RW', pos: 'FWD', x: 80, y: 24 },
  ],
  '4-2-3-1': [
    { slotId: 'gk', role: 'GK', pos: 'GK', x: 50, y: 89 },
    { slotId: 'lb', role: 'LB', pos: 'DEF', x: 16, y: 72 },
    { slotId: 'lcb', role: 'CB', pos: 'DEF', x: 38, y: 75 },
    { slotId: 'rcb', role: 'CB', pos: 'DEF', x: 62, y: 75 },
    { slotId: 'rb', role: 'RB', pos: 'DEF', x: 84, y: 72 },
    { slotId: 'ldm', role: 'DM', pos: 'MID', x: 36, y: 56 },
    { slotId: 'rdm', role: 'DM', pos: 'MID', x: 64, y: 56 },
    { slotId: 'lam', role: 'LM', pos: 'MID', x: 20, y: 36 },
    { slotId: 'cam', role: 'AM', pos: 'MID', x: 50, y: 35 },
    { slotId: 'ram', role: 'RM', pos: 'MID', x: 80, y: 36 },
    { slotId: 'st', role: 'ST', pos: 'FWD', x: 50, y: 16 },
  ],
  '3-5-2': [
    { slotId: 'gk', role: 'GK', pos: 'GK', x: 50, y: 89 },
    { slotId: 'lcb', role: 'CB', pos: 'DEF', x: 26, y: 73 },
    { slotId: 'cb', role: 'CB', pos: 'DEF', x: 50, y: 75 },
    { slotId: 'rcb', role: 'CB', pos: 'DEF', x: 74, y: 73 },
    { slotId: 'lwb', role: 'LM', pos: 'MID', x: 12, y: 47 },
    { slotId: 'lcm', role: 'CM', pos: 'MID', x: 34, y: 49 },
    { slotId: 'cdm', role: 'DM', pos: 'MID', x: 50, y: 55 },
    { slotId: 'rcm', role: 'CM', pos: 'MID', x: 66, y: 49 },
    { slotId: 'rwb', role: 'RM', pos: 'MID', x: 88, y: 47 },
    { slotId: 'lst', role: 'ST', pos: 'FWD', x: 36, y: 20 },
    { slotId: 'rst', role: 'ST', pos: 'FWD', x: 64, y: 20 },
  ],
  '4-4-2': [
    { slotId: 'gk', role: 'GK', pos: 'GK', x: 50, y: 89 },
    { slotId: 'lb', role: 'LB', pos: 'DEF', x: 16, y: 72 },
    { slotId: 'lcb', role: 'CB', pos: 'DEF', x: 38, y: 75 },
    { slotId: 'rcb', role: 'CB', pos: 'DEF', x: 62, y: 75 },
    { slotId: 'rb', role: 'RB', pos: 'DEF', x: 84, y: 72 },
    { slotId: 'lm', role: 'LM', pos: 'MID', x: 16, y: 46 },
    { slotId: 'lcm', role: 'CM', pos: 'MID', x: 39, y: 50 },
    { slotId: 'rcm', role: 'CM', pos: 'MID', x: 61, y: 50 },
    { slotId: 'rm', role: 'RM', pos: 'MID', x: 84, y: 46 },
    { slotId: 'lst', role: 'ST', pos: 'FWD', x: 36, y: 20 },
    { slotId: 'rst', role: 'ST', pos: 'FWD', x: 64, y: 20 },
  ],
};

const STORAGE_KEY = 'pitchiq_tots_xi_v1';

function autoPickXi(
  players: StarPlayer[],
  formation: TotsFormation,
  sortBy: 'totalPoints' | 'form' | 'ictIndex' = 'totalPoints',
): Record<string, number> {
  const slots = TOTS_FORMATIONS[formation];
  const used = new Set<number>();
  const result: Record<string, number> = {};

  const roleAlias = (r: string) =>
    r === 'LM' ? 'LW' : r === 'RM' ? 'RW' : r;

  // Pass 1: Strict exact tactical slot match (ST gets Haaland, LW gets true LW, LB gets true LB, etc.)
  for (const slot of slots) {
    const targetRole = roleAlias(slot.role);
    const exact = players
      .filter((p) => p.slotRole === targetRole && !used.has(p.id))
      .sort((a, b) => b[sortBy] - a[sortBy])[0];
    if (exact) {
      result[slot.slotId] = exact.id;
      used.add(exact.id);
    }
  }

  // Pass 2: Fallback by broad FPL position for any remaining open slot
  for (const slot of slots) {
    if (result[slot.slotId]) continue;
    const candidates = players
      .filter((p) => p.position === slot.pos && !used.has(p.id))
      .sort((a, b) => b[sortBy] - a[sortBy]);
    const pick =
      candidates[0] ??
      players.filter((p) => !used.has(p.id)).sort((a, b) => b[sortBy] - a[sortBy])[0];
    if (pick) {
      result[slot.slotId] = pick.id;
      used.add(pick.id);
    }
  }
  return result;
}

function TokenAvatar({ player }: { player: StarPlayer }) {
  const [failed, setFailed] = useState(false);
  const accent = getClubEnergyAccent(player.primaryColor, player.secondaryColor);
  const photo = safeExternalUrl(player.photoUrl);

  if (!photo || failed) {
    return (
      <div
        className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-white font-display text-sm font-extrabold text-white shadow-md sm:h-12 sm:w-12"
        style={{ backgroundColor: accent }}
      >
        {getPlayerInitials(player.name)}
      </div>
    );
  }

  return (
    <div
      className="h-11 w-11 overflow-hidden rounded-full border-2 border-white bg-white shadow-md sm:h-12 sm:w-12"
      style={{ boxShadow: `0 0 0 2px ${accent}` }}
    >
      <img
        src={photo}
        alt={player.name}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="h-full w-full object-cover object-top"
      />
    </div>
  );
}

interface TeamOfSeasonBuilderProps {
  players: StarPlayer[];
  seasonLabel: string;
  queuedPlayer?: StarPlayer | null;
  onConsumeQueuedPlayer?: () => void;
  onNotify?: (msg: string) => void;
}

export function TeamOfSeasonBuilder({
  players,
  seasonLabel,
  queuedPlayer,
  onConsumeQueuedPlayer,
  onNotify,
}: TeamOfSeasonBuilderProps) {
  const [formation, setFormation] = useState<TotsFormation>('4-3-3');
  const [lineup, setLineup] = useState<Record<string, number>>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as { formation: TotsFormation; lineup: Record<string, number> };
        if (parsed.formation && parsed.lineup) return parsed.lineup;
      }
    } catch {
      // ignore
    }
    return autoPickXi(players, '4-3-3', 'totalPoints');
  });
  const [editingSlot, setEditingSlot] = useState<PitchSlot | null>(null);
  const [pickerQuery, setPickerQuery] = useState('');

  // Load saved formation if stored
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as { formation: TotsFormation };
        if (parsed.formation && TOTS_FORMATIONS[parsed.formation]) {
          setFormation(parsed.formation);
        }
      }
    } catch {
      // ignore
    }
  }, []);

  // Persist changes
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ formation, lineup }));
    } catch {
      // ignore
    }
  }, [formation, lineup]);

  // If user clicked "Add to TOTS XI" from a Player Profile modal
  useEffect(() => {
    if (!queuedPlayer) return;
    const slots = TOTS_FORMATIONS[formation];
    const matching = slots.filter((s) => s.pos === queuedPlayer.position);
    const alreadyIn = Object.values(lineup).includes(queuedPlayer.id);
    if (alreadyIn) {
      onNotify?.(`${queuedPlayer.name} is already in your Team of the Season XI.`);
    } else if (matching.length > 0) {
      const targetSlot = matching[matching.length - 1];
      setLineup((prev) => ({ ...prev, [targetSlot.slotId]: queuedPlayer.id }));
      onNotify?.(`Added ${queuedPlayer.name} into ${targetSlot.role} slot.`);
    }
    onConsumeQueuedPlayer?.();
  }, [queuedPlayer, formation, lineup, onConsumeQueuedPlayer, onNotify]);

  const byId = useMemo(() => new Map(players.map((p) => [p.id, p])), [players]);
  const slots = TOTS_FORMATIONS[formation];
  const squad = slots.map((s) => byId.get(lineup[s.slotId])).filter(Boolean) as StarPlayer[];

  const totals = useMemo(() => {
    const goals = squad.reduce((a, p) => a + p.goals, 0);
    const assists = squad.reduce((a, p) => a + p.assists, 0);
    const xg = squad.reduce((a, p) => a + p.expectedGoals, 0);
    const cs = squad.reduce((a, p) => a + p.cleanSheets, 0);
    const pts = squad.reduce((a, p) => a + p.totalPoints, 0);
    const avgForm = squad.length > 0 ? squad.reduce((a, p) => a + p.form, 0) / squad.length : 0;
    const clubs = new Set(squad.map((p) => p.teamName)).size;
    return { goals, assists, xg, cs, pts, avgForm, clubs };
  }, [squad]);

  const pickerList = useMemo(() => {
    if (!editingSlot) return [];
    const targetRole = editingSlot.role === 'LM' ? 'LW' : editingSlot.role === 'RM' ? 'RW' : editingSlot.role;
    const q = pickerQuery.trim().toLowerCase();
    return players
      .filter((p) => p.position === editingSlot.pos || p.slotRole === targetRole)
      .filter((p) => !q || p.name.toLowerCase().includes(q) || p.teamName.toLowerCase().includes(q))
      .sort((a, b) => {
        const aExact = a.slotRole === targetRole ? 1 : 0;
        const bExact = b.slotRole === targetRole ? 1 : 0;
        if (bExact !== aExact) return bExact - aExact;
        return b.totalPoints - a.totalPoints;
      })
      .slice(0, 35);
  }, [editingSlot, pickerQuery, players]);

  const handleChangeFormation = (next: TotsFormation) => {
    setFormation(next);
    setLineup(autoPickXi(players, next, 'totalPoints'));
    setEditingSlot(null);
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="surface-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 font-display text-xl font-extrabold text-[#0A1628]">
            <Trophy className="h-5 w-5 text-amber-600" />
            {seasonLabel} Team of the Season XI
          </span>
          <div className="flex items-center gap-0.5 rounded-lg border border-slate-200 bg-[#EEF2F7] p-0.5">
            {(Object.keys(TOTS_FORMATIONS) as TotsFormation[]).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => handleChangeFormation(f)}
                className={cn(
                  'rounded-md px-2.5 py-1 font-mono text-[11px] font-bold transition-colors',
                  formation === f ? 'bg-[#0A1628] text-white' : 'text-slate-600 hover:text-[#0A1628]',
                )}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setLineup(autoPickXi(players, formation, 'totalPoints'));
              onNotify?.('Auto-picked Best XI by total season points.');
            }}
            className="inline-flex items-center gap-1 rounded-lg bg-[#0A1628] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#132C4A]"
          >
            <Wand2 className="h-3.5 w-3.5 text-[#10B981]" />
            Best by Points
          </button>
          <button
            type="button"
            onClick={() => {
              setLineup(autoPickXi(players, formation, 'form'));
              onNotify?.('Auto-picked Best XI by hottest recent form.');
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:border-[#047857] hover:text-[#047857]"
          >
            Hottest Form XI
          </button>
          <button
            type="button"
            onClick={() => {
              setLineup(autoPickXi(players, formation, 'ictIndex'));
              onNotify?.('Auto-picked Best XI by ICT Impact index.');
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:border-[#047857] hover:text-[#047857]"
          >
            <RefreshCw className="h-3 w-3" /> ICT XI
          </button>
        </div>
      </div>

      {/* Combined XI Stats Ribbon */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
        {[
          { label: 'Goals', value: String(totals.goals) },
          { label: 'Assists', value: String(totals.assists) },
          { label: 'Team xG', value: totals.xg.toFixed(1) },
          { label: 'Clean Sh.', value: String(totals.cs) },
          { label: 'Avg Form', value: totals.avgForm.toFixed(1) },
          { label: 'Total Pts', value: String(totals.pts) },
          { label: 'Clubs Rep.', value: String(totals.clubs) },
        ].map((k) => (
          <div key={k.label} className="surface-card rounded-xl px-3.5 py-2.5">
            <p className="font-mono text-[10px] font-bold uppercase text-slate-500">{k.label}</p>
            <p className="font-display text-2xl font-extrabold tabular-nums text-[#0A1628]">{k.value}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Vertical Matchday Pitch */}
        <div className="relative overflow-hidden rounded-2xl border-2 border-white bg-[#0D633F] shadow-xl ring-1 ring-[#CBD5E1] lg:col-span-8">
          <div className="relative mx-auto aspect-[3/4] max-h-[620px] w-full sm:aspect-[4/4.2]">
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-full w-full">
              {[0, 10, 20, 30, 40, 50, 60, 70, 80, 90].map((y, idx) => (
                <rect key={y} x={0} y={y} width={100} height={10} fill={idx % 2 === 0 ? '#11744A' : '#0D633F'} />
              ))}
              <g fill="none" stroke="rgba(255,255,255,0.58)" strokeWidth="0.48">
                <rect x="3" y="2" width="94" height="96" />
                <line x1="3" y1="50" x2="97" y2="50" />
                <circle cx="50" cy="50" r="10.5" />
                <circle cx="50" cy="50" r="0.6" fill="rgba(255,255,255,0.8)" />
                <rect x="22" y="2" width="56" height="14" />
                <rect x="36" y="2" width="28" height="5" />
                <rect x="22" y="84" width="56" height="14" />
                <rect x="36" y="93" width="28" height="5" />
              </g>
            </svg>

            {slots.map((slot) => {
              const p = byId.get(lineup[slot.slotId]);
              const isActive = editingSlot?.slotId === slot.slotId;
              return (
                <button
                  key={slot.slotId}
                  type="button"
                  onClick={() => {
                    setEditingSlot(slot);
                    setPickerQuery('');
                  }}
                  className={cn(
                    'absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center transition-transform hover:scale-105',
                    isActive && 'scale-110 z-20',
                  )}
                  style={{ left: `${slot.x}%`, top: `${slot.y}%` }}
                >
                  {p ? (
                    <>
                      <div className="relative">
                        <TokenAvatar player={p} />
                        <span className="absolute -right-1 -top-1 rounded bg-[#0A1628] px-1 font-mono text-[9px] font-bold text-[#10B981]">
                          {p.totalPoints}
                        </span>
                      </div>
                      <span
                        className={cn(
                          'mt-1 rounded px-1.5 py-0.5 font-sans text-[10px] font-bold whitespace-nowrap shadow',
                          isActive ? 'bg-[#10B981] text-[#06101E]' : 'bg-[#0A1628]/92 text-white',
                        )}
                      >
                        {p.name}
                      </span>
                      <span className="font-mono text-[9px] font-semibold text-white/85">
                        {slot.role} · {p.shortName}
                      </span>
                    </>
                  ) : (
                    <div className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-dashed border-white/70 bg-black/20 font-mono text-[10px] font-bold text-white">
                      {slot.role}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
          <p className="bg-[#0A1628] px-4 py-2 text-center font-mono text-[11px] text-white/80">
            Click any player on the pitch to swap them for another {seasonLabel} star
          </p>
        </div>

        {/* Slot Player Picker Sidebar */}
        <div className="surface-card flex flex-col overflow-hidden rounded-2xl lg:col-span-4">
          {editingSlot ? (
            <>
              <div className="flex items-center justify-between border-b border-[#DCE3EC] bg-[#F4F7FB] p-4">
                <div>
                  <p className="font-mono text-[10px] font-bold uppercase text-[#047857]">
                    Replace {editingSlot.role} ({editingSlot.pos})
                  </p>
                  <p className="font-display text-xl font-extrabold text-[#0A1628]">
                    Choose Replacement
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingSlot(null)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-200 hover:text-[#0A1628]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="border-b border-[#DCE3EC] p-3">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={pickerQuery}
                    onChange={(e) => setPickerQuery(e.target.value)}
                    placeholder={`Search ${editingSlot.pos}s…`}
                    className="w-full rounded-lg border border-slate-300 bg-white py-1.5 pl-8 pr-3 text-xs text-[#0A1628] focus:border-[#047857] focus:outline-none"
                  />
                </div>
              </div>
              <div className="max-h-[460px] divide-y divide-slate-100 overflow-y-auto">
                {pickerList.map((p) => {
                  const accent = getClubEnergyAccent(p.primaryColor, p.secondaryColor);
                  const selectedHere = lineup[editingSlot.slotId] === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setLineup((prev) => ({ ...prev, [editingSlot.slotId]: p.id }));
                        setEditingSlot(null);
                        onNotify?.(`Placed ${p.name} at ${editingSlot.role}.`);
                      }}
                      className={cn(
                        'flex w-full items-center justify-between px-3.5 py-2.5 text-left text-xs transition-colors hover:bg-[#EEF2F7]',
                        selectedHere && 'bg-emerald-50',
                      )}
                    >
                      <div className="min-w-0">
                        <p className="truncate font-bold text-[#0A1628]">{p.name}</p>
                        <p className="font-mono text-[10px]" style={{ color: accent }}>
                          {p.teamName} · {p.goals}G {p.assists}A · {p.cleanSheets} CS
                        </p>
                      </div>
                      <div className="text-right font-mono">
                        <p className="font-extrabold text-[#0A1628]">{p.totalPoints} pts</p>
                        <p className="text-[10px] text-slate-500">Form {p.form.toFixed(1)}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="flex flex-1 flex-col p-5">
              <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Your Starting XI Summary
              </p>
              <div className="mt-3 divide-y divide-slate-100">
                {slots.map((slot) => {
                  const p = byId.get(lineup[slot.slotId]);
                  if (!p) return null;
                  return (
                    <button
                      key={slot.slotId}
                      type="button"
                      onClick={() => setEditingSlot(slot)}
                      className="flex w-full items-center justify-between py-2 text-left text-xs hover:bg-[#F4F7FB]"
                    >
                      <span className="flex items-center gap-2">
                        <span className="w-7 font-mono text-[10px] font-bold text-slate-400">
                          {slot.role}
                        </span>
                        <span className="font-bold text-[#0A1628]">{p.name}</span>
                        <span className="font-mono text-[10px] text-slate-500">{p.shortName}</span>
                      </span>
                      <span className="font-mono font-bold text-[#047857]">{p.totalPoints} pts</span>
                    </button>
                  );
                })}
              </div>
              <p className="mt-4 text-[11px] text-slate-500">
                Your custom Team of the Season XI saves automatically in your browser.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
