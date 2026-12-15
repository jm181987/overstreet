FROM alpine:3.22 AS artwork
RUN apk add --no-cache python3 py3-pillow font-dejavu
WORKDIR /site
COPY site/ /site/
COPY scripts/artwork.py /tmp/artwork.py
RUN python3 /tmp/artwork.py
FROM nginx:alpine
COPY nginx/default.conf /etc/nginx/conf.d/default.conf
COPY --from=artwork /site/ /usr/share/nginx/html/
COPY site/index.html /opt/overstreet/index.html
COPY scripts/40-site-url.sh /docker-entrypoint.d/40-site-url.sh
RUN chmod +x /docker-entrypoint.d/40-site-url.sh
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 CMD wget -q -O /dev/null http://127.0.0.1/healthz || exit 1
