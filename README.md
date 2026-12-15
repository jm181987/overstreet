# OverStreet

Tienda de moda urbana con panel de administración y PostgreSQL.

## Coolify

- Repositorio: https://github.com/jm181987/overstreet
- Rama: main
- Build Pack: Dockerfile
- Base Directory: /
- Dockerfile Location: /Dockerfile
- Ports Exposes: 80
- Health check: /healthz
- Configurar dominio HTTPS.

Variables de entorno de **ejecución**, no de build:
- DATABASE_URL: URI PostgreSQL del negocio. Configurar TLS con sslmode=verify-full y un host/certificado válido si el proveedor lo permite.
- ADMIN_EMAIL: correo del administrador inicial.
- ADMIN_PASSWORD: contraseña inicial (mínimo 10 caracteres; elegir una contraseña fuerte y cambiarla desde el panel).
- SITE_URL: dominio público HTTPS (recomendado).
- WHATSAPP_NUMBER: número internacional sin +, espacios ni guiones (opcional; por defecto 555599430697).

No guardes secretos en GitHub. El usuario PostgreSQL necesita permisos para crear tablas e índices en la base existente. No se eliminan tablas existentes; se usan nombres os_*. La inicialización importa los nueve productos originales una única vez. Cambiar ADMIN_PASSWORD en Coolify no sobrescribe una cuenta ya creada; utiliza el cambio de contraseña del panel. Las fotos subidas se guardan en PostgreSQL (hasta 4 por producto, 5 MB cada una), por lo que no se necesita un volumen de Docker. Realiza copias de seguridad de la base. El panel está en /admin. Los cambios de catálogo se ven al recargar la tienda. El módulo Fotos de la landing permite reemplazar las 12 imágenes de marca, portada, categorías, kit y galería y restaurarlas individualmente. Las personalizaciones se guardan en la tabla os_landing_photos, creada automáticamente al iniciar; no se necesita ejecutar SQL ni añadir volúmenes. Las fotos originales se conservan como respaldo. Las imágenes del catálogo, el favicon y la tarjeta Open Graph se gestionan por separado. El checkout sigue usando WhatsApp y no procesa pagos. El número de WhatsApp predeterminado es 555599430697. Puedes reemplazarlo con WHATSAPP_NUMBER; el carrito precarga el pedido y los demás enlaces abren el mismo chat.

## Desarrollo local

docker build -t overstreet .
docker run --rm -p 8080:80 --env-file .env overstreet

Accede a http://localhost:8080 y /admin. Para producción usa HTTPS.
