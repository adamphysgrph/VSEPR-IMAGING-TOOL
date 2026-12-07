import { toPng } from 'html-to-image'
import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { MoleculeView } from './MoleculeView'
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

export default function App() {
  const [state, setState] = useState<MoleculeState>(DEFAULT_STATE)
  const [notice, setNotice] = useState<ExportNotice>(null)
  const [importError, setImportError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const stageId = useId().replace(/:/g, '')
  const exportId = `molecule-stage-${stageId}`
  const result = classify(state.bonds, state.lonePairs)
  const domains = state.bonds + state.lonePairs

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
    patch({
      ...partial,
      ...(presetTitles.has(state.title) ? { title: 'Student model' } : {}),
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

  const exportPng = async () => {
    const node = document.getElementById(exportId)
    if (!node) {
      setNotice({ kind: 'err', text: 'Could not find the molecule stage to export.' })
      return
    }
    try {
      const dataUrl = await toPng(node, {
        pixelRatio: 2,
        cacheBust: true,
        backgroundColor: '#0c2422',
      })
      const link = document.createElement('a')
      const slug = (state.title || 'molecule')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
      link.download = `${slug || 'molecule'}-${result.axe.toLowerCase()}.png`
      link.href = dataUrl
      link.click()
      setNotice({ kind: 'ok', text: 'PNG downloaded — ready for slides or worksheets.' })
    } catch {
      setNotice({ kind: 'err', text: 'PNG export failed. Try again in another browser.' })
    }
  }

  const exportJson = () => {
    const payload = {
      format: 'vsepr-rigids/v1',
      exportedAt: new Date().toISOString(),
      molecule: state,
      analysis: {
        axe: result.axe,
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
        centralLabel: String(raw.centralLabel ?? 'X').slice(0, 3),
        ligandLabel: String(raw.ligandLabel ?? 'Y').slice(0, 3),
        title: String(raw.title ?? 'Imported model').slice(0, 48),
      }
      if (next.bonds + next.lonePairs > MAX_DOMAINS) {
        next.lonePairs = Math.max(0, MAX_DOMAINS - next.bonds)
      }
      setState(next)
      setImportError(null)
      setNotice({ kind: 'ok', text: `Imported “${next.title}”.` })
    } catch {
      setImportError('That file is not a valid VSEPR JSON export.')
    }
  }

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
            <h1>{state.title}</h1>
            <p>
              Electron domains decide the shape. Add bonds and lone pairs, then
              export the diagram for your lesson.
            </p>
          </div>
          <MoleculeView state={state} exportId={exportId} />
          <div className="legend">
            <span>
              <i className="swatch bond" /> Bonding domain
            </span>
            <span>
              <i className="swatch lone" /> Lone pair
            </span>
            <span>
              Domains {domains}/{MAX_DOMAINS}
            </span>
          </div>
        </section>

        <aside className="side-stack">
          <section className="panel controls-panel">
            <h2>Build the central atom</h2>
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

            <div className="field-grid">
              <label>
                Title
                <input
                  value={state.title}
                  maxLength={48}
                  onChange={(e) => patch({ title: e.target.value })}
                />
              </label>
              <label>
                Central atom
                <input
                  value={state.centralLabel}
                  maxLength={3}
                  onChange={(e) =>
                    patch({ centralLabel: e.target.value.toUpperCase() })
                  }
                />
              </label>
              <label>
                Ligand
                <input
                  value={state.ligandLabel}
                  maxLength={3}
                  onChange={(e) =>
                    patch({ ligandLabel: e.target.value.toUpperCase() })
                  }
                />
              </label>
            </div>
          </section>

          <section className="panel analysis-panel">
            <h2>VSEPR readout</h2>
            <dl className="stats">
              <div>
                <dt>AXE</dt>
                <dd>{result.axe}</dd>
              </div>
              <div>
                <dt>Steric number</dt>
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
            <h2>Lesson presets</h2>
            <p className="panel-lead">Jump to common classroom examples.</p>
            <div className="preset-grid">
              {PRESETS.map((preset) => (
                <button
                  key={preset.name}
                  type="button"
                  className="preset-btn"
                  onClick={() => {
                    setState(preset.state)
                    setImportError(null)
                  }}
                  title={preset.tip}
                >
                  <strong>{preset.name}</strong>
                  <span>{preset.tip}</span>
                </button>
              ))}
            </div>
          </section>
        </aside>
      </main>

      <footer className="foot">
        Rigids keeps models exportable as PNG diagrams or JSON lesson files.
        Shapes follow standard intro-chemistry VSEPR (up to six domains).
      </footer>
    </div>
  )
}

function clampInt(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min
  return Math.min(max, Math.max(min, Math.round(n)))
}
