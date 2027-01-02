---
name: run-session
description: Run a development session - plan it together with the user, implement it without interruption, let independent reviewers check it in up to five rounds, hand it over for the user's sign-off (Abnahme), then suggest how to improve the workflow. Use when the user wants to start or continue a session (S1, S2, ...), work on tasks of the plan, or build a feature.
argument-hint: '<session id, task ids or goal>'
---

# Run a session

| Phase | User | Ends with |
| --- | --- | --- |
| 1. Plan | takes part | the user approves the session plan |
| 2. Implement | isn't disturbed | all tasks done or parked, checks pass |
| 3. Review | isn't disturbed | a round without findings, or five rounds |
| 4. Sign-off | checks and decides | the user says "abgenommen" |
| 5. Improve | decides | suggestions for the workflow are made and answered |

You are the coordinator: you plan, implement, judge the findings and commit. Subagents only review. If you
can't start subagents, say so in phase 1 and ask how to go on. If the user wants you to review alone, say in
the handover that the reviews weren't independent.

Small fixes outside the plan don't need a session.

The user and other sessions may change files in your worktree while you work. Commit files by name, never
everything at once, and leave changes that aren't yours.

## The session file

`docs/sessions/<id>-<short-title>.md`, made from `session-template.md` next to this file. It holds everything
somebody needs to continue without this conversation. Update it at the end of each step, not at the end of
the session. When you continue a session, read it first and go on at the phase it names.

## 1. Plan (with the user)

1. **Choose.** Read `docs/REVAMP_PLAN.md`. If the user named nothing, suggest the next ⬜ session whose
   dependencies are ✅. If there are uncommitted changes that aren't yours, ask what to do with them. Create a
   session branch unless you are on one, and mark the session 🔄 in the plan.
2. **Prepare alone.** Read the requirements, architecture pages and decisions concerned, and the old code.
   Find out everything you can yourself. Try out risky assumptions in a temporary directory.
3. **Refine the requirements.** Go through each requirement of the session with the user: is the story right,
   are the acceptance criteria complete and testable, what happens in edge cases? Suggest a concrete wording or
   example and recommend an answer instead of asking openly. Compare new or changed ones with all others about the same
   button or state: can the learner or author get stuck between them? Ask in small groups, the most important first.
   Write the results into `docs/REQUIREMENTS.md` and set 👍, ✏️ or 👎 there. Repeat until nothing is open.
   If tasks have no requirement, as with tooling, agree on acceptance criteria for each task instead and write
   them into the session file.
4. **Ask everything else now:** scope, design choices, changes to stored content, new dependencies, looks. Later
   there is no chance to ask. For each thing that could still come up, agree on a default.
5. **Check that you can work without interruption:** installed dependencies, needed downloads, free ports, browsers for tests, permissions for the commands you will use.
   Get what is missing now.
6. **Write the session plan** into the session file: goal, what is not included, tasks, tests for each
   requirement, decisions, defaults, and how the user will check the result. If it is too much to check in one
   sitting, suggest splitting it.
7. **Get approval.** Show a summary and ask for it explicitly. Approval also allows local commits on the
   session branch. It never allows pushing. Without it, don't start phase 2.

Commit the session file and requirements.

## 2. Implement (without the user)

**Don't ask and don't stop** until phase 4. When something is unclear, decide by this order: session plan,
requirements, decisions, behaviour of version 1.1, the simplest solution that is easy to change. Write each such
decision under "Assumptions" in the session file.

**Park** a task instead of guessing if it needs something only the user may decide: changing an approved
requirement, removing or changing stored content beyond the plan, a new runtime dependency, or anything that
leaves the machine. Undo its unfinished changes, mark it ⛔ with the question, and go on with tasks that don't
depend on it. If all remaining tasks depend on it, go to phase 3 with what is there.

For each task:

1. Write tests from the acceptance criteria, with the requirement id in the title if there is one. A check or
   validator also needs tests with bad input. If a rule combines several cases, test every small mix of them instead of
   single examples. See the tests fail for the right reason.
2. Implement the smallest solution that passes.
3. Run the checks that concern it. Look at visible changes in the running harness.
4. Update the architecture page and write an ADR if it limits later work.
5. Commit.

If a test still fails after three different attempts, park the task and write down what you tried. Never
weaken a test or a recorded reference to get on.

At the end, go through every requirement and acceptance criterion of the session once: compare what was built, recorded or
written with its text, and add what is missing. Then run all checks, also the slow ones. Fix what fails before phase 3.

## 3. Review (without the user)

Repeat for **at most five rounds**:

1. Start **two new** subagents in parallel, one per focus in `reviewer.md`. Give each: the absolute paths of
   the repository, `reviewer.md` and the session file, the base commit, its focus, and the findings rejected
   earlier with the reasons. Don't give them your opinion or your explanation of the code.
2. Check each finding in the code. Then fix it, choose a simpler design, or reject it with evidence. "Minor"
   and "unlikely" are no evidence. If a fix needs a decision by the user, leave it open for the sign-off.
3. Add a test for each fixed defect and look for the same mistake elsewhere. Run the checks and commit.
4. Write round, findings and answers into the session file.

A round is clean only if both reviewers saw the final code and every finding is rejected or open for the user.
Each change to the code needs another round. If round five still has findings that you accept, **don't fix
them**: list them for the user. Only documentation may still be corrected; say in the handover that nobody has reviewed
that.

## 4. Sign-off (Abnahme)

Run each step of "How to check it" yourself, and compare its result with what the handover says, also what it says about
older versions. Then mark the session 👀 in the plan and hand over, short and in this order:

1. What works now, by requirement id
2. **How to check it:** the command to start, then steps with the expected result, at most ten minutes
3. What is open: parked tasks, open findings, assumptions that matter
4. What was checked, and what wasn't; number of review rounds and findings

Then wait. Only a clear statement counts, such as "abgenommen", "accepted" or "go". Praise, questions or silence
don't.

- **Changes wanted:** small ones you do right away, larger ones get a short plan first. Afterwards run phase 3
  again for the changes, with a new count, and hand over again.
- **Abgenommen:** set the session and its finished tasks to ✅. Parked tasks go back to the plan. Write date and
  result into the session file and commit.

Push, pull request and merge only if the user asks for them.

## 5. Improve the workflow

Do this after every session, without being asked. Look back at what actually happened: questions that came too
late, interruptions, work done twice, mistakes that a reviewer or the user found, slow or flaky commands,
instructions that were unclear, wrong or missing.

Suggest changes to `AGENTS.md`, the skills, hooks, checks or permissions. For each one say what happened, what
to change and what it costs. Put the most useful first and leave out what this session gives no reason for; no
suggestion is a good result if it went well. Write them into the session file under "Better next time".
Change nothing without consent.
