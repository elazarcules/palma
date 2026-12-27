# Pull request review

## Before and after images
The workflow `.github/workflows/pr-visual-review.yml` runs when a pull request changes the synthetic demo. It builds `main` and the merged pull request, captures each screen in three views (mobile light, mobile dark, desktop light) and creates a private review artifact. A new push updates the same comment with the authenticated artifact link. Download and extract the ZIP, then open report.html locally to view the before/after images.

- The capture job has read-only access and writes screenshots, results.json, report.md and an offline report.html to the artifact. Artifacts expire after 14 days. Repository access is required.
- A separate comment job has pull-request write permission only; it posts fixed metadata and the artifact link without checking out PR code or downloading the artifact. No raw URLs, custom Git refs or public image hosting. Older refs and comments from the public era may still exist; review them separately. Screenshots must always use synthetic data only.
- The result does not block a merge. A screen that does not load is listed at the top of the comment.
- Differences of 24 pixels or fewer are treated as rendering noise.
- GitHub does not run the workflow while the pull request has merge conflicts. Pull requests from forks get the capture artifact but no comment.

Not covered: motion, open dialogs and menus, the finance sub-views, the connected version, physical devices and assistive technology.

Run it locally with two built `dist` directories:

```sh
PALMA_PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs node scripts/visual-review.mjs <base-dist> <head-dist> <output-dir>
```

## Decision
All pull requests are opened from the owner's account, and GitHub does not let an author approve their own pull request. The owner records the decision in the "החלטה" section of the pull request description. The checkbox is a record, not an enforced gate.

Review findings use one line each: `screen | what I saw | what I expected | blocking or not`.
