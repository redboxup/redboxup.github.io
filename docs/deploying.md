# Deploying

## The short version

```bash
git add -A && git commit -m "describe the change" && git push
```

That's it. Pushing to `main` builds and publishes the site. Live at
<https://redboxup.github.io> about a minute later.

## How it works

`.github/workflows/deploy.yml` runs on every push to `main`:

1. Installs Hugo (pinned to the version in the workflow's `HUGO_VERSION`).
2. Runs `hugo --minify` with the base URL supplied by the Pages action.
3. Uploads `public/` as a Pages artifact.
4. A second job publishes that artifact.

Nothing is committed by the build. `public/` is generated and gitignored — the
repo holds source only.

## Checking a deploy

```bash
gh run list --workflow="Deploy site" --limit 3   # recent runs
gh run watch <run-id> --exit-status              # follow one to completion
gh run view <run-id>                             # summary, including why it failed
```

## Configuration that already exists

Set once, in November 2026. Recorded here because it's invisible in the repo and
confusing if it ever gets changed:

- **Pages source is "GitHub Actions"**, not a branch. The API calls this
  `build_type: workflow`. It was previously `legacy` with source
  `branch: gh-pages`, left over from al-folio's deploy.
  ```bash
  gh api repos/redboxup/redboxup.github.io/pages   # inspect
  ```
- **Hugo version is pinned** in `deploy.yml` to match what's installed locally,
  so the site builds identically in both places. Bump it deliberately, not
  automatically.

## The trap that cost us an hour

**Symptom:** the workflow fails, but the `build` job succeeded. The error is:

```
Branch "main" is not allowed to deploy to github-pages due to environment protection rules.
The deployment was rejected or didn't satisfy other protection rules.
```

**This is not a build failure.** The site compiled fine. The `github-pages`
*environment* has a deployment branch policy, and while Pages was serving from
`gh-pages`, that policy allowed only `gh-pages`.

**Cause of the confusion:** switching Pages to `build_type: workflow` adds `main`
to the allowlist automatically — but it won't rescue a run that already started
under the old policy. So the fix looks like it didn't work.

**Fix:** re-run the workflow.

```bash
gh workflow run "Deploy site" --ref main
```

**To check the policy directly:**

```bash
gh api repos/redboxup/redboxup.github.io/environments/github-pages/deployment-branch-policies
```

`main` must be in the list. The stale `gh-pages` entry is harmless.

## Known warning, not a problem

The Actions log shows:

> Node.js 20 is deprecated. The following actions target Node.js 20 but are being
> forced to run on Node.js 24: actions/checkout@v4, actions/configure-pages@v5,
> actions/upload-artifact@v4

This comes from GitHub's own actions, not from this site. It's a warning and the
deploy succeeds. Fix by bumping the action versions in `deploy.yml` when
convenient; nothing breaks in the meantime.

## Building locally

```bash
hugo server        # dev server, live-reloads, shows drafts
hugo               # production build into public/
```

If the browser shows a stale page, the fingerprinted CSS filename should have
changed — that's what `fingerprint` in `layouts/baseof.html` is for. A hard
refresh clears it.
