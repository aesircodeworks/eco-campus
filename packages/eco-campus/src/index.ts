/// <reference types="@webgpu/types" preserve="true" />
export { campus as createCampus, entries, levelEntries, type Entry } from './campus.js'
export { modelRevision, type CampusState } from './state/index.js'
export type Campus = ReturnType<typeof import('./campus.js').campus>
