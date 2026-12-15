/// <reference types="@webgpu/types" preserve="true" />
export { campus as createCampus, entries, levelEntries, type Entry } from './campus.js'
export const modelRevision = 'P03.11' as const
export type Campus = ReturnType<typeof import('./campus.js').campus>
