import { defineWorkflow, joinSession } from "@microsoft/copilot-sdk/extension";

const findingSchema = {
    type: "object",
    additionalProperties: false,
    required: ["findings"],
    properties: {
        findings: {
            type: "array",
            items: {
                type: "object",
                additionalProperties: false,
                required: ["controller", "file", "issue", "evidence", "severity"],
                properties: {
                    controller: { type: "string" },
                    file: { type: "string" },
                    issue: { type: "string" },
                    evidence: { type: "string" },
                    severity: {
                        type: "string",
                        enum: ["critical", "high", "medium", "low"],
                    },
                },
            },
        },
    },
};

const workflow = defineWorkflow({
    meta: {
        name: "auth-audit",
        description:
            "Read-only audit of REST controllers and security configuration for missing authorization and permitAll() exposure on non-public endpoints. Two agents discover candidates; a separate agent independently verifies and returns confirmed findings.",
        phases: [
            {
                title: "Discover",
                detail: "Inspect controllers and authorization/security configuration in parallel.",
            },
            {
                title: "Verify",
                detail: "Independently validate candidate findings against repository evidence.",
            },
        ],
        argsSchema: {
            type: "object",
            properties: {},
        },
        limits: {
            maxConcurrentSubagents: 3,
        },
    },
    run: async (ctx) => {
        ctx.phase("Discover");
        const discovery = await ctx.parallel([
            () =>
                ctx.agent(
                    "Read-only authorization audit. Inspect every REST controller in the current repository for endpoints missing required authorization. Trace class/method annotations and inherited or global security rules before reporting. Do not edit files. Return only candidate findings with controller, repository-relative file, issue, exact evidence including line references, and severity (critical/high/medium/low). Empty findings is valid.",
                    {
                        label: "controller-authorization-scan",
                        schema: findingSchema,
                    },
                ),
            () =>
                ctx.agent(
                    "Read-only security configuration audit. Inspect request matcher rules, especially permitAll(), and map them to REST controller endpoints. Report only non-public endpoints that appear unintentionally public; distinguish explicitly public health/docs/login/static endpoints. Also identify controller endpoints lacking authorization when global rules do not protect them. Do not edit files. Return candidate findings with controller, repository-relative file, issue, exact evidence including controller and security-config line references, and severity (critical/high/medium/low). Empty findings is valid.",
                    {
                        label: "permit-all-scan",
                        schema: findingSchema,
                    },
                ),
        ]);

        const candidates = discovery
            .filter((value) => value !== null)
            .flatMap((value) => value.findings);

        ctx.phase("Verify");
        const verified = await ctx.agent(
            "Act as an independent verifier for a read-only authorization audit. Re-inspect the repository rather than trusting the candidates. For each candidate, trace endpoint mappings, method/class authorization annotations, global filter-chain ordering, request matchers, and public-endpoint intent visible in code/tests/docs. Deduplicate overlaps. Return only confirmed exploitable or policy-relevant findings; discard false positives. Do not edit files. Every result must contain controller, repository-relative file, concise issue, precise evidence with line references and the effective authorization path, and severity (critical/high/medium/low). Candidates:\n" +
                JSON.stringify(candidates),
            {
                label: "independent-verifier",
                schema: findingSchema,
            },
        );

        if (verified === null) {
            return {
                findings: [],
                verification: "Verifier failed to return a valid result.",
            };
        }

        return {
            findings: verified.findings,
            verification:
                "Independently verified against controller mappings and effective security configuration.",
        };
    },
});

await joinSession({ workflows: [workflow] });
