# Eco Campus change log

## Repository migration

- Added the [technical overview](docs/overview/Eco-Campus-Technical-Overview.pdf), P01 drawing tools, bundled fonts and verification workflow.
- The workspace verifier checks the issued drawings against the geometry used by the npm package.

## Library 0.1.0 · Viewer 3.11.0 · 14 December 2026

- Split P03.11 into a reusable TypeScript library and a private Vite architectural viewer. The model revision remains P03.11.
- Preserved the EC-LOCAL geometry, five tree building levels, 70 destinations, L03 lift limit and P03.11 environmental calculations.
- Added public package imports, interaction helpers, host-driven updates, resource cleanup and independent consumer tests.
- Kept the two standalone HTML exports and added a local npm archive with SHA-256 checksums.
- Retained the original milestone checksums and registers for comparison. The simulation engine remains outside this workspace.
