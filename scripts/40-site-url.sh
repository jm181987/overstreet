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

# Número internacional de WhatsApp (solo dígitos, sin + ni espacios).
number="${WHATSAPP_NUMBER:-}"
if printf '%s' "$number" | grep -Eq '^[1-9][0-9]{6,14}$'; then
    sed -i "s|__WHATSAPP_NUMBER__|$number|g" "$dest"
else
    sed -i 's|__WHATSAPP_NUMBER__||g' "$dest"
    echo "OverStreet: configura WHATSAPP_NUMBER para precargar el pedido en el chat." >&2
fi
