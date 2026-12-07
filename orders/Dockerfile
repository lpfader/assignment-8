# Build context: the repository root (docker build -f orders/Dockerfile .)
# The service imports ../../documented_types.ts, so we keep the repo layout: /app/orders + /app/documented_types.ts

# ---- Build stage: install all dependencies and generate the tsoa routes and spec ----
FROM node:22-alpine AS build
# Skip the MongoDB binary download from mongodb-memory-server (only needed for tests)
ENV MONGOMS_DISABLE_POSTINSTALL=1
WORKDIR /app/orders
COPY orders/package.json orders/package-lock.json ./
RUN npm ci
COPY documented_types.ts /app/
COPY orders/ ./
RUN npx tsoa spec-and-routes

# ---- Runtime stage: production dependencies, sources and the generated build/ folder ----
FROM node:22-alpine
ENV NODE_ENV=production \
    PORT=3000 \
    MONGO_URI=mongodb://mongo-order \
    RABBITMQ_URL=amqp://rabbitmq
RUN npm install -g tsx@4.19.2
WORKDIR /app/orders
COPY orders/package.json orders/package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY documented_types.ts /app/
COPY orders/ ./
COPY --from=build /app/orders/build ./build
USER node
EXPOSE 3000
CMD ["tsx", "index.ts"]
