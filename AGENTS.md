## Project memory

Always use the Engram MCP for this project. At the start of each task or project question, call `mem_context` for `expense-tracker` before responding or making changes. Use `mem_search` to retrieve earlier decisions when recent context is insufficient.

As the conversation progresses, save confirmed decisions, requirements, preferences, scope changes, findings, and pending work that future sessions will need. Update existing observations when decisions change. Save this context before the final response or handoff, and keep secrets and sensitive financial data out of memory.

## Project plan

Read [docs/plan.md](docs/plan.md) before planning or implementing changes. It records the product scope, architecture, delivery order, and acceptance criteria. For frontend changes, follow its shared design system and BEM conventions.

## Agent skills

### Issue tracker

Issues and specs live in GitHub Issues for `jero925/expense-tracker`, managed with `gh`. See `docs/agents/issue-tracker.md`.

### Triage labels

Canonical labels are `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, and `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

This is a single-context repo. See `docs/agents/domain.md`.
