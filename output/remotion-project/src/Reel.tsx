import React from 'react';
import '@fontsource/cairo/arabic-500.css';
import '@fontsource/cairo/arabic-800.css';
import '@fontsource/cairo/latin-800.css';
import '@fontsource/cairo/latin-500.css';
import '@fontsource/el-messiri/latin-700.css';
import '@fontsource/playfair-display/latin-500-italic.css';
import '@fontsource/el-messiri/arabic-700.css';
import {
  AbsoluteFill, Audio, OffthreadVideo, Sequence, interpolate, spring,
  staticFile, useCurrentFrame, useVideoConfig, Easing,
} from 'remotion';

const C = {cream: '#F6EFE6', paper: '#FBF7F1', ink: '#2A1F1A', gold: '#B98B5E', red: '#C8463D', green: '#4E7D5B'};
const AR = "'Cairo', sans-serif";
const TITLE = "'El Messiri', 'Cairo', serif";
const s = (sec: number) => Math.round(sec * 30);

// VO section (full motion design, voice only)
const VO_IN = s(7.06), VO_OUT = s(15.8);

const pop = (f: number, fps: number, delay = 0) =>
  spring({frame: f - delay, fps, config: {damping: 13, stiffness: 160}});

/* ---------- Talking head with punch-in zooms ---------- */
const zooms: [number, number][] = [
  [0, 1.0], [s(4.06), 1.14], [s(15.8), 1.08], [s(18.98), 1.0], [s(22.5), 1.14], [s(27.08), 1.0],
];
const TalkingHead: React.FC = () => {
  const f = useCurrentFrame();
  let scale = 1;
  for (const [start, z] of zooms) if (f >= start) scale = z;
  // slow push inside each segment
  const segStart = [...zooms].reverse().find(([st]) => f >= st)![0];
  scale += (f - segStart) * 0.0006;
  return (
    <AbsoluteFill style={{transform: `scale(${scale})`, transformOrigin: '50% 30%'}}>
      <OffthreadVideo src={staticFile('src.mp4')} muted style={{width: '100%', height: '100%', objectFit: 'cover'}} />
    </AbsoluteFill>
  );
};

/* ---------- Caption block on top of talking head ---------- */
const Caption: React.FC<{small?: string; big: string; accent?: string; icon?: 'check' | 'cross' | 'none'; y?: number}> =
({small, big, accent = C.ink, icon = 'none', y = 520}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const a = pop(f, fps);
  const b = pop(f, fps, 5);
  return (
    <AbsoluteFill style={{direction: 'rtl', alignItems: 'center'}}>
      <div style={{position: 'absolute', bottom: 1920 - y, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14}}>
        {small && (
          <div style={{
            fontFamily: AR, fontWeight: 500, fontSize: 44, color: C.ink, background: C.paper,
            padding: '6px 28px', borderRadius: 999, opacity: a, transform: `translateY(${(1 - a) * 30}px)`,
            boxShadow: '0 8px 24px rgba(0,0,0,.18)',
          }}>{small}</div>
        )}
        <div style={{
          display: 'flex', alignItems: 'center', gap: 18,
          fontFamily: AR, fontWeight: 800, fontSize: 78, lineHeight: 1.25, color: '#fff', background: accent,
          padding: '10px 40px 18px', borderRadius: 26, transform: `scale(${0.6 + 0.4 * b})`, opacity: b,
          boxShadow: '0 14px 40px rgba(0,0,0,.28)', textAlign: 'center', maxWidth: 1010,
        }}>
          {icon === 'check' && <CheckIcon size={64} />}
          {icon === 'cross' && <CrossIcon size={64} />}
          <span style={{whiteSpace: 'pre-line'}}>{big}</span>
        </div>
      </div>
    </AbsoluteFill>
  );
};

const CheckIcon: React.FC<{size: number; color?: string}> = ({size, color = '#fff'}) => (
  <svg width={size} height={size} viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="none" stroke={color} strokeWidth="2.2" /><path d="M7 12.5l3.2 3.2L17 9" fill="none" stroke={color} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
);
const CrossIcon: React.FC<{size: number; color?: string}> = ({size, color = '#fff'}) => (
  <svg width={size} height={size} viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="none" stroke={color} strokeWidth="2.2" /><path d="M8 8l8 8M16 8l-8 8" stroke={color} strokeWidth="2.6" strokeLinecap="round" /></svg>
);

/* ---------- Hook: "3 ghaltat" counter ---------- */
const ThreeMistakes: React.FC = () => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const a = pop(f, fps);
  const dots = [0, 1, 2];
  return (
    <AbsoluteFill style={{alignItems: 'center', direction: 'rtl'}}>
      <div style={{position: 'absolute', bottom: 1920 - 590, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16}}>
        <div style={{display: 'flex', alignItems: 'center', gap: 22, background: C.red, color: '#fff', borderRadius: 30,
          padding: '6px 44px 16px', transform: `scale(${0.5 + 0.5 * a}) rotate(${(1 - a) * -6}deg)`, boxShadow: '0 14px 40px rgba(0,0,0,.3)'}}>
          <span style={{fontFamily: AR, fontWeight: 800, fontSize: 120, lineHeight: 1.1}}>3</span>
          <span style={{fontFamily: AR, fontWeight: 800, fontSize: 80}}>غلطات</span>
        </div>
        <div style={{display: 'flex', gap: 18}}>
          {dots.map((i) => {
            const d = pop(f, fps, 10 + i * 6);
            return <div key={i} style={{transform: `scale(${d})`}}><CrossIcon size={70} color={C.paper} /></div>;
          })}
        </div>
        <div style={{fontFamily: AR, fontWeight: 500, fontSize: 46, color: C.ink, background: C.paper, padding: '6px 28px',
          borderRadius: 999, opacity: pop(f, fps, 22)}}>ردّي بالك منهم كان إنتي حضّارة</div>
      </div>
    </AbsoluteFill>
  );
};

/* ---------- Illustrations ---------- */
const Dress: React.FC<{fill: string; stroke?: string; w?: number}> = ({fill, stroke = C.ink, w = 230}) => (
  <svg width={w} height={w * 1.6} viewBox="0 0 100 160">
    <path d="M38 8 Q50 16 62 8 L66 30 Q60 40 62 52 L90 150 Q50 160 10 150 L38 52 Q40 40 34 30 Z"
      fill={fill} stroke={stroke} strokeWidth="2.5" strokeLinejoin="round" />
    <path d="M38 52 Q50 58 62 52" fill="none" stroke={stroke} strokeWidth="2" />
  </svg>
);

const Stamp: React.FC<{text: string; delay: number}> = ({text, delay}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const p = spring({frame: f - delay, fps, config: {damping: 9, stiffness: 220}});
  if (f < delay) return null;
  return (
    <div style={{position: 'absolute', border: `10px solid ${C.red}`, color: C.red, borderRadius: 20,
      fontFamily: AR, fontWeight: 800, fontSize: 110, padding: '0 40px 14px', direction: 'rtl',
      transform: `rotate(-12deg) scale(${2.2 - 1.2 * p})`, opacity: Math.min(1, p * 1.5), background: 'rgba(251,247,241,.82)'}}>
      {text}
    </div>
  );
};

/* ---------- Mistake card (full-screen motion design) ---------- */
const MistakeCard: React.FC<{n: number; title: string; sub?: string; children: React.ReactNode; stamp: string; stampAt: number; titleDir?: 'rtl' | 'ltr'}> =
({n, title, sub, children, stamp, stampAt, titleDir = 'rtl'}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const a = pop(f, fps);
  const t = pop(f, fps, 4);
  return (
    <AbsoluteFill style={{alignItems: 'center', direction: 'rtl'}}>
      <div style={{position: 'absolute', top: 300, display: 'flex', alignItems: 'center', gap: 26, transform: `translateY(${(1 - a) * -40}px)`, opacity: a}}>
        <div style={{width: 130, height: 130, borderRadius: 999, background: C.red, color: '#fff', display: 'flex',
          alignItems: 'center', justifyContent: 'center', fontFamily: AR, fontWeight: 800, fontSize: 84}}>{n}</div>
        <div style={{fontFamily: AR, fontWeight: 800, fontSize: 40, color: C.gold, letterSpacing: 2}}>الغلطة</div>
      </div>
      <div style={{position: 'absolute', top: 460, width: 980, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 18}}>
        <div style={{direction: titleDir, textAlign: 'center', fontFamily: TITLE, fontWeight: 700, fontSize: 84, lineHeight: 1.35, color: C.ink,
          opacity: t, transform: `translateY(${(1 - t) * 40}px)`}}>{title}</div>
        {sub && <div style={{fontFamily: AR, fontWeight: 800, fontSize: 44, color: '#fff', background: C.gold, borderRadius: 999,
          padding: '2px 30px 10px', opacity: pop(f, fps, 10)}}>{sub}</div>}
      </div>
      <div style={{position: 'absolute', top: 860, width: 1080, height: 900, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
        <div style={{transform: 'scale(1.25)', display: 'flex', alignItems: 'center', justifyContent: 'center'}}>{children}</div>
        <Stamp text={stamp} delay={stampAt} />
      </div>
    </AbsoluteFill>
  );
};

const M1: React.FC = () => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const l = pop(f, fps, 6), r = pop(f, fps, 14), eq = pop(f, fps, 22);
  const label = {fontFamily: AR, fontWeight: 800, fontSize: 46, color: C.ink, marginTop: 10, textAlign: 'center' as const};
  return (
    <MistakeCard n={1} title="لبسة تشبه لبسة العروسة" stamp="لا" stampAt={44}>
      <div style={{display: 'flex', alignItems: 'center', gap: 50}}>
        <div style={{transform: `translateY(${(1 - r) * 200}px)`, opacity: r}}><Dress fill="#FFFFFF" /><div style={label}>إنتِ</div></div>
        <div style={{fontFamily: AR, fontWeight: 800, fontSize: 140, color: C.gold, transform: `scale(${eq})`}}>=</div>
        <div style={{transform: `translateY(${(1 - l) * 200}px)`, opacity: l}}><Dress fill="#FFFFFF" /><div style={label}>العروسة</div></div>
      </div>
    </MistakeCard>
  );
};

const Lipstick = () => (<svg width="150" height="230" viewBox="0 0 60 100"><rect x="15" y="50" width="30" height="46" rx="4" fill={C.ink} /><rect x="18" y="34" width="24" height="18" fill={C.gold} /><path d="M21 34 L21 14 Q30 2 39 10 L39 34 Z" fill={C.red} /></svg>);
const Earring = () => (<svg width="150" height="230" viewBox="0 0 60 100"><circle cx="30" cy="12" r="6" fill="none" stroke={C.gold} strokeWidth="4" /><line x1="30" y1="18" x2="30" y2="36" stroke={C.gold} strokeWidth="4" /><path d="M30 36 L48 70 L30 96 L12 70 Z" fill={C.gold} opacity=".9" /><path d="M30 46 L40 70 L30 86 L20 70 Z" fill="#fff" opacity=".6" /></svg>);
const Necklace = () => (<svg width="230" height="200" viewBox="0 0 100 90"><path d="M10 10 Q50 90 90 10" fill="none" stroke={C.gold} strokeWidth="4" />{[20, 32, 44, 56, 68, 80].map((x, i) => <circle key={i} cx={x} cy={10 + Math.sin((x - 10) / 80 * Math.PI) * 38} r="5" fill={C.gold} />)}<circle cx="50" cy="58" r="10" fill={C.red} stroke={C.gold} strokeWidth="3" /></svg>);
const Palette = () => (<svg width="200" height="150" viewBox="0 0 100 70"><rect x="4" y="4" width="92" height="62" rx="10" fill={C.ink} />{['#E7A9A0', '#C8463D', '#B98B5E', '#8E5A9B', '#E9C46A', '#5B7DB1'].map((c, i) => <circle key={i} cx={20 + (i % 3) * 30} cy={22 + Math.floor(i / 3) * 26} r="10" fill={c} />)}</svg>);

const M2: React.FC = () => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const items = [<Lipstick key="a" />, <Necklace key="b" />, <Earring key="c" />, <Palette key="d" />, <Earring key="e" />, <Necklace key="f" />];
  const pos = [[-300, -200], [0, -260], [300, -190], [-280, 160], [40, 120], [300, 190]];
  return (
    <MistakeCard n={2} title="makeup & accessoires over" titleDir="ltr" sub="كل شي بزايد" stamp="OVER" stampAt={70}>
      {items.map((it, i) => {
        const p = pop(f, fps, 8 + i * 7);
        const wob = Math.sin((f + i * 10) / 6) * 4;
        return (<div key={i} style={{position: 'absolute', transform: `translate(${pos[i][0]}px, ${pos[i][1]}px) scale(${p}) rotate(${wob + (i % 2 ? 8 : -8)}deg)`}}>{it}</div>);
      })}
    </MistakeCard>
  );
};

const Tshirt = () => (<svg width="300" height="280" viewBox="0 0 100 92"><path d="M30 6 Q50 18 70 6 L96 22 L86 40 L76 34 L76 88 L24 88 L24 34 L14 40 L4 22 Z" fill="#9DB4C8" stroke={C.ink} strokeWidth="2.5" strokeLinejoin="round" /><path d="M40 8 Q50 16 60 8" fill="none" stroke={C.ink} strokeWidth="2" /></svg>);
const Sneaker = () => (<svg width="320" height="190" viewBox="0 0 110 64"><path d="M6 40 L10 14 Q24 12 34 22 Q52 30 70 30 Q98 32 104 46 L104 54 L6 54 Z" fill="#fff" stroke={C.ink} strokeWidth="2.5" strokeLinejoin="round" /><rect x="6" y="50" width="98" height="8" rx="3" fill={C.ink} />{[0, 1, 2].map((i) => <line key={i} x1={30 + i * 8} y1={22 + i * 2} x2={36 + i * 8} y2={30} stroke={C.ink} strokeWidth="2" />)}</svg>);

const M3: React.FC = () => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const a = pop(f, fps, 6), b = pop(f, fps, 14);
  return (
    <MistakeCard n={3} title="لبسة casual أكثر من اللازم" sub="العرس موش خرجة عادية" stamp="لا" stampAt={36}>
      <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10}}>
        <div style={{transform: `scale(${a}) rotate(${(1 - a) * 20}deg)`}}><Tshirt /></div>
        <div style={{transform: `translateX(${(1 - b) * -400}px)`}}><Sneaker /></div>
      </div>
    </MistakeCard>
  );
};

/* ---------- VO panel with wipe in/out ---------- */
const VoicePanel: React.FC = () => {
  const f = useCurrentFrame();
  const dur = VO_OUT - VO_IN;
  const inP = interpolate(f, [0, 12], [0, 1], {extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic)});
  const outP = interpolate(f, [dur - 10, dur], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.in(Easing.cubic)});
  const radius = inP * 1500;
  const m2 = s(9.5) - VO_IN, m3 = s(13.76) - VO_IN;
  // progress dots
  const active = f < m2 ? 0 : f < m3 ? 1 : 2;
  return (
    <AbsoluteFill style={{clipPath: `circle(${radius}px at 50% 50%)`, transform: `translateY(${-outP * 1920}px)`}}>
      <AbsoluteFill style={{background: C.cream}}>
        <svg width="1080" height="1920" style={{position: 'absolute', opacity: .5}}>
          <defs><pattern id="g" width="60" height="60" patternUnits="userSpaceOnUse"><path d="M60 0 L0 0 0 60" fill="none" stroke="#E6D9C8" strokeWidth="1.5" /></pattern></defs>
          <rect width="1080" height="1920" fill="url(#g)" />
        </svg>
        <div style={{position: 'absolute', top: 150, width: '100%', display: 'flex', justifyContent: 'center', gap: 20, direction: 'rtl'}}>
          {[0, 1, 2].map((i) => (
            <div key={i} style={{width: i === active ? 90 : 26, height: 26, borderRadius: 99, background: i <= active ? C.red : '#D9C9B6', transition: 'none'}} />
          ))}
        </div>
        <Sequence from={0} durationInFrames={m2}><M1 /></Sequence>
        <Sequence from={m2} durationInFrames={m3 - m2}><M2 /></Sequence>
        <Sequence from={m3}><M3 /></Sequence>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/* ---------- End card ---------- */
const Outro: React.FC = () => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const a = pop(f, fps);
  const b = pop(f, fps, 10);
  return (
    <AbsoluteFill style={{alignItems: 'center'}}>
      <div style={{position: 'absolute', bottom: 1920 - 600, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14}}>
        <div style={{background: C.red, borderRadius: 999, padding: '4px 70px 18px', transform: `scale(${a})`,
          boxShadow: '0 14px 40px rgba(0,0,0,.25)', fontFamily: AR, fontWeight: 800, fontSize: 84, color: '#fff'}}>Follow</div>
        <div style={{fontFamily: "'Playfair Display', serif", fontStyle: 'italic', fontWeight: 500, fontSize: 64, color: C.ink,
          letterSpacing: 1, opacity: b, transform: `translateY(${(1 - b) * 20}px)`, textShadow: '0 2px 12px rgba(251,247,241,.9)'}}>Dress me by Rihem</div>
      </div>
    </AbsoluteFill>
  );
};

/* ---------- SFX ---------- */
const SFX: [number, string, number][] = [
  [6, 'pop', 0.35], [122, 'pop', 0.4], [132, 'tick', 0.3], [138, 'tick', 0.3], [144, 'tick', 0.3],
  [206, 'whoosh', 0.3], [218, 'pop', 0.3], [226, 'pop', 0.3], [256, 'stamp', 0.6],
  [283, 'swish', 0.3], [293, 'pop', 0.25], [300, 'pop', 0.25], [307, 'pop', 0.25], [314, 'pop', 0.25], [321, 'pop', 0.25], [328, 'pop', 0.25], [355, 'stamp', 0.6],
  [411, 'swish', 0.3], [419, 'pop', 0.3], [427, 'pop', 0.3], [449, 'stamp', 0.6],
  [462, 'whoosh', 0.3], [478, 'pop', 0.35], [569, 'pop', 0.35], [675, 'pop', 0.35], [812, 'ding', 0.25],
];
const SfxTrack: React.FC = () => (
  <>
    {SFX.map(([f, name, vol], i) => (
      <Sequence key={i} from={f} durationInFrames={36}>
        <Audio src={staticFile(`sfx/${name}.wav`)} volume={vol} />
      </Sequence>
    ))}
  </>
);

export const Reel: React.FC = () => (
  <AbsoluteFill style={{background: '#000'}}>
    <Audio src={staticFile('src.mp4')} />
    <SfxTrack />
    <TalkingHead />
    <Sequence from={s(0.2)} durationInFrames={s(4.06) - s(0.2)}>
      <Caption small="إذا لبست هكا في العرس..." big="الناس الكل باش تتفكّر الغلطة" y={505} />
    </Sequence>
    <Sequence from={s(4.06)} durationInFrames={VO_IN - s(4.06)}><ThreeMistakes /></Sequence>
    <Sequence from={VO_IN} durationInFrames={VO_OUT - VO_IN}><VoicePanel /></Sequence>
    <Sequence from={VO_OUT + 4} durationInFrames={s(18.98) - VO_OUT - 4}>
      <Caption small="هكّا تعطي انطباع" big="إنّك موش intéressée" accent={C.red} icon="cross" y={670} />
    </Sequence>
    <Sequence from={s(18.98)} durationInFrames={s(22.5) - s(18.98)}>
      <Caption small="الأناقة الحقيقية موش" big="إنّك تخطف الأضواء من العروسة" accent={C.ink} y={540} />
    </Sequence>
    <Sequence from={s(22.5)} durationInFrames={s(27.08) - s(22.5)}>
      <Caption small="الأناقة الحقيقية هي" big={"لبسة تناسب شخصيتك\nو morphologie متاعك"} accent={C.green} icon="check" y={540} />
    </Sequence>
    <Sequence from={s(27.08)}><Outro /></Sequence>
  </AbsoluteFill>
);
