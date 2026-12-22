# Spatial hierarchy and identity

**Frozen on 17 December 2026.** The identity rules and Facility allocation followed on 18 December. Changes to this baseline need Marco’s explicit approval. Record a proposed change separately with its impact on existing addresses, lookups and validation.

Use one term per concept. For each new term record its definition, an example and the distinction from the closest existing term. Never skip a Rank. Name a Subspace for its intended purpose. Avoid generic suffixes such as “area” and “corner”. Reserve Section for its drawing meaning. It cannot name, classify or define an Entity.

## Approved spatial dictionary

A proper name identifies an individual. Tree Building is the Name of B01. Its type is Building, a kind of Facility.

| Rank | Term     | Meaning                                                                                           | Example                                         |
| ---- | -------- | ------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| 1    | Site     | The complete, geographically bounded extent of a development.                                     | Eco Campus                                      |
| 2    | Zone     | A geographically bounded subdivision of a Site.                                                   | Central Campus (C)                              |
| 3    | Facility | A distinct built or landscape development within a Zone.                                          | Tree Building (B01)                             |
| 4    | Level    | A vertical subdivision of a Facility associated with a defined elevation or ground surface.       | Roof Level (RF)                                 |
| 5    | Space    | A bounded physical extent within a Facility, assigned to a Level and defined by its intended use. | Roof Garden                                     |
| 6    | Subspace | A bounded subdivision of one Space with a specific intended purpose.                              | Botanical Display 1 within the Botanical Garden |

Parent rule. Each record below Site has exactly one parent at the immediately preceding rank. A reference may end at the entity being identified. The address of a Level ends at Level. The address of a Subspace always includes all six ranks. A Space without a subdivision needs no invented Subspace.

### Approved parentage and cardinalities

Contains identifies immediate children. Belongs to identifies the immediate parent. These are reciprocal descriptions of one relationship.

| Parent   | Child    | Minimum children | Maximum children |
| -------- | -------- | ---------------- | ---------------- |
| Site     | Zone     | 1                | Unlimited        |
| Zone     | Facility | 1                | Unlimited        |
| Facility | Level    | 1                | Unlimited        |
| Level    | Space    | 1                | Unlimited        |
| Space    | Subspace | 0                | Unlimited        |

Every Site is a root. A Subspace has no children. No entity can belong to itself or a descendant. Indoor and outdoor environments follow the same hierarchy. Entity types introduce no additional ranks.

Every entity has one unique, persistent identifier and one spatial address. Spans describes the Levels a Space physically extends through. A multilevel Space belongs to its base Level. Its physical extent creates no additional parent.

### Approved hierarchical terminology

| Term            | Meaning                                                                |
| --------------- | ---------------------------------------------------------------------- |
| Entity          | An individually identifiable member of the spatial hierarchy.          |
| Rank            | A fixed position within the hierarchy.                                 |
| Parent          | The entity immediately above another entity.                           |
| Child           | An entity immediately below another entity.                            |
| Ancestor        | Any entity reached by following successive parent relationships.       |
| Descendant      | Any entity reached by following successive child relationships.        |
| Sibling         | An entity sharing the same immediate parent.                           |
| Root            | The entity at the highest rank, the Site.                              |
| Leaf            | An entity containing no children.                                      |
| Identifier      | A unique, persistent reference to an entity.                           |
| Name            | The human-readable designation of an entity.                           |
| Spatial Address | The ordered sequence of entities from the Site to a particular entity. |

## Terms that have distinct meanings

The spatial terms from Building through Coordinates are approved and frozen. System, Asset, Route and Study belong to the wider dictionary.

| Term         | Meaning                                                                                                                                                                           |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Building     | A kind of Facility that provides enclosed or sheltered accommodation. Building names such as Tree Building retain their proper spelling.                                          |
| Floor        | The physical surface underfoot. Use Level for the vertical reference and elevation for a measured height.                                                                         |
| Room         | An enclosed kind of Space.                                                                                                                                                        |
| Area         | A measurement of surface extent, expressed in square metres or hectares.                                                                                                          |
| Ground Level | A Level associated with the surrounding ground surface.                                                                                                                           |
| Roof Level   | A Level associated with the roof of a Facility.                                                                                                                                   |
| Elevation    | A vertical position measured relative to a reference datum.                                                                                                                       |
| Boundary     | The limit defining the extent of a spatial entity.                                                                                                                                |
| Footprint    | The horizontal projection of a spatial entity.                                                                                                                                    |
| Volume       | A measurement of three-dimensional extent.                                                                                                                                        |
| Coordinates  | Numerical values defining a position within a coordinate system.                                                                                                                  |
| System       | A set of parts that work together to perform a function, such as irrigation.                                                                                                      |
| Asset        | A physical thing represented in the 3D campus, such as the central tree, a chair or a pump. This term applies across the project. An Asset can exist independently of any System. |
| Route        | An ordered sequence of connections between locations.                                                                                                                             |
| Study        | An investigation of a defined question about identified subjects under stated conditions.                                                                                         |

## Relationships

Only Contains and Belongs to establish hierarchical parentage. Spans describes spatial extent. The other relationships below fall outside the spatial hierarchy and its freeze.

| Relationship  | Meaning                                                                     | Example                                                                        |
| ------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| belongs to    | Identifies the immediate parent in the hierarchy.                           | The Roof Garden belongs to the Roof Level of B01.                              |
| spans         | Records every Level a Space extends through, including its reference Level. | The Central Atrium spans five Levels.                                          |
| crosses       | Records the Zones traversed by a Route.                                     | A Route from Air Arrival to Central Campus crosses a Zone boundary.            |
| connects      | Identifies the locations that a Route links.                                | The hosted arrival Route connects the Arrival Pavilion and the Immersive Dome. |
| is located in | Records the physical position of an Asset.                                  | A roof drain is located in the Roof Garden.                                    |
| serves        | Records the recipients of a System’s function.                              | The irrigation System serves the Roof Garden.                                  |
| examines      | Identifies the subjects of a Study.                                         | A stormwater Study examines the Roof Garden and its drainage System.           |

## Identity contract

The [identity schema](../packages/eco-campus/assets/identity/spatial-identity.schema.json) validates four fields. The five allocation files carry parent links and lookup metadata. The [portable register](../packages/eco-campus/src/core/identities.ts) derives the four-field records and indexes them by UUID and Reference Code.

| Field            | Rule                                                                                                                              | Example                                                            |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| `identifier`     | UUIDv7 allocated once. Never regenerate on a rename, reparent or rebuild. Use lowercase storage.                                  | `01a2873e-bc9c-764c-80b2-107000ef8e25`                             |
| `referenceCode`  | Permanent three-letter Site code, Rank code and six-digit sequence within that Site and Rank. Sequence does not encode parentage. | `ECO-FAC-000001`                                                   |
| `name`           | Mutable, may repeat. Use the registered spelling.                                                                                 | Tree Building                                                      |
| `spatialAddress` | Ordered UUIDs from Site to self. On an approved move derive it again for the entire branch.                                       | The Tree Building has three entries, ending in its own Identifier. |

Check the schema first, then verify registry membership, unique assignment, parentage, ancestry, final Identifier and exact legacy mappings. The schema admits uppercase hexadecimal. The package’s generic lookup uses exact strings. Normalize UUIDs to lowercase before lookup. Never normalize Legacy Keys, strip leading zeros or infer a match by Name.

## Register at `f80d8bb`

| [Zone](../packages/eco-campus/assets/identity/site-zones.json) | [Facilities](../packages/eco-campus/assets/identity/facilities.json) | [Levels](../packages/eco-campus/assets/identity/levels.json) | [Spaces](../packages/eco-campus/assets/identity/spaces.json) | [Subspaces](../packages/eco-campus/assets/identity/subspaces.json) |
| -------------------------------------------------------------- | -------------------------------------------------------------------: | -----------------------------------------------------------: | -----------------------------------------------------------: | -----------------------------------------------------------------: |
| C · Central Campus                                             |                                                                    8 |                                                           13 |                                                           93 |                                                                 60 |
| A · Air Arrival                                                |                                                                    2 |                                                            2 |                                                            4 |                                                                  3 |
| B · Rain Field Station                                         |                                                                    2 |                                                            2 |                                                            2 |                                                                  2 |
| V · Forest Village                                             |                                                                   19 |                                                           19 |                                                           91 |                                                                  1 |
| F · Food Production                                            |                                                                    3 |                                                            3 |                                                            4 |                                                                 12 |
| S · Receiving and Repair                                       |                                                                    2 |                                                            2 |                                                            3 |                                                                  2 |
| E · Energy Production                                          |                                                                    2 |                                                            2 |                                                            2 |                                                                  5 |
| W · Water and Recovery                                         |                                                                    3 |                                                            3 |                                                            3 |                                                                  5 |
| **Eight Zones under one Site**                                 |                                                               **41** |                                                       **46** |                                                      **202** |                                                             **90** |

- **Containment.** Main Dome (D01) and B01–B07 are siblings even where the dome covers them. Each Paired home has an independent Identifier despite repeated geometry. B1 and B01 identify different Facilities. W01 is a P01 basin drawing key, distinct from W1.
- **Vertical extent.** Tree Building has five Levels. The Central Atrium, East Stairwell and two service shafts span all five. The West Lift Shaft spans four. Each belongs to its base Level once. The Circular Forum has Ground and Recessed Levels at 0 and −1.50 m. Every other Facility has one Level, including open-air Facilities.
- **Transfer.** Aircraft Transfer Apron (A2) has a Ground Level at +1.52 m. Passenger Transfer and Cargo Transfer are sibling Spaces. The exterior keys `A2` and `cargo` locate them at (0, −192, 1.52) and (24, −192, 1.52). The Facility and navigation registers use `A2` differently.
- **Address example.** Site → Central Campus → Immersive Dome → Ground Level → Auditorium → Immersive Presentation. The Reference Codes are `ECO-SIT-000001`, `ECO-ZON-000001`, `ECO-FAC-000007`, `ECO-LVL-000012`, `ECO-SPC-000090` and `ECO-SUB-000049`.

```js
import { resolveSpatialIdentity, spatialIdentities } from '@aesircodeworks/eco-campus'

const subject = resolveSpatialIdentity('ECO-SUB-000049')
if (subject) console.log(subject.spatialAddress.map((id) => spatialIdentities[id].name))
```

Use the [rank-specific API](api/spatial-identities.md) for drawing keys and parent queries. The original [world metadata](../packages/eco-campus/src/spatial/world.ts) also calls individual objects such as doors entities. Only a record in the six-rank register is a spatial Entity. Legacy room zones are distinct from Site Zones.

## From an address to a physical result

1. Resolve identity from the register. [Physical lookup](../packages/eco-campus/src/spatial/space-location.ts) evaluates modeled boundaries and vertical extent. [Geometry tagging](../packages/eco-campus/src/three/facility.ts) assigns scene objects. A parent tag cannot substantiate every child.
2. For movement choose the [Navigation Context](../packages/eco-campus/assets/navigation/v1.md). A Navigation Point references a Subject and has a Target. Its usable Approach depends on geometry and movement profile. Default Resolution is explicit and context-specific. Never silently replace an unresolved Entity with an Ancestor.
3. For representation validate a [View](../packages/eco-campus/assets/view/v1.md) against its own View Subject. A View can exist without a Route. Proof of geometric Applicability is independent of authorization and application support.

[Review tests and geometry evidence](codebase/TESTING.md)

## What changed in the boundary audit

The [architectural boundary tests](../packages/eco-campus/tests/architectural-boundaries.test.ts) and [footprint checks](../packages/eco-campus/tests/subspace-footprints.test.ts) preserve the distinction between visual selection and physical ownership. Fourteen previously undrawn Subspaces gained inlays. The later pass refined 56 Space and 23 Subspace boundaries. The Tree Building uses finishes, wall faces, cores and kerbs. The Solar Farm follows the individual bank rows. W2’s 12 × 10 m receiver occupies only part of the reserved land.

The [target correction](../packages/eco-campus/tests/spatial-geometry.test.ts) moved 39 Tree Building Targets into their own Spaces. All 70 activities have stable Targets. A movement profile may have no usable mesh Approach. Adjusting a Target or an Approach leaves the frozen identity unchanged.
