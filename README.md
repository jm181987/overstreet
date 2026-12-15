# OverStreet

Tienda estática de moda urbana de Rivera / Livramento. 

## Coolify

- Repositorio público: https://github.com/jm181987/overstreet
- Rama: `main`
- Build Pack: Dockerfile
- Base Directory: `/`
- Dockerfile Location: `/Dockerfile`
- Ports Exposes: `80`

Configura un dominio HTTPS y despliega. La variable de entorno de ejecución opcional `SITE_URL` (por ejemplo, `https://tu-dominio.example`, sin ruta) fija la URL canónica y las imágenes sociales; si no se define, se usa la primera URL de `COOLIFY_URL` o el origen de la petición. Redeploy al cambiar el dominio.

## Desarrollo local

```sh
docker build -t overstreet .
docker run --rm -p 8080:80 -e SITE_URL=http://localhost:8080 overstreet
```

Abre http://localhost:8080. El endpoint `/healthz` devuelve 200. Comprueba el HTML servido y `/og-image.jpg` después del despliegue público. El checkout sigue usando WhatsApp; no hay backend ni procesamiento de pagos en el sitio.

## Pedidos por WhatsApp

En Coolify, agrega la variable de entorno **de ejecución** `WHATSAPP_NUMBER` con el número del negocio en formato internacional: solo dígitos, sin signo +, espacios ni guiones. Redeploy después de guardarla. El carrito abrirá el chat directo con nombre de cada producto, cantidad, precio unitario, subtotal y total de referencia precargados; el cliente confirma el envío en WhatsApp. Si no se configura el número, se conserva el enlace corto anterior y la opción de copiar el pedido.
