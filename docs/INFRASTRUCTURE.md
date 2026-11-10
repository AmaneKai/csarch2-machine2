# Infrastructure and Deployment

The site is a static Svelte + Vite build. GitHub Actions validates every change, then deploys
`master` to Vercel itself (headless deploy). There is no server and no database.

## 1. Pipeline

| Phase               | Workflow                                | Trigger                        | Responsibilities                                                        |
| :------------------ | :-------------------------------------- | :----------------------------- | :---------------------------------------------------------------------- |
| **Validation (CI)** | `.github/workflows/ci.yml`              | Push or PR to `master`         | Biome lint, Biome format check, svelte-check, build, tests              |
| **Deployment (CD)** | `.github/workflows/cd.yml`              | After CI passes on `master`    | Strip `.git`, `vercel pull`, `vercel build`, `vercel deploy --prebuilt` |
| **QA handoff**      | `.github/workflows/qa-handoff.yml`      | Commit with `#qa` on `master`  | Set `qa-pending`, assign the author, comment                            |
| **Flag cleanup**    | `.github/workflows/cleanup-handoff.yml` | Commit with `#cleanup`         | Set `completed`, comment, close the issue                               |
| **Labels**          | `.github/workflows/labels.yml`          | Change to `.github/labels.yml` | Create or update the kanban labels                                      |

CI and CD run in one chain: the `deploy` job in `ci.yml` calls `cd.yml` only when every check
passes. A commit message with `#skip` does not deploy. Use it for docs and workflow changes.

> **The headless Vercel workaround**
> On the Hobby plan, Vercel blocks deploys from a private repository when a collaborator (not
> the account owner) pushes. The pipeline avoids this. It deletes the `.git` folder before the
> upload, so Vercel treats the build as the owner's personal upload. Vercel's own Git deploys are
> turned off (`git.deploymentEnabled: false` in `vercel.json`) so the site deploys only once.

```bash
rm -rf .git
```

## 2. One-time setup (repository admin)

1. Create the Vercel project. Run `bunx vercel link` in the repo and answer the prompts, or
   import the repo in the dashboard. Do not rely on the dashboard's Git deploys.
2. Read the IDs from `.vercel/project.json` (`orgId` and `projectId`). The file is gitignored.
3. Create a Vercel token at <https://vercel.com/account/tokens>.
4. In GitHub, open **Settings > Secrets and variables > Actions** and add:
   - Secret `VERCEL_TOKEN`
   - Variable `VERCEL_ORG_ID`
   - Variable `VERCEL_PROJECT_ID`
5. Open **Actions** and run **Sync Labels** once, so the five status labels exist.
6. Create a **GitHub Project** (Board layout) for the kanban board. See `CONTRIBUTING.md`.
7. Put the Vercel URL in the repository **About > Website** field. The course requires it.

The repository can stay private for now. Make it public, or add the instructor, before submission.

## 3. Environments

| Environment    | GitHub scope | URL                                       | Branch   |
| :------------- | :----------- | :---------------------------------------- | :------- |
| **Production** | `production` | `https://<project-name>.vercel.app` (TBD) | `master` |

The `production` environment is created by GitHub on the first run. Repository-level secrets and
variables work for it, so you do not have to create the environment by hand.

## 4. Configuration

| Name                  | Kind     | Purpose                                                                  |
| :-------------------- | :------- | :----------------------------------------------------------------------- |
| `VERCEL_TOKEN`        | Secret   | Deployment authorization                                                 |
| `VERCEL_ORG_ID`       | Variable | Vercel account (scope) the deploy goes to                                |
| `VERCEL_PROJECT_ID`   | Variable | Vercel project the deploy goes to                                        |
| `VITE_FEATURE_<NAME>` | Variable | Feature flag, read at build time. `true` turns it on. See `.env.example` |

## 5. Safety

| Feature         | Mechanism                  | Benefit                                         |
| :-------------- | :------------------------- | :---------------------------------------------- |
| **Concurrency** | `cancel-in-progress: true` | Stops out-of-order runs and saves build minutes |
| **Gatekeeping** | `needs: [validate]`        | Blocks deployment when any check fails          |
