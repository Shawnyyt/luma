FROM redis/redis-stack-server:latest AS builder

RUN set -ex; \
    apt-get update; \
    apt-get install -y --no-install-recommends ca-certificates cmake gcc g++ git make; \
    rm -rf /var/lib/apt/lists/*; \
    git clone https://github.com/aviggiano/redis-roaring.git /tmp/redis-roaring; \
    cd /tmp/redis-roaring; \
    bash configure.sh; \
    mkdir -p build; \
    cd build; \
    cmake ..; \
    make -j"$(nproc)"; \
    ls -lh /tmp/redis-roaring/build/libredis-roaring.so

FROM redis/redis-stack-server:latest

COPY --from=builder /tmp/redis-roaring/build/libredis-roaring.so /opt/redis-stack/lib/libredis-roaring.so
