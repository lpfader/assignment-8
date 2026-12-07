# McMasterful Books: Assignment 8

Assignment 8 packages each service as a Docker image, publishes the images to GitHub's container registry, and runs the site from the published images.

The changes below are listed in the order to commit them. Each step works on its own, and the files for each step are listed so you can add them separately (`git add <files>`). Nothing has been committed yet.

## Step 1: Read connection settings from environment variables

**Why:** an image is built once and run in many places, so hostnames can't be hard-coded. Every setting falls back to its old value, so nothing changes when the variables aren't set.

| File | Before | After |
| --- | --- | --- |
| `books/src/database_access.ts` | `(global as any).MONGO_URI as string ?? 'mongodb://mongo-books'` | `(global as any).MONGO_URI as string ?? process.env.MONGO_URI ?? 'mongodb://mongo-books'` |
| `orders/src/database_access.ts` | same, with `mongodb://mongo-order` | adds `process.env.MONGO_URI` the same way |
| `warehouse/src/database_access.ts` | same, with `mongodb://mongo-warehouse` | adds `process.env.MONGO_URI` the same way |
| `books/src/messaging.ts`, `orders/src/messaging.ts`, `warehouse/src/messaging.ts` | `amqp.connect("amqp://rabbitmq")` | `amqp.connect(process.env.RABBITMQ_URL ?? "amqp://rabbitmq")` |
| `books/index.ts`, `orders/index.ts`, `warehouse/index.ts`, `docs/index.ts` | `server(3000)` | `server(Number(process.env.PORT ?? 3000))` |

In the three `database_access.ts` files, the comment above `uri` was also reworded to describe the new order. The test-only global `MONGO_URI` is still checked first, so the tests keep using their in-memory database.

Files: the 10 files in the table.

## Step 2: Bring the lockfiles up to date

**Why:** `amqplib` and `@types/amqplib` were added to each `package.json` without updating the lockfiles. The root lockfile was also missing the `docs` workspace. The Dockerfiles use `npm ci`, which refuses to install when `package.json` and the lockfile disagree. CI didn't catch this because it runs `npm install`.

**What changed:** entries were only added; no existing package version changed. The additions are `amqplib` 0.10.9, `@types/amqplib` 0.10.4 and their small dependencies (`buffer-more-ints`, `url-parse`, `querystringify`, `requires-port`), plus the `docs` workspace in the root lockfile. They were generated with `npm install --package-lock-only` on Node 22, the version the images use.

Files: `package-lock.json`, `books/package-lock.json`, `orders/package-lock.json`, `warehouse/package-lock.json`, `docs/package-lock.json`.

## Step 3: Dockerfiles

All Dockerfiles are built from the repository root (`docker build -f books/Dockerfile .`). The APIs import `../../documented_types.ts`, so the image keeps the repository's folder layout: `/app/books` next to `/app/documented_types.ts`.

**`books/Dockerfile`, `orders/Dockerfile`, `warehouse/Dockerfile`** (identical apart from the service name) have two stages:

1. **Build stage** (`node:22-alpine`): installs every package with `npm ci`, copies the source, and runs `npx tsoa spec-and-routes` to generate `build/routes.ts` and `build/swagger.json`. `MONGOMS_DISABLE_POSTINSTALL=1` stops the test-only MongoDB download.
2. **Runtime stage** (`node:22-alpine`): installs `tsx` globally, installs only production packages (`npm ci --omit=dev`), copies the source and the generated `build/` folder from stage 1, and runs `tsx index.ts` as the unprivileged `node` user on port 3000. Default `MONGO_URI`, `RABBITMQ_URL` and `PORT` values are set with `ENV`. The finished image is about 358 MB.

**`docs/Dockerfile`:** the build stage installs the three APIs' packages and runs `tsoa spec` with the root `tsoa.json`, producing one combined spec for all three APIs. The runtime stage copies that spec in as `docs/swagger.json` (replacing the committed copy inside the image), so the image no longer needs a `build/` folder on your machine.

**`front-end/Dockerfile`:** starts from the course's `mcmasterful-books-docker:main` image and copies `adapter/` to `/source/adapter`, which that image loads when it starts.

**`nginx/Dockerfile`:** copies `nginx.conf` into `nginx:alpine`. The assignment doesn't ask for this one. It means `production.docker-compose.yaml` works on its own when copied out of the repository, without needing `nginx.conf` beside it.

**`.dockerignore`:** keeps `node_modules`, `build`, `client`, coverage, `.git`, `.github`, `.devcontainer` and the compose files out of the build context. This speeds up builds and stops your local `node_modules` from overwriting the ones installed in the image.

Files: `books/Dockerfile`, `orders/Dockerfile`, `warehouse/Dockerfile`, `docs/Dockerfile`, `front-end/Dockerfile`, `nginx/Dockerfile`, `.dockerignore`.

## Step 4: Compose file that builds from the Dockerfiles

**`build.docker-compose.yaml`** is a copy of `docker-compose.yaml` that uses `build:` sections instead of mounting folders into `node:22`. Run it with:

```sh
docker compose -f build.docker-compose.yaml up --build
```

Differences from `docker-compose.yaml`:

- Each service builds from its Dockerfile, and no folders are mounted.
- Each API sets `MONGO_URI` and `RABBITMQ_URL` explicitly under `environment:`.
- **RabbitMQ healthcheck:** books and orders were exiting with "Couldn't connect in time" because RabbitMQ takes longer to start than their 10 one-second retries allow. RabbitMQ now has a healthcheck (`rabbitmq-diagnostics -q ping`), and the APIs wait for it with `condition: service_healthy`. They also have `restart: unless-stopped`. The original `docker-compose.yaml` still has this problem and was left unchanged.
- nginx also waits for `docs`.

Files: `build.docker-compose.yaml`.

## Step 5: Publish workflow

**`.github/workflows/publish.yml`** runs on every push and whenever a release is published. It builds the six images in parallel (`books`, `orders`, `warehouse`, `docs`, `front-end`, `nginx`) and pushes each to `ghcr.io/lpfader/assignment-8/<service>`, signing in with the built-in `GITHUB_TOKEN` (`packages: write` permission).

| When | Tags added |
| --- | --- |
| Every push | the branch name (e.g. `main`) and `sha-<short commit id>` |
| Push to `main` | `latest` |
| Release `v1.2.3` | `1.2.3`, `1.2` and `v1.2.3` |

It uses GitHub's build cache, so later builds are faster. The existing `ci.yml` is unchanged.

Files: `.github/workflows/publish.yml`.

## Step 6: Production compose file

**`production.docker-compose.yaml`** is the same as `build.docker-compose.yaml`, except each service uses a published `image:` instead of `build:`. It needs no other files from the repository.

```sh
docker compose -f production.docker-compose.yaml up              # latest main images
TAG=1.0.0 docker compose -f production.docker-compose.yaml up    # a release's images
```

Images on GitHub's registry start out private. Before running this, either make the six packages public in each package's settings on GitHub, or run `docker login ghcr.io`.

Files: `production.docker-compose.yaml`.

## Step 7: This README

Replaces the course template's two-line README.

Files: `README.md`.

## How it was tested

`build.docker-compose.yaml` was built and run locally. Through nginx on http://localhost:8080:

- the website and `/docs` returned 200, and the docs listed the routes of all three APIs
- a book was created and listed
- 5 copies were put on a shelf
- an order for 2 copies was placed and fulfilled (201)
- the fulfilment message went from orders through RabbitMQ to the warehouse

The three APIs type-check with no errors in the changed files. The publish workflow and `production.docker-compose.yaml` have not been run yet, because they need the commits pushed to GitHub.

## Known issue (not changed)

`warehouse/src/remove_from_shelf.ts` saves `numberOfBooks` (the number removed) instead of `newCopiesOnShelf` (the number left). In the test above, 5 copies minus 2 left 2 on the shelf instead of 3. This bug was already there and is outside this assignment, so it was left alone.
