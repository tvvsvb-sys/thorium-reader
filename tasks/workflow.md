# Working rules (from the project owner)

1. Plan first: plan mode for any non-trivial task (3+ steps or architectural decisions). If something goes sideways, stop and re-plan. Plan verification too. Write detailed specs upfront.
2. Subagents: use them to keep the main context clean (research, exploration, parallel analysis). One task per subagent.
3. Self-improvement loop: after any correction, add the pattern to `tasks/lessons.md` with a preventive rule. Review lessons at session start.
4. Verify before done: prove it works (tests, logs, diff behaviour vs main). "Would a staff engineer approve this?"
5. Demand elegance (balanced): for non-trivial changes look for the more elegant way; skip for simple obvious fixes.
6. Autonomous bug fixing: given a bug, fix it from logs/errors/failing tests without hand-holding.

Task management: plan in `tasks/todo.md` with checkable items, check in before implementing, mark progress, summarise each step, add a review section, update `tasks/lessons.md` after corrections.

Core principles: simplicity first, no laziness (root causes, no temporary fixes), minimal impact.
