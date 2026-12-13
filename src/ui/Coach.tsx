import { useEffect, useLayoutEffect, useRef } from 'react';
import { actions, useTabGuard } from '../store';
import { COACH_STEPS, coachAllowed, type CoachStep } from './coachSteps';
import { useS } from './common';

/** Eerste zichtbare element voor een doel ('nav:x', 'tab:x' of een CSS-selector). */
function findTarget(target: string): HTMLElement | null {
  const sel = target.startsWith('nav:')
    ? `[data-nav="${target.slice(4)}"]`
    : target.startsWith('tab:')
      ? `[data-subtab="${target.slice(4)}"]`
      : target;
  for (const el of document.querySelectorAll<HTMLElement>(sel)) {
    if (el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden') return el;
  }
  return null;
}

const BUBBLE_W = 290;

/** Uitlegballon die naar de volgende nieuwe spelmechaniek wijst. Eén tegelijk, elke stap maar één keer. */
export function Coach() {
  const { s, rates } = useS();
  const otherTab = useTabGuard((x) => x.other);
  const since = useRef<Record<string, number>>({});
  const scrolled = useRef<string | null>(null);
  const ring = useRef<HTMLDivElement>(null);
  const bubble = useRef<HTMLDivElement>(null);
  const stepRef = useRef<CoachStep | null>(null);

  const doneMap = s.settings.coachDone ?? {};
  const allowed = !otherTab && coachAllowed(s, rates);
  const now = Date.now();
  let step: CoachStep | null = null;
  for (const st of COACH_STEPS) {
    if (doneMap[st.id] || st.done(s) || !allowed || !st.when(s, rates)) {
      delete since.current[st.id];
      continue;
    }
    since.current[st.id] ??= now;
    if (!step && now - since.current[st.id] >= st.delay * 1000) step = st;
  }
  stepRef.current = step;

  // Plek bepalen ná het tekenen (dan klopt de lay-out), en opnieuw bij scrollen of draaien.
  const place = () => {
    const st = stepRef.current;
    const b = bubble.current;
    const rg = ring.current;
    if (!st || !b || !rg) return;
    let el: HTMLElement | null = null;
    let isNav = false;
    for (const t of st.targets) {
      el = findTarget(t);
      if (el) {
        isNav = t.startsWith('nav:') || t.startsWith('tab:');
        break;
      }
    }
    if (!el) {
      b.style.display = rg.style.display = 'none';
      return;
    }
    b.style.display = rg.style.display = '';
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    let r = el.getBoundingClientRect();
    // De knop zelf staat buiten beeld: één keer ernaartoe scrollen (de scroll-luisteraar zet de ballon daarna goed)
    if (!isNav && (r.bottom < 60 || r.top > vh - 80) && scrolled.current !== st.id) {
      scrolled.current = st.id;
      el.scrollIntoView({ block: 'center', behavior: 'auto' });
      r = el.getBoundingClientRect();
    }
    const w = Math.min(BUBBLE_W, vw - 16);
    const cx = r.left + r.width / 2;
    const left = Math.max(8, Math.min(vw - w - 8, cx - w / 2));
    const h = b.offsetHeight || 150;
    const above = r.top - h - 14 >= 8 || r.top > vh - r.bottom;
    Object.assign(rg.style, { left: `${r.left - 5}px`, top: `${r.top - 5}px`, width: `${r.width + 10}px`, height: `${r.height + 10}px` });
    Object.assign(b.style, { left: `${left}px`, width: `${w}px`, top: above ? `${Math.max(8, r.top - h - 14)}px` : `${r.bottom + 14}px` });
    b.dataset.side = above ? 'above' : 'below';
    b.style.setProperty('--arrow', `${Math.max(16, Math.min(w - 16, cx - left))}px`);
  };
  useLayoutEffect(place);
  useEffect(() => {
    let raf = 0;
    const on = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(place);
    };
    window.addEventListener('scroll', on, { passive: true, capture: true });
    window.addEventListener('resize', on);
    return () => {
      window.removeEventListener('scroll', on, { capture: true });
      window.removeEventListener('resize', on);
      cancelAnimationFrame(raf);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!step) return null;
  const id = step.id;
  const close = (off = false) => {
    actions.setting('coachDone', { ...doneMap, [id]: true });
    if (off) {
      actions.setting('coachOff', true);
      actions.notice('Uitleg staat uit. Terugzetten: ⚙️ Instellingen → Hulp.');
    }
  };
  return (
    <>
      <div ref={ring} className="coach-ring" aria-hidden />
      <div ref={bubble} key={id} className="coach-bubble" role="dialog" aria-label={step.title}>
        <b className="coach-title">💡 {step.title}</b>
        <p>{step.text}</p>
        <div className="coach-actions">
          <button className="btn small" onClick={() => close()}>
            Begrepen
          </button>
          <button className="link coach-off" onClick={() => close(true)}>
            Geen uitleg meer
          </button>
        </div>
      </div>
    </>
  );
}
