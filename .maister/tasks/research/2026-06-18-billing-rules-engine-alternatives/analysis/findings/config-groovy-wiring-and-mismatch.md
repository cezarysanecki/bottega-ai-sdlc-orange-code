# Config Findings: Groovy Script Wiring & Signature Mismatch

## 2a. How the Groovy script is declared (XML bean)

Source: `backend/src/main/resources/legacy-context.xml`

```xml
<bean id="legacyBillingAdjuster"
      class="org.springframework.scripting.support.ResourceScriptFactoryBean">
    <property name="scriptSourceLocator" value="classpath:scripts/BillingAdjustment.groovy"/>
</bean>
```

- Bean id: `legacyBillingAdjuster` — `legacy-context.xml:6`
- Factory class: `org.springframework.scripting.support.ResourceScriptFactoryBean` — `legacy-context.xml:7`
  - NOTE: the requested `lang:groovy` namespace / `GroovyScriptFactory` is **not** used here; it uses the generic `ResourceScriptFactoryBean` pointing at the `.groovy` resource. (Documented for accuracy.)
- Script location: `classpath:scripts/BillingAdjustment.groovy` — `legacy-context.xml:8`

Confidence: High — read directly from the XML.

## 2b. The XML is NOT imported (the script path is effectively dead)

- There is **no `@ImportResource`** anywhere in the Java source. `grep -rn "ImportResource" backend/src/main/java` returns nothing (exit 1).
- `MedBackendApplication` (`backend/src/main/java/com/clinictraining/medbackend/MedBackendApplication.java:9-12`) uses only `@SpringBootApplication(scanBasePackages=...)`, `@EntityScan`, `@EnableJpaRepositories`, `@EnableScheduling` — it does not import `legacy-context.xml`.
- Consequence: the bean `legacyBillingAdjuster` is **never registered** in the application context.

Confidence: High — based on absence of `@ImportResource` and the only references to `legacy-context.xml` being the XML file itself.

## 2c. What the script defines vs. what the engine invokes (the SIGNATURE MISMATCH)

Script definition — `backend/src/main/resources/scripts/BillingAdjustment.groovy:3-9`:
```groovy
class BillingAdjustment {
    BigDecimal adjust(BigDecimal amount) {        // ONE arg: amount only
        if (!amount) { return BigDecimal.ZERO }
        return amount + new BigDecimal("12.34")
    }
}
```
Method signature: `adjust(BigDecimal amount)` — single argument.

Engine invocation — `backend/src/main/java/com/clinictraining/legacy/BillingRulesEngine.java:466-468`:
```java
Object script = applicationContext.getBean("legacyBillingAdjuster");
if (script != null) {
    Object adjusted = InvokerHelper.invokeMethod(
        script, "adjust", new Object[]{amount, procedureCode, context});  // THREE args
```
Method invoked: `adjust(amount, procedureCode, context)` — three arguments.

### Mismatch summary
| Side | Method | Arity | Source |
|---|---|---|---|
| Script defines | `adjust(BigDecimal amount)` | 1 | `BillingAdjustment.groovy:4` |
| Engine invokes | `adjust(amount, procedureCode, context)` | 3 | `BillingRulesEngine.java:468` |

The arity differs (1 vs 3). Even if the XML were imported, the `InvokerHelper.invokeMethod(...)` call with 3 args would not match the 1-arg Groovy method and would throw `MissingMethodException`.

## 2d. The fallback masks both failures

`BillingRulesEngine.java:464-481`:
- `getBean("legacyBillingAdjuster")` throws `NoSuchBeanDefinitionException` (bean never registered, see 2b).
- That exception is swallowed by `catch (Exception ex)` at `BillingRulesEngine.java:476-478` (logged only at DEBUG).
- The method then returns the hard-coded fallback `amount.add(new BigDecimal("12.34"))` at `BillingRulesEngine.java:480`.

So the Groovy script's logic is effectively never executed; the `+12.34` adjustment is applied via the Java fallback, which coincidentally equals what the (dead) script would have returned (`BillingAdjustment.groovy:8`).

### Migration implication
The "scripting" extension point is already non-functional dead code. Replacing it with a data-driven or in-process rules approach removes:
- An unwired XML context (`legacy-context.xml`),
- A signature-mismatched Groovy script (`BillingAdjustment.groovy`),
- A fragile `ApplicationContext.getBean` + reflection (`InvokerHelper`) call inside the engine (`BillingRulesEngine.java:466-468`).

Confidence: High for the mismatch and the swallowed-exception fallback (direct code evidence). Confidence Medium-High that the script is "fully dead" — it depends on no other `@ImportResource` existing in test config; `grep` across `backend/src` found `legacy-context.xml` referenced only by the XML and the engine source.
