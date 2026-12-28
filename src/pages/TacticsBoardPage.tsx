import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Download,
  Eraser,
  Film,
  FlipHorizontal2,
  FolderOpen,
  LayoutGrid,
  MousePointer2,
  MoveRight,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Save,
  Share2,
  Spline,
  Trash2,
  Undo2,
  UserRound,
  X,
} from 'lucide-react';
import type { TeamInfo, TeamTacticalReport } from '../../shared/types';
import { api } from '../lib/api';
import {
  deleteTacticalBoard,
  listSavedBoards,
  saveTacticalBoard,
  type SavedBoardDoc,
} from '../lib/firebase';
import {
  COACHING_SESSIONS,
  FORMAT_FORMATIONS,
  computeDefaultCurveControl,
  createInitialTokens,
  type BoardDrawing,
  type BoardFormat,
  type BoardPhase,
  type BoardToken,
  type DrawTool,
} from '../lib/tacticsPresets';
import { encodeSharedBoard, type SharedBoardPayload } from '../lib/tacticsShare';
import {
  exportAnimationWebm,
  exportSinglePhasePng,
  exportStoryboardSheetPng,
} from '../lib/tacticsExport';
import { TacticalReportPanel } from '../components/TacticalReportPanel';
import { TacticalManager3D } from '../components/TacticalManager3D';
import { cn } from '../lib/utils';

interface TacticsBoardPageProps {
  teams: TeamInfo[];
  isSignedIn: boolean;
  userId?: string | null;
  initialClubId?: number | null;
  initialSharedBoard?: SharedBoardPayload | null;
  onConsumeSharedBoard?: () => void;
  onSignIn: () => void;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

const FORMATS: BoardFormat[] = ['4v4', '5v5', '7v7', '9v9', '11v11'];

const DRAW_TOOLS: { id: DrawTool; label: string; color: string }[] = [
  { id: 'select', label: 'Move', color: 'text-slate-700' },
  { id: 'pass', label: 'Pass', color: 'text-emerald-600' },
  { id: 'curve', label: 'Curve', color: 'text-violet-600' },
  { id: 'run', label: 'Run', color: 'text-sky-600' },
  { id: 'dribble', label: 'Dribble', color: 'text-amber-600' },
  { id: 'zone', label: 'Zone', color: 'text-rose-600' },
];

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function makeDefaultPhase(format: BoardFormat, formationKey: string): BoardPhase {
  return {
    id: `phase-${Date.now()}`,
    name: 'Phase 1',
    notes: '',
    tokens: createInitialTokens(format, formationKey),
    ball: { x: 50, y: 50 },
    drawings: [],
  };
}

export function TacticsBoardPage({
  teams,
  isSignedIn,
  userId,
  initialClubId,
  initialSharedBoard,
  onConsumeSharedBoard,
  onSignIn,
  onNotify,
}: TacticsBoardPageProps) {
  const svgRef = useRef<SVGSVGElement>(null);

  const [subTab, setSubTab] = useState<'manager3d' | 'board' | 'sessions' | 'report'>('manager3d');
  const [boardTitle, setBoardTitle] = useState('Custom Training Practice');
  const [format, setFormat] = useState<BoardFormat>('11v11');
  const [formationKey, setFormationKey] = useState('4-3-3');
  const [tool, setTool] = useState<DrawTool>('select');
  const [flipCurve, setFlipCurve] = useState(false);

  const [homeColor, setHomeColor] = useState('#10B981');
  const [awayColor, setAwayColor] = useState('#38BDF8');

  const [phases, setPhases] = useState<BoardPhase[]>(() => [makeDefaultPhase('11v11', '4-3-3')]);
  const [activePhaseIdx, setActivePhaseIdx] = useState(0);

  // Live working copy of current phase
  const [tokens, setTokens] = useState<BoardToken[]>(() => phases[0].tokens);
  const [ball, setBall] = useState<{ x: number; y: number }>(() => phases[0].ball);
  const [drawings, setDrawings] = useState<BoardDrawing[]>(() => phases[0].drawings);
  const [phaseNotes, setPhaseNotes] = useState<string>(() => phases[0].notes ?? '');

  // Selected token for custom name / jersey / role inspector
  const [selectedTokenId, setSelectedTokenId] = useState<string | null>(null);

  // Dragging & drawing state
  const [dragTarget, setDragTarget] = useState<string | null>(null);
  const [draftDraw, setDraftDraw] = useState<{ x1: number; y1: number; x2: number; y2: number } | null>(null);

  // Multi-phase playback engine
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState<0.5 | 1 | 1.5>(1);
  const [playbackLabel, setPlaybackLabel] = useState('');
  const [playbackNote, setPlaybackNote] = useState('');
  const [exportingVideo, setExportingVideo] = useState(false);

  // Optional EPL club overlay & tactical analysis report
  const [selectedClubId, setSelectedClubId] = useState<number>(initialClubId ?? teams[0]?.id ?? 1);
  const [report, setReport] = useState<TeamTacticalReport | null>(null);
  const [reportLoading, setReportLoading] = useState(false);

  // Saved boards in Firestore
  const [savedBoards, setSavedBoards] = useState<SavedBoardDoc[]>([]);
  const [showSavedDrawer, setShowSavedDrawer] = useState(false);
  const [saving, setSaving] = useState(false);

  const selectedToken = tokens.find((t) => t.id === selectedTokenId) ?? null;

  // Hydrate shared board from URL hash when present
  useEffect(() => {
    if (!initialSharedBoard) return;
    setIsPlaying(false);
    setBoardTitle(initialSharedBoard.title);
    setFormat(initialSharedBoard.format);
    setHomeColor(initialSharedBoard.homeColor);
    setAwayColor(initialSharedBoard.awayColor);
    const cloned = initialSharedBoard.phases.map((p) => ({
      ...p,
      tokens: p.tokens.map((t) => ({ ...t })),
      ball: { ...p.ball },
      drawings: p.drawings.map((d) => ({ ...d })),
    }));
    setPhases(cloned);
    setActivePhaseIdx(0);
    setTokens(cloned[0].tokens);
    setBall(cloned[0].ball);
    setDrawings(cloned[0].drawings);
    setPhaseNotes(cloned[0].notes ?? '');
    setSelectedTokenId(null);
    setSubTab('board');
    onNotify(`Loaded shared board "${initialSharedBoard.title}" (${cloned.length} phases).`);
    onConsumeSharedBoard?.();
  }, [initialSharedBoard, onConsumeSharedBoard, onNotify]);

  useEffect(() => {
    if (!isSignedIn || !userId) {
      setSavedBoards([]);
      return;
    }
    listSavedBoards(userId)
      .then(setSavedBoards)
      .catch(() => {});
  }, [isSignedIn, userId]);

  useEffect(() => {
    if (!selectedClubId) return;
    let active = true;
    setReportLoading(true);
    api
      .getTeamTactics(selectedClubId)
      .then((res) => {
        if (active) setReport(res);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setReportLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedClubId]);

  const commitCurrentIntoPhases = useCallback(
    (
      idx: number,
      nextTokens = tokens,
      nextBall = ball,
      nextDrawings = drawings,
      nextNotes = phaseNotes,
    ) => {
      setPhases((prev) =>
        prev.map((p, i) =>
          i === idx
            ? { ...p, tokens: nextTokens, ball: nextBall, drawings: nextDrawings, notes: nextNotes }
            : p,
        ),
      );
    },
    [tokens, ball, drawings, phaseNotes],
  );

  const loadPhaseIntoStage = (phase: BoardPhase, idx: number) => {
    setIsPlaying(false);
    setPlaybackLabel('');
    setPlaybackNote('');
    setActivePhaseIdx(idx);
    setTokens(phase.tokens.map((t) => ({ ...t })));
    setBall({ ...phase.ball });
    setDrawings(phase.drawings.map((d) => ({ ...d })));
    setPhaseNotes(phase.notes ?? '');
    setSelectedTokenId(null);
  };

  const getSyncedPhases = useCallback((): BoardPhase[] => {
    return phases.map((p, i) =>
      i === activePhaseIdx ? { ...p, tokens, ball, drawings, notes: phaseNotes } : p,
    );
  }, [phases, activePhaseIdx, tokens, ball, drawings, phaseNotes]);

  const handleSelectPhase = (idx: number) => {
    commitCurrentIntoPhases(activePhaseIdx);
    const target = phases[idx];
    if (target) loadPhaseIntoStage(target, idx);
  };

  const handleFormatChange = (nextFormat: BoardFormat) => {
    setIsPlaying(false);
    const firstKey = FORMAT_FORMATIONS[nextFormat][0].key;
    setFormat(nextFormat);
    setFormationKey(firstKey);
    const fresh = makeDefaultPhase(nextFormat, firstKey);
    setPhases([fresh]);
    setActivePhaseIdx(0);
    setTokens(fresh.tokens);
    setBall(fresh.ball);
    setDrawings([]);
    setPhaseNotes('');
    setSelectedTokenId(null);
  };

  const handleFormationChange = (nextKey: string) => {
    setIsPlaying(false);
    setFormationKey(nextKey);
    const nextTokens = createInitialTokens(format, nextKey);
    setTokens(nextTokens);
    setSelectedTokenId(null);
    commitCurrentIntoPhases(activePhaseIdx, nextTokens, ball, drawings, phaseNotes);
  };

  const handleApplyClub = (clubId: number) => {
    setSelectedClubId(clubId);
    const club = teams.find((t) => t.id === clubId);
    if (!club) return;
    setHomeColor(club.primaryColor);
    setFormat('11v11');
    setFormationKey(club.defaultFormation);
    setBoardTitle(`${club.name} (${club.defaultFormation})`);
    const nextTokens = createInitialTokens('11v11', club.defaultFormation);
    const fresh: BoardPhase = {
      id: `club-${clubId}-${Date.now()}`,
      name: `Phase 1 (${club.shortName})`,
      notes: `${club.name} base ${club.defaultFormation} structure. Drag players to explore rotations.`,
      tokens: nextTokens,
      ball: { x: 50, y: 50 },
      drawings: [],
    };
    setPhases([fresh]);
    setActivePhaseIdx(0);
    setTokens(nextTokens);
    setBall(fresh.ball);
    setDrawings([]);
    setPhaseNotes(fresh.notes ?? '');
    setSelectedTokenId(null);
    onNotify(`Loaded ${club.name} ${club.defaultFormation} onto the tactics board.`);
  };

  const handleUpdateSelectedToken = (patch: Partial<BoardToken>) => {
    if (!selectedTokenId) return;
    const next = tokens.map((tok) => (tok.id === selectedTokenId ? { ...tok, ...patch } : tok));
    setTokens(next);
    commitCurrentIntoPhases(activePhaseIdx, next, ball, drawings, phaseNotes);
  };

  const handleCapturePhase = () => {
    const synced = getSyncedPhases();
    const nextIdx = synced.length;
    const captured: BoardPhase = {
      id: `phase-${Date.now()}`,
      name: `Phase ${nextIdx + 1}`,
      notes: '',
      tokens: tokens.map((t) => ({ ...t })),
      ball: { ...ball },
      drawings: drawings.map((d) => ({ ...d })),
    };
    setPhases([...synced, captured]);
    setActivePhaseIdx(nextIdx);
    setPhaseNotes('');
    onNotify(`Captured ${captured.name}. Move players and add coaching notes to build the sequence.`);
  };

  const handleDeletePhase = (idx: number) => {
    if (phases.length <= 1) return;
    setIsPlaying(false);
    const next = phases.filter((_, i) => i !== idx);
    const newActive = Math.min(idx, next.length - 1);
    setPhases(next);
    loadPhaseIntoStage(next[newActive], newActive);
  };

  // Multi-phase smooth RAF animation loop
  useEffect(() => {
    if (!isPlaying) return;
    const latestPhases = getSyncedPhases();
    if (latestPhases.length < 2) {
      setIsPlaying(false);
      onNotify('Capture at least 2 phases to animate player movement.', 'error');
      return;
    }

    let rafId = 0;
    let segIdx = 0;
    let segStart = performance.now();
    const segDurationMs = 1550 / speed;

    const tick = (now: number) => {
      const from = latestPhases[segIdx];
      const to = latestPhases[(segIdx + 1) % latestPhases.length];
      const rawT = Math.min(1, (now - segStart) / segDurationMs);
      const t = rawT < 0.5 ? 2 * rawT * rawT : 1 - Math.pow(-2 * rawT + 2, 2) / 2;

      setPlaybackLabel(`${from.name} → ${to.name}`);
      setPlaybackNote(rawT < 0.65 ? from.notes ?? '' : to.notes ?? '');
      setDrawings(from.drawings);
      setBall({
        x: lerp(from.ball.x, to.ball.x, t),
        y: lerp(from.ball.y, to.ball.y, t),
      });

      const toMap = new Map(to.tokens.map((tok) => [tok.id, tok]));
      setTokens(
        from.tokens.map((ft) => {
          const tt = toMap.get(ft.id);
          if (!tt) return ft;
          return { ...ft, x: lerp(ft.x, tt.x, t), y: lerp(ft.y, tt.y, t) };
        }),
      );

      if (rawT >= 1) {
        segIdx = (segIdx + 1) % latestPhases.length;
        segStart = now;
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlaying, speed]);

  // SVG coordinate helper
  const toPitchCoords = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return { x: 50, y: 50 };
    const rect = svg.getBoundingClientRect();
    const x = Math.max(2, Math.min(98, ((clientX - rect.left) / Math.max(1, rect.width)) * 100));
    const y = Math.max(3, Math.min(97, ((clientY - rect.top) / Math.max(1, rect.height)) * 100));
    return { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 };
  };

  const handlePointerDownPitch = (e: React.PointerEvent<SVGSVGElement>) => {
    if (isPlaying) return;
    if (tool === 'select') {
      setSelectedTokenId(null);
      return;
    }
    const pt = toPitchCoords(e.clientX, e.clientY);
    setDraftDraw({ x1: pt.x, y1: pt.y, x2: pt.x, y2: pt.y });
    (e.target as Element).setPointerCapture?.(e.pointerId);
  };

  const handlePointerMovePitch = (e: React.PointerEvent<SVGSVGElement>) => {
    if (isPlaying) return;
    const pt = toPitchCoords(e.clientX, e.clientY);
    if (dragTarget) {
      if (dragTarget === 'ball') {
        setBall(pt);
      } else {
        setTokens((prev) =>
          prev.map((tok) => (tok.id === dragTarget ? { ...tok, x: pt.x, y: pt.y } : tok)),
        );
      }
      return;
    }
    if (draftDraw) {
      setDraftDraw((prev) => (prev ? { ...prev, x2: pt.x, y2: pt.y } : null));
    }
  };

  const handlePointerUpPitch = () => {
    if (dragTarget) {
      setDragTarget(null);
      commitCurrentIntoPhases(activePhaseIdx);
    }
    if (draftDraw) {
      const dist = Math.hypot(draftDraw.x2 - draftDraw.x1, draftDraw.y2 - draftDraw.y1);
      if (dist >= 3 && tool !== 'select') {
        const ctrl =
          tool === 'curve'
            ? computeDefaultCurveControl(draftDraw.x1, draftDraw.y1, draftDraw.x2, draftDraw.y2, flipCurve)
            : {};
        const nextDrawings: BoardDrawing[] = [
          ...drawings,
          { id: `drw-${Date.now()}`, type: tool, ...draftDraw, ...ctrl },
        ];
        setDrawings(nextDrawings);
        commitCurrentIntoPhases(activePhaseIdx, tokens, ball, nextDrawings, phaseNotes);
      }
      setDraftDraw(null);
    }
  };

  const handleLoadSession = (sessionId: string) => {
    const s = COACHING_SESSIONS.find((x) => x.id === sessionId);
    if (!s) return;
    setFormat(s.format);
    setBoardTitle(s.title);
    const cloned = s.phases.map((p) => ({
      ...p,
      tokens: p.tokens.map((t) => ({ ...t })),
      ball: { ...p.ball },
      drawings: p.drawings.map((d) => ({ ...d })),
    }));
    setPhases(cloned);
    loadPhaseIntoStage(cloned[0], 0);
    setSubTab('board');
    setIsPlaying(true);
    onNotify(`Playing "${s.title}" (${cloned.length} animated phases).`);
  };

  const handleSaveBoard = async () => {
    if (!isSignedIn || !userId) {
      onNotify('Sign in with Google to cloud-save boards. Building and exporting are free.', 'error');
      onSignIn();
      return;
    }
    const synced = getSyncedPhases();
    setSaving(true);
    try {
      const saved = await saveTacticalBoard(
        userId,
        boardTitle,
        format,
        synced.length,
        JSON.stringify(synced),
      );
      setSavedBoards((prev) => [saved, ...prev]);
      onNotify(`Saved "${saved.title}" to your account.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to save board.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleExportPng = () => {
    try {
      exportSinglePhasePng({
        title: boardTitle,
        format,
        phaseName: phases[activePhaseIdx]?.name ?? 'Phase 1',
        notes: phaseNotes,
        tokens,
        ball,
        drawings,
        homeColor,
        awayColor,
      });
      onNotify('Exported board diagram as PNG.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'PNG export failed.', 'error');
    }
  };

  const handleExportStoryboard = () => {
    try {
      exportStoryboardSheetPng({
        title: boardTitle,
        format,
        phases: getSyncedPhases(),
        homeColor,
        awayColor,
      });
      onNotify(`Exported ${phases.length}-phase coaching storyboard sheet.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Storyboard export failed.', 'error');
    }
  };

  const handleExportWebm = async () => {
    const synced = getSyncedPhases();
    if (synced.length < 2) {
      onNotify('Capture at least 2 phases to export an animated WebM video.', 'error');
      return;
    }
    setExportingVideo(true);
    setIsPlaying(false);
    try {
      await exportAnimationWebm({
        title: boardTitle,
        format,
        phases: synced,
        homeColor,
        awayColor,
        speed,
      });
      onNotify('Exported animated tactics clip (.webm).');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Video export failed.', 'error');
    } finally {
      setExportingVideo(false);
    }
  };

  const handleShareBoard = async () => {
    const synced = getSyncedPhases();
    const encoded = encodeSharedBoard({
      title: boardTitle,
      format,
      homeColor,
      awayColor,
      phases: synced,
    });
    const link = `${window.location.origin}/#board=${encoded}`;
    try {
      window.history.replaceState(null, '', `#board=${encoded}`);
    } catch {
      // ignore history errors inside strict sandboxes
    }
    try {
      await navigator.clipboard.writeText(link);
      onNotify('Shareable board URL copied — opening it auto-loads your full sequence.');
    } catch {
      onNotify('Board URL updated in the address bar — copy to share.');
    }
  };

  const handleLoadSavedBoard = (doc: SavedBoardDoc) => {
    try {
      const parsed = JSON.parse(doc.boardData) as BoardPhase[];
      if (!Array.isArray(parsed) || parsed.length === 0) throw new Error('Invalid board');
      setFormat(doc.format);
      setBoardTitle(doc.title);
      setPhases(parsed);
      loadPhaseIntoStage(parsed[0], 0);
      setShowSavedDrawer(false);
      onNotify(`Loaded "${doc.title}".`);
    } catch {
      onNotify('Unable to load saved board data.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Bold Stadium Midnight Navy-to-Teal Coaching Studio Header */}
      <div className="pl-royal-banner relative overflow-hidden rounded-2xl border-l-4 border-l-[#10B981] p-6 shadow-md">
        <div className="daylight-pitch-grid pointer-events-none absolute inset-0 opacity-20" />
        <div className="relative flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#10B981]">
              Coaching Studio · 4v4 to 11v11
            </p>
            <h1 className="mt-1 font-display text-4xl font-extrabold text-white sm:text-5xl">
              Outthink the Touchline.
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-white/80">
              Line up every threat in true roles, drag the press, draw curved passes and runs, capture phases, and export PNGs, storyboards, WebM clips, or share links.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded-xl border border-white/20 bg-white/10 p-1 backdrop-blur-md">
            {[
              { id: 'manager3d', label: '3D Manager Board' },
              { id: 'board', label: 'Tactics Studio' },
              { id: 'sessions', label: 'Ready Sessions' },
              { id: 'report', label: 'Club Report' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id as typeof subTab)}
                className={cn(
                  'rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0',
                  subTab === t.id ? 'bg-[#00E676] text-[#06101E] shadow-sm' : 'text-white/85 hover:bg-white/10 hover:text-white',
                )}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {subTab === 'manager3d' && (
        <TacticalManager3D teams={teams} initialClubId={initialClubId} />
      )}

      {subTab === 'board' && (
        <div className="space-y-4">
          {/* Controls Toolbar */}
          <div className="surface-card flex flex-wrap items-center justify-between gap-3 rounded-xl p-3.5">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={boardTitle}
                onChange={(e) => setBoardTitle(e.target.value)}
                aria-label="Board title"
                className="w-52 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-900 focus:border-[#0A1628] focus:outline-none"
              />

              {/* Format picker */}
              <div className="flex items-center gap-0.5 rounded-lg border border-slate-200 bg-slate-100 p-0.5">
                {FORMATS.map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => handleFormatChange(f)}
                    className={cn(
                      'rounded-md px-2 py-1 font-mono text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0',
                      format === f ? 'bg-[#0A1628] text-white shadow-sm' : 'text-slate-600 hover:bg-white hover:text-[#0A1628]',
                    )}
                  >
                    {f}
                  </button>
                ))}
              </div>

              {/* Formation picker */}
              <select
                value={formationKey}
                onChange={(e) => handleFormationChange(e.target.value)}
                aria-label="Select formation"
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-[#0A1628] focus:outline-none"
              >
                {FORMAT_FORMATIONS[format].map((tpl) => (
                  <option key={tpl.key} value={tpl.key}>
                    {tpl.label}
                  </option>
                ))}
              </select>

              {/* Load real EPL club */}
              <select
                value={selectedClubId}
                onChange={(e) => handleApplyClub(Number(e.target.value))}
                aria-label="Load Premier League club shape"
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-[#0A1628] focus:outline-none"
              >
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    Club: {t.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {isSignedIn && (
                <button
                  type="button"
                  onClick={() => setShowSavedDrawer((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:border-[#0A1628] hover:text-[#0A1628] whitespace-nowrap"
                >
                  <FolderOpen className="h-3.5 w-3.5" />
                  Saved ({savedBoards.length})
                </button>
              )}
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveBoard}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-600/30 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 whitespace-nowrap"
              >
                <Save className="h-3.5 w-3.5" />
                {saving ? 'Saving…' : 'Save'}
              </button>
              <button
                type="button"
                onClick={handleExportPng}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-[#0A1628] hover:text-[#0A1628] whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                PNG
              </button>
              <button
                type="button"
                onClick={handleExportStoryboard}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-[#0A1628] hover:text-[#0A1628] whitespace-nowrap"
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                Storyboard
              </button>
              <button
                type="button"
                disabled={exportingVideo}
                onClick={handleExportWebm}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-[#0A1628] hover:text-[#0A1628] disabled:opacity-50 whitespace-nowrap"
              >
                <Film className="h-3.5 w-3.5" />
                {exportingVideo ? 'Recording…' : 'WebM'}
              </button>
              <button
                type="button"
                onClick={handleShareBoard}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0A1628] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#132C4A] whitespace-nowrap shadow-sm"
              >
                <Share2 className="h-3.5 w-3.5" />
                Share Link
              </button>
            </div>
          </div>

          {showSavedDrawer && isSignedIn && (
            <div className="surface-card rounded-xl p-4">
              <p className="mb-2 text-xs font-semibold text-slate-900">Your Saved Tactics Boards</p>
              {savedBoards.length === 0 ? (
                <p className="text-xs text-slate-500">No boards saved yet. Click Save to store this practice.</p>
              ) : (
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                  {savedBoards.map((b) => (
                    <div key={b.id} className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
                      <button
                        type="button"
                        onClick={() => handleLoadSavedBoard(b)}
                        className="truncate text-left font-semibold text-slate-800 hover:text-[#0A1628]"
                      >
                        {b.title} <span className="font-mono text-[10px] font-normal text-slate-500">({b.format} · {b.phaseCount}p)</span>
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteTacticalBoard(b.id);
                          setSavedBoards((prev) => prev.filter((x) => x.id !== b.id));
                          onNotify('Board deleted.');
                        }}
                        aria-label={`Delete ${b.title}`}
                        className="ml-2 text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Tool Palette */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
              {DRAW_TOOLS.map((dt) => (
                <button
                  key={dt.id}
                  type="button"
                  onClick={() => setTool(dt.id)}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0',
                    tool === dt.id ? 'bg-slate-900/5 text-[#0A1628] ring-1 ring-[#0A1628]/20' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900',
                  )}
                >
                  {dt.id === 'select' ? (
                    <MousePointer2 className={cn('h-3.5 w-3.5', tool === dt.id ? 'text-[#0A1628]' : dt.color)} />
                  ) : dt.id === 'curve' ? (
                    <Spline className={cn('h-3.5 w-3.5', dt.color)} />
                  ) : (
                    <MoveRight className={cn('h-3.5 w-3.5', dt.color)} />
                  )}
                  {dt.label}
                </button>
              ))}
              {tool === 'curve' && (
                <button
                  type="button"
                  onClick={() => setFlipCurve((v) => !v)}
                  className={cn(
                    'inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap',
                    flipCurve ? 'bg-violet-100 text-violet-700' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900',
                  )}
                  title="Flip curve bend direction"
                >
                  <FlipHorizontal2 className="h-3.5 w-3.5" />
                  Flip Bend
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  const next = drawings.slice(0, -1);
                  setDrawings(next);
                  commitCurrentIntoPhases(activePhaseIdx, tokens, ball, next, phaseNotes);
                }}
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                title="Undo last line"
              >
                <Undo2 className="h-3.5 w-3.5" />
                Undo
              </button>
              <button
                type="button"
                onClick={() => {
                  setDrawings([]);
                  commitCurrentIntoPhases(activePhaseIdx, tokens, ball, [], phaseNotes);
                }}
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-rose-50 hover:text-rose-600"
                title="Clear drawings"
              >
                <Eraser className="h-3.5 w-3.5" />
                Clear
              </button>
            </div>

            <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 shadow-sm">
              <label className="inline-flex items-center gap-1.5">
                Home
                <input
                  type="color"
                  value={homeColor}
                  onChange={(e) => setHomeColor(e.target.value)}
                  className="h-5 w-6 cursor-pointer rounded border border-slate-300 bg-transparent"
                />
              </label>
              <label className="inline-flex items-center gap-1.5">
                Away
                <input
                  type="color"
                  value={awayColor}
                  onChange={(e) => setAwayColor(e.target.value)}
                  className="h-5 w-6 cursor-pointer rounded border border-slate-300 bg-transparent"
                />
              </label>
            </div>
          </div>

          {/* Selected Player Token Editor Bar */}
          {selectedToken && !isPlaying && (
            <div className="surface-card flex flex-wrap items-center justify-between gap-3 rounded-xl border-emerald-500/40 bg-emerald-50/70 px-4 py-3">
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
                  <UserRound className="h-3.5 w-3.5" />
                  Edit Player
                </div>
                <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700">
                  Name
                  <input
                    type="text"
                    value={selectedToken.name ?? ''}
                    maxLength={24}
                    placeholder="e.g. Saka"
                    onChange={(e) => handleUpdateSelectedToken({ name: e.target.value })}
                    className="w-32 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-900 focus:border-[#0A1628] focus:outline-none"
                  />
                </label>
                <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700">
                  #
                  <input
                    type="number"
                    min={0}
                    max={99}
                    value={selectedToken.number ?? ''}
                    placeholder="7"
                    onChange={(e) =>
                      handleUpdateSelectedToken({
                        number: e.target.value === '' ? undefined : Math.max(0, Math.min(99, Number(e.target.value))),
                      })
                    }
                    className="w-16 rounded-lg border border-slate-300 bg-white px-2 py-1 font-mono text-xs text-slate-900 focus:border-[#0A1628] focus:outline-none"
                  />
                </label>
                <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700">
                  Role
                  <input
                    type="text"
                    value={selectedToken.label}
                    maxLength={8}
                    onChange={(e) => handleUpdateSelectedToken({ label: e.target.value.toUpperCase() })}
                    className="w-20 rounded-lg border border-slate-300 bg-white px-2 py-1 font-mono text-xs text-slate-900 focus:border-[#0A1628] focus:outline-none"
                  />
                </label>
                <button
                  type="button"
                  onClick={() =>
                    handleUpdateSelectedToken({
                      team: selectedToken.team === 'home' ? 'away' : 'home',
                    })
                  }
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-[#0A1628] hover:text-[#0A1628]"
                >
                  Switch to {selectedToken.team === 'home' ? 'Away' : 'Home'}
                </button>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTokenId(null)}
                aria-label="Close player editor"
                className="rounded p-1 text-slate-500 hover:bg-white hover:text-slate-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* Larger Broadcast SVG Football Pitch */}
          <div className="relative overflow-hidden rounded-2xl border-2 border-white bg-[#0D633F] shadow-xl ring-1 ring-slate-200">
            {isPlaying && playbackLabel && (
              <div className="pointer-events-none absolute left-4 top-3 z-10 rounded-md bg-[#0A1628]/90 px-3 py-1 font-mono text-[11px] font-semibold text-[#00E676] shadow-md">
                Playing: {playbackLabel}
              </div>
            )}
            {isPlaying && playbackNote && (
              <div className="pointer-events-none absolute bottom-3 left-4 right-4 z-10 max-w-2xl rounded-lg border border-white/20 bg-[#0A1628]/90 px-3.5 py-2 text-xs text-white shadow-lg">
                {playbackNote}
              </div>
            )}

            <svg
              ref={svgRef}
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              onPointerDown={handlePointerDownPitch}
              onPointerMove={handlePointerMovePitch}
              onPointerUp={handlePointerUpPitch}
              onPointerLeave={handlePointerUpPitch}
              className={cn(
                'aspect-[105/68] w-full touch-none select-none',
                tool === 'select' ? 'cursor-default' : 'cursor-crosshair',
              )}
              role="application"
              aria-label="Interactive football tactics pitch"
            >
              <defs>
                <radialGradient id="pitch-glow" cx="50%" cy="50%" r="60%">
                  <stop offset="0%" stopColor="rgba(255,255,255,0.08)" />
                  <stop offset="100%" stopColor="rgba(5,40,24,0.28)" />
                </radialGradient>
                <marker id="arr-pass" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="3.5" markerHeight="3.5" orient="auto-start-reverse">
                  <path d="M 0 0 L 10 5 L 0 10 z" fill="#6EE7B7" />
                </marker>
                <marker id="arr-curve" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="3.5" markerHeight="3.5" orient="auto-start-reverse">
                  <path d="M 0 0 L 10 5 L 0 10 z" fill="#C4B5FD" />
                </marker>
                <marker id="arr-run" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="3.5" markerHeight="3.5" orient="auto-start-reverse">
                  <path d="M 0 0 L 10 5 L 0 10 z" fill="#7DD3FC" />
                </marker>
                <marker id="arr-dribble" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="3.5" markerHeight="3.5" orient="auto-start-reverse">
                  <path d="M 0 0 L 10 5 L 0 10 z" fill="#FCD34D" />
                </marker>
              </defs>

              {/* Turf stripes */}
              {[0, 10, 20, 30, 40, 50, 60, 70, 80, 90].map((x, idx) => (
                <rect
                  key={x}
                  x={x}
                  y={0}
                  width={10}
                  height={100}
                  fill={idx % 2 === 0 ? '#11764C' : '#0D633F'}
                />
              ))}
              <rect x="0" y="0" width="100" height="100" fill="url(#pitch-glow)" pointerEvents="none" />

              {/* Crisp broadcast pitch markings */}
              <g fill="none" stroke="rgba(255,255,255,0.68)" strokeWidth="0.48" pointerEvents="none">
                <rect x="2" y="3" width="96" height="94" />
                <line x1="50" y1="3" x2="50" y2="97" />
                <circle cx="50" cy="50" r="10.5" />
                <circle cx="50" cy="50" r="0.6" fill="rgba(226,232,240,0.75)" />
                <rect x="2" y="21" width="15" height="58" />
                <rect x="2" y="35" width="5.5" height="30" />
                <path d="M 17 40 A 8 10 0 0 1 17 60" />
                <circle cx="12.2" cy="50" r="0.5" fill="rgba(226,232,240,0.75)" />
                <rect x="83" y="21" width="15" height="58" />
                <rect x="92.5" y="35" width="5.5" height="30" />
                <path d="M 83 40 A 8 10 0 0 0 83 60" />
                <circle cx="87.8" cy="50" r="0.5" fill="rgba(226,232,240,0.75)" />
                {/* Corner arcs */}
                <path d="M 2 6 A 3 3 0 0 0 5 3" />
                <path d="M 95 3 A 3 3 0 0 0 98 6" />
                <path d="M 2 94 A 3 3 0 0 1 5 97" />
                <path d="M 95 97 A 3 3 0 0 1 98 94" />
              </g>

              {/* Drawings */}
              {drawings.map((d) => {
                if (d.type === 'zone') {
                  const r = Math.max(4, Math.hypot(d.x2 - d.x1, d.y2 - d.y1));
                  return (
                    <circle
                      key={d.id}
                      cx={d.x1}
                      cy={d.y1}
                      r={r}
                      fill="rgba(244,63,94,0.16)"
                      stroke="rgba(244,63,94,0.75)"
                      strokeWidth="0.45"
                      strokeDasharray="1.6 1.2"
                      pointerEvents="none"
                    />
                  );
                }
                if (d.type === 'curve') {
                  const ctrl =
                    typeof d.cx === 'number' && typeof d.cy === 'number'
                      ? { cx: d.cx, cy: d.cy }
                      : computeDefaultCurveControl(d.x1, d.y1, d.x2, d.y2);
                  return (
                    <path
                      key={d.id}
                      d={`M ${d.x1} ${d.y1} Q ${ctrl.cx} ${ctrl.cy} ${d.x2} ${d.y2}`}
                      fill="none"
                      stroke="#A78BFA"
                      strokeWidth="0.68"
                      markerEnd="url(#arr-curve)"
                      pointerEvents="none"
                    />
                  );
                }
                const stroke =
                  d.type === 'pass' ? '#10B981' : d.type === 'run' ? '#38BDF8' : '#F59E0B';
                return (
                  <line
                    key={d.id}
                    x1={d.x1}
                    y1={d.y1}
                    x2={d.x2}
                    y2={d.y2}
                    stroke={stroke}
                    strokeWidth="0.65"
                    strokeDasharray={d.type === 'run' ? '2.2 1.4' : d.type === 'dribble' ? '0.9 0.9' : undefined}
                    markerEnd={`url(#arr-${d.type})`}
                    pointerEvents="none"
                  />
                );
              })}

              {/* Active draft line while drawing */}
              {draftDraw && tool !== 'select' && (
                tool === 'zone' ? (
                  <circle
                    cx={draftDraw.x1}
                    cy={draftDraw.y1}
                    r={Math.max(4, Math.hypot(draftDraw.x2 - draftDraw.x1, draftDraw.y2 - draftDraw.y1))}
                    fill="rgba(244,63,94,0.12)"
                    stroke="#F43F5E"
                    strokeWidth="0.45"
                    strokeDasharray="1.6 1.2"
                  />
                ) : tool === 'curve' ? (
                  (() => {
                    const c = computeDefaultCurveControl(
                      draftDraw.x1,
                      draftDraw.y1,
                      draftDraw.x2,
                      draftDraw.y2,
                      flipCurve,
                    );
                    return (
                      <path
                        d={`M ${draftDraw.x1} ${draftDraw.y1} Q ${c.cx} ${c.cy} ${draftDraw.x2} ${draftDraw.y2}`}
                        fill="none"
                        stroke="#A78BFA"
                        strokeWidth="0.65"
                        strokeDasharray="1.5 1"
                      />
                    );
                  })()
                ) : (
                  <line
                    x1={draftDraw.x1}
                    y1={draftDraw.y1}
                    x2={draftDraw.x2}
                    y2={draftDraw.y2}
                    stroke={tool === 'pass' ? '#10B981' : tool === 'run' ? '#38BDF8' : '#F59E0B'}
                    strokeWidth="0.6"
                    strokeDasharray="1.5 1"
                  />
                )
              )}

              {/* Player Tokens */}
              {tokens.map((tok) => {
                const isSelected = tok.id === selectedTokenId && !isPlaying;
                const insideText = tok.number !== undefined ? String(tok.number) : tok.label.slice(0, 3);
                const subCaption = tok.name?.trim() || (tok.number !== undefined ? tok.label : '');
                return (
                  <g
                    key={tok.id}
                    transform={`translate(${tok.x}, ${tok.y})`}
                    onPointerDown={(e) => {
                      if (tool !== 'select' || isPlaying) return;
                      e.stopPropagation();
                      setSelectedTokenId(tok.id);
                      setDragTarget(tok.id);
                      (e.target as Element).setPointerCapture?.(e.pointerId);
                    }}
                    className={tool === 'select' && !isPlaying ? 'cursor-grab active:cursor-grabbing' : ''}
                  >
                    {isSelected && (
                      <circle r="3.9" fill="none" stroke="#F8FAFC" strokeWidth="0.45" strokeDasharray="1 0.8" />
                    )}
                    <circle
                      r="3.0"
                      fill={tok.team === 'home' ? homeColor : awayColor}
                      stroke="#070B14"
                      strokeWidth="0.6"
                    />
                    <text
                      y="0.82"
                      textAnchor="middle"
                      fill={tok.team === 'home' ? '#FFFFFF' : '#070B14'}
                      fontSize="2.15"
                      fontFamily="JetBrains Mono, monospace"
                      fontWeight="700"
                      pointerEvents="none"
                    >
                      {insideText}
                    </text>
                    {subCaption && (
                      <g pointerEvents="none">
                        <rect
                          x={-Math.max(3.6, subCaption.slice(0, 10).length * 0.65)}
                          y="3.3"
                          width={Math.max(7.2, subCaption.slice(0, 10).length * 1.3)}
                          height="2.4"
                          rx="0.5"
                          fill="rgba(7,11,20,0.82)"
                        />
                        <text
                          y="5.0"
                          textAnchor="middle"
                          fill="#E2E8F0"
                          fontSize="1.65"
                          fontFamily="Plus Jakarta Sans, sans-serif"
                          fontWeight="600"
                        >
                          {subCaption.slice(0, 10)}
                        </text>
                      </g>
                    )}
                  </g>
                );
              })}

              {/* Match Ball */}
              <g
                transform={`translate(${ball.x}, ${ball.y})`}
                onPointerDown={(e) => {
                  if (tool !== 'select' || isPlaying) return;
                  e.stopPropagation();
                  setDragTarget('ball');
                  (e.target as Element).setPointerCapture?.(e.pointerId);
                }}
                className={tool === 'select' && !isPlaying ? 'cursor-grab active:cursor-grabbing' : ''}
              >
                <circle r="1.85" fill="#FFFFFF" stroke="#0F172A" strokeWidth="0.55" />
                <circle r="0.65" fill="#0F172A" />
              </g>
            </svg>
          </div>

          {/* Multi-Phase Animator Timeline + Phase Notes */}
          <div className="surface-card space-y-4 rounded-xl p-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsPlaying((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#00C875] px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#00B268] whitespace-nowrap"
                >
                  {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  {isPlaying ? 'Pause' : 'Play'}
                </button>

                <button
                  type="button"
                  onClick={handleCapturePhase}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:border-[#0A1628] hover:text-[#0A1628] whitespace-nowrap"
                >
                  <Camera className="h-3.5 w-3.5" />
                  Capture Phase
                </button>

                <select
                  value={speed}
                  onChange={(e) => setSpeed(Number(e.target.value) as 0.5 | 1 | 1.5)}
                  aria-label="Animation speed"
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 font-mono text-xs font-medium text-slate-800 focus:border-[#0A1628] focus:outline-none"
                >
                  <option value={0.5}>0.5x</option>
                  <option value={1}>1.0x</option>
                  <option value={1.5}>1.5x</option>
                </select>

                <button
                  type="button"
                  onClick={() => handleFormatChange(format)}
                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {phases.map((p, idx) => (
                  <div
                    key={p.id}
                    className={cn(
                      'flex items-center rounded-lg border text-xs transition-colors',
                      idx === activePhaseIdx
                        ? 'border-[#0A1628] bg-[#0A1628] text-white shadow-sm'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300',
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => handleSelectPhase(idx)}
                      className="px-3 py-1.5 font-semibold whitespace-nowrap"
                    >
                      {p.name}
                    </button>
                    {phases.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleDeletePhase(idx)}
                        aria-label={`Remove ${p.name}`}
                        className={cn(
                          'pr-2',
                          idx === activePhaseIdx ? 'text-white/70 hover:text-white' : 'text-slate-400 hover:text-rose-600',
                        )}
                      >
                        ×
                      </button>
                    )}
                  </div>
                ))}
                <button
                  type="button"
                  onClick={handleCapturePhase}
                  aria-label="Add phase"
                  className="rounded-lg border border-dashed border-slate-300 p-1.5 text-slate-500 hover:border-[#0A1628] hover:text-[#0A1628]"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* Active phase coaching notes */}
            <div className="border-t border-slate-200 pt-3">
              <label
                htmlFor="phase-coaching-notes"
                className="mb-1.5 flex items-center justify-between text-xs font-semibold text-slate-700"
              >
                <span>Coaching Notes · {phases[activePhaseIdx]?.name ?? 'Phase 1'}</span>
                <span className="font-mono text-[10px] font-normal text-slate-500">
                  Shown on Storyboard Sheets, WebM Video &amp; Playback
                </span>
              </label>
              <textarea
                id="phase-coaching-notes"
                rows={2}
                maxLength={320}
                value={phaseNotes}
                onChange={(e) => {
                  const val = e.target.value;
                  setPhaseNotes(val);
                  commitCurrentIntoPhases(activePhaseIdx, tokens, ball, drawings, val);
                }}
                placeholder="Describe pressing triggers, body orientation, pass tempo, or player cues for this phase…"
                className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#0A1628] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <p className="text-[11px] text-slate-500">
            Click any player token in Move mode to edit name, jersey number, and role. Building, animating, PNG/Storyboard/WebM exports, and share links require no sign-in — sign in only to cloud-save boards to your account.
          </p>
        </div>
      )}

      {subTab === 'sessions' && (
        <div className="grid gap-5 md:grid-cols-3">
          {COACHING_SESSIONS.map((s) => (
            <div key={s.id} className="surface-card flex flex-col justify-between rounded-2xl p-6">
              <div>
                <p className="font-mono text-[11px] font-semibold text-[#0A1628]">
                  {s.format} · {s.phases.length} animated phases · {s.focus}
                </p>
                <h2 className="mt-2 font-display text-2xl font-bold text-slate-900">{s.title}</h2>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">{s.summary}</p>
                <ul className="mt-4 space-y-1.5 text-xs text-slate-600">
                  {s.coachingPoints.map((pt, i) => (
                    <li key={i}>
                      <span className="mr-1.5 font-mono font-bold text-[#00A862]">•</span>
                      {pt}
                    </li>
                  ))}
                </ul>
              </div>
              <button
                type="button"
                onClick={() => handleLoadSession(s.id)}
                className="mt-6 inline-flex items-center justify-center gap-2 rounded-lg bg-[#0A1628] px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#132C4A]"
              >
                <Play className="h-3.5 w-3.5" />
                Load &amp; Play Practice
              </button>
            </div>
          ))}
        </div>
      )}

      {subTab === 'report' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <label htmlFor="report-club" className="text-xs font-semibold text-slate-700">
              Select club to analyze:
            </label>
            <select
              id="report-club"
              value={selectedClubId}
              onChange={(e) => setSelectedClubId(Number(e.target.value))}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 shadow-sm focus:border-[#0A1628] focus:outline-none"
            >
              {[...teams]
                .sort((a, b) => a.name.localeCompare(b.name))
                .map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
            </select>
          </div>

          {reportLoading || !report ? (
            <div className="surface-card h-80 animate-pulse rounded-2xl bg-slate-200/70" />
          ) : (
            <TacticalReportPanel
              report={report}
              onLoadOntoBoard={() => {
                handleApplyClub(report.teamId);
                setSubTab('board');
              }}
            />
          )}
        </div>
      )}
    </div>
  );
}
