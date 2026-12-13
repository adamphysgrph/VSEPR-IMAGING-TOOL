/** Real-molecule examples grouped by VSEPR molecular geometry. */

export type AtomStyle = {
  element: string
  color: string
  radius: number
}

export type ExampleMolecule = {
  id: string
  name: string
  formula: string
  geometry: string
  bonds: number
  lonePairs: number
  central: AtomStyle
  ligand: AtomStyle
  blurb: string
}

/** CPK-ish classroom colors */
export const ELEMENT: Record<string, AtomStyle> = {
  H: { element: 'H', color: '#f0f0f0', radius: 0.24 },
  B: { element: 'B', color: '#ffb5b5', radius: 0.36 },
  C: { element: 'C', color: '#555555', radius: 0.38 },
  N: { element: 'N', color: '#3050f8', radius: 0.36 },
  O: { element: 'O', color: '#ff0d0d', radius: 0.35 },
  F: { element: 'F', color: '#90e050', radius: 0.32 },
  P: { element: 'P', color: '#ff8000', radius: 0.4 },
  S: { element: 'S', color: '#ffff30', radius: 0.4 },
  Cl: { element: 'Cl', color: '#1ff01f', radius: 0.38 },
  Br: { element: 'Br', color: '#a62929', radius: 0.4 },
  Xe: { element: 'Xe', color: '#429eb0', radius: 0.42 },
  Be: { element: 'Be', color: '#c2ff00', radius: 0.34 },
  Al: { element: 'Al', color: '#bfa6a6', radius: 0.4 },
  Si: { element: 'Si', color: '#f0c8a0', radius: 0.4 },
  I: { element: 'I', color: '#940094', radius: 0.42 },
}

export const EXAMPLES: ExampleMolecule[] = [
  {
    id: 'co2',
    name: 'Carbon dioxide',
    formula: 'CO₂',
    geometry: 'Linear',
    bonds: 2,
    lonePairs: 0,
    central: ELEMENT.C,
    ligand: ELEMENT.O,
    blurb: 'Two double bonds to oxygen — classic linear AX₂.',
  },
  {
    id: 'becl2',
    name: 'Beryllium chloride',
    formula: 'BeCl₂',
    geometry: 'Linear',
    bonds: 2,
    lonePairs: 0,
    central: ELEMENT.Be,
    ligand: ELEMENT.Cl,
    blurb: 'Two bonding domains, no lone pairs on Be.',
  },
  {
    id: 'bf3',
    name: 'Boron trifluoride',
    formula: 'BF₃',
    geometry: 'Trigonal planar',
    bonds: 3,
    lonePairs: 0,
    central: ELEMENT.B,
    ligand: ELEMENT.F,
    blurb: 'Three fluorines in a flat triangle around boron.',
  },
  {
    id: 'so3',
    name: 'Sulfur trioxide',
    formula: 'SO₃',
    geometry: 'Trigonal planar',
    bonds: 3,
    lonePairs: 0,
    central: ELEMENT.S,
    ligand: ELEMENT.O,
    blurb: 'Three bonding domains, planar electron geometry.',
  },
  {
    id: 'so2',
    name: 'Sulfur dioxide',
    formula: 'SO₂',
    geometry: 'Bent',
    bonds: 2,
    lonePairs: 1,
    central: ELEMENT.S,
    ligand: ELEMENT.O,
    blurb: 'Two bonds + one lone pair → bent (~120° family).',
  },
  {
    id: 'ch4',
    name: 'Methane',
    formula: 'CH₄',
    geometry: 'Tetrahedral',
    bonds: 4,
    lonePairs: 0,
    central: ELEMENT.C,
    ligand: ELEMENT.H,
    blurb: 'Four identical C–H bonds fill a tetrahedron.',
  },
  {
    id: 'ccl4',
    name: 'Carbon tetrachloride',
    formula: 'CCl₄',
    geometry: 'Tetrahedral',
    bonds: 4,
    lonePairs: 0,
    central: ELEMENT.C,
    ligand: ELEMENT.Cl,
    blurb: 'Same tetrahedral shape as methane with Cl ligands.',
  },
  {
    id: 'nh3',
    name: 'Ammonia',
    formula: 'NH₃',
    geometry: 'Trigonal pyramidal',
    bonds: 3,
    lonePairs: 1,
    central: ELEMENT.N,
    ligand: ELEMENT.H,
    blurb: 'One lone pair pushes the three hydrogens into a pyramid.',
  },
  {
    id: 'pcl3',
    name: 'Phosphorus trichloride',
    formula: 'PCl₃',
    geometry: 'Trigonal pyramidal',
    bonds: 3,
    lonePairs: 1,
    central: ELEMENT.P,
    ligand: ELEMENT.Cl,
    blurb: 'Same electron count pattern as ammonia.',
  },
  {
    id: 'h2o',
    name: 'Water',
    formula: 'H₂O',
    geometry: 'Bent',
    bonds: 2,
    lonePairs: 2,
    central: ELEMENT.O,
    ligand: ELEMENT.H,
    blurb: 'Two lone pairs give water its familiar V shape (~104.5°).',
  },
  {
    id: 'h2s',
    name: 'Hydrogen sulfide',
    formula: 'H₂S',
    geometry: 'Bent',
    bonds: 2,
    lonePairs: 2,
    central: ELEMENT.S,
    ligand: ELEMENT.H,
    blurb: 'Same domain count as water; still bent.',
  },
  {
    id: 'pcl5',
    name: 'Phosphorus pentachloride',
    formula: 'PCl₅',
    geometry: 'Trigonal bipyramidal',
    bonds: 5,
    lonePairs: 0,
    central: ELEMENT.P,
    ligand: ELEMENT.Cl,
    blurb: 'Five bonding domains — axial and equatorial sites.',
  },
  {
    id: 'sf4',
    name: 'Sulfur tetrafluoride',
    formula: 'SF₄',
    geometry: 'Seesaw',
    bonds: 4,
    lonePairs: 1,
    central: ELEMENT.S,
    ligand: ELEMENT.F,
    blurb: 'Equatorial lone pair tips the molecule into a seesaw (~87° / ~117°).',
  },
  {
    id: 'clf3',
    name: 'Chlorine trifluoride',
    formula: 'ClF₃',
    geometry: 'T-shaped',
    bonds: 3,
    lonePairs: 2,
    central: ELEMENT.Cl,
    ligand: ELEMENT.F,
    blurb: 'Two equatorial lone pairs leave a T of bonds, about 87–88° apart.',
  },
  {
    id: 'xef2',
    name: 'Xenon difluoride',
    formula: 'XeF₂',
    geometry: 'Linear',
    bonds: 2,
    lonePairs: 3,
    central: ELEMENT.Xe,
    ligand: ELEMENT.F,
    blurb: 'Three equatorial lone pairs leave only axial bonds.',
  },
  {
    id: 'sf6',
    name: 'Sulfur hexafluoride',
    formula: 'SF₆',
    geometry: 'Octahedral',
    bonds: 6,
    lonePairs: 0,
    central: ELEMENT.S,
    ligand: ELEMENT.F,
    blurb: 'Six identical bonds at the octahedron vertices.',
  },
  {
    id: 'brf5',
    name: 'Bromine pentafluoride',
    formula: 'BrF₅',
    geometry: 'Square pyramidal',
    bonds: 5,
    lonePairs: 1,
    central: ELEMENT.Br,
    ligand: ELEMENT.F,
    blurb: 'One lone pair leaves a square pyramid of fluorines, with angles about 84.8–89.5°.',
  },
  {
    id: 'xef4',
    name: 'Xenon tetrafluoride',
    formula: 'XeF₄',
    geometry: 'Square planar',
    bonds: 4,
    lonePairs: 2,
    central: ELEMENT.Xe,
    ligand: ELEMENT.F,
    blurb: 'Opposite lone pairs flatten four bonds into a square.',
  },
  {
    id: 'ici4',
    name: 'Iodine tetrachloride ion',
    formula: 'ICl₄⁻',
    geometry: 'Square planar',
    bonds: 4,
    lonePairs: 2,
    central: ELEMENT.I,
    ligand: ELEMENT.Cl,
    blurb: 'Same domain pattern as XeF₄.',
  },
]

export function examplesByGeometry(): {
  geometry: string
  molecules: ExampleMolecule[]
}[] {
  const order = [
    'Linear',
    'Trigonal planar',
    'Bent',
    'Tetrahedral',
    'Trigonal pyramidal',
    'Trigonal bipyramidal',
    'Seesaw',
    'T-shaped',
    'Octahedral',
    'Square pyramidal',
    'Square planar',
  ]
  return order
    .map((geometry) => ({
      geometry,
      molecules: EXAMPLES.filter((m) => m.geometry === geometry),
    }))
    .filter((g) => g.molecules.length > 0)
}
