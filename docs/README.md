# Eco Campus model documentation

The design puts a research workplace around a living tree in an isolated, fictional Amazon Site. The planning brief allows for 34 residents and up to 12 visitors at once. Those figures drive the bed count and resource scenarios. They do not establish safe occupancy. The current design is a coordination model with unresolved engineering questions.

## Start with the question you need to answer

| Question                                     | Evidence and guide                                                                                                                                                                                                   |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| What has been built and what remains open?   | [Development history](../CHANGELOG.md), [implementation limits](codebase/CONCERNS.md), [open design work](open-tasks.md), [phase sequence](roadmap.md)                                                               |
| Where are the boundaries and dimensions?     | [P01 drawings and EC-LOCAL](master-plan/README.md), [MP-X01 land and route ledger](master-plan/expansion/README.md)                                                                                                  |
| How do I find a Facility or identify a room? | [Spatial dictionary, relationships and allocation](spatial.md)                                                                                                                                                       |
| How do I build or query the model?           | [Assembly and state](codebase/ARCHITECTURE.md), [API guides](api/README.md), [public imports](../packages/eco-campus/README.md#entry-points)                                                                         |
| How do I check a route or validate a View?   | [Navigation v1](../packages/eco-campus/assets/navigation/README.md), [Representation and View v1](../packages/eco-campus/assets/view/README.md)                                                                      |
| Which geometry is shared?                    | [Architectural model](architecture/README.md), [structure](architecture/structure.md), [services](architecture/services.md), [Immersive Dome](architecture/immersive-dome.md)                                        |
| Which results can I compare?                 | [Systems and scenario boundaries](systems.md), [P03.11 register archive](milestones/P03.11/README.md), [P11 study results](P11.md)                                                                                   |
| How do I change and check the package?       | [Stack](codebase/STACK.md), [source map](codebase/STRUCTURE.md), [conventions](codebase/CONVENTIONS.md), [integration boundaries](codebase/INTEGRATIONS.md), [tests](codebase/TESTING.md), [release](npm-release.md) |

## Authority

The JSON registers fix identity and the approved schemas fix document shape. The corresponding dictionaries and validation suites specify relationships that shape checks cannot prove. Preserve frozen decisions until Marco approves a revision. Use the implementation and reproducible checks to establish current behavior. If a study differs from the default assembly, record both and identify the input that selects each.

This review covers source through `f80d8bb`. A [milestone](milestones/README.md) identifies evidence at a particular revision. Dates, design phases, package versions and state formats advance independently. Plans for later phases are design requirements, not evidence of completion.
