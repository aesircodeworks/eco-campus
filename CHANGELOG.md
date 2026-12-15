# Eco Campus change log

## 0.7.0 · Walkable mesh, traversal links and occupancy metadata

Export an on-demand walkable polygon mesh, connected regions, door, stair and elevator links, destination and occupancy metadata for external agent systems.

## 0.6.0 · Selective loading, culling and performance budgets

Add optional scenery loading, distance and floor visibility controls, shared instanced distant massing and a repeatable scene-cost benchmark.

## 0.5.0 · Versioned snapshots and deterministic environment state

Save and resume door and elevator motion, environmental controls and fixed-step climate studies through a validated JSON snapshot.

## 0.4.0 · Interaction discovery, commands and events

Discover nearby interactions and operate doors, the elevator and environmental controls through a typed command and event API.

## 0.3.0 · Portable collision shapes and character clearance

Add engine-neutral collision data, moving panel and elevator shapes, and configurable clearance queries without linking a physics engine.

## 0.2.0 · Spatial queries, world metadata and named spawns

Expose semantic entities, floor and room lookup, named arrivals and movement queries in EC-LOCAL metres.

## npm 0.1.0 · Published

- Configured public npm access and included the MIT license for the library and bundled campus geometry.
- Prepared the ESM library and TypeScript declarations for the twelve documented package entry points. The architectural model remains P03.11.
- Added repository metadata, a file list check and a local release command that stages the tested archive with its SHA-256 checksum.
- Kept the architectural viewer, examples, drawing tools and simulation host outside the npm archive.

## Repository migration

- Added the [technical overview](docs/overview/Eco-Campus-Technical-Overview.pdf), P01 drawing tools, bundled fonts and verification workflow.
- The workspace verifier checks the issued drawings against the geometry used by the npm package.

## Library 0.1.0 · Viewer 3.11.0 · 14 December 2026

- Split P03.11 into a reusable TypeScript library and a private Vite architectural viewer. The model revision remains P03.11.
- Preserved the EC-LOCAL geometry, five tree building levels, 70 destinations, L03 lift limit and P03.11 environmental calculations.
- Added public package imports, interaction helpers, host-driven updates, resource cleanup and independent consumer tests.
- Kept the two standalone HTML exports and added a local npm archive with SHA-256 checksums.
- Retained the original milestone checksums and registers for comparison. The simulation engine remains outside this workspace.
