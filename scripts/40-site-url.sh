#!/bin/sh
set -eu
src=/opt/overstreet/index.html
dest=/usr/share/nginx/html/index.html
cp "$src" "$dest"
origin="${SITE_URL:-${COOLIFY_URL:-}}"
origin="${origin%%,*}"
origin="${origin%/}"
if [ -n "$origin" ]; then
    if printf '%s' "$origin" | grep -Eq '^https?://[A-Za-z0-9.-]+(:[0-9]+)?$'; then
        sed "s|__SITE_URL__|$origin|g" "$src" > "$dest"
    else
        echo "OverStreet: URL inválida; usando el origen HTTP de la petición." >&2
    fi
fi
