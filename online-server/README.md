# Diego FIFA Cup Online

Servidor independiente de salas privadas mediante Cloudflare Durable Objects y WebSockets. El anfitrión ejecuta el motor original; el invitado envía controles y recibe estados. No se almacenan cuentas. Las salas caducan a las dos horas. El modo individual no depende del servidor. Despliegue: `npx wrangler deploy` desde este directorio.
