import { useEffect, useState } from 'react';
import { REORG_MIN } from '../data/prestige';
import { Celebrate } from '../fx/Celebrate';
import { Scene } from '../scene/Scene';
import { DevBar } from './DevBar';
import { Doelen } from './Doelen';
import { Career, Generators } from './Generators';
import { Postvak } from './Postvak';
import { Header } from './Header';
import { Jubilea, Settings } from './Jubilea';
import { Loket } from './Loket';
import { Luma } from './Luma';
import { Ending, EventPopup, Formatie, Intro, MultiverseMemo, Notices, Ticker, OtherTab, ReorgMemo } from './Overlays';
import { Bezuinigingen, Kabinet, Reorganisatie } from './Prestige';
import { SkillTree } from './SkillTree';
import { SKILLS } from '../data/skilltree';
import { skillState } from '../engine/actions';
import { ArchiveProgress, Autonomie, Tools } from './Tools';
import { SHOP_KINDS, Upgrades, affordableCount } from './Upgrades';
import { useS } from './common';
import type { GameState } from '../engine/types';
import { type Rates } from '../engine/formulas';
import { INNOV_TAB_OPEN, bestChoice, bestGroup, bestTab } from './best';
import { Coach } from './Coach';
import { AmbiDock } from './AmbiDock';

interface TabDef {
  id: string;
  group: string;
  label: string;
  icon: string;
  visible: (s: GameState, r: Rates) => boolean;
  render: (go: (id: string) => void) => React.ReactNode;
}

const TABS: TabDef[] = [
  { id: 'medewerkers', group: 'werk', label: 'Medewerkers', icon: '👥', visible: () => true, render: (go) => <Generators go={go} /> },
  { id: 'innovaties', group: 'innovaties', label: 'Innovaties', icon: '💡', visible: INNOV_TAB_OPEN.innovaties, render: () => <Upgrades /> },
  { id: 'tools', group: 'innovaties', label: 'Informatievoorziening', icon: '🧰', visible: INNOV_TAB_OPEN.tools, render: () => <Tools /> },
  { id: 'autonomie', group: 'innovaties', label: 'Digitale Autonomie', icon: '🛡️', visible: INNOV_TAB_OPEN.autonomie, render: () => <Autonomie /> },
  { id: 'doorgroeien', group: 'loopbaan', label: 'Doorgroeien', icon: '📈', visible: () => true, render: () => <Career /> },
  { id: 'reorg', group: 'loopbaan', label: 'Reorganisatie', icon: '🔄', visible: (s) => s.reorgs > 0 || s.kabinetten > 0 || s.resRun.paraaf >= REORG_MIN / 30, render: () => <Reorganisatie /> },
  {
    id: 'functiehuis',
    group: 'loopbaan',
    label: 'Functiehuis',
    icon: '🏛️',
    visible: (s) => s.svTotal > 0 || s.sv > 0 || Object.keys(s.skills).length > 0 || s.reorgs > 0,
    render: () => <SkillTree />,
  },
  { id: 'bezuinigingen', group: 'loopbaan', label: 'Bezuinigingen', icon: '✂️', visible: (s) => s.reorgs >= 2 || Object.keys(s.challengeDone).length > 0, render: () => <Bezuinigingen /> },
  { id: 'kabinet', group: 'loopbaan', label: 'Kabinet', icon: '👑', visible: (s) => s.maxPhase >= 5 || s.kabinetten > 0, render: () => <Kabinet /> },
  { id: 'luma', group: 'luma', label: 'LAMA', icon: '🦙', visible: (_s, r) => r.mods.tabLuma, render: () => <Luma /> },
  { id: 'jubilea', group: 'jubilea', label: 'Jubilea', icon: '🏅', visible: (s) => Object.keys(s.achievements).length > 0, render: () => <Jubilea /> },
  { id: 'instellingen', group: 'instellingen', label: 'Instellingen', icon: '⚙️', visible: () => true, render: () => <Settings /> },
];

const GROUPS: { id: string; label: string; icon: string }[] = [
  { id: 'werk', label: 'Medewerkers', icon: '👥' },
  { id: 'innovaties', label: 'Innovaties', icon: '💡' },
  { id: 'loopbaan', label: 'Loopbaan', icon: '📈' },
  { id: 'luma', label: 'LAMA', icon: '🦙' },
  { id: 'jubilea', label: 'Jubilea', icon: '🏅' },
  { id: 'instellingen', label: '', icon: '⚙️' },
];

function useHashTab(): [string, (t: string) => void] {
  const [tab, setTab] = useState(() => location.hash.replace('#', '') || 'medewerkers');
  useEffect(() => {
    const on = () => setTab(location.hash.replace('#', '') || 'medewerkers');
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  // Alleen de hash wijzigen (geen pad): werkt onder elk subpad zonder server-rewrites.
  return [
    tab,
    (t) => {
      history.replaceState(null, '', `#${t}`);
      setTab(t);
    },
  ];
}

export function App() {
  const { s, rates } = useS();
  const [tab, setTab] = useHashTab();
  // Telefoon: één scherm tegelijk (loket, kantoor of werk), met een balk onderin.
  const [mview, setMview] = useState<'loket' | 'kantoor' | 'werk'>('loket');
  const visible = TABS.filter((t) => t.visible(s, rates));
  const current = visible.find((t) => t.id === tab) ?? visible[0];
  const newJub = Object.values(s.achievements).filter((t) => t > s.settings.jubileaSeenAt).length;
  const upgCount = affordableCount(s, rates.mods, [...SHOP_KINDS, 'tool', 'autonomie']);
  const siblings = visible.filter((t) => t.group === current.group);
  const [lastInGroup, setLastInGroup] = useState<Record<string, string>>({});
  useEffect(() => {
    if (lastInGroup[current.group] !== current.id) setLastInGroup({ ...lastInGroup, [current.group]: current.id });
  }, [current.id]);
  const [seen, setSeen] = useState<Set<string>>(() => new Set(visible.map((t) => t.id)));
  useEffect(() => {
    if (!seen.has(current.id)) setSeen(new Set([...seen, current.id]));
  }, [current.id]);

  // Hoogte van de (soms meerregelige) header en de vaste tekening doorgeven aan de CSS (sticky kolommen, scrollen naar iets).
  useEffect(() => {
    const el = document.querySelector('header.top');
    const st = document.querySelector('.stage');
    if (!el) return;
    const ro = new ResizeObserver(() => {
      document.documentElement.style.setProperty('--top-h', `${el.getBoundingClientRect().height}px`);
      if (st) document.documentElement.style.setProperty('--stage-h', `${st.getBoundingClientRect().height}px`);
    });
    ro.observe(el);
    if (st) ro.observe(st);
    return () => ro.disconnect();
  }, []);

  // Andere tab gekozen terwijl je ver naar beneden zat: terug naar het begin van de tab, net onder de vaste tekening.
  useEffect(() => {
    const st = document.querySelector('.stage');
    const tb = document.querySelector('.tab-body');
    if (!st || !tb || getComputedStyle(st).position !== 'sticky') return;
    const d = tb.getBoundingClientRect().top - st.getBoundingClientRect().bottom;
    // De pagina scrolt via <body> (zie CSS), anders via het document.
    const scroller = document.body.scrollHeight > document.body.clientHeight ? document.body : document.scrollingElement;
    if (d < -1) scroller?.scrollBy(0, d);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current.id]);

  useEffect(() => {
    document.body.className = `phase-${s.phase} ${s.settings.reducedMotion ? 'reduced' : ''} ${s.buffs.some((b) => b.all && b.all < 1) ? 'outage' : ''}`;
  });

  // Functies die je in het Functiehuis kunt aanstellen (na een reorganisatie)
  const skillsReady = SKILLS.filter((n) => skillState(s, n.id, rates.mods) === 'available' && s.sv >= n.cost).length;
  // Eén ⭐ in de navigatie: daar staat de beste keuze van dit moment (zelfde bron als de ⭐-kaart).
  const bestNow = bestChoice(s, rates);
  const bestG = bestGroup(bestNow);
  const bestT = bestTab(bestNow);

  const star = (title: string) => (
    <span key={`star-${bestG}`} className="badge count star" title={title}>
      ⭐
    </span>
  );
  const STAR_TITLE: Record<string, string> = {
    werk: 'De beste keuze van dit moment: iemand aannemen',
    innovaties: 'De beste keuze van dit moment is een innovatie',
    loopbaan: 'De beste keuze van dit moment: doorgroeien of reorganiseren',
  };
  const goWerk = (group: string) => {
    const leaves = visible.filter((t) => t.group === group);
    const remembered = leaves.find((t) => t.id === lastInGroup[group]) ?? leaves[0];
    if (remembered) setTab(remembered.id);
    setMview('werk');
    window.scrollTo(0, 0);
  };
  const mItems: { id: string; icon: string; label: string; on: boolean; badge?: React.ReactNode; click: () => void }[] = [
    {
      id: 'loket',
      icon: '🖋️',
      label: 'Loket',
      on: mview === 'loket',
      badge: s.inbox.items.length > 0 ? <span className="badge count">{s.inbox.items.length}</span> : null,
      click: () => setMview('loket'),
    },
    { id: 'kantoor', icon: '🏢', label: 'Kantoor', on: mview === 'kantoor', click: () => setMview('kantoor') },
    { id: 'werk', icon: '👥', label: 'Team', on: mview === 'werk' && current.group === 'werk', badge: bestG === 'werk' ? star(STAR_TITLE.werk) : null, click: () => goWerk('werk') },
    ...(visible.some((t) => t.group === 'innovaties')
      ? [
          {
            id: 'innovaties',
            icon: '💡',
            label: 'Innovaties',
            on: mview === 'werk' && current.group === 'innovaties',
            badge: bestG === 'innovaties' ? star(STAR_TITLE.innovaties) : upgCount > 0 ? <span className="badge count">{upgCount}</span> : null,
            click: () => goWerk('innovaties'),
          },
        ]
      : []),
    {
      id: 'loopbaan',
      icon: '📈',
      label: 'Loopbaan',
      on: mview === 'werk' && current.group === 'loopbaan',
      badge: bestG === 'loopbaan' ? star(STAR_TITLE.loopbaan) : skillsReady > 0 ? <span className="badge count">{skillsReady}</span> : null,
      click: () => goWerk('loopbaan'),
    },
    {
      id: 'meer',
      icon: '⋯',
      label: 'Meer',
      on: mview === 'werk' && ['luma', 'jubilea', 'instellingen'].includes(current.group),
      badge: newJub > 0 ? <span className="badge count jub">{newJub}</span> : null,
      click: () => goWerk(visible.some((t) => t.group === 'luma') ? 'luma' : visible.some((t) => t.group === 'jubilea') ? 'jubilea' : 'instellingen'),
    },
  ];

  return (
    <div className={`app mv-${mview} mg-${current.group}`}>
      <Header />
      <div className="main">
        <aside className="left">
          <Loket />
          <Postvak />
          <div className="doelen-slot left-slot">
            <Doelen />
          </div>
          <ArchiveProgress />
        </aside>
        <div className="right">
          <div className="doelen-slot right-slot">
            <Doelen />
          </div>
          <div className="stage">
            <Scene />
            <nav className="tabs" role="tablist">
              {GROUPS.map((g) => {
                const leaves = visible.filter((t) => t.group === g.id);
                if (!leaves.length) return null;
                const on = current.group === g.id;
                const remembered = leaves.find((t) => t.id === lastInGroup[g.id]) ?? leaves[0];
                return (
                  <button
                    key={g.id}
                    data-nav={g.id}
                    role="tab"
                    aria-selected={on}
                    title={g.label || 'Instellingen'}
                    className={`tab ${on ? 'on' : ''} ${g.label ? '' : 'icon-only'}`}
                    onClick={() => setTab(remembered.id)}
                  >
                    <span className="tab-icon">{g.icon}</span> {g.label}
                    {g.id === 'jubilea' && newJub > 0 ? (
                      <span className="badge count jub" title="Nieuwe jubilea">
                        {newJub}
                      </span>
                    ) : g.id === bestG ? (
                      star(STAR_TITLE[g.id])
                    ) : g.id === 'innovaties' && upgCount > 0 ? (
                      <span className="badge count" title="Innovaties die je nu kunt betalen">
                        {upgCount}
                      </span>
                    ) : g.id === 'loopbaan' && skillsReady > 0 ? (
                      <span className="badge count" title="Functies die je in het Functiehuis kunt aanstellen">
                        {skillsReady}
                      </span>
                    ) : (
                      leaves.some((t) => !seen.has(t.id)) && <span className="new-dot" title="Nieuw" />
                    )}
                  </button>
                );
              })}
            </nav>
            {siblings.length > 1 && (
              <nav className="subtabs">
                {siblings.map((t) => (
                  <button key={t.id} data-subtab={t.id} className={t.id === current.id ? 'on' : ''} onClick={() => setTab(t.id)}>
                    {t.icon} {t.label}
                    {t.id === bestT ? (
                      star(STAR_TITLE[bestG ?? 'werk'])
                    ) : t.id === 'functiehuis' && skillsReady > 0 ? (
                      <span className="badge count" title="Functies die je kunt aanstellen">
                        {skillsReady}
                      </span>
                    ) : (
                      !seen.has(t.id) && <span className="new-dot" title="Nieuw" />
                    )}
                  </button>
                ))}
              </nav>
            )}
          </div>
          <div className="tab-body" data-tab={current.id}>
            {current.render(setTab)}
          </div>
        </div>
        <EventPopup />
      </div>
      <nav className="mnav" aria-label="Navigatie">
        {mItems.map((it) => (
          <button key={it.id} data-nav={it.id} className={it.on ? 'on' : ''} onClick={it.click}>
            <span className="mnav-icon">{it.icon}</span>
            <span className="mnav-label">{it.label}</span>
            {it.badge}
          </button>
        ))}
      </nav>
      <Ticker />
      <Celebrate />
      <DevBar />
      <Notices />
      <Formatie />
      <Intro />
      <OtherTab />
      <Ending />
      <ReorgMemo />
      <MultiverseMemo />
      <Coach />
      <AmbiDock
        go={(t) => {
          setTab(t);
          setMview('werk');
        }}
      />
    </div>
  );
}
