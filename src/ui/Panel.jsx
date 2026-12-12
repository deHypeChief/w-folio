import { useEffect, useRef } from 'react';
import { FUR_PRESETS, FLOWER_PRESETS, swatchOf } from '../creature/presets.js';
import { movesFor, STYLES } from '../creature/dance.js';

const DETAILS = [
  { v: 0.6, label: 'Lite' },
  { v: 1, label: 'Full' },
  { v: 1.6, label: 'Ultra' },
];

// Play page controls: one calm dock along the bottom.
//  top:    every move for the chosen style, in a single scrolling strip
//  bottom: look (fur / flowers + coats) · style · tempo / energy · quality · shake / burst
export default function Panel(p) {
  const list = p.mode === 'fur' ? FUR_PRESETS : FLOWER_PRESETS;
  const idx = p.mode === 'fur' ? p.furIdx : p.flowerIdx;
  const setIdx = p.mode === 'fur' ? p.setFurIdx : p.setFlowerIdx;

  // the strip glides along to keep the move he's doing (Auto) – or the one you picked – in the middle
  const strip = useRef();
  const focus = p.move === 'auto' ? p.activeMove : p.move;
  useEffect(() => {
    const el = strip.current;
    const chip = el?.querySelector('[data-id="' + focus + '"]');
    if (!chip) return;
    el.scrollTo({ left: chip.offsetLeft - (el.clientWidth - chip.offsetWidth) / 2, behavior: 'smooth' });
  }, [focus, p.style]);

  return (
    <>
      <p className="hint">Drag to orbit <i /> Click to poke <i /> <kbd>Space</kbd> shake <i /> <kbd>F</kbd> fur / flowers</p>

      <div className="panel">
        <div className="moves" role="toolbar" aria-label="Moves" ref={strip}>
          {movesFor(p.style).map((m) => (
            <button
              key={m.id}
              data-id={m.id}
              className={'chip' + (p.move === m.id ? ' on' : '') + (p.move === 'auto' && p.activeMove === m.id ? ' live' : '')}
              onClick={() => p.setMove(m.id)}
            >
              {m.label}
            </button>
          ))}
        </div>

        <div className="dock">
          <div className="grp">
            <span className="lbl">Look</span>
            <div className={'seg ' + p.mode}>
              <span className="thumb" />
              <button className={p.mode === 'fur' ? 'on' : ''} onClick={() => p.setMode('fur')}>Fur</button>
              <button className={p.mode === 'flower' ? 'on' : ''} onClick={() => p.setMode('flower')}>Flowers</button>
            </div>
            <div className="presets">
              {list.map((pr, i) => (
                <button key={pr.id} className={'preset' + (i === idx ? ' on' : '')} onClick={() => setIdx(i)} title={pr.name + ' · ' + (i + 1)} aria-label={pr.name}>
                  <span className="sw">
                    {swatchOf(pr).slice(0, 3).map((c, j) => <i key={j} style={{ background: c }} />)}
                  </span>
                </button>
              ))}
            </div>
            <span className="nm">{list[idx]?.name}</span>
          </div>

          <div className="grp">
            <span className="lbl">Style</span>
            <div className="styles">
              {STYLES.map((s) => (
                <button key={s.id} className={p.style === s.id ? 'on' : ''} onClick={() => p.setStyle(s.id)}>{s.label}</button>
              ))}
            </div>
          </div>

          <div className="grp sliders">
            <label className="slider">
              <span className="lbl">Tempo</span>
              <input type="range" min={70} max={160} disabled={!!p.liveBpm} value={p.liveBpm || p.bpm} onChange={(e) => p.setBpm(Number(e.target.value))} />
              <b title={p.liveBpm ? 'Following the music' : ''}>{p.liveBpm ? '♪' + p.liveBpm : p.bpm}</b>
            </label>
            <label className="slider">
              <span className="lbl">Energy</span>
              <input type="range" min={0} max={130} value={Math.round(p.energy * 100)} onChange={(e) => p.setEnergy(Number(e.target.value) / 100)} />
              <b>{Math.round(p.energy * 100)}%</b>
            </label>
          </div>

          <div className="grp end">
            <div className="detail" title="Render quality">
              {DETAILS.map((d) => (
                <button key={d.label} className={p.detail === d.v ? 'on' : ''} onClick={() => p.setDetail(d.v)}>{d.label}</button>
              ))}
            </div>
            <button className="action" onClick={p.onShake}>Shake</button>
            <button className="action primary" onClick={p.onBurst}>Burst</button>
          </div>
        </div>
      </div>
    </>
  );
}
