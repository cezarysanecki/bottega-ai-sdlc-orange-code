window.MAISTER_DATA = {
 "generated": "2026-12-02T22:30:19Z",
 "task": {
  "title": "Prevent registering a patient with a future date of birth.",
  "type": "my-workflow",
  "status": "completed",
  "description": "Prevent registering a patient with a future date of birth.",
  "path": ".maister/tasks/my-workflow/2026-12-02-prevent-future-birth-date",
  "current_activity": null
 },
 "characteristics": {},
 "phases": [
  {
   "id": "planning",
   "name": "Implementation planning",
   "icon_hint": "plan",
   "status": "completed",
   "started": "2026-12-02T22:25:30Z",
   "completed": "2026-12-02T22:26:16Z",
   "skip_reason": null,
   "summary": "The plan makes PatientDirectory the authoritative boundary, uses ClinicClock for deterministic comparison, adds a DatePicker guard, and verifies future, current, and past dates without changing unrelated registration behavior.",
   "headline": "A focused backend validation and frontend date guard are planned with controlled-clock tests.",
   "decisions": [
    {
     "decision": "Validate future birth dates in PatientDirectory before persistence.",
     "by": "run"
    },
    {
     "decision": "Use ClinicClock as the authoritative source of the current clinic date.",
     "by": "run"
    },
    {
     "decision": "Disable future dates in the registration DatePicker as an additional usability guard.",
     "by": "run"
    }
   ],
   "risks": [
    {
     "risk": "REST error mapping remains unchanged and continues to use the application existing handling for IllegalArgumentException.",
     "tag": "tradeoff",
     "change": null
    },
    {
     "risk": "The browser and clinic dates can differ around midnight; backend clinic time remains authoritative.",
     "tag": "tradeoff",
     "change": null
    }
   ],
   "artifacts": [
    {
     "path": "planning/implementation-plan.md",
     "role": "review"
    }
   ],
   "gate": null
  },
  {
   "id": "plan-approval",
   "name": "Approve implementation plan",
   "icon_hint": "plan",
   "status": "completed",
   "started": null,
   "completed": "2026-12-02T22:27:17Z",
   "skip_reason": null,
   "summary": null,
   "decisions": [
    {
     "option": "approve-plan",
     "decision": "Approve the plan and continue to implementation",
     "by": "operator",
     "via": "terminal"
    }
   ],
   "risks": [],
   "artifacts": [],
   "gate": null
  },
  {
   "id": "implementation",
   "name": "Implementation and tests",
   "icon_hint": "code",
   "status": "completed",
   "started": "2026-12-02T22:27:17Z",
   "completed": "2026-12-02T22:29:17Z",
   "skip_reason": null,
   "summary": "PatientDirectory now validates against the clinic date before persistence, focused tests cover future and current dates, and frontend lint and build pass after restoring locked dependencies.",
   "headline": "Future birth dates are rejected by the backend and disabled in the registration form.",
   "decisions": [],
   "risks": [],
   "artifacts": [
    {
     "path": "implementation/execution-evidence.md",
     "role": "evidence"
    }
   ],
   "gate": null,
   "delegation": "inline"
  },
  {
   "id": "audit",
   "name": "Implementation audit",
   "icon_hint": "verify",
   "status": "completed",
   "started": "2026-12-02T22:29:18Z",
   "completed": "2026-12-02T22:30:19Z",
   "skip_reason": null,
   "summary": "The audit verified authoritative ClinicClock validation, persistence prevention, current and past date acceptance, the frontend date guard, successful checks, and exact alignment with the approved plan.",
   "headline": "Independent audit found no implementation gaps.",
   "decisions": [
    {
     "decision": "The implementation satisfies the approved plan and task requirements.",
     "by": "audit"
    }
   ],
   "risks": [],
   "artifacts": [],
   "gate": null
  }
 ],
 "verification": {
  "status": null,
  "suite_run": null,
  "issues": [],
  "fixes": [],
  "reverify_count": 0
 }
};
