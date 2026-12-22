# Superpowers Development Workflow

For all future development, debugging, and verification in this project, follow the installed `obra/superpowers` skills in `.agents/skills/`:

1. **Before fixing any bug:** Follow `.agents/skills/systematic-debugging/SKILL.md` — investigate root cause with evidence before changing code.
2. **Before writing feature/fix logic:** Follow `.agents/skills/test-driven-development/SKILL.md` — reproduce with a failing test, make the minimal fix, then verify.
3. **Before claiming anything is done/passing:** Follow `.agents/skills/verification-before-completion/SKILL.md` — run fresh verification commands and confirm their actual output.
4. **For larger features/changes:** Use `.agents/skills/brainstorming/SKILL.md` and `.agents/skills/writing-plans/SKILL.md`.
5. **Security:** Always keep `.agents/rules/security.md` active alongside these workflows.
