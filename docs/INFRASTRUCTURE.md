# Infrastructure and Deployment

The site is a static Svelte + Vite build. GitHub Actions validates every change and deploys
`master` to Cloudflare Pages. There is no server and no database.

## 1. Pipeline

| Phase               | Workflow                                | Trigger                        | Responsibilities                                |
| :------------------ | :-------------------------------------- | :----------------------------- | :---------------------------------------------- |
| **Validation (CI)** | `.github/workflows/ci.yml`              | Push or PR to `master`         | Lint, format check, type check, build, tests    |
| **Deployment (CD)** | `.github/workflows/cd.yml`              | After CI passes on `master`    | Build with the Pages base path, deploy to Pages |
| **QA handoff**      | `.github/workflows/qa-handoff.yml`      | Commit with `#qa` on `master`  | Set `qa-pending`, assign the author, comment    |
| **Flag cleanup**    | `.github/workflows/cleanup-handoff.yml` | Commit with `#cleanup`         | Set `completed`, comment, close the issue       |
| **Labels**          | `.github/workflows/labels.yml`          | Change to `.github/labels.yml` | Create or update the kanban labels              |

CI and CD run in one chain: `deploy` in `ci.yml` calls `cd.yml` only when every check passes.
A commit message with `#skip` does not deploy. Use it for docs and workflow changes.

## 2. One-time setup (repository admin)

1. In Cloudflare, create a Pages project (Direct Upload). Note its name.
2. Create a Cloudflare API token with the **Cloudflare Pages: Edit** permission.
3. In GitHub, open **Settings > Secrets and variables > Actions** and add:
   - Secret `CLOUDFLARE_API_TOKEN`
   - Secret `CLOUDFLARE_ACCOUNT_ID`
   - Variable `CLOUDFLARE_PROJECT_NAME`
4. Open **Actions** and run **Sync Labels** once, so the five status labels exist.
5. Create a **GitHub Project** (Board layout) for the kanban board. See `CONTRIBUTING.md`.
6. Put the Cloudflare URL in the repository **About > Website** field. The course requires it.

The repository can stay private for now. Cloudflare does not need a public repository because
GitHub Actions uploads the build. Make it public, or add the instructor, before submission.

## 3. Environments

| Environment    | URL                                 | Branch   |
| :------------- | :---------------------------------- | :------- |
| **Production** | `https://<project>.pages.dev` (TBD) | `master` |

## 4. Configuration

| Name                      | Where                      | Purpose                                              |
| :------------------------ | :------------------------- | :--------------------------------------------------- |
| `CLOUDFLARE_API_TOKEN`    | GitHub secret              | Lets `cd.yml` deploy                                 |
| `CLOUDFLARE_ACCOUNT_ID`   | GitHub secret              | Selects the Cloudflare account                       |
| `CLOUDFLARE_PROJECT_NAME` | GitHub variable            | Selects the Pages project                            |
| `VITE_FEATURE_<NAME>`     | `.env.local`, `cd.yml` env | Feature flag. `true` turns it on. See `.env.example` |

To turn a flag on in production, add `VITE_FEATURE_<NAME>: 'true'` to the `Build` step `env` in
`cd.yml`. The flag is read at build time, so a rebuild is needed.

## 5. Safety

| Feature         | Mechanism                  | Benefit                                         |
| :-------------- | :------------------------- | :---------------------------------------------- |
| **Concurrency** | `cancel-in-progress: true` | Stops out-of-order runs and saves build minutes |
| **Gatekeeping** | `needs: [validate]`        | Blocks deployment when any check fails          |
