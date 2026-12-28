import type { RawPlayerSummary } from './eplDataService.ts';

export type ExactSlotRole =
  | 'GK'
  | 'LB'
  | 'CB'
  | 'RB'
  | 'DM'
  | 'CM'
  | 'AM'
  | 'LW'
  | 'RW'
  | 'ST';

type FormationKey = '4-3-3' | '4-2-3-1' | '3-5-2' | '4-4-2';

// Real-world primary slot mapping for live 2026/27 Premier League players.
// Ensures players like Haaland strictly play ST, full-backs play LB/RB, CBs stay central,
// and wingers play LW/RW instead of being scrambled by raw FPL element_type sorting.
const PLAYER_ROLE_OVERRIDES: Record<string, ExactSlotRole> = {
  // Arsenal
  raya: 'GK',
  gabriel: 'CB',
  saliba: 'CB',
  konsa: 'CB',
  calafiori: 'LB',
  'lewis-skelly': 'LB',
  zinchenko: 'LB',
  white: 'RB',
  'j.timber': 'RB',
  rice: 'DM',
  zubimendi: 'DM',
  'bruno g.': 'CM',
  merino: 'CM',
  ødegaard: 'AM',
  odegaard: 'AM',
  eze: 'LW',
  tzolis: 'LW',
  martinelli: 'LW',
  trossard: 'LW',
  saka: 'RW',
  madueke: 'RW',
  havertz: 'ST',
  gyökeres: 'ST',
  gyokeres: 'ST',

  // Man City
  donnarumma: 'GK',
  ederson: 'GK',
  gvardiol: 'LB',
  'o\'reilly': 'LB',
  'aït-nouri': 'LB',
  guéhi: 'CB',
  guehi: 'CB',
  rúben: 'CB',
  ruben: 'CB',
  stones: 'CB',
  akanji: 'CB',
  khusanov: 'RB',
  'matheus n.': 'RB',
  lewis: 'RB',
  rodri: 'DM',
  anderson: 'DM',
  kovacic: 'CM',
  enzo: 'CM',
  bouaddi: 'CM',
  cherki: 'AM',
  foden: 'AM',
  ndiaye: 'RW',
  semenyo: 'RW',
  doku: 'LW',
  savinho: 'RW',
  haaland: 'ST',

  // Liverpool
  'a.becker': 'GK',
  kerkez: 'LB',
  virgil: 'CB',
  jacquet: 'CB',
  konaté: 'CB',
  araujo: 'RB',
  frimpong: 'RB',
  bradley: 'RB',
  'mac allister': 'DM',
  gravenberch: 'DM',
  nyoni: 'CM',
  szoboszlai: 'CM',
  wirtz: 'AM',
  gakpo: 'LW',
  barcola: 'LW',
  ngumoha: 'LW',
  salah: 'RW',
  munoz: 'RW',
  isak: 'ST',
  ekitike: 'ST',

  // Chelsea
  martinez: 'GK',
  sanchez: 'GK',
  chavarria: 'LB',
  cucurella: 'LB',
  colwill: 'CB',
  lacroix: 'CB',
  fofana: 'CB',
  acheampong: 'RB',
  gusto: 'RB',
  james: 'RB',
  caicedo: 'DM',
  lavia: 'DM',
  henderson: 'CM',
  palmer: 'AM',
  rogers: 'LW',
  neto: 'RW',
  'joão pedro': 'ST',
  welbeck: 'ST',

  // Everton
  pickford: 'GK',
  mykolenko: 'LB',
  branthwaite: 'CB',
  tarkowski: 'CB',
  "o'brien": 'RB',
  garner: 'DM',
  'dewsbury-hall': 'CM',
  armstrong: 'CM',
  hackney: 'CM',
  röhl: 'RW',
  rohl: 'RW',
  george: 'LW',
  grealish: 'LW',
  dibling: 'RW',
  johnson: 'LW',
  barry: 'ST',
  beto: 'ST',

  // Man Utd
  lammens: 'GK',
  shaw: 'LB',
  dorgu: 'LB',
  maguire: 'CB',
  yoro: 'CB',
  'de ligt': 'CB',
  dalot: 'RB',
  mazraoui: 'RB',
  mainoo: 'DM',
  tielemans: 'CM',
  'andrey santos': 'DM',
  'b.fernandes': 'AM',
  mount: 'AM',
  mbeumo: 'RW',
  cunha: 'LW',
  rashford: 'LW',
  zirkzee: 'ST',
  šeško: 'ST',
  sesko: 'ST',

  // Spurs
  kinsky: 'GK',
  vicario: 'GK',
  robertson: 'LB',
  udogie: 'LB',
  'van de ven': 'CB',
  'van hecke': 'CB',
  romero: 'CB',
  'pedro porro': 'RB',
  tonali: 'DM',
  gray: 'DM',
  bentancur: 'CM',
  gallagher: 'CM',
  maddison: 'AM',
  fernandes: 'CM',
  kudus: 'RW',
  tel: 'LW',
  solanke: 'ST',
  marmoush: 'ST',

  // Newcastle
  horníček: 'GK',
  pope: 'GK',
  hall: 'LB',
  thiaw: 'CB',
  burn: 'CB',
  botman: 'CB',
  dedić: 'RB',
  livramento: 'RB',
  'l.miley': 'DM',
  willock: 'CM',
  'j.ramsey': 'CM',
  'n.gonzalez': 'LW',
  barnes: 'LW',
  'j.murphy': 'RW',
  elanga: 'RW',
  wissa: 'ST',
  osula: 'ST',

  // Aston Villa
  suzuki: 'GK',
  maatsen: 'LB',
  pau: 'CB',
  lindelöf: 'CB',
  'harwood-bellis': 'CB',
  mings: 'CB',
  cash: 'RB',
  kamara: 'DM',
  gomes: 'CM',
  mcginn: 'CM',
  manzambi: 'CM',
  barkley: 'CM',
  buendía: 'AM',
  alysson: 'RW',
  'n.jackson': 'ST',
  watkins: 'ST',

  // Brighton
  verbruggen: 'GK',
  'de cuyper': 'LB',
  vuskovic: 'CB',
  boscagli: 'CB',
  dunk: 'CB',
  struijk: 'CB',
  'f.kadıoğlu': 'RB',
  costinha: 'RB',
  groß: 'CM',
  andrés: 'DM',
  ayari: 'CM',
  hinshelwood: 'CM',
  gomez: 'AM',
  kostoulas: 'ST',
  georginio: 'ST',

  // Bournemouth
  petrović: 'GK',
  truffert: 'LB',
  hill: 'CB',
  silva: 'CB',
  smith: 'RB',
  adams: 'DM',
  cook: 'DM',
  scott: 'CM',
  christie: 'CM',
  kluivert: 'AM',
  tavernier: 'LW',
  rayan: 'RW',
  evanilson: 'ST',

  // Brentford
  kelleher: 'GK',
  kayode: 'RB',
  ajer: 'CB',
  'van den berg': 'CB',
  'lewis-potter': 'LB',
  janelt: 'DM',
  'm.sangaré': 'DM',
  yarmoliuk: 'CM',
  damsgaard: 'AM',
  schade: 'LW',
  'o.dango': 'RW',
  anthony: 'RW',
  thiago: 'ST',

  // Crystal Palace
  mitchell: 'LB',
  richards: 'CB',
  canvot: 'CB',
  disasi: 'CB',
  khalaili: 'RB',
  wharton: 'DM',
  lerma: 'DM',
  kamada: 'CM',
  timber: 'CM',
  yeremy: 'RW',
  mcneil: 'LW',
  'strand larsen': 'ST',

  // Fulham
  leno: 'GK',
  robinson: 'LB',
  bassey: 'CB',
  affengruber: 'CB',
  castagne: 'RB',
  tete: 'RB',
  berge: 'DM',
  charles: 'CM',
  king: 'CM',
  iwobi: 'LW',
  bobb: 'RW',
  gonzalo: 'ST',
  muniz: 'ST',

  // Nott'm Forest
  sels: 'GK',
  'n.williams': 'LB',
  murillo: 'CB',
  'jair cunha': 'CB',
  milenković: 'CB',
  diomande: 'CB',
  muñoz: 'RB',
  schlager: 'DM',
  'gibbs-white': 'AM',
  mcatee: 'CM',
  ndoye: 'RW',
  delap: 'ST',
  'igor jesus': 'ST',

  // Leeds
  trafford: 'GK',
  gudmundsson: 'LB',
  muharemović: 'CB',
  elvedi: 'CB',
  justin: 'RB',
  bogle: 'RB',
  ampadu: 'DM',
  tanaka: 'CM',
  stach: 'CM',
  longstaff: 'CM',
  okafor: 'LW',
  wilson: 'RW',
  'calvert-lewin': 'ST',

  // Sunderland
  roefs: 'GK',
  reinildo: 'LB',
  danso: 'CB',
  "o'nien": 'CB',
  mukiele: 'RB',
  meunier: 'RB',
  hume: 'RB',
  xhaka: 'DM',
  sadiki: 'CM',
  'e.le fée': 'AM',
  'n.angulo': 'LW',
  ahoka: 'RW',
  brobbey: 'ST',

  // Coventry City
  rushworth: 'GK',
  dasilva: 'LB',
  pinnock: 'CB',
  thomas: 'CB',
  mfuni: 'CB',
  'van ewijk': 'RB',
  grimes: 'DM',
  onyeka: 'DM',
  torp: 'CM',
  yirenkyi: 'CM',
  rudoni: 'AM',
  sakamoto: 'RW',
  'thomas-asante': 'ST',

  // Ipswich Town
  walton: 'GK',
  davis: 'LB',
  "o'shea": 'CB',
  diop: 'CB',
  greaves: 'CB',
  ouattara: 'RB',
  lukić: 'DM',
  florentino: 'DM',
  palacios: 'CM',
  enciso: 'AM',
  fatawu: 'RW',
  maeda: 'LW',
  emersonn: 'ST',

  // Hull City
  tzolakis: 'GK',
  giles: 'LB',
  ajayi: 'CB',
  egan: 'CB',
  mendy: 'CB',
  coyle: 'RB',
  slater: 'CM',
  'gourna-douath': 'DM',
  crooks: 'AM',
  belloumi: 'RW',
  stroud: 'LW',
  mcburnie: 'ST',
};

export function inferExactSlotRole(p: RawPlayerSummary, teamName?: string): ExactSlotRole {
  const key = p.name.trim().toLowerCase();
  // Club-disambiguation for shared surnames
  if (teamName === 'Chelsea' && key === 'martinez') return 'GK';
  if (teamName === 'Man Utd' && key === 'martinez') return 'CB';
  if (teamName === 'Crystal Palace' && key === 'henderson') return 'GK';
  if (teamName === 'Chelsea' && key === 'henderson') return 'CM';
  if (teamName === 'Crystal Palace' && key === 'timber') return 'CM';
  if (teamName === 'Arsenal' && key === 'j.timber') return 'RB';

  const override = PLAYER_ROLE_OVERRIDES[key];
  if (override) return override;

  // Smart statistical fallback based on FPL element_type & per-90 profile
  const per90 = p.minutes > 0 ? 90 / p.minutes : 0;
  const xG90 = p.expectedGoals * per90;
  const xA90 = p.expectedAssists * per90;
  const creat90 = p.creativity * per90;
  const threat90 = p.threat * per90;

  if (p.position === 'GK') return 'GK';
  if (p.position === 'DEF') {
    if (xA90 >= 0.14 || creat90 >= 16) return p.id % 2 === 0 ? 'RB' : 'LB';
    return 'CB';
  }
  if (p.position === 'FWD') return 'ST';

  // MID statistical split
  if (xG90 >= 0.25 && threat90 >= 22) return p.id % 2 === 0 ? 'RW' : 'LW';
  if (xA90 >= 0.16 || creat90 >= 26) return 'AM';
  if (threat90 < 12 && xG90 < 0.1) return 'DM';
  return 'CM';
}

const FORMATION_SLOTS: Record<FormationKey, { role: ExactSlotRole; compatible: ExactSlotRole[] }[]> = {
  '4-3-3': [
    { role: 'GK', compatible: ['GK'] },
    { role: 'LB', compatible: ['LB', 'CB', 'RB'] },
    { role: 'CB', compatible: ['CB', 'LB', 'RB'] },
    { role: 'CB', compatible: ['CB', 'RB', 'LB'] },
    { role: 'RB', compatible: ['RB', 'LB', 'CB'] },
    { role: 'DM', compatible: ['DM', 'CM', 'AM'] },
    { role: 'CM', compatible: ['CM', 'DM', 'AM'] },
    { role: 'AM', compatible: ['AM', 'CM', 'RW', 'LW', 'DM'] },
    { role: 'LW', compatible: ['LW', 'RW', 'AM', 'ST', 'CM'] },
    { role: 'ST', compatible: ['ST', 'LW', 'RW', 'AM'] },
    { role: 'RW', compatible: ['RW', 'LW', 'AM', 'ST', 'CM'] },
  ],
  '4-2-3-1': [
    { role: 'GK', compatible: ['GK'] },
    { role: 'LB', compatible: ['LB', 'CB', 'RB'] },
    { role: 'CB', compatible: ['CB', 'LB', 'RB'] },
    { role: 'CB', compatible: ['CB', 'RB', 'LB'] },
    { role: 'RB', compatible: ['RB', 'LB', 'CB'] },
    { role: 'DM', compatible: ['DM', 'CM'] },
    { role: 'CM', compatible: ['CM', 'DM', 'AM'] },
    { role: 'LW', compatible: ['LW', 'AM', 'RW', 'CM'] },
    { role: 'AM', compatible: ['AM', 'CM', 'LW', 'RW', 'ST'] },
    { role: 'RW', compatible: ['RW', 'AM', 'LW', 'CM'] },
    { role: 'ST', compatible: ['ST', 'LW', 'RW', 'AM'] },
  ],
  '3-5-2': [
    { role: 'GK', compatible: ['GK'] },
    { role: 'CB', compatible: ['CB', 'LB'] },
    { role: 'CB', compatible: ['CB', 'RB', 'LB'] },
    { role: 'CB', compatible: ['CB', 'RB'] },
    { role: 'LB', compatible: ['LB', 'LW', 'CM', 'CB'] },
    { role: 'CM', compatible: ['CM', 'DM', 'AM'] },
    { role: 'DM', compatible: ['DM', 'CM'] },
    { role: 'AM', compatible: ['AM', 'CM', 'DM', 'RW'] },
    { role: 'RB', compatible: ['RB', 'RW', 'CM', 'CB'] },
    { role: 'ST', compatible: ['ST', 'LW', 'RW', 'AM'] },
    { role: 'ST', compatible: ['ST', 'RW', 'LW', 'AM'] },
  ],
  '4-4-2': [
    { role: 'GK', compatible: ['GK'] },
    { role: 'LB', compatible: ['LB', 'CB', 'RB'] },
    { role: 'CB', compatible: ['CB', 'LB', 'RB'] },
    { role: 'CB', compatible: ['CB', 'RB', 'LB'] },
    { role: 'RB', compatible: ['RB', 'LB', 'CB'] },
    { role: 'LW', compatible: ['LW', 'CM', 'AM', 'RW'] },
    { role: 'DM', compatible: ['DM', 'CM'] },
    { role: 'CM', compatible: ['CM', 'DM', 'AM'] },
    { role: 'RW', compatible: ['RW', 'AM', 'CM', 'LW'] },
    { role: 'ST', compatible: ['ST', 'LW', 'AM', 'RW'] },
    { role: 'ST', compatible: ['ST', 'RW', 'LW', 'AM'] },
  ],
};

function selectionScore(p: RawPlayerSummary): number {
  // Prioritize real season minutes & starts + availability for Expected Starting XI
  const availMult =
    p.status === 'i' || p.status === 's'
      ? 0.25
      : p.status === 'd'
        ? 0.72
        : 1.0;
  return (p.minutes + p.starts * 35) * availMult;
}

export interface ExpectedLineupSlot {
  slotIndex: number;
  slotRole: ExactSlotRole;
  player: RawPlayerSummary;
  exactRole: ExactSlotRole;
}

/**
 * Selects the club's TRUE Expected Starting XI ordered exactly to match the formation slots:
 * GK → LB → CB → CB → RB → midfield → LW → ST → RW.
 */
export function buildExpectedStartingXi(
  formation: FormationKey,
  rawPlayers: RawPlayerSummary[],
  teamName: string,
): ExpectedLineupSlot[] {
  const slots = FORMATION_SLOTS[formation] ?? FORMATION_SLOTS['4-3-3'];
  const enriched = rawPlayers.map((p) => ({
    player: p,
    exactRole: inferExactSlotRole(p, teamName),
    score: selectionScore(p),
  }));

  const usedIds = new Set<number>();
  const result: (ExpectedLineupSlot | null)[] = new Array(slots.length).fill(null);

  // Pass 1: Strict exact-role matches for genuine regulars (ensures Haaland=ST, Saka=RW, Calafiori=LB, Gabriel=CB)
  // Skipping 0-start fringe cameos prevents a 31-minute backup from displacing regular starters.
  slots.forEach((slot, idx) => {
    const exactCandidates = enriched
      .filter(
        (item) =>
          item.exactRole === slot.role &&
          !usedIds.has(item.player.id) &&
          (item.player.starts >= 2 || item.player.minutes >= 180),
      )
      .sort((a, b) => b.score - a.score);
    if (exactCandidates[0]) {
      usedIds.add(exactCandidates[0].player.id);
      result[idx] = {
        slotIndex: idx,
        slotRole: slot.role,
        player: exactCandidates[0].player,
        exactRole: exactCandidates[0].exactRole,
      };
    }
  });

  // Pass 2: Compatible tactical-role fill for any open slot (still preferring genuine regulars)
  slots.forEach((slot, idx) => {
    if (result[idx]) return;
    for (const compat of slot.compatible) {
      const candidate = enriched
        .filter(
          (item) =>
            item.exactRole === compat &&
            !usedIds.has(item.player.id) &&
            (item.player.starts >= 2 || item.player.minutes >= 180),
        )
        .sort((a, b) => b.score - a.score)[0];
      if (candidate) {
        usedIds.add(candidate.player.id);
        result[idx] = {
          slotIndex: idx,
          slotRole: slot.role,
          player: candidate.player,
          exactRole: candidate.exactRole,
        };
        break;
      }
    }
  });

  // Pass 3: Fallback highest-minute outfield player if squad is unusually short
  slots.forEach((slot, idx) => {
    if (result[idx]) return;
    const candidate = enriched
      .filter(
        (item) =>
          (slot.role === 'GK' || item.player.position !== 'GK') &&
          !usedIds.has(item.player.id),
      )
      .sort((a, b) => b.score - a.score)[0];
    if (candidate) {
      usedIds.add(candidate.player.id);
      result[idx] = {
        slotIndex: idx,
        slotRole: slot.role,
        player: candidate.player,
        exactRole: candidate.exactRole,
      };
    }
  });

  return result.filter(Boolean) as ExpectedLineupSlot[];
}
