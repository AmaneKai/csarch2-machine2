export { default as Bit } from './Bit.svelte'
export { default as Legend } from './Legend.svelte'
export { default as Register } from './Register.svelte'
export { default as Slab } from './Slab.svelte'
export {
  assertBitIndex,
  assertBitString,
  bitCount,
  drawOrder,
  faceFill,
  type Field,
  fieldColors,
  fieldOf,
  fieldOutlines,
  formatHex,
  groupBitsByField,
  hexToBits,
  type Point,
  project,
  type RegisterGroup,
  registerGroups,
  registerViewBox,
  type RowSpan,
  type SideEdge,
  type SlotCoord,
  slabCorners,
  slabOutlineGrid,
  slabSideEdges,
  slotCoord,
  type ViewBox,
} from './iso'
export { type PlannedTransition, planTransition, type TransitionKind } from './plan'
export {
  type BlockState,
  createSceneEngine,
  hiddenBlock,
  landedBlock,
  restingBlock,
  type SceneEngine,
  type SceneEngineOptions,
  slotPosition,
} from './scene-engine.svelte'
