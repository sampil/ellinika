import { useState, type ReactNode } from 'react';
import type { Item } from '../content/types';
import fluent from './fluent-emoji.json';

/**
 * Pictures of words: Fluent 3D emoji (Microsoft, MIT, public/emoji) and own schemes drawn here
 * in one style — places (a ball and a box or table), furniture, days, pronouns (figures),
 * colours, order, numbers, nationalities and languages.
 */

const FLUENT = new Set(fluent as string[]);
const codeOf = (glyph: string) => [...glyph].filter((c) => c !== '\uFE0F').map((c) => c.codePointAt(0)!.toString(16)).join('-');

/** An emoji as a 3D picture when we have one, else as text (flags, families). */
export function Emoji({ glyph, className = '' }: { glyph: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  const code = codeOf(glyph);
  if (!FLUENT.has(code) || failed) return <span className={`emoji-text ${className}`} aria-hidden="true">{glyph}</span>;
  return <img className={`emoji-img ${className}`} src={`${import.meta.env.BASE_URL}emoji/${code}.webp`} alt="" aria-hidden="true" draggable={false} onError={() => setFailed(true)} />;
}

export function hasPicture(item: Item): boolean {
  return !!item.pic || (item.type === 'word' && !!item.emoji);
}

/** The item's picture, or nothing. */
export function Picture({ item, small = false }: { item: Item; small?: boolean }) {
  const cls = small ? 'picture small' : 'picture';
  if (item.pic) return <div className={cls} aria-hidden="true">{scheme(item.pic)}</div>;
  if (item.type === 'word' && item.emoji) return <div className={cls} aria-hidden="true"><Emoji glyph={item.emoji} /></div>;
  return null;
}

// ——— drawing kit ———

const S = { stroke: 'var(--ink)', strokeWidth: 2.5, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };
const svg = (body: ReactNode, vb = '0 0 120 120') => <svg viewBox={vb} className="scheme" role="img">{body}</svg>;
const floor = <line x1="8" y1="100" x2="112" y2="100" stroke="var(--line)" strokeWidth="3" strokeLinecap="round" />;
const Ball = ({ x, y, r = 10, dim = false }: { x: number; y: number; r?: number; dim?: boolean }) => (
  <g opacity={dim ? 0.95 : 1}>
    <circle cx={x} cy={y} r={r} fill="var(--pom)" {...S} />
    <path d={`M${x - r * 0.45} ${y - r * 0.3} a${r * 0.5} ${r * 0.5} 0 0 1 ${r * 0.5} -${r * 0.35}`} stroke="#fff" strokeWidth="2" fill="none" opacity=".7" strokeLinecap="round" />
  </g>
);
const Box = ({ x, y, w = 34, h = 30, open = false }: { x: number; y: number; w?: number; h?: number; open?: boolean }) =>
  open
    ? <path d={`M${x} ${y} L${x} ${y + h} L${x + w} ${y + h} L${x + w} ${y}`} fill="var(--sun-soft)" {...S} />
    : <rect x={x} y={y} width={w} height={h} rx="3" fill="var(--sun-soft)" {...S} />;
const Table = ({ x = 30, w = 60, top = 62 }: { x?: number; w?: number; top?: number }) => (
  <g>
    <rect x={x} y={top} width={w} height="7" rx="2" fill="var(--sun-bright)" {...S} />
    <line x1={x + 6} y1={top + 7} x2={x + 6} y2="100" {...S} />
    <line x1={x + w - 6} y1={top + 7} x2={x + w - 6} y2="100" {...S} />
  </g>
);
const Chair = ({ x = 40 }: { x?: number }) => (
  <g>
    <path d={`M${x} 30 L${x} 100 M${x} 70 L${x + 30} 70 L${x + 30} 100`} fill="none" {...S} />
    <rect x={x - 3} y={64} width="36" height="7" rx="2" fill="var(--sun-bright)" {...S} />
    <rect x={x - 3} y={28} width="8" height="40" rx="3" fill="var(--sun-bright)" {...S} />
  </g>
);
const Sofa = ({ x = 60 }: { x?: number }) => (
  <g>
    <rect x={x} y={58} width="48" height="30" rx="8" fill="var(--sea-soft)" {...S} />
    <rect x={x - 4} y={68} width="12" height="24" rx="5" fill="var(--sea-soft)" {...S} />
    <rect x={x + 40} y={68} width="12" height="24" rx="5" fill="var(--sea-soft)" {...S} />
    <line x1={x + 6} y1="92" x2={x + 6} y2="100" {...S} /><line x1={x + 42} y1="92" x2={x + 42} y2="100" {...S} />
  </g>
);
const Shelf = () => (
  <g>
    <line x1="14" y1="20" x2="106" y2="20" stroke="var(--line)" strokeWidth="3" />
    <rect x="18" y="58" width="84" height="6" rx="2" fill="var(--sun-bright)" {...S} />
    <path d="M28 64 L36 76 M92 64 L84 76" {...S} />
    {[0, 1, 2].map((i) => <rect key={i} x={24 + i * 9} y={34} width="7" height="24" rx="1" fill={['var(--sea)', 'var(--olive)', 'var(--pom)'][i]} {...S} />)}
  </g>
);
const Wardrobe = ({ open = false }: { open?: boolean }) => (
  <g>
    <rect x="30" y="14" width="60" height="82" rx="4" fill="var(--sun-soft)" {...S} />
    <line x1="60" y1="14" x2="60" y2="96" {...S} />
    <circle cx="55" cy="56" r="2" fill="var(--ink)" /><circle cx="65" cy="56" r="2" fill="var(--ink)" />
    {open && <path d="M60 14 L84 20 L84 90 L60 96 Z" fill="var(--sun-bright)" {...S} />}
    <line x1="34" y1="100" x2="34" y2="96" {...S} /><line x1="86" y1="100" x2="86" y2="96" {...S} />
  </g>
);

function place(kind: string) {
  switch (kind) {
    case 'on': return svg(<>{floor}<Table /><Ball x={60} y={51} /></>);
    case 'above': return svg(<>{floor}<Table /><line x1="60" y1="36" x2="60" y2="58" stroke="var(--muted)" strokeWidth="2" strokeDasharray="3 4" /><Ball x={60} y={24} /></>);
    case 'under': return svg(<>{floor}<Table top={48} /><Ball x={60} y={89} /></>);
    case 'in': return svg(<>{floor}<Box x={36} y={58} w={48} h={42} open /><Ball x={60} y={86} /></>);
    case 'out': return svg(<>{floor}<Box x={18} y={58} w={44} h={42} open /><Ball x={92} y={89} /><path d="M66 70 Q76 60 84 74" fill="none" stroke="var(--muted)" strokeWidth="2" strokeDasharray="3 4" /></>);
    case 'next': return svg(<>{floor}<Box x={30} y={66} /><Ball x={75} y={89} r={11} /></>);
    case 'near': return svg(<>{floor}<Box x={24} y={66} /><Ball x={80} y={89} r={11} /></>);
    case 'far': return svg(<>{floor}<Box x={10} y={66} /><line x1="48" y1="80" x2="96" y2="80" stroke="var(--muted)" strokeWidth="2" strokeDasharray="3 4" /><Ball x={106} y={93} r={6} /></>);
    case 'front': return svg(<>{floor}<Box x={36} y={50} w={48} h={50} /><Ball x={60} y={89} r={12} /></>);
    case 'behind': return svg(<>{floor}<Ball x={70} y={58} r={11} /><Box x={36} y={62} w={48} h={38} /></>);
    case 'between': return svg(<>{floor}<Box x={6} y={66} /><Box x={80} y={66} /><Ball x={60} y={89} r={11} /></>);
    case 'left': return svg(<>{floor}<Box x={56} y={66} /><Ball x={30} y={89} r={11} /><path d="M38 40 L20 40 M27 33 L20 40 L27 47" fill="none" stroke="var(--sea)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" /></>);
    case 'right': return svg(<>{floor}<Box x={30} y={66} /><Ball x={90} y={89} r={11} /><path d="M82 40 L100 40 M93 33 L100 40 L93 47" fill="none" stroke="var(--sea)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" /></>);
    default: return null;
  }
}

function object(kind: string) {
  switch (kind) {
    case 'table': return svg(<>{floor}<Table x={22} w={76} top={58} /></>);
    case 'shelf': return svg(<Shelf />);
    case 'wardrobe': return svg(<Wardrobe />);
    default: return null;
  }
}

function sceneOf(rel: string, a: string, b?: string) {
  if (rel === 'on' && a === 'shelf') return svg(<><Shelf /><Ball x={80} y={47} r={10} /></>);
  if (rel === 'in' && a === 'wardrobe') return svg(<><Wardrobe open /><Ball x={46} y={84} r={9} /></>);
  if (rel === 'behind' && a === 'chair') return svg(<>{floor}<Ball x={62} y={89} r={10} /><Chair x={44} /></>);
  if (rel === 'between' && a === 'chair' && b === 'sofa') return svg(<>{floor}<Chair x={6} /><Ball x={52} y={89} r={9} /><Sofa x={68} /></>);
  return null;
}

/** Three days on a line, today in the middle under the pin; the one meant is coloured. */
function day(which: string) {
  const at = { yesterday: 0, today: 1, tomorrow: 2 }[which] ?? 1;
  return svg(<>
    {[0, 1, 2].map((i) => (
      <g key={i}>
        <rect x={10 + i * 36} y="44" width="28" height="32" rx="4" fill={i === at ? 'var(--sea)' : 'var(--surface)'} {...S} />
        <rect x={10 + i * 36} y="44" width="28" height="9" rx="3" fill={i === at ? 'var(--sea-deep)' : 'var(--line)'} {...S} />
      </g>
    ))}
    <path d="M60 22 a7 7 0 1 1 0.1 0 M60 29 L60 38" fill="var(--pom)" stroke="var(--ink)" strokeWidth="2.5" strokeLinecap="round" />
    <line x1="6" y1="92" x2="114" y2="92" stroke="var(--muted)" strokeWidth="2.5" />
    <path d="M108 87 L114 92 L108 97" fill="none" stroke="var(--muted)" strokeWidth="2.5" strokeLinecap="round" />
  </>);
}

/** A line of time with a star (the event) or a pin (now): the part meant is coloured. */
function time(which: string) {
  const line = (x1: number, x2: number, c: string, w = 3) => <line x1={x1} y1="70" x2={x2} y2="70" stroke={c} strokeWidth={w} strokeLinecap="round" />;
  const star = <path d="M60 52 l4 9 10 1 -8 6 3 10 -9 -6 -9 6 3 -10 -8 -6 10 -1z" fill="var(--sun-bright)" {...S} strokeWidth={2} />;
  const pin = <path d="M60 40 a7 7 0 1 1 0.1 0 M60 47 L60 62" fill="var(--pom)" stroke="var(--ink)" strokeWidth="2.5" strokeLinecap="round" />;
  switch (which) {
    case 'before': return svg(<>{line(8, 112, 'var(--line)')}{line(12, 48, 'var(--sea)', 7)}{star}</>);
    case 'after': return svg(<>{line(8, 112, 'var(--line)')}{line(72, 108, 'var(--sea)', 7)}{star}</>);
    case 'now': return svg(<>{line(8, 112, 'var(--line)')}{pin}<circle cx="60" cy="70" r="7" fill="var(--sea)" /></>);
    case 'later': return svg(<>{line(8, 112, 'var(--line)')}{pin}<path d="M64 84 Q84 96 100 76" fill="none" stroke="var(--sea)" strokeWidth="4" strokeLinecap="round" /><circle cx="100" cy="70" r="7" fill="var(--sea)" /></>);
    default: return null;
  }
}

/** A person: m — short hair, f — long hair and a dress; on — the one meant (coloured). */
const Person = ({ x, y = 0, s = 1, sex = 'm', on = false }: { x: number; y?: number; s?: number; sex?: string; on?: boolean }) => {
  const fill = on ? 'var(--sea)' : 'var(--surface)';
  const skin = on ? 'var(--sun-soft)' : 'var(--surface)';
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      {sex === 'f' && <path d="M-11 -48 Q-13 -30 -8 -26 L8 -26 Q13 -30 11 -48 Z" fill={on ? 'var(--sun)' : 'var(--line)'} {...S} />}
      <circle cx="0" cy="-44" r="10" fill={skin} {...S} />
      {sex === 'f'
        ? <path d="M-6 -30 L6 -30 L15 0 L-15 0 Z" fill={fill} {...S} />
        : <path d="M-12 0 L-12 -20 Q-12 -30 0 -30 Q12 -30 12 -20 L12 0 Z" fill={fill} {...S} />}
    </g>
  );
};
const Thing = ({ x, on }: { x: number; on: boolean }) => <rect x={x - 10} y={78} width="20" height="20" rx="3" fill={on ? 'var(--sea)' : 'var(--surface)'} {...S} />;
const Bubble = ({ x }: { x: number }) => <path d={`M${x} 18 h22 a5 5 0 0 1 5 5 v8 a5 5 0 0 1 -5 5 h-14 l-6 6 v-6 h-2 a5 5 0 0 1 -5 -5 v-8 a5 5 0 0 1 5 -5 z`} fill="var(--surface)" {...S} strokeWidth={2} />;

/**
 * Pronouns: the speaker (with a speech bubble) is «я»; the one spoken to — «ты»; others — «он/она/оно».
 * The ones meant are coloured; acc — an arrow points at them («меня», «его»…).
 */
function pron(spec: string) {
  const [p, acc] = spec.split(':');
  const person = p[0];
  const plural = p[1] === 'p';
  const sex = p[2] === 'f' ? 'f' : 'm';
  const neuter = p[2] === 'n';
  const parts: ReactNode[] = [];
  parts.push(<Bubble key="b" x={14} />);
  // speaker
  parts.push(<Person key="me" x={22} y={98} sex="m" on={person === '1'} />);
  if (person === '1' && plural) parts.push(<Person key="me2" x={46} y={98} sex="f" s={0.92} on />);
  if (person === '2') {
    parts.push(<Person key="you" x={62} y={98} sex="f" on />);
    if (plural) parts.push(<Person key="you2" x={86} y={98} sex="m" s={0.92} on />);
  }
  if (person === '3') {
    parts.push(<Person key="you" x={50} y={98} sex="f" />);
    const xs = plural ? [84, 104] : [92];
    xs.forEach((x, i) => parts.push(neuter ? <Thing key={`t${i}`} x={x} on /> : <Person key={`t${i}`} x={x} y={98} s={0.78} sex={sex} on />));
  }
  if (acc) {
    const tx = person === '1' ? 22 : person === '2' ? (plural ? 74 : 62) : (plural ? 94 : 92);
    parts.push(<path key="arrow" d={`M${tx} 12 L${tx} 32 M${tx - 6} 26 L${tx} 32 L${tx + 6} 26`} fill="none" stroke="var(--pom)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />);
  }
  return svg(<>{floor}{parts}</>);
}

/** Five in a row from the start (the flag on the left); the one meant is coloured. */
function ord(n: number) {
  return svg(<>
    <path d="M6 40 L6 96 M6 42 L20 48 L6 54" fill="var(--olive)" {...S} />
    {[1, 2, 3, 4, 5].map((i) => (
      <rect key={i} x={i * 19 - 4} y={i === n ? 62 : 72} width="15" height={i === n ? 34 : 24} rx="3" fill={i === n ? 'var(--sea)' : 'var(--surface)'} {...S} />
    ))}
    <line x1="4" y1="98" x2="116" y2="98" stroke="var(--line)" strokeWidth="3" />
  </>);
}

function scheme(spec: string): ReactNode {
  const [kind, ...rest] = spec.split(':');
  const arg = rest.join(':');
  switch (kind) {
    case 'place': return place(arg);
    case 'obj': return object(arg);
    case 'scene': return sceneOf(rest[0], rest[1], rest[2]);
    case 'day': return day(arg);
    case 'time': return time(arg);
    case 'pron': return pron(arg);
    case 'ord': return ord(Number(arg));
    case 'color': return svg(<path d="M60 18 C88 18 104 36 100 60 C96 86 76 102 54 100 C30 98 16 80 20 56 C24 32 36 18 60 18 Z" fill={arg} {...S} />);
    case 'num': return <span className="scheme-num">{arg}</span>;
    case 'nat': {
      const [flag, sex] = rest;
      return <span className="scheme-combo">{svg(<Person x={60} y={108} s={1.6} sex={sex} on />)}<span className="scheme-flag">{flag}</span></span>;
    }
    case 'lang':
      return <span className="scheme-combo">{svg(<path d="M14 22 h92 a10 10 0 0 1 10 10 v40 a10 10 0 0 1 -10 10 h-58 l-16 16 v-16 h-18 a10 10 0 0 1 -10 -10 v-40 a10 10 0 0 1 10 -10 z" fill="var(--surface)" {...S} />)}<span className="scheme-flag in-bubble">{arg}</span></span>;
    default: return null;
  }
}
