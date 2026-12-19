// Node entry point. The Vite plugin replaces this module with standalone validators.
import { compileChecks } from '../../scripts/page-checks'

export const checks = compileChecks()
