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
# Cài thẳng bản LibreOffice CHÍNH THỨC từ documentfoundation.org (KHÔNG dùng
# `apt-get install libreoffice` nữa) — gói LibreOffice trong apt của Debian
# bookworm bị khoá cứng ở nhánh cũ (7.4.7.2, phát hành 2022), và bản này có
# bug phân trang footnote thật: khi 1 chú thích chân trang nằm sát mép trang,
# nó LẶP LẠI nguyên văn chú thích đó ở đầu trang kế tiếp (xem PDF của tài
# liệu Bộ luật Hình sự 2015 trên production, chú thích số 3/4 lặp y hệt ở 2
# trang liền nhau) — vừa làm PDF trông vỡ bố cục, vừa từng làm sai lệch cả
# việc cuộn tới đúng Điểm khi bấm trích dẫn (nội dung chú thích lặp chèn
# thêm 1 cụm "...năm 2018." ngay trước Điểm thật, khớp nhầm pattern dò ranh
# giới khoản kế tiếp bên citation-match.ts — xem comment ở
# findNextClauseBoundary). Bản LibreOffice mới (26.2.6 "Still" — nhánh ổn
# định khuyến nghị cho production, không phải "Fresh") không còn lặp footnote
# kiểu này. ARG để dễ bump version sau này mà không phải sửa lại toàn bộ khối
# lệnh cài đặt.
#
# dpkg -i thẳng vào bộ .deb chính thức (không qua apt repo — TDF không publish
# apt repo công khai cho mọi bản) rồi `apt-get install -f` để apt tự kéo nốt
# các thư viện hệ thống còn thiếu mà dpkg báo lỗi. `|| true` sau dpkg -i vì
# bước này GẦN NHƯ LUÔN báo lỗi thiếu dependency trước khi apt -f install
# chạy — đó là luồng cài đặt bình thường, không phải dấu hiệu cài thất bại
# thật (thất bại thật sẽ lộ ra ở bước sau, khi soffice không chạy được).
#
# Các lib runtime liệt kê thẳng dưới đây (libxinerama1...libx11-xcb1) đã
# NGHIỆM lại bằng `ldd soffice.bin` sau khi cài — --headless vẫn link tới
# X11/đồ hoạ (không mở cửa sổ nhưng vẫn cần lib), và libnss3/libnspr4 là NSS
# (Network Security Services của Mozilla — soffice.bin đòi đúng tên
# libssl3.so/libnssutil3.so..., KHÔNG PHẢI libssl.so.3 của OpenSSL dù tên rất
# giống nhau, dễ nhầm). Thiếu bất kỳ lib nào trong nhóm này thì soffice.bin tự
# thoát ngay khi khởi động với lỗi "error while loading shared libraries",
# không phải lỗi convert — image gốc `apt-get install libreoffice` không cần
# khai riêng vì apt tự resolve toàn bộ Depends, còn cài thẳng .deb từ TDF thì
# 1 số lib này chỉ là runtime dlopen (không khai trong .deb's Depends) nên
# `apt-get install -f` ở dưới không tự kéo được, phải liệt kê tay.
#
# The build matching the machine's architecture: x86_64 on the servers and
# the Linux machine, aarch64 on an Apple Silicon Mac (Docker runs arm64
# images there). Fetching only the x86_64 build made dpkg fail on the Mac,
# and the `|| true` above let the image build anyway with no LibreOffice in
# it — every document preview, DOCX attachment and Word export then failed
# with "spawn libreoffice ENOENT". `soffice --version` stops the build
# instead when LibreOffice did not end up installed and runnable.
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
ARG LIBREOFFICE_VERSION=26.2.7
RUN apt-get update && apt-get install -y --no-install-recommends \
        wget \
        ca-certificates \
        fonts-noto-core \
        libxinerama1 \
        libxrandr2 \
        libxrender1 \
        libxext6 \
        libx11-xcb1 \
        libcairo2 \
        libcups2 \
        libglu1-mesa \
        libsm6 \
        libdbus-glib-1-2 \
        libnss3 \
        libnspr4 \
    && case "$(dpkg --print-architecture)" in \
         amd64) LO_DIR=x86_64; LO_ARCH=x86-64 ;; \
         arm64) LO_DIR=aarch64; LO_ARCH=aarch64 ;; \
         *) echo "No LibreOffice build for $(dpkg --print-architecture)" >&2; exit 1 ;; \
       esac \
    && wget -q "https://download.documentfoundation.org/libreoffice/stable/${LIBREOFFICE_VERSION}/deb/${LO_DIR}/LibreOffice_${LIBREOFFICE_VERSION}_Linux_${LO_ARCH}_deb.tar.gz" \
    && tar -xzf "LibreOffice_${LIBREOFFICE_VERSION}_Linux_${LO_ARCH}_deb.tar.gz" \
    && (dpkg -i LibreOffice_*_Linux_${LO_ARCH}_deb/DEBS/*.deb || true) \
    && apt-get install -y -f --no-install-recommends \
    && ln -sf /opt/libreoffice*/program/soffice /usr/bin/soffice \
    && soffice --version \
    && rm -rf "LibreOffice_${LIBREOFFICE_VERSION}_Linux_${LO_ARCH}_deb.tar.gz" LibreOffice_*_Linux_${LO_ARCH}_deb \
    && apt-get purge -y wget \
    && apt-get autoremove -y \
    && rm -rf /var/lib/apt/lists/*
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
