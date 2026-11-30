# External Findings: Replacing Embedded Scripting with Data-Driven / Typed Rules

Source category: **external** (literature / web). Researched 2026-06-18.

## Context
The legacy engine has a broken embedded **Groovy** scripting hook. The question is the
recognized best practice for replacing runtime scripting with something safer.

## Finding 1 — Scripting hooks are a security + auditability liability
Embedded script/expression evaluation is **dynamic code execution**. The same RCE class
that affects SpEL (`T(java.lang.Runtime).getRuntime().exec(...)`, SpEL injection,
CVE-2022-22963) applies to any in-process scripting engine fed non-trivial input. For a
healthcare **billing** system, charges computed by opaque scripts are hard to audit and
hard to test.
**Sources**: <https://owasp.org/www-community/vulnerabilities/Expression_Language_Injection>,
<https://www.akamai.com/blog/security/spring-cloud-function> — **Confidence: High**

## Finding 2 — Preferred direction: move logic from script -> data + typed code
The recognized refactor is to turn opaque procedural script into **data-driven
configuration** plus **typed strategy code**: rules stored in structured data (tables /
config objects) rather than embedded in procedural logic. This improves testability and
maintainability and lets you add rules without modifying core logic. Strong typing for
fields is explicitly called a good practice for documenting design and improving
maintainability.
**Sources**: <https://medium.com/@herihermawan/the-ultimate-multifunctional-database-table-design-rules-engine-pattern-d55460f048c4>,
<https://docs.oracle.com/en/cloud/saas/sales/oacdm/best-practices-for-groovy-scripting.html>,
<https://dev.to/devcorner/the-complete-guide-to-professional-code-refactoring-transform-your-code-like-a-pro-2h8a>
— **Confidence: Medium-High**

## Finding 3 — If dynamism is truly required, prefer declarative tables over scripts
When some runtime configurability is genuinely needed, prefer **DMN decision tables**
(human-readable, versionable, evaluable, non-Turing-complete) over free-form scripts.
Decision tables give the "rules can evolve quickly with minimal code impact" benefit
without arbitrary code execution.
**Source**: <https://camunda.com/platform/decision-engine/>,
<https://covalensedigital.com/resources/blogs/dynamic-evaluation-spring-boot>
— **Confidence: Medium**

## Finding 4 — If expression rules are unavoidable, sandbox them
If SpEL/MVEL expression rules are adopted, evaluate them in the restricted
`SimpleEvaluationContext` (not `StandardEvaluationContext`) and allowlist inputs to
remove the RCE surface.
**Source**: <https://www.mgm-sp.com/en/blog-and-news/identifying-and-preventing-remote-code-execution-rce-with-spring-expression-language-spel/>,
<https://codeql.github.com/codeql-query-help/java/java-spel-expression-injection/>
— **Confidence: High**

## Bottom line for this project
Replacing the broken Groovy hook with **another** scripting/expression mechanism (Groovy,
MVEL, free SpEL) re-creates the same class of problem. Best practice for a billing engine
is **data-driven config (DB tables / Flyway) + typed Java**, with **DMN decision tables**
as the option of choice if non-developer-editable, still-declarative rules are required.
— **Confidence: High**
