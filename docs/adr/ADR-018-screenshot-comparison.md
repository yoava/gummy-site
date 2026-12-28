# ADR-018 — Screenshot comparison

**Status:** accepted (owner, 2026-12-28), Light tier (two-way door)

## Decision

Each pull request builds `main` as it is and as it would be after the merge in one CI job, takes every page of both in the same Chrome (390 and 1440 px, light and dark), and compares them pixel by pixel. The job summary lists the views that differ and any new or removed page; the before, after and diff pictures, and those of new and removed pages, are kept for 7 days. The job first tries the comparison on small pictures with a known difference, since matching pictures never reach it. A view that cannot be compared, or whose images do not decode, is listed with the pictures there are and fails the job, after the rest is compared. A difference does not fail the job and the job is not a required check. A build that breaks, or a page that asks for a missing file, does fail it. A page of `main` that does so is a warning in the summary instead, because its pictures cannot be trusted.

## Why

- Nothing to maintain: no baseline pictures in the repository, and none to refresh when the runner's Chrome or fonts change.
- Both sides come from the same machine, so an unchanged page matches exactly: two builds of one commit gave 0 of 68 views different (macOS, 2026-12-24).
- No new package: Playwright and Chrome are already used by the accessibility check (ADR-014), and the browser does the comparing.
- Most visual changes here are intended, so a red check would only teach people to ignore it.

## Options rejected

- **Baselines committed to the repository:** megabytes of pictures in a public history, refreshed in every visual change.
- **A hosted service (Percy, Chromatic):** an account and a third party for 17 pages.
- **No comparison (as it was):** a style change that leaks to another page goes unseen.

## Review

When a leaked visual change reaches the live site although the job showed it: then make it a gate that needs an approval.
