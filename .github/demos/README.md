# Redeploying the live demos

> **Not switched on yet.** For now the demos are deployed by hand by the people
> who run the server. The tags below do nothing until the workflow's push
> trigger is restored.

Each template can run as a live demo at `https://<name>.norbix.io`
(`pawbook.norbix.io`, `electron.norbix.io`, …). This page is for people who
push to this repository: it says how a push redeploys a demo.

## Pick the demos in the commit message

| Commit message | What is redeployed |
|---|---|
| `Fix the booking form #pawbook` | `pawbook.norbix.io` |
| `New banner #pawbook #electron` | two demos |
| `New banner everywhere #all` | every demo |
| `Fix a typo in the README` | nothing: a regular commit |

Rules:

- The tag is `#` and the template's folder name, or `#all`.
- Put it after a space, in the subject line or the body. `(#pawbook)`,
  `issue #12` and `devops#384` are not tags.
- Do not start a line with the tag when you write the message in an editor:
  git removes lines that start with `#`. With `git commit -m "…"` any place works.
- When one push holds several commits, the tags of all of them count.
- Only pushes to `main` deploy. A pull request or a fork deploys nothing.

Without a commit: **Actions → Demo deploy → Run workflow**, and type the names
(`pawbook electron`) or `all`.

## What happens

1. The workflow [`demo-deploy.yml`](../workflows/demo-deploy.yml) builds the
   app's image from its `Dockerfile`, and a second image that can run
   `npm run reset -- --demo` ([`reset.Dockerfile`](reset.Dockerfile)).
2. It pushes both to the app's package
   `ghcr.io/norbix-code/demo-<name>` and moves the tags `:live` and
   `:live-reset` to them.
3. The demo server looks at those tags once a minute. When one has moved it
   swaps the running image. The old version serves until the new one answers
   `GET /api/health`. A new version that never answers is put back, and the
   demo keeps running the earlier one.

So a redeploy takes the build time plus a minute or two. The last step of the
workflow only checks that the demo still answers; it cannot tell which version
answers.

## What the workflow can and cannot do

- It can push images of this repository. That is all.
- It holds no key to the demo server and no setting of any app. The settings
  (the Norbix project's key, the demo sign-ins) live only on the server; an
  image has none of them.
- It cannot deploy an app for the first time, and it cannot change settings.
  Both are done by the people who run the server.

## Add a template to this

Nothing to change here: a top folder with a `Dockerfile` is a known name, so
`#<folder>` works at once and the image is built and pushed. The demo itself
appears when the server side lists the app (address, settings, first deploy).

The checks of the tag rules: `.github/demos/pick-apps.test.sh`.
