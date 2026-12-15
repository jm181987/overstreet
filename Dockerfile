FROM alpine:3.22 AS artwork
RUN apk add --no-cache python3 py3-pillow font-dejavu
WORKDIR /site
COPY site/ /site/
COPY scripts/artwork.py /tmp/artwork.py
RUN python3 /tmp/artwork.py

FROM node:24-alpine
WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev --no-audit --no-fund
COPY --from=artwork /site/ ./site/
COPY server.mjs seed.json ./
RUN node --check server.mjs && node --check site/admin.js
ENV NODE_ENV=production
ENV PORT=80
EXPOSE 80
USER node
HEALTHCHECK --interval=30s --timeout=5s --start-period=45s --retries=3 CMD wget -q -O /dev/null http://127.0.0.1:80/healthz || exit 1
CMD ["node","server.mjs"]
