# ---- build ----
FROM node:22-slim AS build
WORKDIR /app

# python3/make/g++ let node-gyp compile bcrypt's native binding when no
# prebuilt binary matches this image's Node ABI/glibc.
RUN apt-get update && apt-get install -y --no-install-recommends \
        python3 \
        make \
        g++ \
    && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build
# Drop devDependencies now that dist/ exists, keeping the already-compiled
# bcrypt binary — avoids recompiling (and needing build tools) in the next stage.
RUN npm prune --omit=dev

# ---- production ----
FROM node:22-slim AS production
WORKDIR /app
ENV NODE_ENV=production

COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY package.json ./

EXPOSE 3000

CMD ["node", "dist/main"]
