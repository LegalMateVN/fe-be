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
# devDependencies (ts-node, tsconfig-paths) stay in THIS stage on purpose —
# this stage doubles as the migration-runner image (see docker-compose.yml's
# "migrate" service), which needs ts-node + the raw src/ tree to run
# `npm run migration:run` (data-source.ts's migrations glob points at
# src/database/migrations/*, not dist/ — see comment there). Pruning moved to
# the production stage below so the final app image stays just as small.

# ---- production ----
FROM node:22-slim AS production
WORKDIR /app
ENV NODE_ENV=production

# Bắt buộc cho DocumentConversionService (convert DOCX/TXT sang PDF để xem
# trước — xem document-conversion.service.ts) — image gốc không có sẵn, thiếu
# dòng này thì mọi lần xem trước DOCX đều lỗi "spawn libreoffice ENOENT".
#
# fonts-noto-core — CHỈ 1 font duy nhất thay Times New Roman (không cài thêm
# fonts-liberation nữa — xem lịch sử: từng thử Liberation Serif trước vì
# tương thích số đo tốt hơn, nhưng nó thiếu 1 số ký tự tiếng Việt có dấu, nên
# LibreOffice tự trộn thêm Noto Serif cho riêng những ký tự đó. TRỘN 2 FONT
# CÓ CHIỀU CAO DÒNG KHÁC NHAU trong cùng 1 đoạn văn khiến LibreOffice tính
# sai độ cao dòng/ngắt trang, làm PDF xuất ra vỡ bố cục — trang gần như
# trống, nội dung rải rác khắp nơi). Dùng NHẤT QUÁN 1 mình Noto Serif (đủ
# toàn bộ ký tự tiếng Việt, "No Tofu" đúng nghĩa đen) đánh đổi số đo không
# khớp Times New Roman tuyệt đối, lấy lại bố cục trang ổn định — ưu tiên bố
# cục đúng hơn là giống hệt font gốc.
RUN apt-get update && apt-get install -y --no-install-recommends libreoffice fonts-noto-core && rm -rf /var/lib/apt/lists/*
COPY docker/times-new-roman-vietnamese-fallback.conf /etc/fonts/local.conf

COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY package.json ./
# Drop devDependencies here instead — keeps the already-compiled bcrypt
# binary from the build stage (avoids recompiling/needing build tools again)
# while still shipping a production-only node_modules in the final image.
RUN npm prune --omit=dev

EXPOSE 3000

CMD ["node", "dist/main"]
