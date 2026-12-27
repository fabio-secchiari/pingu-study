import { useId } from 'react';
import type React from 'react';
import { cosmeticsOf, type AccessoryId, type Cosmetics, type PoseId } from '../types';

interface Props {
  color?: 'blue' | 'pink';
  /** Cosmetici per slot (testa, viso, collo, pinna destra e sinistra) */
  cosmetics?: Cosmetics;
  /** Scorciatoia per un singolo accessorio (vecchio formato) */
  accessory?: AccessoryId;
  mood?: 'happy' | 'sleepy' | 'sad' | 'love';
  /** Posa del pinguino (le pinne si muovono e gli oggetti in mano le seguono) */
  pose?: PoseId;
  className?: string;
  title?: string;
}

const PALETTE = {
  blue: { body: '#84AFFF', line: '#5A78B8', shadow: '#9DB3E3' },
  pink: { body: '#FBC5DD', line: '#B07590', shadow: '#E3B6CB' },
};
const BELLY = '#FFFEF4';
const FEET = '#FBB040';

/**
 * Il pinguino è disegnato in coordinate "grandi" (circa 220×220) e poi ridotto
 * nel riquadro 120×140. Gli accessori sono nati per il pinguino di prima, quindi
 * ogni zona ha la sua trasformazione che li porta al posto giusto.
 */
const BASE = 'matrix(0.75 0 0 0.75 -22.5 -15)';
const SLOT_T = {
  /** Cappelli: la cima della testa (prima y=18) ora è più in alto e la testa più stretta */
  testa: 'translate(60 7) scale(0.8) translate(-60 -18)',
  /** Occhiali & co.: centro degli occhi da (60,58) a (60,41.3) */
  occhi: 'translate(60 41.3) scale(1.05) translate(-60 -58)',
  /** Naso, baffi, barba, guance: il becco da (60,72) a (60,47.3) */
  becco: 'translate(60 47.3) scale(0.95) translate(-60 -72)',
  collo: 'translate(60 62) scale(0.8) translate(-60 -90)',
  /** Gli oggetti in mano: la punta della pinna ora è più in alto */
  pinna: 'translate(3 -10)',
};
/** Accessori del viso che vanno sul becco anziché sugli occhi */
const ON_BEAK = new Set(['nasorosso', 'baffi', 'barba', 'guance']);
/** Ritocchi di singoli accessori (nelle coordinate del pinguino di prima) */
const ITEM_T: Record<string, string> = {
  // Cappelli che devono poggiare sulla testa, non affondarci
  cuffia: 'translate(0 -14)',
  mago: 'translate(0 -11)',
  tocco: 'translate(0 -9)',
  cowboy: 'translate(0 -8)',
  cilindro: 'translate(0 -8)',
  // Il cinturino segue la pinna inclinata
  orologio: 'rotate(-35 106 100.5)',
  // Oggetti tenuti proprio in mano (sulla punta della pinna)
  pesce: 'translate(-12.7 23.5)',
  matita: 'translate(20 5)',
  righello: 'translate(17 2.6)',
  racchetta: 'translate(5 -10)',
  chitarra: 'translate(20 8)',
};
const Tweak = ({ id, children }: { id?: string; children: React.ReactNode }) =>
  id && ITEM_T[id] ? <g transform={ITEM_T[id]}>{children}</g> : <>{children}</>;

/**
 * Pose: angolo delle pinne (in gradi, negativo = verso l'alto) attorno alla spalla,
 * piedi [cx, cy, rx, ry, rotazione] e inclinazione del corpo, tutto nelle coordinate grandi.
 * "l" è la pinna a sinistra dello schermo, "r" quella a destra.
 */
const STAND_FEET: [number, number, number, number, number][] = [
  [90, 195.5, 16.5, 7, 0],
  [130, 195.5, 16.5, 7, 0],
];
interface PoseDef {
  l: number;
  r: number;
  /** Lunghezza delle pinne (1 = normale): alzate sembrano più corte, come nei disegni */
  ls?: number;
  rs?: number;
  feet: [number, number, number, number, number][];
  /** Inclinazione del corpo (gradi, attorno ai piedi) */
  tilt?: number;
  /** Spostamento verticale di tutto il pinguino (coordinate 120×140) */
  dy?: number;
  /** La pinna sinistra passa davanti al corpo (posa pensierosa) */
  frontL?: boolean;
  /** La pinna sinistra è nascosta dietro la schiena: niente oggetto in mano */
  hideL?: boolean;
  /** Lo stesso per la pinna destra */
  frontR?: boolean;
  hideR?: boolean;
  /** Salto: tutto il pinguino si alza ma l'ombra resta a terra (coordinate 120×140) */
  lift?: number;
  /** Schiacciato in altezza attorno ai piedi (inchino) */
  squash?: number;
  /** Espressione della posa, se non ne è chiesta un'altra */
  mood?: 'sleepy' | 'love';
  shadow?: number;
  body?: boolean;
}
/**
 * Pinna davanti al corpo che punta a (tx, ty): coordinate grandi, viste dal lato della pinna destra
 * (per la sinistra si usa lo stesso punto specchiato). Restituisce angolo e lunghezza.
 */
function aim(tx: number, ty: number) {
  const [bx, by] = [158, 130];
  const a = (Math.atan2(ty - by, tx - bx) * 180) / Math.PI - 40;
  return { a: a < 0 ? a + 360 : a, len: (Math.hypot(tx - bx, ty - by) - 8) / 64 };
}
const aimL = (x: number, y: number) => {
  const { a, len } = aim(x, y);
  return { l: a, ls: len, frontL: true, hideL: true };
};
const aimR = (x: number, y: number) => {
  const { a, len } = aim(x, y);
  return { r: a, rs: len, frontR: true, hideR: true };
};
const POSES: Record<PoseId, PoseDef> = {
  normale: { l: 0, r: 0, feet: STAND_FEET },
  saluto: { l: -84, ls: 0.82, r: 2, feet: STAND_FEET },
  festa: { l: -80, r: -80, ls: 0.82, rs: 0.82, feet: STAND_FEET },
  abbraccio: { l: -66, r: -66, ls: 0.8, rs: 0.8, feet: STAND_FEET },
  indica: { l: -54, ls: 0.86, r: 2, feet: STAND_FEET },
  timido: { l: 34, r: 2, feet: STAND_FEET, hideL: true },
  pensieroso: { l: 182, ls: 0.84, r: 2, feet: STAND_FEET, frontL: true, hideL: true },
  ballo: {
    l: -84, ls: 0.82, r: -14, tilt: 7, body: true,
    feet: [
      [80, 186, 16.5, 9.5, 38],
      [126, 197.5, 16.5, 7, 0],
    ],
  },
  seduto: {
    l: -6, r: -6, dy: 6, shadow: 58,
    feet: [
      [83, 186, 17, 12.5, 62],
      [137, 186, 17, 12.5, -62],
    ],
  },
  // Nelle pose qui sotto i punti con aimL/aimR sono dove arriva la punta della pinna davanti al corpo
  saltello: {
    l: -72, r: -72, ls: 0.78, rs: 0.78, lift: 9, shadow: 36,
    feet: [
      [92, 197, 15.5, 7, 18],
      [128, 197, 15.5, 7, -18],
    ],
  },
  stiracchiata: { l: -98, r: -98, ls: 1.12, rs: 1.12, mood: 'sleepy', feet: STAND_FEET },
  applauso: { ...aimL(111, 104), ...aimR(111, 100), feet: STAND_FEET },
  cuore: { ...aimL(118, 120), r: 2, mood: 'love', feet: STAND_FEET },
  freddo: { ...aimL(90, 132), ...aimR(92, 124), feet: STAND_FEET },
  militare: { ...aimL(133, 57), r: 2, feet: STAND_FEET },
  corsa: {
    l: -58, ls: 0.84, r: 28, tilt: -6, body: true,
    feet: [
      [92, 196, 16.5, 7, 0],
      [136, 186, 16.5, 9.5, -38],
    ],
  },
  inchino: { l: 34, hideL: true, ...aimR(104, 142), squash: 0.93, mood: 'sleepy', feet: STAND_FEET },
};
/** Spalla attorno a cui ruotano le pinne (coordinate grandi) */
const SHOULDER = [140, 110] as const;
/** Alzata o davanti al corpo la pinna diventa una paletta a goccia (base larga, punta arrotondata) */
const isPaddle = (angle: number) => angle < -30 || angle > 90;
/** Da dove parte la paletta: ben dentro il corpo, così la base larga resta attaccata; davanti al corpo parte dal fianco */
const paddleBase = (front: boolean) => (front ? [158, 130] : [132, 114]);
const paddleLen = (len: number) => 64 * len + 8;
/** Punta della pinna (coordinate grandi) per angolo e lunghezza */
function tipOf(angle: number, len = 1, front = false): [number, number] {
  if (isPaddle(angle)) {
    const [x, y] = paddleBase(front);
    const a = ((angle + 40) * Math.PI) / 180;
    const L = paddleLen(len);
    return [x + L * Math.cos(a), y + L * Math.sin(a)];
  }
  const a = (angle * Math.PI) / 180;
  const dx = 189 - SHOULDER[0];
  const dy = 151 - SHOULDER[1];
  return [SHOULDER[0] + len * (dx * Math.cos(a) - dy * Math.sin(a)), SHOULDER[1] + len * (dx * Math.sin(a) + dy * Math.cos(a))];
}
/**
 * Oggetti in mano: si spostano dove finisce la punta della pinna ma restano dritti
 * (una tazza o un palloncino non si capovolgono quando si alza la pinna).
 */
/**
 * Impugnatura vera di alcuni oggetti (nel riquadro 120×140, con la pinna normale): con la pinna alzata
 * quel punto va al centro della punta tonda, come se l'oggetto fosse stretto in mano.
 */
const GRIP: Record<string, [number, number]> = {
  orologio: [109, 90.5], // il quadrante, sul polso
  microfono: [104.2, 99.2], // metà manico
  bacchetta: [110, 86.5], // la parte bassa del bastoncino
  ombrello: [109, 86], // il manico sopra il gancio
  trombetta: [106.6, 84.3], // l'imboccatura
};
/** Oggetti che girano insieme alla pinna (l'orologio sta sul polso) */
const TURNS_WITH_FLIPPER = new Set(['orologio']);
const handT = (angle: number, len = 1, front = false, id?: string) => {
  if (!angle && len === 1) return undefined;
  const grip = id ? GRIP[id] : undefined;
  if (grip && isPaddle(angle)) {
    // centro della punta tonda: poco prima della punta, lungo la pinna
    const [bx, by] = paddleBase(front);
    const [tx, ty] = tipOf(angle, len, front);
    const dd = Math.hypot(tx - bx, ty - by);
    const hx = (tx - ((tx - bx) / dd) * 7) * 0.75 - 22.5;
    const hy = (ty - ((ty - by) / dd) * 7) * 0.75 - 15;
    const t = `translate(${(hx - grip[0]).toFixed(2)} ${(hy - grip[1]).toFixed(2)})`;
    return TURNS_WITH_FLIPPER.has(id!) ? `${t} rotate(${angle} ${grip[0]} ${grip[1]})` : t;
  }
  const [x, y] = tipOf(angle, len, front);
  return `translate(${((x - 189) * 0.75).toFixed(2)} ${((y - 151) * 0.75).toFixed(2)})`;
};
/** Sagoma del corpo (coordinate grandi) */
const BODY_D = 'M110.0 27.5 C104.7 27.5 98.5 28.6 94.0 29.8 C89.5 31.1 86.1 33.0 83.0 35.0 C79.9 37.0 77.7 39.3 75.5 41.5 C73.3 43.7 71.5 45.8 70.0 48.0 C68.5 50.2 67.5 52.7 66.5 55.0 C65.5 57.3 64.8 59.7 64.3 62.0 C63.8 64.3 63.4 66.7 63.3 69.0 C63.1 71.3 63.2 73.7 63.4 76.0 C63.6 78.3 63.9 80.7 64.3 83.0 C64.7 85.3 65.1 87.8 65.8 90.0 C66.5 92.2 67.5 94.3 68.5 96.5 C69.5 98.7 71.4 100.6 71.5 103.0 C71.6 105.4 70.2 107.8 69.0 111.0 C67.8 114.2 65.9 118.2 64.5 122.0 C63.1 125.8 61.6 130.0 60.5 134.0 C59.4 138.0 58.3 142.3 57.8 146.0 C57.2 149.7 57.1 153.0 57.2 156.0 C57.3 159.0 57.7 161.5 58.3 164.0 C58.9 166.5 59.8 168.7 61.0 171.0 C62.2 173.3 63.8 175.8 65.5 178.0 C67.2 180.2 68.9 182.2 71.0 184.0 C73.1 185.8 75.3 187.5 78.0 188.8 C80.7 190.1 83.7 191.2 87.0 192.0 C90.3 192.8 94.2 193.3 98.0 193.6 C101.8 193.9 106.0 194.0 110.0 194.0 C114.0 194.0 118.2 193.9 122.0 193.6 C125.8 193.3 129.7 192.8 133.0 192.0 C136.3 191.2 139.3 190.1 142.0 188.8 C144.7 187.5 146.9 185.8 149.0 184.0 C151.1 182.2 152.8 180.2 154.5 178.0 C156.2 175.8 157.8 173.3 159.0 171.0 C160.2 168.7 161.1 166.5 161.7 164.0 C162.3 161.5 162.7 159.0 162.8 156.0 C162.9 153.0 162.8 149.7 162.2 146.0 C161.6 142.3 160.6 138.0 159.5 134.0 C158.4 130.0 156.9 125.8 155.5 122.0 C154.1 118.2 152.2 114.2 151.0 111.0 C149.8 107.8 148.4 105.4 148.5 103.0 C148.6 100.6 150.6 98.7 151.5 96.5 C152.4 94.3 153.5 92.2 154.2 90.0 C154.9 87.8 155.3 85.3 155.7 83.0 C156.1 80.7 156.4 78.3 156.6 76.0 C156.8 73.7 156.8 71.3 156.7 69.0 C156.5 66.7 156.2 64.3 155.7 62.0 C155.2 59.7 154.4 57.3 153.5 55.0 C152.6 52.7 151.5 50.2 150.0 48.0 C148.5 45.8 146.7 43.7 144.5 41.5 C142.3 39.3 140.1 37.0 137.0 35.0 C133.9 33.0 130.5 31.1 126.0 29.8 C121.5 28.6 115.3 27.5 110.0 27.5 Z';
const FLIP_R = 'M148.0 103.0 C149.2 102.6 152.5 107.2 155.0 109.5 C157.5 111.8 160.4 114.2 163.0 116.5 C165.6 118.8 168.2 121.2 170.5 123.5 C172.8 125.8 175.0 128.2 177.0 130.5 C179.0 132.8 180.9 135.3 182.5 137.5 C184.1 139.7 185.7 141.7 186.8 143.5 C188.0 145.3 189.1 147.0 189.4 148.3 C189.7 149.7 189.5 150.9 188.8 151.6 C188.2 152.3 187.0 152.6 185.5 152.3 C184.0 152.0 182.0 150.6 180.0 149.6 C178.0 148.6 175.7 147.3 173.5 146.2 C171.3 145.1 169.1 143.9 167.0 143.0 C164.9 142.1 163.5 143.0 161.0 140.5 C158.5 138.0 154.2 132.8 152.0 128.0 C149.8 123.2 148.2 116.2 147.5 112.0 C146.8 107.8 146.8 103.4 148.0 103.0 Z';
function FlipperShape({ side, angle, len = 1, front = false, fill }: { side: 'l' | 'r'; angle: number; len?: number; front?: boolean; fill: string }) {
  const uid = useId();
  let shape;
  if (isPaddle(angle)) {
    const [x, y] = paddleBase(front);
    const L = paddleLen(len);
    const rot = `rotate(${angle - 50} ${x} ${y})`;
    if (front) {
      // Davanti al corpo: nasce dal fianco (ritagliata con la sagoma del corpo) e il contorno compare
      // solo più avanti, così non si vede dove inizia il braccio
      const w = 8;
      const tw = 6.5;
      const d = `M${x - w} ${y} C${x - w} ${y + L * 0.55} ${x - tw} ${y + L} ${x} ${y + L} C${x + tw} ${y + L} ${x + w} ${y + L * 0.55} ${x + w} ${y} Z`;
      shape = (
        <g clipPath={`url(#${uid}c)`}>
          <defs>
            <clipPath id={`${uid}c`}>
              <path d={BODY_D} />
            </clipPath>
          </defs>
          <g transform={rot}>
            <defs>
              <linearGradient id={`${uid}g`} gradientUnits="userSpaceOnUse" x1={x} y1={y + L * 0.28} x2={x} y2={y + L * 0.55}>
                <stop offset="0" stopColor="#000" />
                <stop offset="1" stopColor="#fff" />
              </linearGradient>
              <mask id={`${uid}m`} maskUnits="userSpaceOnUse" x={x - 30} y={y - 30} width="60" height={L + 60}>
                <rect x={x - 30} y={y - 30} width="60" height={L + 60} fill={`url(#${uid}g)`} />
              </mask>
            </defs>
            <path d={d} fill={fill} stroke="none" />
            <path d={d} fill="none" mask={`url(#${uid}m)`} />
          </g>
        </g>
      );
    } else {
      // Disegnata verso il basso e poi ruotata: base larga, punta tonda più stretta
      const w = 15;
      const tw = 9;
      const d = `M${x - w} ${y} C${x - w} ${y + L * 0.55} ${x - tw} ${y + L} ${x} ${y + L} C${x + tw} ${y + L} ${x + w} ${y + L * 0.55} ${x + w} ${y} C${x + w} ${y - 8} ${x - w} ${y - 8} ${x - w} ${y} Z`;
      shape = <path d={d} fill={fill} transform={rot} />;
    }
  } else {
    const [x, y] = SHOULDER;
    const t = [angle ? `rotate(${angle} ${x} ${y})` : '', len !== 1 ? `translate(${x} ${y}) scale(${len}) translate(${-x} ${-y})` : ''].join(' ').trim();
    shape = <path d={FLIP_R} fill={fill} transform={t || undefined} />;
  }
  return side === 'r' ? shape : <g transform="translate(220 0) scale(-1 1)">{shape}</g>;
}

const INK = '#1B2430';

/** Stella a 5 punte centrata in (cx, cy). */
function starPath(cx: number, cy: number, R: number, r: number) {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 ? r : R;
    return `${(cx + rad * Math.cos(a)).toFixed(1)} ${(cy + rad * Math.sin(a)).toFixed(1)}`;
  });
  return `M${pts.join(' L')} Z`;
}

/** Cose in testa che passano DIETRO la testa (archetti di cuffie e paraorecchie). */
const BEHIND_HEAD = new Set(['cuffie', 'paraorecchie']);
/** Cappelli che coprono la cima della testa: il ciuffo non deve spuntare */
const HIDES_TUFT = new Set([
  'cappellino', 'cuffia', 'natale', 'mago', 'tocco', 'elmetto', 'chef', 'cowboy',
  'cilindro', 'pirata', 'elfo', 'befana', 'corona', 'festa',
]);

function Head({ id }: { id?: string }) {
  switch (id) {
    case 'orecchie':
      return (
        <g>
          <ellipse cx="44" cy="2" rx="8" ry="22" fill="#fff" stroke="#e6dce3" strokeWidth="1.5" transform="rotate(-12 44 2)" />
          <ellipse cx="44" cy="4" rx="4" ry="15" fill="#F8BBD0" transform="rotate(-12 44 4)" />
          <ellipse cx="76" cy="2" rx="8" ry="22" fill="#fff" stroke="#e6dce3" strokeWidth="1.5" transform="rotate(12 76 2)" />
          <ellipse cx="76" cy="4" rx="4" ry="15" fill="#F8BBD0" transform="rotate(12 76 4)" />
        </g>
      );
    case 'cappellino':
      return (
        <g>
          {/* calotta che avvolge tutta la cima della testa */}
          <path d="M20 37 C19 2 101 2 100 37 Q60 30 20 37 Z" fill="#F4A261" />
          <path d="M60 11 V33 M40 16 Q44 26 42 34 M80 16 Q76 26 78 34" stroke="#E08A43" strokeWidth="1.5" fill="none" />
          {/* visiera */}
          <path d="M56 32 Q84 26 110 37 Q86 44 56 38 Z" fill="#E08A43" />
          <circle cx="60" cy="10.5" r="3.5" fill="#E08A43" />
        </g>
      );
    case 'fiocco':
      return (
        <g fill="#EC4F8A">
          <path d="M84 22 l-16 -10 v20 z" />
          <path d="M84 22 l16 -10 v20 z" />
          <circle cx="84" cy="22" r="5" fill="#C93A73" />
        </g>
      );
    case 'fiori':
      return (
        <g>
          <path d="M24 34 q36 -22 72 0" fill="none" stroke="#6BAF6B" strokeWidth="3" />
          {[
            [28, 31, '#F8BBD0'],
            [42, 24, '#FFF1B8'],
            [60, 21, '#EC7FA9'],
            [78, 24, '#FFF1B8'],
            [92, 31, '#F8BBD0'],
          ].map(([x, y, c], i) => (
            <g key={i}>
              {[0, 72, 144, 216, 288].map((a) => (
                <circle key={a} cx={(x as number) + 4 * Math.cos((a * Math.PI) / 180)} cy={(y as number) + 4 * Math.sin((a * Math.PI) / 180)} r="3.2" fill={c as string} />
              ))}
              <circle cx={x as number} cy={y as number} r="2.2" fill="#F5C542" />
            </g>
          ))}
        </g>
      );
    case 'cuffia':
      return (
        <g>
          <path d="M18 46 q42 -52 84 0 z" fill="#7C9CE0" />
          <rect x="16" y="40" width="88" height="12" rx="6" fill="#F3F6FF" />
          <circle cx="60" cy="8" r="9" fill="#F3F6FF" />
        </g>
      );
    case 'cuffie':
      return (
        <g>
          <path d="M16 62 q0 -54 44 -54 q44 0 44 54" fill="none" stroke={INK} strokeWidth="5" />
          <rect x="6" y="54" width="16" height="24" rx="7" fill="#EC7FA9" />
          <rect x="98" y="54" width="16" height="24" rx="7" fill="#EC7FA9" />
        </g>
      );
    case 'aureola':
      return <ellipse cx="60" cy="4" rx="26" ry="7" fill="none" stroke="#F5C542" strokeWidth="5" />;
    case 'natale':
      return (
        <g>
          {/* punta che ricade di lato, col pompon */}
          <path d="M22 36 C20 -6 74 -14 96 6 C106 15 110 30 112 44 C106 38 100 34 96 36 Z" fill="#E04848" />
          <path d="M40 30 C42 12 60 4 78 4" stroke="#C93A3A" strokeWidth="2" fill="none" opacity="0.6" />
          <rect x="17" y="31" width="86" height="11" rx="5.5" fill="#fff" stroke="#e6e9f0" strokeWidth="1" />
          <circle cx="112" cy="46" r="7" fill="#fff" stroke="#e6e9f0" strokeWidth="1" />
        </g>
      );
    case 'mago':
      return (
        <g>
          <path d="M30 38 L62 -24 L90 38 z" fill="#7F77DD" />
          <ellipse cx="60" cy="38" rx="38" ry="7" fill="#534AB7" />
          <path d="M56 4 l2 5 l5 0 l-4 3 l2 5 l-5 -3 l-5 3 l2 -5 l-4 -3 l5 0 z" fill="#F5C542" />
          <circle cx="72" cy="18" r="2" fill="#F5C542" />
        </g>
      );
    case 'corona':
      return <path d="M38 26 l6 -18 l9 12 l7 -16 l7 16 l9 -12 l6 18 z" fill="#F5C542" stroke="#D9A21B" strokeWidth="1.5" />;
    case 'tocco':
      return (
        <g>
          <path d="M60 2 l44 16 l-44 16 l-44 -16 z" fill={INK} />
          <rect x="40" y="22" width="40" height="14" rx="3" fill={INK} />
          <path d="M96 20 v22" stroke="#F5C542" strokeWidth="2.5" />
          <circle cx="96" cy="44" r="3.5" fill="#F5C542" />
        </g>
      );
    case 'corna':
      return (
        <g stroke="#8B5A3C" strokeWidth="4" strokeLinecap="round" fill="none">
          <path d="M44 28 q-4 -14 -14 -22 M34 12 l-10 -2 M38 18 q-2 -8 4 -14" />
          <path d="M76 28 q4 -14 14 -22 M86 12 l10 -2 M82 18 q2 -8 -4 -14" />
        </g>
      );
    case 'cowboy':
      return (
        <g>
          <ellipse cx="60" cy="34" rx="46" ry="7" fill="#A0673A" />
          <path d="M36 34 q0 -28 12 -28 q12 7 24 0 q12 0 12 28 z" fill="#B87A45" />
          <rect x="36" y="25" width="48" height="5" fill="#6B3E1F" />
        </g>
      );
    case 'cilindro':
      return (
        <g>
          <rect x="40" y="-6" width="40" height="40" rx="3" fill={INK} />
          <rect x="40" y="23" width="40" height="6" fill="#E85D75" />
          <ellipse cx="60" cy="34" rx="34" ry="5" fill={INK} />
        </g>
      );
    case 'elmetto':
      return (
        <g>
          <path d="M24 38 q0 -32 36 -32 q36 0 36 32 z" fill="#F5C542" />
          <rect x="56" y="6" width="8" height="30" rx="3" fill="#E0AE1E" />
          <rect x="16" y="34" width="88" height="7" rx="3.5" fill="#E0AE1E" />
        </g>
      );
    case 'chef':
      return (
        <g fill="#fff" stroke="#dfe5ee" strokeWidth="1.5">
          <circle cx="42" cy="10" r="12" />
          <circle cx="78" cy="10" r="12" />
          <circle cx="60" cy="2" r="14" />
          <rect x="36" y="14" width="48" height="22" rx="4" />
        </g>
      );
    case 'paraorecchie':
      return (
        <g>
          <path d="M16 60 q0 -56 44 -56 q44 0 44 56" fill="none" stroke="#E85D75" strokeWidth="4" />
          <circle cx="14" cy="60" r="11" fill="#fff" stroke="#F8BBD0" strokeWidth="4" strokeDasharray="3 2" />
          <circle cx="106" cy="60" r="11" fill="#fff" stroke="#F8BBD0" strokeWidth="4" strokeDasharray="3 2" />
        </g>
      );
    case 'agrifoglio':
      return (
        <g transform="translate(80 26) rotate(-15)">
          <path d="M0 0 q-8 -10 -18 -6 q4 2 2 6 q4 0 4 4 q6 -2 12 -4 z" fill="#2E8B57" />
          <path d="M0 0 q8 -10 18 -6 q-4 2 -2 6 q-4 0 -4 4 q-6 -2 -12 -4 z" fill="#3BA36B" />
          <circle cx="-3" cy="-2" r="3.5" fill="#E04848" />
          <circle cx="3" cy="-3" r="3.5" fill="#E04848" />
          <circle cx="0" cy="3" r="3.5" fill="#C93A3A" />
        </g>
      );
    case 'stella':
      return <path d={starPath(60, 2, 15, 6.5)} fill="#F5C542" stroke="#D9A21B" strokeWidth="1.5" strokeLinejoin="round" />;
    case 'pirata':
      return (
        <g>
          <path d="M14 38 q46 -58 92 0 q-46 -12 -92 0 z" fill={INK} />
          <circle cx="60" cy="18" r="5" fill="#fff" />
          <path d="M53 26 l14 4 M67 26 l-14 4" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
          <circle cx="58" cy="17.5" r="1.2" fill={INK} />
          <circle cx="62" cy="17.5" r="1.2" fill={INK} />
        </g>
      );
    case 'fascia':
      return (
        <g>
          <path d="M22 41 q38 -14 76 0 v-10 q-38 -14 -76 0 z" fill="#EC4F8A" />
          <path d="M22 36 q38 -14 76 0" stroke="#fff" strokeWidth="2" fill="none" />
        </g>
      );
    case 'elfo':
      return (
        <g>
          <path d="M22 40 Q40 -2 80 6 Q102 12 114 26 Q96 22 94 40 Z" fill="#3BA36B" />
          <rect x="18" y="35" width="84" height="10" rx="5" fill="#E04848" />
          <circle cx="114" cy="27" r="5" fill="#F5C542" stroke="#D9A21B" strokeWidth="1" />
        </g>
      );
    case 'festa':
      return (
        <g transform="rotate(12 62 20)">
          <path d="M44 36 L62 -14 L80 36 z" fill="#7F77DD" />
          <path d="M52 14 l16 4 M48 26 l26 5" stroke="#F5C542" strokeWidth="3" />
          <circle cx="62" cy="-14" r="5.5" fill="#EC4F8A" />
        </g>
      );
    case 'befana':
      return (
        <g>
          <path d="M18 50 q4 -50 42 -50 q38 0 42 50 q-8 -8 -18 -10 l-24 -4 l-24 4 q-10 2 -18 10 z" fill="#7A5C99" />
          <rect x="36" y="12" width="10" height="9" rx="1.5" fill="#E9B872" transform="rotate(-12 41 16)" />
          <rect x="70" y="20" width="9" height="8" rx="1.5" fill="#6BAF6B" transform="rotate(10 74 24)" />
          <path d="M38 13 l7 7 M71 21 l6 6" stroke="#5A3B2A" strokeWidth="0.8" strokeDasharray="1.5 1.5" />
          <path d="M98 48 l12 8 l-4 -12 z M98 48 l6 14 l4 -10 z" fill="#5E4680" />
        </g>
      );
    default:
      return null;
  }
}

function Face({ id }: { id?: string }) {
  switch (id) {
    case 'guance':
      return (
        <g fill="#EC4F8A" opacity="0.85">
          <path d="M34 80 l-6 -6 a3.5 3.5 0 0 1 6 -4 a3.5 3.5 0 0 1 6 4 z" />
          <path d="M86 80 l-6 -6 a3.5 3.5 0 0 1 6 -4 a3.5 3.5 0 0 1 6 4 z" />
        </g>
      );
    case 'occhiali':
      return (
        <g fill="none" stroke={INK} strokeWidth="2.5">
          <circle cx="46" cy="58" r="10" />
          <circle cx="74" cy="58" r="10" />
          <path d="M56 58 h8" />
        </g>
      );
    case 'sole':
      return (
        <g>
          <path d="M33 52 h26 v6 q0 9 -13 9 q-13 0 -13 -9 z" fill={INK} />
          <path d="M61 52 h26 v6 q0 9 -13 9 q-13 0 -13 -9 z" fill={INK} />
          <path d="M59 54 h2" stroke={INK} strokeWidth="3" />
          <path d="M38 55 l5 0" stroke="#fff" strokeWidth="2" opacity="0.6" />
          <path d="M66 55 l5 0" stroke="#fff" strokeWidth="2" opacity="0.6" />
        </g>
      );
    case 'monocolo':
      return (
        <g fill="none" stroke="#D9A21B" strokeWidth="2.5">
          <circle cx="74" cy="58" r="10" />
          <path d="M84 62 q6 16 -2 30" strokeWidth="1.5" />
        </g>
      );
    case 'nasorosso':
      return (
        <g>
          <circle cx="60" cy="71" r="7.5" fill="#E04848" />
          <circle cx="57.5" cy="68.5" r="2" fill="#fff" opacity="0.7" />
        </g>
      );
    case 'baffi':
      return (
        <path
          d="M60 76 q-8 -6 -16 0 q-6 4 -10 -2 q2 9 12 8 q8 -1 14 -5 q6 4 14 5 q10 1 12 -8 q-4 6 -10 2 q-8 -6 -16 0 z"
          fill="#5A3B2A"
        />
      );
    case 'cuori':
      return (
        <g>
          <path d="M46 67 l-11 -10 a6 6 0 0 1 11 -8 a6 6 0 0 1 11 8 z" fill="#EC4F8A" stroke="#C93A73" strokeWidth="1.5" opacity="0.9" />
          <path d="M74 67 l-11 -10 a6 6 0 0 1 11 -8 a6 6 0 0 1 11 8 z" fill="#EC4F8A" stroke="#C93A73" strokeWidth="1.5" opacity="0.9" />
          <path d="M57 56 h6" stroke="#C93A73" strokeWidth="2" />
        </g>
      );
    case 'benda':
      return (
        <g>
          <path d="M27 48 L93 62.5" stroke={INK} strokeWidth="2.5" strokeLinecap="round" />
          <ellipse cx="74" cy="59" rx="10" ry="9" fill={INK} />
        </g>
      );
    case 'barba':
      return (
        <path
          d="M28 74 q4 34 32 38 q28 -4 32 -38 q-8 10 -16 6 q-6 6 -16 2 q-10 4 -16 -2 q-8 4 -16 -6 z"
          fill="#fff"
          stroke="#aebccb"
          strokeWidth="2"
        />
      );
    case 'maschera':
      return (
        <g>
          <rect x="27" y="53" width="66" height="7" rx="3" fill="#5A9BD4" />
          <rect x="31" y="47" width="58" height="22" rx="11" fill="#F4A261" stroke={INK} strokeWidth="2.5" />
          <path d="M38 53 q6 -3 12 0" stroke="#fff" strokeWidth="2.5" fill="none" opacity="0.7" />
        </g>
      );
    case 'anno': {
      const now = new Date();
      const year = now.getMonth() >= 10 ? now.getFullYear() + 1 : now.getFullYear();
      return (
        <g>
          <g fill="none" stroke="#D9A21B" strokeWidth="3">
            <circle cx="46" cy="58" r="10" />
            <circle cx="74" cy="58" r="10" />
            <path d="M56 58 h8" />
          </g>
          <text
            x="60"
            y="45"
            textAnchor="middle"
            fontSize="11"
            fontWeight="800"
            fill="#F5C542"
            stroke="#B8860B"
            strokeWidth="0.6"
            fontFamily="ui-sans-serif, system-ui"
          >
            {year}
          </text>
        </g>
      );
    }
    default:
      return null;
  }
}

function Neck({ id }: { id?: string }) {
  switch (id) {
    case 'sciarpa':
      return (
        <g>
          <path d="M22 88 q38 16 76 0 v10 q-38 16 -76 0 z" fill="#E85D75" />
          <rect x="70" y="94" width="11" height="26" rx="4" fill="#E85D75" />
          <path d="M70 112 h11 M70 106 h11" stroke="#fff" strokeWidth="2" opacity="0.6" />
        </g>
      );
    case 'papillon':
      return (
        <g fill="#5A9BD4">
          <path d="M60 92 l-14 -8 v16 z" />
          <path d="M60 92 l14 -8 v16 z" />
          <circle cx="60" cy="92" r="4" fill="#3E7DB8" />
        </g>
      );
    case 'campanello':
      return (
        <g>
          <path d="M30 88 q30 12 60 0" fill="none" stroke="#E85D75" strokeWidth="4" />
          <circle cx="60" cy="99" r="7" fill="#F5C542" stroke="#D9A21B" strokeWidth="1.5" />
          <path d="M56 101 h8" stroke="#D9A21B" strokeWidth="1.5" />
        </g>
      );
    case 'perle':
      return (
        <g fill="#FFFDF6" stroke="#e8e0cf" strokeWidth="0.8">
          {Array.from({ length: 11 }, (_, i) => {
            const t = i / 10;
            const x = 30 + t * 60;
            const y = 88 + Math.sin(t * Math.PI) * 10;
            return <circle key={i} cx={x} cy={y} r="3.3" />;
          })}
        </g>
      );
    case 'medaglia':
      return (
        <g>
          <path d="M44 86 l12 18 M76 86 l-12 18" stroke="#5A9BD4" strokeWidth="5" />
          <circle cx="60" cy="110" r="9" fill="#F5C542" stroke="#D9A21B" strokeWidth="2" />
          <path d="M60 104 l2 4 l4 0 l-3 3 l1 4 l-4 -2 l-4 2 l1 -4 l-3 -3 l4 0 z" fill="#D9A21B" />
        </g>
      );
    case 'cravatta':
      return (
        <g>
          <path d="M44 85 l16 5 l-8 8 z M76 85 l-16 5 l8 8 z" fill="#fff" stroke="#dfe5ee" strokeWidth="1" />
          <path d="M55 88 h10 l-2 7 h-6 z" fill="#3E5BA8" />
          <path d="M57 95 h6 l5 22 l-8 8 l-8 -8 z" fill="#4A6FC9" />
          <path d="M55 104 l10 -4 M54 111 l12 -5" stroke="#F5C542" strokeWidth="1.5" />
        </g>
      );
    case 'lucine':
      return (
        <g>
          <path d="M24 88 q36 18 72 0" fill="none" stroke="#2E6B3A" strokeWidth="2" />
          {['#E04848', '#F5C542', '#5A9BD4', '#3BA36B', '#EC4F8A', '#F4A261', '#7F77DD'].map((col, i) => {
            const t = (i + 0.5) / 7;
            const x = 24 + 72 * t;
            const y = 88 * (1 - t) ** 2 + 2 * (1 - t) * t * 106 + 88 * t * t;
            return <ellipse key={i} cx={x} cy={y + 4} rx="3" ry="4.5" fill={col} transform={`rotate(${(t - 0.5) * -50} ${x} ${y})`} />;
          })}
        </g>
      );
    case 'sciarpaNatale':
      return (
        <g>
          <path d="M22 88 q38 16 76 0 v10 q-38 16 -76 0 z" fill="#C93A3A" />
          {[32, 46, 60, 74, 88].map((x) => {
            const t = (x - 22) / 76;
            const y = 88 + 32 * t * (1 - t);
            return <rect key={x} x={x - 2.5} y={y} width="5" height="10" fill="#fff" />;
          })}
          <rect x="70" y="94" width="11" height="26" rx="4" fill="#C93A3A" />
          <path d="M70 104 h11 M70 112 h11" stroke="#3BA36B" strokeWidth="3" />
        </g>
      );
    case 'stetoscopio':
      return (
        <g fill="none" stroke="#4a5866" strokeWidth="3" strokeLinecap="round">
          <path d="M38 84 q2 18 22 22 q20 -4 22 -22" />
          <path d="M60 106 v8" />
          <circle cx="60" cy="119" r="6" fill="#c9d6e3" strokeWidth="2" />
        </g>
      );
    case 'collanafiori':
      return (
        <g>
          {Array.from({ length: 7 }, (_, i) => {
            const t = i / 6;
            const x = 26 + 68 * t;
            const y = 88 * (1 - t) ** 2 + 2 * (1 - t) * t * 110 + 88 * t * t;
            const col = ['#EC7FA9', '#FFF1B8', '#B9A7F0'][i % 3];
            return (
              <g key={i}>
                {[0, 72, 144, 216, 288].map((a) => (
                  <circle key={a} cx={x + 4 * Math.cos((a * Math.PI) / 180)} cy={y + 4 * Math.sin((a * Math.PI) / 180)} r="3.4" fill={col} />
                ))}
                <circle cx={x} cy={y} r="2.2" fill="#F5C542" />
              </g>
            );
          })}
        </g>
      );
    case 'bandana':
      return (
        <g>
          <path d="M26 86 q34 14 68 0 l-34 30 z" fill="#E04848" />
          {[
            [46, 94],
            [60, 97],
            [74, 94],
            [53, 104],
            [67, 104],
            [60, 110],
          ].map(([x, y]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r="1.6" fill="#fff" />
          ))}
        </g>
      );
    default:
      return null;
  }
}

function Flipper({ id, mirrored = false }: { id?: string; mirrored?: boolean }) {
  switch (id) {
    case 'pesce':
      return (
        <g transform="translate(104 88) rotate(-20)">
          <ellipse cx="10" cy="0" rx="11" ry="6" fill="#7BB8E8" />
          <path d="M20 0 l8 -6 v12 z" fill="#5A9BD4" />
          <circle cx="5" cy="-1" r="1.5" fill={INK} />
        </g>
      );
    case 'libro':
      return (
        <g transform="translate(98 84) rotate(-10)">
          <rect x="0" y="0" width="22" height="28" rx="2" fill="#E85D75" />
          <rect x="3" y="3" width="16" height="22" rx="1" fill="#fff" opacity="0.25" />
          <text
            x="11"
            y="18"
            fontSize="10"
            textAnchor="middle"
            fill="#fff"
            fontFamily="serif"
            transform={mirrored ? 'translate(22 0) scale(-1 1)' : undefined}
          >
            ∫
          </text>
        </g>
      );
    case 'matita':
      return (
        <g transform="translate(100 74) rotate(25)">
          <rect x="0" y="0" width="6" height="32" fill="#F5C542" />
          <path d="M0 32 l3 8 l3 -8 z" fill="#F4D9B0" />
          <path d="M2 38 l1 2 l1 -2 z" fill={INK} />
          <rect x="0" y="-4" width="6" height="5" fill="#EC7FA9" />
        </g>
      );
    case 'tazza':
      return (
        <g transform="translate(98 92)">
          <path d="M0 0 h18 v14 q0 6 -6 6 h-6 q-6 0 -6 -6 z" fill="#fff" stroke="#c9d6e3" strokeWidth="1.2" />
          <path d="M18 4 q7 0 7 6 q0 6 -7 5" fill="none" stroke="#c9d6e3" strokeWidth="2.5" />
          <ellipse cx="9" cy="2" rx="8" ry="2" fill="#8B5A3C" />
          <path d="M6 -4 q2 -4 0 -8 M12 -4 q2 -4 0 -8" stroke="#c9d6e3" strokeWidth="1.5" fill="none" />
        </g>
      );
    case 'palloncino':
      return (
        <g>
          <path d="M110 92 q4 -30 -2 -56" stroke="#9aa8b8" strokeWidth="1.2" fill="none" />
          <path d="M108 36 l-14 -14 a9 9 0 0 1 14 -10 a9 9 0 0 1 14 10 z" fill="#EC4F8A" />
          <path d="M100 16 q2 -3 5 -3" stroke="#fff" strokeWidth="2" opacity="0.6" fill="none" />
        </g>
      );
    case 'rosa':
      return (
        <g transform="translate(104 70)">
          <path d="M4 30 q2 -16 0 -24" stroke="#4E9A57" strokeWidth="2.5" fill="none" />
          <path d="M4 18 q6 -4 9 0 q-5 3 -9 0" fill="#6BAF6B" />
          <circle cx="4" cy="4" r="7" fill="#E04868" />
          <path d="M1 3 q3 -4 6 0 q-3 3 -6 0" fill="#B8304E" />
        </g>
      );
    case 'valigetta':
      return (
        <g>
          <path d="M104 100 v-6 h12 v6" fill="none" stroke="#5A3B2A" strokeWidth="3" />
          <rect x="96" y="100" width="28" height="20" rx="3" fill="#8B5A3C" />
          <rect x="96" y="106" width="28" height="3" fill="#6B3E1F" />
          <rect x="108" y="104" width="4" height="6" rx="1" fill="#F5C542" />
        </g>
      );
    case 'chitarra':
      return (
        <g transform="translate(98 106) rotate(-35)">
          <rect x="-2.5" y="-46" width="5" height="34" fill="#8B5A3C" />
          <rect x="-4" y="-54" width="8" height="9" rx="2" fill="#5A3B2A" />
          <circle cx="0" cy="-12" r="8" fill="#E08A43" />
          <circle cx="0" cy="0" r="11" fill="#E08A43" />
          <circle cx="0" cy="-6" r="3.5" fill="#5A3B2A" />
          <rect x="-5" y="3" width="10" height="2.5" fill="#5A3B2A" />
          <path d="M-1 -46 v49 M1 -46 v49" stroke="#fff" strokeWidth="0.4" opacity="0.8" />
        </g>
      );
    case 'orologio':
      return (
        <g>
          <rect x="96" y="97" width="20" height="7" rx="2" fill="#8B5A3C" />
          <circle cx="106" cy="100.5" r="6.5" fill="#fff" stroke="#D9A21B" strokeWidth="2" />
          <path d="M106 100.5 v-3.5 M106 100.5 h2.5" stroke={INK} strokeWidth="1.2" strokeLinecap="round" />
        </g>
      );
    case 'bastoncino':
      return (
        <g transform="translate(108 70)" fill="none" strokeWidth="5" strokeLinecap="round">
          <path d="M6 44 V8 a7 7 0 0 0 -14 0" stroke="#fff" />
          <path d="M6 44 V8 a7 7 0 0 0 -14 0" stroke="#E04848" strokeDasharray="4 4" />
        </g>
      );
    case 'regalo':
      return (
        <g>
          <rect x="98" y="92" width="22" height="18" rx="2" fill="#E85D75" />
          <rect x="107" y="92" width="4" height="18" fill="#F5C542" />
          <rect x="98" y="99" width="22" height="4" fill="#F5C542" />
          <path d="M109 92 q-9 -9 -11 -2 q2 4 11 2 q9 -9 11 -2 q-2 4 -11 2 z" fill="#F5C542" stroke="#D9A21B" strokeWidth="0.8" />
        </g>
      );
    case 'calcolatrice':
      return (
        <g transform="translate(98 84) rotate(-8)">
          <rect x="0" y="0" width="18" height="26" rx="3" fill="#4a5866" />
          <rect x="3" y="3" width="12" height="6" rx="1" fill="#CDE8C5" />
          {[0, 1, 2].flatMap((i) =>
            [0, 1, 2].map((j) => <rect key={`${i}${j}`} x={3 + i * 4.5} y={12 + j * 4.5} width="3" height="3" rx="0.6" fill="#e8eef5" />)
          )}
        </g>
      );
    case 'ombrello':
      return (
        <g>
          <path d="M106 38 v62 q0 6 -5 6 q-4 0 -4 -4" fill="none" stroke="#5A3B2A" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M86 46 q20 -28 40 0 q-5 -4 -10 0 q-5 -4 -10 0 q-5 -4 -10 0 q-5 -4 -10 0 z" fill="#7C9CE0" />
          <path d="M106 46 q0 -14 0 -26" stroke="#5E80C8" strokeWidth="1.5" />
        </g>
      );
    case 'gelato':
      return (
        <g>
          <path d="M100 92 l8 22 l8 -22 z" fill="#E9B872" />
          <path d="M102 96 l10 8 M114 96 l-10 8" stroke="#C99A55" strokeWidth="1" />
          <circle cx="108" cy="88" r="8" fill="#F8BBD0" />
          <circle cx="108" cy="79" r="6.5" fill="#A8E6CF" />
          <circle cx="108" cy="71.5" r="2.5" fill="#E04848" />
        </g>
      );
    case 'bacchetta':
      return (
        <g>
          <path d="M104 104 L116 74" stroke={INK} strokeWidth="3" strokeLinecap="round" />
          <path d={starPath(117, 69, 8, 3.5)} fill="#F5C542" stroke="#D9A21B" strokeWidth="1" />
          <circle cx="108" cy="64" r="1.5" fill="#F5C542" />
          <circle cx="124" cy="78" r="1.2" fill="#F5C542" />
        </g>
      );
    case 'microfono':
      return (
        <g transform="translate(106 96) rotate(20)">
          <rect x="-3" y="0" width="6" height="22" rx="2" fill={INK} />
          <circle cx="0" cy="-4" r="7" fill="#c9d6e3" stroke="#8a96a3" strokeWidth="1.5" />
          <path d="M-5 -6 h10 M-6 -3 h12 M-5 0 h10" stroke="#8a96a3" strokeWidth="0.8" />
        </g>
      );
    case 'pallina':
      return (
        <g>
          <path d="M108 78 v9" stroke="#C9A227" strokeWidth="1.2" />
          <rect x="104.5" y="86" width="7" height="4" rx="1" fill="#D9A21B" />
          <circle cx="108" cy="99" r="9.5" fill="#E04848" />
          <path d="M99 99 q9 4 18 0" stroke="#fff" strokeWidth="1.5" fill="none" opacity="0.8" />
          <path d="M103 94 q2 -3 5 -3" stroke="#fff" strokeWidth="2" fill="none" opacity="0.6" />
        </g>
      );
    case 'caffe':
      return (
        <g transform="translate(98 86)">
          <path d="M0 4 h18 l-2 22 h-14 z" fill="#fff" stroke="#c9d6e3" strokeWidth="1.2" />
          <path d="M1 11 h16 l-0.6 7 h-14.8 z" fill="#C99A6B" />
          <rect x="-1" y="0" width="20" height="5" rx="2" fill="#8B5A3C" />
        </g>
      );
    case 'pizza':
      return (
        <g>
          <path d="M98 84 l24 6 l-18 22 z" fill="#F5C542" />
          <path d="M98 84 l24 6" stroke="#D9822B" strokeWidth="5" strokeLinecap="round" />
          <circle cx="106" cy="94" r="2.6" fill="#E04848" />
          <circle cx="113" cy="94" r="2.4" fill="#E04848" />
          <circle cx="106" cy="102" r="2.2" fill="#E04848" />
        </g>
      );
    case 'righello':
      return (
        <g transform="translate(102 72) rotate(20)">
          <rect x="0" y="0" width="7" height="40" rx="1" fill="#F5D76E" stroke="#D9A21B" strokeWidth="0.8" />
          {Array.from({ length: 9 }, (_, i) => (
            <path key={i} d={`M0 ${4 + i * 4} h${i % 2 ? 2.5 : 4}`} stroke="#8a6a12" strokeWidth="0.8" />
          ))}
        </g>
      );
    case 'lanterna':
      return (
        <g>
          <path d="M102 82 q6 -9 12 0" fill="none" stroke="#4a5866" strokeWidth="2" />
          <rect x="100" y="82" width="16" height="4" rx="1" fill="#4a5866" />
          <rect x="101" y="86" width="14" height="16" fill="#FFE9A8" stroke="#4a5866" strokeWidth="1.5" />
          <ellipse cx="108" cy="95" rx="2.5" ry="4" fill="#F4A261" />
          <rect x="100" y="102" width="16" height="4" rx="1" fill="#4a5866" />
        </g>
      );
    case 'pupazzo':
      return (
        <g>
          <circle cx="108" cy="105" r="9" fill="#fff" stroke="#dfe5ee" strokeWidth="1.2" />
          <circle cx="108" cy="91" r="6.5" fill="#fff" stroke="#dfe5ee" strokeWidth="1.2" />
          <rect x="103" y="96" width="10" height="2.6" rx="1" fill="#E04848" />
          <circle cx="106" cy="90" r="0.9" fill={INK} />
          <circle cx="110" cy="90" r="0.9" fill={INK} />
          <path d="M108 92 l4 1 l-4 1 z" fill="#F4A261" />
          <rect x="103.5" y="80" width="9" height="5" fill={INK} />
          <rect x="101.5" y="84.5" width="13" height="2" fill={INK} />
        </g>
      );
    case 'calza':
      return (
        <g transform="translate(98 86)">
          <path d="M2 0 h12 v16 q0 4 4 6 l4 2 q4 3 1 7 q-3 3 -8 0 l-10 -6 q-3 -2 -3 -6 z" fill="#E04848" />
          <rect x="0" y="-3" width="16" height="6" rx="2" fill="#fff" />
        </g>
      );
    case 'racchetta':
      return (
        <g transform="translate(104 108) rotate(-25)">
          <rect x="-2" y="0" width="4" height="14" rx="1.5" fill="#5A3B2A" />
          <ellipse cx="0" cy="-12" rx="9" ry="12" fill="#fff" fillOpacity="0.5" stroke="#3BA36B" strokeWidth="3" />
          <path d="M-4 -22 v20 M0 -24 v24 M4 -22 v20 M-8 -16 h16 M-9 -11 h18 M-8 -6 h16" stroke="#9aa8b8" strokeWidth="0.6" />
        </g>
      );
    case 'trombetta':
      return (
        <g transform="translate(100 96) rotate(-25)">
          <rect x="-4" y="-2.5" width="6" height="5" rx="1.5" fill="#F5C542" />
          <path d="M2 -2 L20 -6 L20 6 L2 2 z" fill="#EC4F8A" />
          <path d="M8 -3.3 v6.6 M14 -4.6 v9.2" stroke="#fff" strokeWidth="1.5" />
          <path d="M20 0 q5 -10 9 -2 q3 8 8 -1" fill="none" stroke="#7F77DD" strokeWidth="2" strokeLinecap="round" />
        </g>
      );
    case 'spumante':
      return (
        <g transform="translate(108 76)">
          <path d="M-6 0 h12 l-1.5 15 q-4.5 5 -9 0 z" fill="#FFF8DC" stroke="#c9b57a" strokeWidth="1" />
          <path d="M-5.2 5 h10.4 l-0.9 10 q-4.3 4.5 -8.6 0 z" fill="#F5D76E" />
          <circle cx="-1" cy="10" r="0.9" fill="#fff" />
          <circle cx="1.5" cy="7.5" r="0.7" fill="#fff" />
          <path d="M0 19 v13" stroke="#c9b57a" strokeWidth="1.5" />
          <ellipse cx="0" cy="32.5" rx="6" ry="1.6" fill="#c9b57a" />
        </g>
      );
    case 'carbone':
      return (
        <g transform="translate(97 92)">
          <circle cx="6" cy="4" r="5" fill="#2b2f36" />
          <circle cx="13" cy="2" r="5.5" fill="#363b44" />
          <circle cx="18" cy="5" r="4.5" fill="#2b2f36" />
          <path d="M0 5 h24 l-2 17 h-20 z" fill="#fff" stroke="#c9d6e3" strokeWidth="1.2" />
          <path d="M4 12 q8 4 16 0" stroke="#E04848" strokeWidth="1.5" fill="none" />
          {[
            [5, 2],
            [12, -1],
            [17, 3],
          ].map(([x, y]) => (
            <circle key={x} cx={x} cy={y} r="0.8" fill="#fff" />
          ))}
        </g>
      );
    case 'scopa':
      return (
        <g transform="translate(102 118) rotate(20)">
          <rect x="-1.6" y="-74" width="3.2" height="74" rx="1.5" fill="#8B5A3C" />
          <path d="M-6 0 h12 l7 18 h-26 z" fill="#E9B872" />
          <path d="M-3 2 l-4 15 M0 2 v16 M3 2 l4 15" stroke="#C99A55" strokeWidth="1" />
          <rect x="-6.5" y="-2" width="13" height="4" rx="1" fill="#C93A3A" />
        </g>
      );
    default:
      return null;
  }
}

/** Pinguino paffuto originale, con cosmetici combinabili. */
export default function Penguin({ color = 'blue', cosmetics, accessory, mood: moodProp = 'happy', pose, className, title }: Props) {
  const c = PALETTE[color];
  const P = POSES[pose ?? 'normale'] ?? POSES.normale;
  // L'espressione della posa vale solo se non ne è stata chiesta un'altra (es. assonnato in pausa)
  const mood = moodProp === 'happy' && P.mood ? P.mood : moodProp;
  const whole =
    [
      P.dy ? `translate(0 ${P.dy})` : '',
      P.lift ? `translate(0 ${-P.lift})` : '',
      P.tilt ? `rotate(${P.tilt} 60 136)` : '',
      P.squash ? `translate(0 ${136 * (1 - P.squash)}) scale(1 ${P.squash})` : '',
    ]
      .join(' ')
      .trim() || undefined;
  const look = cosmetics ?? cosmeticsOf({ accessory });
  // Il becco va sopra occhiali e maschere, ma sotto naso rosso, baffi e barba
  const beakOnTop = !(look.viso && ON_BEAK.has(look.viso));
  const beak = (
    <g transform={BASE} className="pg-line">
      {/* becco: sorriso aperto, chiuso quando è triste o assonnato */}
      {mood === 'sad' || mood === 'sleepy' ? (
        <path d="M103.5 83 Q110 78 116.5 83 Q110 89 103.5 83 Z" fill="#F5A93B" stroke="#A8702A" strokeWidth="0.8" />
      ) : (
        <g stroke="#A8702A" strokeWidth="0.8" strokeLinejoin="round">
          <path d="M103.5 79 Q110 75.5 116.5 79 Q116 88.5 110 89 Q104 88.5 103.5 79 Z" fill="#F5A93B" />
          <path d="M105.6 81.6 Q110 80.3 114.4 81.6 Q113.3 86.4 110 86.6 Q106.7 86.4 105.6 81.6 Z" fill="#D9363E" stroke="none" />
        </g>
      )}
    </g>
  );
  return (
    <svg
      viewBox="0 0 120 140"
      className={className}
      style={{ overflow: 'visible' }}
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
    >
      {title && <title>{title}</title>}
      <g transform={whole}>
      {look.testa && BEHIND_HEAD.has(look.testa) && (
        <g transform={SLOT_T.testa}>
          <Tweak id={look.testa}>
            <Head id={look.testa} />
          </Tweak>
        </g>
      )}
      {/* pg-line: contorni sempre spessi 1px sullo schermo, così restano netti anche da piccolo */}
      <g transform={BASE} className="pg-line" stroke={c.line} strokeWidth="1" strokeLinejoin="round">
        {/* ombra e pinne (dietro al corpo) */}
        <ellipse cx="110" cy="202.5" rx={P.shadow ?? 50} ry="4.5" fill={c.shadow} stroke="none" transform={P.body ? `rotate(${-(P.tilt ?? 0)} 110 202)` : P.lift ? `translate(0 ${P.lift / 0.75})` : undefined} />
        {!P.frontL && <FlipperShape side="l" angle={P.l} len={P.ls} fill={c.body} />}
        {!P.frontR && <FlipperShape side="r" angle={P.r} len={P.rs} fill={c.body} />}
        {/* corpo */}
        <path d={BODY_D} fill={c.body} />
        {/* ciuffo (nascosto sotto i cappelli) */}
        {!(look.testa && HIDES_TUFT.has(look.testa)) && (
          <>
            <path d="M108 29 C106.5 24 110.5 21 113.8 22.3 C116 23.4 115 27 113 29" fill={c.body} />
            <path d="M115.6 26.4 q3.6 -0.2 3.4 3 M115.4 31 q3.4 0 2.8 3.4" fill="none" strokeWidth="0.9" strokeLinecap="round" />
          </>
        )}
        {/* muso e pancia */}
        <path d="M110.0 57.0 C108.5 57.0 107.2 53.2 105.5 51.5 C103.8 49.8 101.5 48.0 99.5 46.8 C97.5 45.6 95.3 44.7 93.5 44.2 C91.7 43.7 90.2 43.5 88.5 43.7 C86.8 43.9 85.0 44.6 83.5 45.5 C82.0 46.4 80.7 47.7 79.5 49.0 C78.3 50.3 77.4 51.8 76.5 53.5 C75.6 55.2 74.8 57.0 74.0 59.0 C73.2 61.0 72.5 63.2 72.0 65.5 C71.5 67.8 71.0 70.1 70.8 72.5 C70.6 74.9 70.8 77.6 71.0 80.0 C71.2 82.4 71.7 84.8 72.2 87.0 C72.7 89.2 73.3 91.5 74.0 93.5 C74.7 95.5 75.8 97.1 76.5 99.0 C77.2 100.9 78.2 103.0 78.5 105.0 C78.8 107.0 78.7 109.0 78.4 111.0 C78.1 113.0 77.3 115.0 76.5 117.0 C75.7 119.0 74.7 121.0 73.8 123.0 C72.9 125.0 71.9 127.0 71.0 129.0 C70.1 131.0 69.4 132.9 68.6 135.0 C67.8 137.1 67.0 139.2 66.4 141.5 C65.8 143.8 65.2 146.1 64.9 148.5 C64.6 150.9 64.5 153.6 64.5 156.0 C64.5 158.4 64.7 160.8 65.2 163.0 C65.7 165.2 66.4 167.4 67.3 169.5 C68.2 171.6 69.3 173.6 70.8 175.5 C72.2 177.4 73.9 179.3 76.0 181.0 C78.1 182.7 80.3 184.4 83.5 185.8 C86.7 187.2 90.6 188.4 95.0 189.2 C99.4 189.9 105.0 190.3 110.0 190.3 C115.0 190.3 120.6 189.9 125.0 189.2 C129.4 188.4 133.3 187.2 136.5 185.8 C139.7 184.4 141.9 182.7 144.0 181.0 C146.1 179.3 147.8 177.4 149.2 175.5 C150.6 173.6 151.8 171.6 152.7 169.5 C153.6 167.4 154.3 165.2 154.8 163.0 C155.3 160.8 155.4 158.4 155.5 156.0 C155.6 153.6 155.4 150.9 155.1 148.5 C154.8 146.1 154.2 143.8 153.6 141.5 C153.0 139.2 152.2 137.1 151.4 135.0 C150.6 132.9 149.9 131.0 149.0 129.0 C148.1 127.0 147.1 125.0 146.2 123.0 C145.3 121.0 144.3 119.0 143.5 117.0 C142.7 115.0 141.9 113.0 141.6 111.0 C141.3 109.0 141.2 107.0 141.5 105.0 C141.8 103.0 142.8 100.9 143.5 99.0 C144.2 97.1 145.3 95.5 146.0 93.5 C146.7 91.5 147.3 89.2 147.8 87.0 C148.3 84.8 148.8 82.4 149.0 80.0 C149.2 77.6 149.4 74.9 149.2 72.5 C149.0 70.1 148.5 67.8 148.0 65.5 C147.5 63.2 146.8 61.0 146.0 59.0 C145.2 57.0 144.4 55.2 143.5 53.5 C142.6 51.8 141.7 50.3 140.5 49.0 C139.3 47.7 138.0 46.4 136.5 45.5 C135.0 44.6 133.2 43.9 131.5 43.7 C129.8 43.5 128.3 43.7 126.5 44.2 C124.7 44.7 122.5 45.6 120.5 46.8 C118.5 48.0 116.2 49.8 114.5 51.5 C112.8 53.2 111.5 57.0 110.0 57.0 Z" fill={BELLY} stroke="none" />
        {/* piedi */}
        {P.feet.map((f, i) => (
          <ellipse key={i} cx={f[0]} cy={f[1]} rx={f[2]} ry={f[3]} transform={f[4] ? `rotate(${f[4]} ${f[0]} ${f[1]})` : undefined} fill={FEET} />
        ))}
      </g>

      <g transform={BASE}>
        {mood === 'sleepy' ? (
          <g stroke={INK} strokeWidth="2.6" strokeLinecap="round" fill="none">
            <path d="M84.5 76 q6 4.5 12 0" />
            <path d="M123.5 76 q6 4.5 12 0" />
          </g>
        ) : mood === 'love' ? (
          <g fill="#EC4F8A">
            <path d="M90.5 81 l-8 -8 a4.6 4.6 0 0 1 8 -5.4 a4.6 4.6 0 0 1 8 5.4 z" />
            <path d="M129.5 81 l-8 -8 a4.6 4.6 0 0 1 8 -5.4 a4.6 4.6 0 0 1 8 5.4 z" />
          </g>
        ) : (
          <g>
            <ellipse cx="90.5" cy="75" rx="5.4" ry="6.9" fill="#111" />
            <ellipse cx="129.5" cy="75" rx="5.4" ry="6.9" fill="#111" />
            <ellipse cx="92.3" cy="72.4" rx="1.9" ry="2.7" fill="#fff" transform="rotate(-15 92.3 72.4)" />
            <ellipse cx="131.3" cy="72.4" rx="1.9" ry="2.7" fill="#fff" transform="rotate(-15 131.3 72.4)" />
            {mood === 'sad' && <path d="M85.5 83 q-2.6 4.6 0 6.6 q2.6 -2 0 -6.6" fill="#7FC4F5" />}
          </g>
        )}
      </g>

      <g transform={SLOT_T.collo}>
        <Tweak id={look.collo}>
          <Neck id={look.collo} />
        </Tweak>
      </g>
      {/* La pinna pensierosa passa davanti a sciarpe e collane */}
      {(P.frontL || P.frontR) && (
        <g transform={BASE} className="pg-line" stroke={c.line} strokeWidth="1" strokeLinejoin="round">
          {P.frontL && <FlipperShape side="l" angle={P.l} len={P.ls} front fill={c.body} />}
          {P.frontR && <FlipperShape side="r" angle={P.r} len={P.rs} front fill={c.body} />}
        </g>
      )}
      {!beakOnTop && beak}
      <g transform={beakOnTop ? SLOT_T.occhi : SLOT_T.becco}>
        <Tweak id={look.viso}>
          <Face id={look.viso} />
        </Tweak>
      </g>
      {beakOnTop && beak}
      {!(look.testa && BEHIND_HEAD.has(look.testa)) && (
        <g transform={SLOT_T.testa}>
          <Tweak id={look.testa}>
            <Head id={look.testa} />
          </Tweak>
        </g>
      )}
      {/* Gli oggetti in mano ruotano insieme alla pinna */}
      {!P.hideR && (
        <g transform={handT(P.r, P.rs, false, look.pinna)}>
          <g transform={SLOT_T.pinna}>
            <Tweak id={look.pinna}>
              <Flipper id={look.pinna} />
            </Tweak>
          </g>
        </g>
      )}
      {/* Pinna sinistra: stessi oggetti, specchiati */}
      {!P.hideL && (
        <g transform="translate(120 0) scale(-1 1)">
          <g transform={handT(P.l, P.ls, P.frontL, look.pinnaSx)}>
            <g transform={SLOT_T.pinna}>
              <Tweak id={look.pinnaSx}>
                <Flipper id={look.pinnaSx} mirrored />
              </Tweak>
            </g>
          </g>
        </g>
      )}
      </g>
    </svg>
  );
}
