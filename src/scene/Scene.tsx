import { useEffect, useRef, useState } from 'react';
import { on } from '../fx/bus';
import { useGame } from '../store';
import { DRAW, VIEWS, World } from './views';

/** "Het Kantoor": een levende tekening van wat je allemaal hebt opgebouwd. */
export function Scene() {
  const ref = useRef<HTMLCanvasElement>(null);
  const world = useRef(new World());
  const [pinned, setPinned] = useState<number | null>(null);
  const maxPhase = useGame((x) => x.s.maxPhase);
  const phase = useGame((x) => x.s.phase);
  // Automatisch meebewegen met de fase, maar pas naar de vergaderzaal als er ook echt vergaderd wordt.
  const meeting = useGame((x) => (x.s.gens.werkgroep ?? 0) > 0);
  const auto = Math.min(phase, VIEWS.length) - 1 === 1 && !meeting ? 0 : Math.min(phase, VIEWS.length) - 1;
  const view = pinned !== null && pinned < maxPhase ? pinned : auto;
  // Nieuwe weergave ontgrendeld? Laat het knopje opvallen tot je erop klikt (of hij automatisch getoond wordt).
  const newest = Math.min(maxPhase, VIEWS.length) - 1;
  const [seenNewest, setSeenNewest] = useState(true);
  const prevMax = useRef(maxPhase);
  useEffect(() => {
    if (maxPhase > prevMax.current) setSeenNewest(false);
    prevMax.current = maxPhase;
  }, [maxPhase]);
  useEffect(() => {
    if (view === newest) setSeenNewest(true);
  }, [view, newest]);
  const viewRef = useRef(view);
  viewRef.current = view;

  useEffect(() => {
    const w = world.current;
    const off = on((e) => {
      if (e.type === 'stamp') w.stampAt = w.t;
      if (e.type === 'hire') w.hire(e.gen, e.n);
      if (e.type === 'floor') w.floorAt = w.t;
    });
    let raf = 0;
    let last = performance.now();
    // Zuinig tekenen: maten via ResizeObserver (geen geforceerde layout per frame),
    // niet tekenen als de tekening buiten beeld is, en hooguit 30 beelden per seconde.
    let W = 0;
    let H = 0;
    let visible = true;
    const c0 = ref.current;
    const ro = new ResizeObserver(([e]) => {
      W = e.contentRect.width;
      H = e.contentRect.height;
    });
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    if (c0) {
      ro.observe(c0);
      io.observe(c0);
    }
    const FRAME = 1000 / 30 - 2;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (now - last < FRAME) return;
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const c = ref.current;
      const { s, rates } = useGame.getState();
      // Verborgen (bv. ander scherm op mobiel): niet tekenen, anders worden maten negatief.
      if (c && visible && !document.hidden && W > 40 && H > 40) {
        const dpr = window.devicePixelRatio || 1;
        if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) {
          c.width = Math.round(W * dpr);
          c.height = Math.round(H * dpr);
        }
        const g = c.getContext('2d')!;
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        const reduced = s.settings.reducedMotion;
        w.step(reduced ? 0 : dt);
        g.clearRect(0, 0, W, H);
        try {
          DRAW[viewRef.current]({ g, W, H, s, r: rates, w, dt: reduced ? 0 : dt });
        } catch {
          /* een tekenfout mag de animatie niet stilzetten */
        }
      }
    };
    raf = requestAnimationFrame(loop);
    return () => {
      off();
      ro.disconnect();
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, []);

  // bij een view-wissel de vliegende dingen opruimen
  useEffect(() => {
    world.current.flyers = [];
    world.current.bubbles = [];
  }, [view]);

  return (
    <div className="scene">
      <canvas ref={ref} className="scene-canvas" aria-label={`Illustratie: ${VIEWS[view].name}`} role="img" />
      {maxPhase > 1 && (
        <div className="scene-views" role="tablist" aria-label="Bekijk">
          {VIEWS.slice(0, Math.min(maxPhase, VIEWS.length)).map((v, i) => (
            <button
              key={v.id}
              role="tab"
              aria-selected={i === view}
              className={`${i === view ? 'on' : ''} ${i === newest && !seenNewest ? 'fresh' : ''}`}
              onClick={() => {
                setPinned(i === auto ? null : i);
                if (i === newest) setSeenNewest(true);
              }}
            >
              <span className="sv-icon">{v.icon}</span> {v.name}
              {i === newest && !seenNewest && <span className="sv-new">nieuw</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
