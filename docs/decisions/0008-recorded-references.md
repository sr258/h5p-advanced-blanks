# 8. Record what the old versions do

Date: 2027-01-01

Status: accepted

## Context

Existing content has to look and score as before, but there were no tests that say what "before" is. The four versions
behave differently. For example, after "Check" learners can correct their answers in 1.1 and 1.2, while 1.4 and 1.5
lock them. All four build and run in one Lumi server (tried in S2).

## Decision

- Play every fixture in every old version with a browser and store the results in `tests/references`. CI plays them again
  on every push.
- Build the old versions from pinned commits into a cache, and compare the result with a pinned hash. Commit nothing of
  them.
- Where versions disagree, 1.1.0 decides for all content. The recordings of 1.4.0 and 1.5.1 show how their own content is
  read and scored. Exception: whether blanks are locked after "Check" becomes an option, and content from 1.4 and 1.5
  keeps the lock (REQ-CHK-03).
- 1.1.0 is the reference, not a limit: good ideas of the other versions can be taken over (Sebastian). That happens through
  a requirement, so propose it when a session is planned.

## Alternatives

- Commit the built old versions: works offline and can't disappear, but adds megabytes of other people's code.
- Compare by reading the old code: we had eleven suspected defects from that. All exist, but one was described
  wrongly, and playing showed more than twice as many.
- Play only in CI when something changes: changes of the harness could go unnoticed.

## Consequences

- CI takes a few minutes longer and needs GitHub and npm when the cache is empty.
- If a source repository disappears, the recordings remain but can't be repeated.
- The recordings also contain defects. Where we differ on purpose, the list in
  [testing.md](../architecture/testing.md) says so.
