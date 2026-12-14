FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package*.json ./
RUN --mount=type=secret,id=build_ca \
    if [ -f /run/secrets/build_ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/build_ca; fi && npm ci --no-audit
COPY . .
RUN npm run build && npm prune --omit=dev --offline --no-audit && \
    mkdir -p /runtime/src/services && cp src/services/mealdb.js /runtime/src/services/ && \
    mv package.json server dist node_modules /runtime/

FROM node:24-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production PORT=8080 STORAGE_BACKEND=firestore
COPY --chown=node:node --from=build /runtime/ ./
USER node
EXPOSE 8080
CMD ["node", "server/index.js"]
