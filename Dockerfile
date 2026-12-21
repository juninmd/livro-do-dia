FROM oven/bun:1-alpine
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile --production
COPY src ./src
ENV DB_PATH=/data/store.db
RUN addgroup -S app && adduser -S -G app app \
  && mkdir -p /data && chown -R app:app /app /data
USER app
CMD ["bun", "run", "src/index.ts", "--post"]
