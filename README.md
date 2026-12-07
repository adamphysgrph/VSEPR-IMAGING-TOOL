# Rigids

Exportable VSEPR molecule studio for lesson learning. Students add and remove **bonds** and **lone pairs**, orbit the **3D** model, then export a PNG or JSON file for worksheets and slides.

## Features

- Drag-to-orbit 3D model with **Home view** reset and optional **spin on parent axis**
- **Builder** tab: generic nucleus, bonds, and textbook-style lone-pair lobes
- **Examples** tab: real molecules per geometry with CPK atom colors (H₂O, NH₃, CH₄, SF₆, …)
- Interactive bond and lone-pair counters (up to 6 electron domains)
- Live shape readout: electron geometry, molecular shape, ideal angles
- Shape presets from a standard VSEPR table
- **Export PNG** / **Export · Import JSON** for lessons

## Run locally

```bash
npm install
npm run dev
```

Open the URL printed by Vite (default `http://localhost:4731`).

```bash
npm run build
npm run preview
```

## Lesson tip

Start in **Examples** with a familiar molecule, then switch to **Builder** and change bonds or lone pairs so students predict the new shape.
