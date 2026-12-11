FROM node:20-alpine

WORKDIR /app

# Install build dependencies for native modules
RUN apk add --no-cache python3 make g++

COPY package*.json ./
RUN npm install --legacy-peer-deps

COPY . .

EXPOSE 5173

# Create entrypoint script to handle volume mount issues
RUN echo '#!/bin/sh' > /entrypoint.sh && \
    echo 'if [ ! -d "node_modules/@rollup/rollup-linux-arm64-musl" ] && [ ! -d "node_modules/@rollup/rollup-linux-x64-musl" ]; then' >> /entrypoint.sh && \
    echo '  echo "Installing rollup native bindings..."' >> /entrypoint.sh && \
    echo '  rm -rf node_modules package-lock.json 2>/dev/null || true' >> /entrypoint.sh && \
    echo '  npm install --legacy-peer-deps 2>&1 | grep -v "npm notice" || true' >> /entrypoint.sh && \
    echo 'fi' >> /entrypoint.sh && \
    echo 'exec npm run dev -- --host 0.0.0.0' >> /entrypoint.sh && \
    chmod +x /entrypoint.sh

CMD ["/entrypoint.sh"]
