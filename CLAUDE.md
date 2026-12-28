# CLAUDE.md

@AGENTS.md

Claude Code specific notes (nothing here overrides AGENTS.md):

- Work one phase at a time, in its own session/context, per
  `GUIA_PASO_A_PASO_RADAR_EMPLEO_LOCAL.md`. Don't chain multiple phases in a
  single reply just because context budget allows it.
- `.claude/settings.json` denies reading `.env`, `private/**`, `secrets/**`,
  `backups/**`. Do not attempt to work around this — if a task genuinely
  needs one of those paths, stop and ask the user.
- Four subagents exist in `.claude/agents/`: `architect`,
  `source-researcher`, `adapter-engineer` and `data-quality-reviewer`. The
  other three of plan section 16 (`matching-evaluator`, `security-reviewer`,
  `release-reviewer`) were never created; use `/code-review` and `REVIEW.md`.
- To check a BuscoTrabajo change, follow the `verify` skill
  (`.claude/skills/verify/SKILL.md`). It never touches production.
- Prefer the smallest model that can do the task correctly (plan section
  15.5): fast/cheap models for exploration and mechanical work, higher
  reasoning only for architecture, matching disputes, and release audits.
