# ---- build ----
FROM node:22-alpine AS build
WORKDIR /app

# NEXT_PUBLIC_* được Next.js bake thẳng vào bundle ngay trong bước
# `npm run build` bên dưới — phải nhận qua build-arg (docker-compose.yml
# truyền vào ở build.args), KHÔNG thể set bằng `environment:` của service lúc
# chạy container (không ảnh hưởng gì tới file đã build sẵn). .dockerignore
# loại toàn bộ .env* khỏi build context nên đặt qua ARG là cách duy nhất còn
# lại để đưa giá trị này vào lúc build.
ARG NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

# ---- production ----
# next.config.ts sets output: "standalone" — .next/standalone is a
# self-contained server, no node_modules needed at runtime.
FROM node:22-alpine AS production
WORKDIR /app
ENV NODE_ENV=production \
    PORT=3001 \
    HOSTNAME=0.0.0.0

COPY --from=build /app/public ./public
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static

EXPOSE 3001

CMD ["node", "server.js"]
