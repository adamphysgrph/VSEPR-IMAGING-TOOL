# Rigids

Exportable VSEPR molecule studio for lesson learning. Students add and remove **bonds** and **lone pairs** on a central atom, see the AXE notation and molecular shape update live, then export a PNG diagram or JSON file for worksheets and slides.

## Features

- Interactive bond and lone-pair counters (up to 6 electron domains)
- Live VSEPR readout: AXE formula, electron geometry, molecular shape, ideal angles
- Classroom presets: CO₂, BF₃, CH₄, NH₃, H₂O, PCl₅, SF₆, XeF₄
- **Export PNG** for diagrams
- **Export / Import JSON** to save and reload lesson models

## Run locally

```bash
npm install
npm run dev
```

Open the URL printed by Vite (default `http://127.0.0.1:4731`).

```bash
npm run build
npm run preview
```

## Lesson tip

Start from a preset, then strip bonds or add lone pairs so students predict the new shape before the readout updates their mental model.
