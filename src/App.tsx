import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { examplesByGeometry, type ExampleMolecule } from './examples'
import { MoleculeView, type MoleculeViewHandle } from './MoleculeView'
import {
  canAddBond,
  canAddLonePair,
  classify,
  DEFAULT_STATE,
  MAX_BONDS,
  MAX_DOMAINS,
  MAX_LONE_PAIRS,
  PRESETS,
  type MoleculeState,
} from './vsepr'

type ExportNotice = { kind: 'ok' | 'err'; text: string } | null
type Tab = 'builder' | 'examples'

export default function App() {
  const [tab, setTab] = useState<Tab>('builder')
  const [state, setState] = useState<MoleculeState>(DEFAULT_STATE)
  const [example, setExample] = useState<ExampleMolecule | null>(null)
  const [autoSpin, setAutoSpin] = useState(false)
  const [notice, setNotice] = useState<ExportNotice>(null)
  const [importError, setImportError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const moleculeRef = useRef<MoleculeViewHandle>(null)
  const stageId = useId().replace(/:/g, '')
  const exportId = `molecule-stage-${stageId}`
  const result = classify(state.bonds, state.lonePairs)
  const domains = state.bonds + state.lonePairs
  const grouped = useMemo(() => examplesByGeometry(), [])

  useEffect(() => {
    if (!notice) return
    const t = window.setTimeout(() => setNotice(null), 3200)
    return () => window.clearTimeout(t)
  }, [notice])

  const patch = useCallback((partial: Partial<MoleculeState>) => {
    setState((prev) => ({ ...prev, ...partial }))
    setImportError(null)
  }, [])

  const adjustDomains = (partial: Partial<MoleculeState>) => {
    const presetTitles = new Set(PRESETS.map((p) => p.state.title))
    setExample(null)
    patch({
      ...partial,
      ...(presetTitles.has(state.title) || example
        ? { title: 'Student model' }
        : {}),
    })
  }

  const addBond = () => {
    if (!canAddBond(state)) return
    adjustDomains({ bonds: state.bonds + 1 })
  }

  const removeBond = () => {
    if (state.bonds <= 0) return
    adjustDomains({ bonds: state.bonds - 1 })
  }

  const addLone = () => {
    if (!canAddLonePair(state)) return
    adjustDomains({ lonePairs: state.lonePairs + 1 })
  }

  const removeLone = () => {
    if (state.lonePairs <= 0) return
    adjustDomains({ lonePairs: state.lonePairs - 1 })
  }

  const selectExample = (mol: ExampleMolecule) => {
    setExample(mol)
    setState({
      bonds: mol.bonds,
      lonePairs: mol.lonePairs,
      title: mol.name,
    })
    setImportError(null)
    moleculeRef.current?.resetHome()
  }

  const exportPng = () => {
    const dataUrl = moleculeRef.current?.exportPng()
    if (!dataUrl) {
      setNotice({
        kind: 'err',
        text: 'PNG export failed. Rotate the model once, then try again.',
      })
      return
    }
    const link = document.createElement('a')
    const shape = result.molecularGeometry
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
    const titleSlug = (state.title || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
    const base =
      titleSlug && titleSlug !== shape
        ? `${titleSlug}-${shape || 'shape'}`
        : shape || titleSlug || 'molecule'
    link.download = `${base}.png`
    link.href = dataUrl
    link.click()
    setNotice({ kind: 'ok', text: 'PNG downloaded — ready for slides or worksheets.' })
  }

  const exportJson = () => {
    const payload = {
      format: 'vsepr-rigids/v3',
      exportedAt: new Date().toISOString(),
      molecule: state,
      exampleId: example?.id ?? null,
      analysis: {
        stericNumber: result.stericNumber,
        electronGeometry: result.electronGeometry,
        molecularGeometry: result.molecularGeometry,
        bondAngle: result.bondAngle,
      },
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    const slug = (state.title || 'molecule')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
    link.download = `${slug || 'molecule'}-vsepr.json`
    link.href = url
    link.click()
    URL.revokeObjectURL(url)
    setNotice({ kind: 'ok', text: 'JSON exported — reload it later with Import.' })
  }

  const onImportFile = async (file: File | undefined) => {
    if (!file) return
    try {
      const text = await file.text()
      const data = JSON.parse(text) as {
        molecule?: Partial<MoleculeState>
      } & Partial<MoleculeState>
      const raw: Partial<MoleculeState> = data.molecule ?? data
      const next: MoleculeState = {
        bonds: clampInt(Number(raw.bonds), 0, MAX_BONDS),
        lonePairs: clampInt(Number(raw.lonePairs), 0, MAX_LONE_PAIRS),
        title: String(raw.title ?? 'Imported model').slice(0, 48),
      }
      if (next.bonds + next.lonePairs > MAX_DOMAINS) {
        next.lonePairs = Math.max(0, MAX_DOMAINS - next.bonds)
      }
      setExample(null)
      setState(next)
      setTab('builder')
      setImportError(null)
      setNotice({ kind: 'ok', text: `Imported “${next.title}”.` })
    } catch {
      setImportError('That file is not a valid VSEPR JSON export.')
    }
  }

  const appearance = example
    ? {
        central: example.central,
        ligand: example.ligand,
      }
    : undefined

  return (
    <div className="app-shell">
      <div className="bg-wash" aria-hidden />
      <div className="bg-grid" aria-hidden />

      <header className="top-bar">
        <div className="brand-block">
          <p className="brand">Rigids</p>
          <p className="brand-sub">VSEPR molecule studio for lessons</p>
        </div>
        <div className="export-actions">
          <button type="button" className="btn btn-ghost" onClick={exportJson}>
            Export JSON
          </button>
          <button type="button" className="btn btn-primary" onClick={exportPng}>
            Export PNG
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => fileRef.current?.click()}
          >
            Import
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="sr-only"
            onChange={(e) => {
              void onImportFile(e.target.files?.[0])
              e.target.value = ''
            }}
          />
        </div>
      </header>

      <div className="tab-bar" role="tablist" aria-label="Studio mode">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'builder'}
          className={`tab-btn ${tab === 'builder' ? 'active' : ''}`}
          onClick={() => setTab('builder')}
        >
          Builder
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'examples'}
          className={`tab-btn ${tab === 'examples' ? 'active' : ''}`}
          onClick={() => setTab('examples')}
        >
          Examples
        </button>
      </div>

      {(notice || importError) && (
        <div
          className={`toast ${notice?.kind === 'err' || importError ? 'toast-err' : 'toast-ok'}`}
          role="status"
        >
          {importError ?? notice?.text}
        </div>
      )}

      <main className="layout">
        <section className="panel stage-panel">
          <div className="panel-heading">
            <h1>
              {example ? (
                <>
                  {example.name}{' '}
                  <span className="formula-chip">{example.formula}</span>
                </>
              ) : (
                state.title
              )}
            </h1>
            <p>
              {example
                ? example.blurb
                : 'Generic nucleus with bonds and lone pairs. Orbit in 3D, then export for your lesson.'}
            </p>
          </div>

          <div className="stage-toolbar">
            <button
              type="button"
              className="btn btn-ghost stage-tool"
              onClick={() => moleculeRef.current?.resetHome()}
              title="Reset to the standard illustration view"
            >
              Home view
            </button>
            <label className="spin-toggle">
              <input
                type="checkbox"
                checked={autoSpin}
                onChange={(e) => setAutoSpin(e.target.checked)}
              />
              <span>Spin on symmetry axis</span>
            </label>
          </div>

          <MoleculeView
            ref={moleculeRef}
            state={state}
            exportId={exportId}
            appearance={appearance}
            autoSpin={autoSpin}
          />

          <div className="legend">
            {example ? (
              <>
                <span>
                  <i
                    className="swatch"
                    style={{ background: example.central.color }}
                  />{' '}
                  {example.central.element} (central)
                </span>
                <span>
                  <i
                    className="swatch"
                    style={{ background: example.ligand.color }}
                  />{' '}
                  {example.ligand.element} (ligand)
                </span>
              </>
            ) : (
              <>
                <span>
                  <i className="swatch nucleus" /> Nucleus
                </span>
                <span>
                  <i className="swatch bond" /> Bond
                </span>
              </>
            )}
            <span>
              <i className="swatch lone" /> Lone pair
            </span>
            <span>
              Domains {domains}/{MAX_DOMAINS}
            </span>
          </div>
        </section>

        <aside className="side-stack">
          {tab === 'builder' ? (
            <>
              <section className="panel controls-panel">
                <h2>Build the model</h2>
                <p className="panel-lead">
                  Each bond and each lone pair counts as one electron domain.
                </p>

                <div className="counter-row">
                  <div className="counter">
                    <div className="counter-meta">
                      <span className="counter-label">Bonds</span>
                      <span className="counter-value">{state.bonds}</span>
                    </div>
                    <div className="counter-btns">
                      <button
                        type="button"
                        className="btn icon"
                        onClick={removeBond}
                        disabled={state.bonds <= 0}
                        aria-label="Remove bond"
                      >
                        −
                      </button>
                      <button
                        type="button"
                        className="btn icon"
                        onClick={addBond}
                        disabled={!canAddBond(state)}
                        aria-label="Add bond"
                      >
                        +
                      </button>
                    </div>
                  </div>

                  <div className="counter">
                    <div className="counter-meta">
                      <span className="counter-label">Lone pairs</span>
                      <span className="counter-value">{state.lonePairs}</span>
                    </div>
                    <div className="counter-btns">
                      <button
                        type="button"
                        className="btn icon"
                        onClick={removeLone}
                        disabled={state.lonePairs <= 0}
                        aria-label="Remove lone pair"
                      >
                        −
                      </button>
                      <button
                        type="button"
                        className="btn icon"
                        onClick={addLone}
                        disabled={!canAddLonePair(state)}
                        aria-label="Add lone pair"
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>

                <div className="field-grid single">
                  <label>
                    Title
                    <input
                      value={state.title}
                      maxLength={48}
                      onChange={(e) => {
                        setExample(null)
                        patch({ title: e.target.value })
                      }}
                    />
                  </label>
                </div>
              </section>

              <section className="panel analysis-panel">
                <h2>Shape readout</h2>
                <dl className="stats">
                  <div>
                    <dt>Electron domains</dt>
                    <dd>{result.stericNumber}</dd>
                  </div>
                  <div>
                    <dt>Electron geometry</dt>
                    <dd>{result.electronGeometry}</dd>
                  </div>
                  <div>
                    <dt>Molecular shape</dt>
                    <dd>{result.molecularGeometry}</dd>
                  </div>
                  <div>
                    <dt>Ideal angles</dt>
                    <dd>{result.bondAngle}</dd>
                  </div>
                </dl>
                <p className="analysis-note">{result.description}</p>
              </section>

              <section className="panel presets-panel">
                <h2>Shape presets</h2>
                <p className="panel-lead">
                  Jump to common VSEPR table geometries (generic atoms).
                </p>
                <div className="preset-grid">
                  {PRESETS.map((preset) => (
                    <button
                      key={preset.state.title}
                      type="button"
                      className="preset-btn"
                      onClick={() => {
                        setExample(null)
                        setState(preset.state)
                        setImportError(null)
                        moleculeRef.current?.resetHome()
                      }}
                      title={preset.tip}
                    >
                      <strong>{preset.name}</strong>
                      <span>{preset.tip}</span>
                    </button>
                  ))}
                </div>
              </section>
            </>
          ) : (
            <section className="panel examples-panel">
              <h2>Molecule examples</h2>
              <p className="panel-lead">
                Pick a real molecule for each geometry. Atom colors follow
                classroom CPK conventions.
              </p>
              <div className="examples-scroll">
                {grouped.map((group) => (
                  <div key={group.geometry} className="example-group">
                    <h3>{group.geometry}</h3>
                    <div className="example-grid">
                      {group.molecules.map((mol) => {
                        const active = example?.id === mol.id
                        return (
                          <button
                            key={mol.id}
                            type="button"
                            className={`example-btn ${active ? 'active' : ''}`}
                            onClick={() => selectExample(mol)}
                          >
                            <span className="example-swatches" aria-hidden>
                              <i style={{ background: mol.central.color }} />
                              <i style={{ background: mol.ligand.color }} />
                            </span>
                            <strong>{mol.formula}</strong>
                            <span>{mol.name}</span>
                            <span className="example-meta">
                              {mol.bonds} bonds
                              {mol.lonePairs > 0
                                ? ` · ${mol.lonePairs} LP`
                                : ''}
                            </span>
                          </button>
                        )
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </aside>
      </main>

      <footer className="foot">
        Home view stands the highest-order symmetry axis upright. Spin rotates
        the molecule about that axis. Drag tumbles freely with no polar clip.
        Examples color atoms by element; Builder stays generic.
      </footer>
    </div>
  )
}

function clampInt(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min
  return Math.min(max, Math.max(min, Math.round(n)))
}
