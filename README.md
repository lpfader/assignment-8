# McMasterful Books: Assignment 8

## File map

```text
.
├── books/                          # Books service (catalog API, Mongo/RabbitMQ, Dockerfile)
├── orders/                         # Orders service (orders API, Mongo/RabbitMQ, Dockerfile)
├── warehouse/                      # Warehouse service (shelf inventory API, Mongo/RabbitMQ, Dockerfile)
├── docs/                           # Swagger / OpenAPI docs service (Dockerfile)
├── front-end/                      # Front-end Dockerfile (copies adapter/ into UI image)
├── adapter/                        # TypeScript adapter used by the front-end
├── nginx/                          # Reverse proxy Dockerfile
├── nginx.conf                      # Nginx routing rules (routes /, /docs, and /api/*)
├── docker-compose.yaml             # Dev compose setup (mounts local source folders)
├── build.docker-compose.yaml       # Builds and runs all 6 service Dockerfiles locally
├── production.docker-compose.yaml  # Runs published images from ghcr.io
├── documented_types.ts             # Shared TypeScript types across services
├── package.json                    # Root npm workspace scripts and devDependencies
├── .github/workflows/              # ci.yml and publish.yml workflows
└── mcmasteful-book-list.txt        # Example JSON list of books
```

## The big idea

Each part of the website is packed into a **Docker image**. 

GitHub builds these boxes automatically and stores them online, so anyone can download and run them.

## The parts of the website

The website is made of six parts, and each one now has its own box:

- **books**: keeps the list of books
- **orders**: keeps track of orders
- **warehouse**: keeps track of how many books are on each shelf
- **docs**: a page describing how to talk to books, orders and warehouse
- **front-end**: the website you see in your browser (with your `adapter` code)
- **nginx**: the "front door" that sends each visitor to the right part

## What was changed, step by step

### Step 1: Settings can be changed from outside

Before, the address of each database and of the message system (RabbitMQ) was typed straight into the code. Now the code first checks for a setting passed in when the box starts, and only uses the old address if there isn't one. This lets the same box work anywhere.

Changed: `index.ts`, `src/database_access.ts` and `src/messaging.ts` in each part.

### Step 2: Edited the package lists

There's `package-lock.json` files in the src, books, orders, warehouse and docs folders. Packing a box uses the list exactly as written, so it failed until the missing items were added.

Ampqlib had to be added to the lockfiles. Was in pakacg but not added and also needed to create docs file.

### Step 3: Packing instructions for each box

For books, orders and warehouse, packing happens in two rounds:

1. Get all the tools and generate some files the part needs.
2. Start a fresh, smaller box and put in only what is needed to run. The tools from round 1 are left behind.

### Step 4: Run the boxes alone

`build.docker-compose.yaml` packs all six boxes and starts them together, along with the databases and RabbitMQ. To run:

```sh
docker compose -f build.docker-compose.yaml up --build
```

Then open http://localhost:8080.

One fix was needed here. books and orders were giving up because RabbitMQ was slow to start. Now they wait until RabbitMQ is ready, and they restart if they stop.

### Step 5: GitHub builds the boxes automatically

`.github/workflows/publish.yml` tells GitHub to pack all six boxes every time you push code, and store them online at `ghcr.io/lpfader/assignment-8`.

Each box gets labels (called **tags**) so you can pick which version to use:

- the branch name, e.g. `main`
- a short code for the exact commit, e.g. `sha-7b5527a`
- `latest`, for the newest version on `main`
- when you publish a release such as `v1.0.0`, also `1.0.0`, `1.0` and `v1.0.0`

### Step 6: Run the boxes stored online

`production.docker-compose.yaml` is like the file from step 4, but it downloads the finished boxes from GitHub instead of packing them. You can copy this one file to any computer with Docker and run:

```sh
docker compose -f production.docker-compose.yaml up
```

To run a specific release instead of the newest `main`:

```sh
TAG=1.0.0 docker compose -f production.docker-compose.yaml up
```

Boxes stored on GitHub start out private. First, either make the six packages public in their settings on GitHub, or sign in with `docker login ghcr.io`.

## Not gonna lie, Claude found a bug apparently

When an order is completed, the warehouse saves the wrong number of books on the shelf. With 5 books on a shelf and 2 taken off, it says 2 are left instead of 3. This bug isn't part of this assignment, so it hasn't been fixed. It's in `warehouse/src/remove_from_shelf.ts`.
