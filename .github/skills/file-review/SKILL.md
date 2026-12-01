---
name: file-review
description: Use when the user asks to review one specific source file for quality, bugs, security concerns, and improvements.
---

Review the file at `$ARGUMENTS` for:
- Code quality issues such as naming, complexity, and duplication.
- Potential bugs and edge cases.
- Security concerns.
- Concrete suggestions for improvement.

Format the result as:
- `## Issues`
- `## Security`
- `## Suggestions`

Finish with an overall quality rating from 1 to 10.
