# Build context: the repository root (docker build -f nginx/Dockerfile .)
# Bakes the routing config into the image so production.docker-compose.yaml needs no files from the repo.
FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
