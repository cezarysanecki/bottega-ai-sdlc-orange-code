## Development Conventions

### Predictable Structure
Organize files and directories in a logical, navigable layout.

### Up-to-Date Documentation
Keep README files current with setup steps, architecture overview, and contribution guidelines.

### Clean Version Control
Write clear commit messages, use feature branches, and add meaningful descriptions to pull requests.

### Environment Variables
Store configuration in environment variables; never commit secrets or API keys.

### Minimal Dependencies
Keep dependencies lean and up-to-date; document why major ones are included.

### Consistent Reviews
Follow a defined code review process with clear expectations for reviewers and authors.

### Testing Standards
Define required test coverage (unit, integration, etc.) before merging.

### Feature Flags
Use flags for incomplete features instead of long-lived branches.

### Changelog Updates
Maintain a changelog or release notes for significant changes.

### Build What's Needed
Avoid speculative code and "just in case" additions (see minimal-implementation.md).

### Trunk-Based Development
Use trunk-based development on `main` with short-lived feature branches.

### Squash Commits on Merge
Squash commits when merging pull requests for cleaner history on main.

### Release Tag Format
Release tags follow `vYYYY.MM.DD` format.

### Pre-PR Verification
Before opening pull requests, run:
- Backend: `./mvnw verify`
- Frontend: `npm run lint && npm test`

### PR Requirements
- Pull requests require at least one review before merge
- PRs must include tests for new features and bug fixes
- Link PRs to corresponding backlog items when applicable
