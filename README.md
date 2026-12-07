# Rigids

Exportable VSEPR molecule studio for lesson learning. Students add and remove **bonds** and **lone pairs** on a generic nucleus, drag the **3D** model to inspect every angle, then export a PNG or JSON file for worksheets and slides.

## Features

- Drag-to-rotate 3D model (generic nucleus, bonds, and lone-pair lobes — no element labels)
- Interactive bond and lone-pair counters (up to 6 electron domains)
- Live shape readout: electron geometry, molecular shape, ideal angles
- Shape presets from a standard VSEPR table (linear through square planar)
- **Export PNG** of the current 3D view
- **Export / Import JSON** to save and reload lesson models

## Run locally

```bash
npm install
npm run dev
```

Open the URL printed by Vite (default `http://127.0.0.1:4731` or `http://localhost:4731`).

```bash
npm run build
npm run preview
```

## Lesson tip

Start from a shape preset, then strip bonds or add lone pairs so students predict the new geometry before checking the readout.
