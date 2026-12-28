import { Check, Palette, RotateCcw, Settings as SettingsIcon, Trash2 } from 'lucide-react';
import { useUiStore } from '../store/uiStore';
import { useSimulationStore } from '../store/simulationStore';
import { useAppStore } from '../store/appStore';
import { readRaw, writeRaw } from '../utils/browser';
import { CHALLENGE_PROGRESS_KEY, LEARNING_PROGRESS_KEY } from '../learning/progress';
import { THEMES, useTheme } from '../theme/themes';

export function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const settings = useUiStore((s) => s.settings);
  const setSetting = useUiStore((s) => s.setSetting);
  const resetSettings = useUiStore((s) => s.resetSettings);
  const pushToast = useUiStore((s) => s.pushToast);
  const speedMs = useSimulationStore((s) => s.speedMs);
  const setSpeed = useSimulationStore((s) => s.setSpeed);

  const clearLearning = () => {
    writeRaw(LEARNING_PROGRESS_KEY, { completedTopics: [] });
    writeRaw(CHALLENGE_PROGRESS_KEY, {});
    pushToast('Learning and challenge progress cleared.', 'success');
  };

  return (
    <div className="page-scroll">
      <div className="page-wrap" style={{ maxWidth: 820 }}>
        <div className="page-header">
          <div>
            <div className="page-eyebrow"><SettingsIcon size={12} /> Preferences</div>
            <h1 className="section-title">Settings</h1>
            <p className="section-sub">These settings are stored in LocalStorage on this computer.</p>
          </div>
        </div>

        <div className="panel" style={{ marginBottom: 16 }}>
          <div className="panel-head"><h3 className="panel-title"><Palette size={14} /> Appearance</h3></div>
          <div className="panel-body">
            <div className="sd" style={{ marginBottom: 12 }}>Pick a colour theme. It applies immediately across every workspace and is remembered on this computer.</div>
            <div className="theme-grid">
              {THEMES.map((t) => {
                const selected = theme.id === t.id;
                return (
                  <button
                    key={t.id}
                    className={`theme-card ${selected ? 'active' : ''}`}
                    onClick={() => { setTheme(t.id); pushToast(`Theme changed to ${t.name}.`, 'success'); }}
                    aria-pressed={selected}
                  >
                    <span className="theme-swatch" aria-hidden="true">
                      <span style={{ background: t.swatch[0] }} />
                      <span style={{ background: t.swatch[1] }} />
                      <span style={{ background: t.swatch[2] }} />
                      <span style={{ background: t.swatch[3] }} />
                    </span>
                    <span className="theme-item-text">
                      <strong>{t.name}</strong>
                      <small>{t.tagline}</small>
                    </span>
                    {selected ? <Check size={15} className="theme-check" aria-hidden="true" /> : null}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="panel">
          <div className="panel-head"><h3 className="panel-title">Editor and simulation</h3></div>
          <div className="panel-body">
            <div className="settings-row">
              <div>
                <div className="st">Snap states to grid</div>
                <div className="sd">Round state positions to a 20 pixel grid when you drop a state.</div>
              </div>
              <input type="checkbox" checked={settings.gridSnap} onChange={(e) => setSetting('gridSnap', e.target.checked)} aria-label="Snap states to grid" />
            </div>
            <div className="settings-row">
              <div>
                <div className="st">Autosave projects</div>
                <div className="sd">Save changes to IndexedDB after a short pause. Ctrl+S always saves immediately.</div>
              </div>
              <input type="checkbox" checked={settings.autosave} onChange={(e) => setSetting('autosave', e.target.checked)} aria-label="Autosave projects" />
            </div>
            <div className="settings-row">
              <div>
                <div className="st">Show minimap</div>
                <div className="sd">Show the small overview map in the automata canvas.</div>
              </div>
              <input type="checkbox" checked={settings.showMiniMap} onChange={(e) => setSetting('showMiniMap', e.target.checked)} aria-label="Show minimap" />
            </div>
            <div className="settings-row">
              <div>
                <div className="st">Playback speed</div>
                <div className="sd">Delay between steps when a simulation plays automatically.</div>
              </div>
              <select className="field" style={{ width: 170 }} value={settings.speedMs} onChange={(e) => { const v = Number(e.target.value); setSetting('speedMs', v); setSpeed(v); }} aria-label="Playback speed">
                <option value={1400}>Slow (1400 ms)</option>
                <option value={850}>Normal (850 ms)</option>
                <option value={450}>Fast (450 ms)</option>
                <option value={180}>Very fast (180 ms)</option>
              </select>
            </div>
            {speedMs !== settings.speedMs ? <div className="tiny dim" style={{ paddingTop: 8 }}>The simulation console keeps its own speed control; changing it here sets the default for new runs.</div> : null}
          </div>
        </div>

        <div className="panel" style={{ marginTop: 16 }}>
          <div className="panel-head"><h3 className="panel-title">Data and storage</h3></div>
          <div className="panel-body">
            <div className="callout" style={{ marginBottom: 14 }}>
              Projects are stored in IndexedDB. Settings and progress are stored in LocalStorage. No account, server or network connection is needed. To back up a project, use Export → Native project JSON in the top bar.
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button className="btn" onClick={() => { resetSettings(); setSpeed(650); pushToast('Editor settings reset to defaults.', 'success'); }}><RotateCcw size={14} /> Reset settings</button>
              <button className="btn btn-danger" onClick={clearLearning}><Trash2 size={14} /> Clear learning and challenge progress</button>
            </div>
            <div className="tiny dim" style={{ marginTop: 10 }}>
              Project count in this browser: {useAppStore.getState().projects.length}. Learned topic states are kept per topic id and can be marked again at any time.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
