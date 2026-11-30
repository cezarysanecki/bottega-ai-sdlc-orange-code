# External Findings: Comparison Matrix & "New Engine vs No Engine" Trade-offs

Source category: **external** (literature / web). Researched 2026-06-18.

## Options comparison matrix

| Option | Maint. status (2024-26) | License | SB 3.2 / Java 22 | Dependency weight | Testability | Auditability / data-driven |
|---|---|---|---|---|---|---|
| **Drools / KIE** | Active; v10.2.0 (Apr 2026) | Apache-2.0 | Integrations confirmed for SB3/Java17; exact 22 matrix unverified | Heavy | Good (rules external) | Strong (DRL/DMN, agenda logging) |
| **Easy Rules (j-easy)** | Upstream maint-only since 2020 (v4.1.0); fork dvgaba active (v1.2.0 Jun 2024) | MIT | Lib only; MVEL module needed JDK21+ fix (fork) | Very light | High (rule objects) | Medium (expr strings reintroduce opacity) |
| **Camunda DMN engine** | Active | C7 Apache-2.0; **C8 self-managed = Camunda License 1.0 (paid for prod) since Oct 2024** | SB integration documented; Java 22 unverified | Medium (+FEEL/Scala runtime) | Good | **Strong (decision tables)** |
| **SpEL / MVEL expression rules** | SpEL = part of Spring (active); MVEL needs 2.5.2 for JDK21+ | Apache-2.0 / MVEL Apache-2.0 | SpEL native to SB3.2; MVEL JDK21+ fix needed | SpEL=none; MVEL=light | Medium | Low + **RCE risk** |
| **Plain Java strategy + DB/Flyway** | N/A (own code) | N/A | Native | **None (reuses stack)** | **Highest** | Strong (DB rows + versioned migrations) |

Confidence on the matrix: **High** for status/license; **Medium** for the exact
Java 22 / Spring Boot 3.2.5 certification rows (vendors confirm SB3/Java17 but do not all
publish a 3.2.5/Java22 matrix). Verify the chosen version's matrix before adoption.

---

## "No new engine" (typed Java + DB/Flyway pricing tables) vs adopting a rule-engine library

### Arguments FOR no-new-engine (favored by this project's constraints)
- **Linear pipeline fits plain code.** Authoritative guidance: *if rules are simple and
  capture a linear process, plain Java is usually the better choice*; rule engines pay
  off only with complex, interdependent, frequently-changing rules ideally edited by
  non-developers. The legacy engine is a linear
  base→adjust→discount→surcharge→tax→round pipeline.
  **Sources**: <https://www.infoq.com/articles/Rule-Engines/>,
  <https://www.waylay.io/articles/what-is-a-rules-engine-and-why-or-when-do-we-need-one>
- **Minimal-dependency preference honored** — zero new libraries; reuses Spring/JPA/
  Flyway/PostgreSQL already present.
- **Highest testability / behavior preservation** — pure typed Java is the easiest target
  for golden-master/characterization tests.
- **Auditability** — pricing data as versioned Flyway migrations + DB rows gives a full
  audit trail without an opaque rule language; "business logic becomes data in the
  database rather than code."
  **Source**: <https://medium.com/@herihermawan/the-ultimate-multifunctional-database-table-design-rules-engine-pattern-d55460f048c4>
- **No licensing landmines** (cf. Camunda 8's paid-prod license).

### Arguments FOR adopting a library
- If billing rules are expected to grow **complex/interdependent** or need
  **non-developer editing**, a library (esp. **Camunda DMN decision tables**) provides
  ready-made tooling, modeler UIs, and audit logging you would otherwise build yourself.
  **Source**: <https://www.nected.ai/us/blog-us/rules-engine-design-pattern>
- You don't reinvent rule-evaluation/lookup plumbing.

### Costs of adopting a library (for a small team)
- New dependency + runtime to learn, operate, and keep patched (against minimal-dep
  preference).
- New DSL/FEEL/DRL learning curve.
- Java 22 / Spring Boot 3.2.5 compatibility must be pinned and tracked.
- Camunda 8 production licensing cost; Easy Rules upstream is frozen (single-maintainer
  fork risk for a healthcare system).

### Honest caveat from the literature
*"The reality is you have to try both and weigh the trade-offs, but that's prohibitive
from a cost perspective, so the best a developer can do is take an educated guess."*
**Source**: <https://www.nected.ai/us/blog-us/decision-engine-vs-rules-engine>

---

## Recommendation signal (external evidence only)
For a **small team, minimal-dependency, behavior-preservation, linear pipeline**, the
external literature points to **Option E (typed Java strategy + DB/Flyway-driven pricing
tables)** as the primary recommendation, with **Camunda 7 Apache-2.0 DMN decision tables**
as the fallback *only if* the team anticipates complex, frequently-changing,
non-developer-edited rules. Drools is over-powered for a linear pipeline; expression-rule
approaches (SpEL/MVEL) and any new scripting hook re-create the security/auditability
problems of the broken Groovy hook and are not advised for billing.
— **Confidence: Medium-High** (recommendation is a judgement informed by cited sources;
final ranking belongs to the synthesizer who also weighs codebase/config findings)
