# External Findings: Modern JVM Rule / Decision Approaches

Source category: **external** (literature / web). Researched 2026-06-18.
Each finding marked with a confidence level. All claims carry a source URL.

Constraints these are evaluated against (from the task brief): Spring Boot 3.2.5,
Java 22 (no preview), PostgreSQL 14, Flyway append-only, small team,
**minimal-dependency preference**, **behavior preservation required**.

---

## Option A — Drools / Apache KIE

### What it is / how it works
Drools is "a rule engine, DMN engine and complex event processing (CEP) engine for
Java" providing forward- and backward-chaining inference. Rules are authored in DRL
(a dedicated rule language) or DMN decision tables and matched against facts inside a
`KieSession`. In Spring Boot you wire a `KieContainer` bean and fire rules against
domain objects.
**Source**: <https://github.com/apache/incubator-kie-drools>,
<https://www.baeldung.com/drools-spring-integration>

### Maintenance status (2024-2026)
Actively maintained. Latest release **10.2.0 (Apr 28, 2026)**; the repo shows ongoing
PRs/issues. Note the project moved under the Apache umbrella as `apache/incubator-kie-drools`.
**Source**: <https://github.com/apache/incubator-kie-drools> — **Confidence: High**

### License
**Apache-2.0** (permissive, production-safe, no commercial restriction).
**Source**: <https://github.com/apache/incubator-kie-drools> — **Confidence: High**

### Spring Boot 3.2 / Java 17+/22 compatibility
Drools 9.44.x and 10.x have documented working integrations with Spring Boot 3 and
Java 17 (community guides from 2024-2025). The codebase is 98.9% Java and actively
released through 2026, so Java 17+/22 is supported. A formal Spring Boot 3.2 / Java 22
compatibility *matrix* is not published on the GitHub landing page and should be
confirmed against the version chosen.
**Sources**: <https://medium.com/@yangli136/apache-drools-with-spring-boot-3-84a0b2735ed0>,
<https://www.inexture.com/spring-boot-with-drools/> — **Confidence: Medium**
(integration confirmed; exact 3.2.5/Java 22 matrix not verified from primary docs)

### Dependency weight
**Heavy.** Pulls kie-api, drools-core/drools-engine, the DRL compiler (ANTLR-based),
and KIE runtime machinery. Largest footprint of the options surveyed.
**Source**: <https://github.com/apache/incubator-kie-drools> — **Confidence: High**

### Testability / auditability / data-driven capability
Strong data-driven capability: rules and **DMN decision tables** live outside compiled
code and can be changed without redeploying logic; built-in audit/agenda logging.
Trade-off: DRL is its own language with a learning curve, and the inference (Rete)
model is overkill for a linear pricing pipeline. Best fit when rules are numerous,
interdependent, and changed by non-developers.
**Source**: <https://camunda.com/platform/decision-engine/> (DMN concept),
<https://www.infoq.com/articles/Rule-Engines/> — **Confidence: High**

---

## Option B — Easy Rules (j-easy) and the maintained fork

### What it is / how it works
"The simple, stupid rules engine for Java." You define `Rule` objects (condition +
action), register them in a `Rules` collection, and a `RulesEngine` evaluates them.
Conditions/actions can be plain Java (`@Condition`/`@Action` annotations) **or**
expression strings via add-on modules: `easy-rules-mvel`, `easy-rules-spel`,
`easy-rules-jexl`. SpEL conditions use the `#{ ... }` template form.
**Sources**: <https://github.com/j-easy/easy-rules>,
<https://github.com/j-easy/easy-rules/wiki/expression-language-support>

### Maintenance status (2024-2026)
**Upstream j-easy/easy-rules is in maintenance mode since Dec 2020** — bug fixes only,
4.1.x the only supported line, latest release **4.1.0 (Dec 6, 2020)**. The repo is
**not archived** but is effectively frozen for features.
A community fork, **dvgaba/easy-rules**, continues minor enhancements; its **v1.2.0
(Jun 3, 2024)** bumped MVEL to 2.5.2.Final to fix a **JDK 21** incompatibility (also
relevant to JDK 22).
**Sources**: <https://github.com/j-easy/easy-rules>,
<https://github.com/j-easy/easy-rules/releases>, <https://github.com/dvgaba/easy-rules>
— **Confidence: High**

### License
**MIT** (permissive, production-safe).
**Source**: <https://github.com/j-easy/easy-rules> — **Confidence: High**

### Spring Boot 3.2 / Java 17+/22 compatibility
No Spring Boot coupling — it is a tiny standalone library, so Spring Boot 3.2 is a
non-issue. **Caution on Java 22 with the upstream 4.1.0 line**: the MVEL transitive
dependency had JDK 21+ problems that only the **fork** has fixed. Pure-Java rules
(no MVEL/SpEL module) sidestep that risk entirely.
**Sources**: <https://github.com/dvgaba/easy-rules>,
<https://mvnrepository.com/artifact/org.jeasy/easy-rules> — **Confidence: Medium**
(upstream Java 22 status not explicitly certified; fork addresses JDK 21)

### Dependency weight
**Very light** (core is a few small jars; expression modules optional). Closest to the
project's minimal-dependency preference among the dedicated libraries.
**Source**: <https://github.com/j-easy/easy-rules> — **Confidence: High**

### Testability / auditability / data-driven capability
Rules are first-class objects → trivially unit-testable. With the SpEL/MVEL modules,
rules can be loaded from YAML/JSON for some data-drivenness, **but** expression-string
rules reintroduce the same "logic as opaque strings" problem we are trying to leave
behind (see `external-scripting-and-data-driven.md`). Pure-Java rule objects keep
type-safety. **Risk flag:** relying on the upstream (frozen) project for a healthcare
billing system has long-term maintenance risk; the fork mitigates but is a smaller,
single-maintainer project. — **Confidence: High**

---

## Option C — Camunda DMN decision-table engine

### What it is / how it works
A standards-based **DMN (Decision Model & Notation)** engine. Business logic is
expressed as **decision tables** (input columns → output) evaluated with the FEEL
expression language. `camunda-engine-dmn` is a lightweight Java library usable
standalone (no full process engine needed) and integrable in Spring Boot via the
`DmnEngine` API. Decision tables map very naturally onto pricing/discount/tax matrices.
**Sources**: <https://github.com/camunda/camunda-engine-dmn>,
<https://covalensedigital.com/resources/blogs/dynamic-evaluation-spring-boot>

### Maintenance status (2024-2026)
Actively maintained as part of the Camunda platform. — **Confidence: Medium**

### License — IMPORTANT NUANCE
- **Camunda 7** components (incl. the classic standalone DMN engine) were/are
  **Apache-2.0**.
- **Since October 2024, Camunda 8 Self-Managed** ships under **Camunda License 1.0** —
  source-available, **free for dev/test but requires a paid production license for
  deployment.**
This licensing split is a material risk: pick the **Camunda 7 Apache-2.0 DMN engine
artifact** specifically, or a Camunda 8 production deployment may require a commercial
license.
**Source**: <https://camunda.com/platform/decision-engine/>,
<https://en.wikipedia.org/wiki/Camunda> — **Confidence: Medium-High**
(confirm exact artifact license before adoption)

### Spring Boot 3.2 / Java 17+/22 compatibility
Spring Boot integration is well documented; the Camunda 7 DMN engine runs on modern
JVMs. Exact Java 22 certification not verified from primary docs.
**Source**: <https://covalensedigital.com/resources/blogs/dynamic-evaluation-spring-boot>
— **Confidence: Medium**

### Dependency weight
**Medium.** The standalone DMN engine is lighter than full Camunda BPM but still adds
the DMN/FEEL runtime (the Scala-based FEEL engine in newer lines pulls a Scala runtime).
**Source**: <https://github.com/camunda/dmn-scala> — **Confidence: Medium**

### Testability / auditability / data-driven capability
**Best-in-class auditability/data-driven fit** for tabular pricing: decision tables are
human-readable, versionable, and (with Camunda Modeler) editable by analysts; each
evaluation can be logged. Strong match for "pricing/discount/surcharge/tax tables."
The cost is the FEEL/DMN learning curve, a new runtime, and the licensing caveat above.
— **Confidence: High**

---

## Option D — Expression-rule approaches: SpEL / MVEL

### What it is / how it works
Rather than a full engine, rules are **expression strings** evaluated at runtime:
- **SpEL** (Spring Expression Language) — built into Spring, no new dependency.
- **MVEL** — a separate expression library (used by Drools internally and by
  easy-rules-mvel).
Pricing rules become configurable strings (in DB or config) evaluated against a
context object.
**Sources**: <https://medium.com/@er.rameshkatiyar/implement-your-own-rule-engine-java8-springboot-mvel-5928474e1ba5>,
<https://github.com/j-easy/easy-rules/wiki/expression-language-support>

### Maintenance / license / compatibility
- **SpEL**: ships with Spring (Apache-2.0), so zero added dependency and automatic
  Spring Boot 3.2 / Java 22 compatibility. — **Confidence: High**
- **MVEL**: separate lib; the **2.5.2.Final** release was needed to fix **JDK 21+**
  issues. — **Confidence: High**
  **Source**: <https://github.com/dvgaba/easy-rules>

### CRITICAL security caveat (RCE)
Evaluating expressions is **dynamic code execution**. SpEL evaluated in the default
`StandardEvaluationContext` can reach arbitrary JVM classes
(`T(java.lang.Runtime).getRuntime().exec(...)`), and SpEL injection is a known RCE
class (e.g. CVE-2022-22963). For any rule text that is not fully trusted/compile-time
controlled, use the restricted **`SimpleEvaluationContext`** and allowlist inputs.
For a **billing** engine this is essentially the same risk profile as the broken
embedded Groovy hook we are trying to remove — **expression strings re-create the
scripting problem.**
**Sources**: <https://owasp.org/www-community/vulnerabilities/Expression_Language_Injection>,
<https://www.mgm-sp.com/en/blog-and-news/identifying-and-preventing-remote-code-execution-rce-with-spring-expression-language-spel/>,
<https://www.akamai.com/blog/security/spring-cloud-function> — **Confidence: High**

### Verdict
Useful as a *lightweight* mechanism, but for healthcare billing the security/auditability
downsides mostly cancel the benefit unless tightly sandboxed. — **Confidence: High**

---

## Option E — Plain-Java strategy pattern + DB/Flyway-driven configuration ("no new engine")

### What it is / how it works
No external engine. The calculation pipeline becomes typed Java services (e.g. a
`PricingStrategy` interface per stage, or a single explicit pipeline), and the
**hardcoded pricing/discount/surcharge/tax tables move into database tables** managed by
**Flyway** (which the project already uses). Rules become *data rows*, not code or
expression strings. The "rules engine pattern" implemented as DB-driven configuration is
a recognized approach: business logic becomes data in the database rather than code, so
rate/discount/tax changes are data edits, not redeploys.
**Sources**: <https://medium.com/@herihermawan/the-ultimate-multifunctional-database-table-design-rules-engine-pattern-d55460f048c4>,
<https://medium.com/@jonblankenship/using-the-specification-pattern-to-build-a-data-driven-rules-engine-b3db95189ff8>

### Maintenance / license / compatibility
Zero new dependencies; reuses Spring, JPA, Flyway, PostgreSQL already in the stack →
trivially Spring Boot 3.2 / Java 22 compatible and fully under the team's control.
— **Confidence: High**

### When this is the right call
Authoritative guidance: *if rules are simple and capture a linear process, plain Java /
custom code is usually the better choice; rule engines pay off only when rules are
complex, interdependent, derive new facts, and change frequently (ideally by
non-developers).* The legacy engine here is a **linear pipeline**
(base → adjust → discount → surcharge → tax → round), which fits the "plain Java"
recommendation. Business rule engines are "most beneficial in scenarios characterized
by complex dependencies, frequent rule changes, and ... automated decision-making across
a wide range of operational tasks" — not clearly the case here.
**Sources**: <https://www.infoq.com/articles/Rule-Engines/>,
<https://www.waylay.io/articles/what-is-a-rules-engine-and-why-or-when-do-we-need-one>,
<https://www.nected.ai/us/blog-us/rules-engine-design-pattern> — **Confidence: High**

### Testability / auditability / data-driven capability
- **Testability**: highest — pure typed Java, golden-master/characterization tests
  straightforward (see migration file).
- **Auditability**: pricing data in versioned Flyway migrations + DB rows = full audit
  trail; no opaque language.
- **Data-driven**: achieved via DB tables; logic changes still need code, but *values*
  are data.
- **Cost**: you build (and own) the table-lookup/strategy plumbing yourself.
— **Confidence: High**
