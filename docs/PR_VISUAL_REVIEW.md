# Pull request review

## Before and after images
The workflow `.github/workflows/pr-visual-review.yml` runs when a pull request changes the synthetic demo. It builds `main` and the merged pull request, captures each screen in three views (mobile light, mobile dark, desktop light) and posts one comment with the screens that changed. A new push updates the same comment.

- The capture job has read-only access. A separate job publishes the images and does not run pull request code.
- Images are stored at `refs/visual-review/pr-<number>`, outside the branch list. Each run replaces them. The repository is public, so the images are public. They contain synthetic data only.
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
