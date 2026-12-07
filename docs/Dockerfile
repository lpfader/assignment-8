# Build context: the repository root (docker build -f docs/Dockerfile .)

# ---- Build stage: generate the combined OpenAPI spec for every API with the root tsoa.json ----
FROM node:22-alpine AS build
ENV MONGOMS_DISABLE_POSTINSTALL=1
WORKDIR /app
# Each API has its own lockfile; install them so tsoa can resolve the types each routes.ts imports
COPY books/package.json books/package-lock.json books/
COPY orders/package.json orders/package-lock.json orders/
COPY warehouse/package.json warehouse/package-lock.json warehouse/
RUN cd books && npm ci && cd ../orders && npm ci && cd ../warehouse && npm ci
COPY tsoa.json tsconfig.json documented_types.ts ./
COPY books/ books/
COPY orders/ orders/
COPY warehouse/ warehouse/
RUN books/node_modules/.bin/tsoa spec

# ---- Runtime stage ----
FROM node:22-alpine
ENV NODE_ENV=production \
    PORT=3000
RUN npm install -g tsx@4.19.2
WORKDIR /app/docs
COPY docs/package.json docs/package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY docs/ ./
COPY --from=build /app/build/swagger.json ./swagger.json
USER node
EXPOSE 3000
CMD ["tsx", "index.ts"]
