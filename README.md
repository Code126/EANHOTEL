<div align="center">

<img src="recursos/banner.png" alt="EAN HOTEL" width="100%">

# 🏨 EANBOT

**El bot de Discord de [EanHotel](https://eanhotel.lol): tu hotel, también en Discord.**

![Node.js](https://img.shields.io/badge/Node.js-22.13%2B-5FA04E?logo=nodedotjs&logoColor=white)
![discord.js](https://img.shields.io/badge/discord.js-14-5865F2?logo=discord&logoColor=white)
![Polaris](https://img.shields.io/badge/Emulador-Polaris-43A821)
![Comandos](https://img.shields.io/badge/Comandos-97-F5A623)
[![Licencia](https://img.shields.io/badge/Licencia-MIT-blue)](LICENSE)

[Instalación](#-instalación) · [Comandos](#-comandos) · [Seguridad](#-seguridad) · [Problemas](#-si-algo-falla) · [Legal](#-legal) · [Jugar](https://eanhotel.lol)

</div>

## ✨ Qué hace

- 🔗 **Vincula cuentas** del hotel con Discord sin pedir nunca la contraseña.
- ⚡ **Actúa en vivo** en el hotel: alertas, créditos, placas, silencios y baneos.
- 🛡️ **Respeta los rangos**: cada orden de staff comprueba el rango real en el hotel y queda registrada.
- 🚦 **Muestra el estado del hotel**: en línea, en mantenimiento o caído.
- 🎉 **Anima la comunidad** con tickets, sorteos, eventos y encuestas.

<div align="center">
<img src="recursos/ejemplos.png" alt="Ejemplos de respuestas del bot" width="85%">
</div>

## 📋 Necesitas

- [Node.js](https://nodejs.org) 22.13 o superior.
- Un hotel con [Polaris](https://github.com/duckietm/Polaris-Emulator) funcionando, con la tabla `permission_ranks`.
- Una cuenta de administrador de su base de datos, para crear el usuario del bot.
- Permiso **Gestionar servidor** en el Discord del hotel.

> [!TIP]
> Lo mejor es instalarlo en la misma máquina que el emulador: así no hay que abrir ningún puerto.

## 🚀 Instalación

> [!IMPORTANT]
> Todas las claves las pones tú, en tu máquina. No hace falta enviárselas a nadie: el bot solo se conecta a Discord, a tu base de datos y a tu emulador.

### 1️⃣ Crea el bot en Discord

1. Entra en el [Developer Portal](https://discord.com/developers/applications) y crea una aplicación.
2. En **Bot**, activa **Server Members Intent** y guarda.
3. En **Bot > Reset Token**, copia el token. Es la clave del bot: no la compartas.

### 2️⃣ Descárgalo

Abre una terminal y ejecuta:

```bash
git clone https://github.com/Code126/EANBOT.git
cd EANBOT
npm ci
```

¿No tienes Git? Pulsa el botón verde **Code** y **Download ZIP**, descomprímelo, abre una terminal en la carpeta y ejecuta `npm ci`.

### 3️⃣ Conéctalo a tu hotel

```bash
npm run configurar
```

El asistente pregunta los datos y prueba cada conexión antes de seguir:

| Paso | Qué hace |
|---|---|
| 💬 **Discord** | Pide el token y te da el enlace para invitar al bot. |
| 🗄️ **Base de datos** | Te da el SQL para crear un usuario solo para el bot, con una contraseña aleatoria. Después eliges desde qué rango se es moderador y administrador. |
| 🎮 **RCON** | Pide la dirección, el puerto y la clave que hay en el `config.ini` de Polaris. |

Para cambiar algo más adelante, vuelve a ejecutarlo: recuerda lo anterior.

### 4️⃣ Enciéndelo

```bash
npm start
```

Una sola vez, para ponerle el banner y la descripción del hotel: `npm run perfil`.

<details>
<summary><b>Dejarlo encendido siempre</b></summary>

```bash
npm install -g pm2
pm2 start index.js --name eanbot
pm2 save
```

En Linux, ejecuta también `pm2 startup` para que arranque con el sistema.

</details>

### 5️⃣ Termina en Discord

1. En **Ajustes del servidor > Roles**, sube el rol del bot por encima de los que deba dar o moderar.
2. Usa `/configurar` para elegir los canales y los roles. El canal de `logs` debe ser privado.
3. Cada miembro del staff vincula su cuenta con `/vincular` y `/verificar`.

## 🔗 Cómo se vincula una cuenta

1. En Discord: `/vincular Pepe`. El bot responde con un código.
2. En el hotel: Pepe pone ese código en su lema.
3. En Discord: `/verificar`. Si coincide, las cuentas quedan unidas.

Solo quien puede entrar en la cuenta puede cambiar su lema, y así demuestra que es suya.

## 📖 Comandos

<details>
<summary>🏨 <b>Hotel</b> (27) · Perfiles, salas, grupos, placas, rankings y catálogo</summary>

| Comando | Qué hace |
|---|---|
| `/hotel` | Enlace y datos para entrar al hotel |
| `/estadohotel` | Comprueba si el hotel y sus conexiones funcionan |
| `/online` | Cuántos usuarios hay conectados |
| `/conectados` | Lista de usuarios conectados |
| `/perfil` | Muestra el perfil de un usuario del hotel |
| `/keko` | Muestra el keko de un usuario |
| `/comparar` | Compara a dos usuarios del hotel |
| `/placas` | Placas de un usuario |
| `/placa` | Información de una placa por su código |
| `/salas` | Salas de un usuario |
| `/sala` | Información de una sala por su ID |
| `/salaspopulares` | Salas con más gente ahora mismo |
| `/buscarsala` | Busca salas por nombre |
| `/grupo` | Información de un grupo por su ID |
| `/grupos` | Grupos de un usuario |
| `/buscargrupo` | Busca grupos por nombre |
| `/staff` | Equipo del hotel |
| `/staffonline` | Staff conectado ahora mismo |
| `/ricos` | Usuarios con más monedas |
| `/topconectados` | Usuarios con más tiempo en línea |
| `/toplogros` | Usuarios con más puntos de logros |
| `/toprespetos` | Usuarios con más respetos recibidos |
| `/nuevos` | Últimos usuarios registrados |
| `/estadisticas` | Estadísticas generales del hotel |
| `/furni` | Busca un furni por nombre |
| `/precio` | Precio de un furni en el catálogo |
| `/raros` | Últimos furnis limitados (LTD) |

</details>

<details>
<summary>👤 <b>Mi cuenta</b> (12) · Vincular la cuenta, saldo, lema, recompensa diaria y tus datos</summary>

| Comando | Qué hace |
|---|---|
| `/vincular` | Vincula tu cuenta del hotel con Discord |
| `/verificar` | Termina de vincular tu cuenta |
| `/desvincular` | Desvincula tu cuenta del hotel |
| `/privacidad` | Mira o borra los datos que el bot guarda sobre ti |
| `/micuenta` | Resumen de tu cuenta vinculada |
| `/saldo` | Tus monedas en el hotel |
| `/inventario` | Los furnis que más tienes |
| `/misamigos` | Tus amigos conectados al hotel |
| `/lema` | Cambia tu lema del hotel desde Discord |
| `/ir` | Lleva tu keko a una sala (tienes que estar conectado) |
| `/diario` | Reclama tu recompensa diaria |
| `/quien` | Qué cuenta del hotel tiene un usuario de Discord |

</details>

<details>
<summary>🛡️ <b>Staff del hotel</b> (23) · Alertas, baneos, monedas, placas y rangos en vivo</summary>

| Comando | Qué hace |
|---|---|
| `/hinfo` | Ficha de un usuario para el staff |
| `/halerta` | Envía una alerta a todo el hotel |
| `/hstaffalerta` | Envía una alerta al staff conectado al hotel |
| `/halertar` | Envía una alerta a un usuario conectado |
| `/hexpulsar` | Desconecta a un usuario del hotel |
| `/hsilenciar` | Silencia a un usuario en el hotel |
| `/hbanear` | Banea a un usuario del hotel |
| `/hdesbanear` | Quita los baneos activos de un usuario |
| `/hbaneos` | Historial de baneos de un usuario |
| `/hcreditos` | Da créditos a un usuario del hotel |
| `/hduckets` | Da duckets a un usuario del hotel |
| `/hdiamantes` | Da diamantes a un usuario del hotel |
| `/hplaca` | Da una placa a un usuario |
| `/hquitarplaca` | Quita una placa a un usuario desconectado |
| `/hrango` | Cambia el rango de un usuario |
| `/hregalo` | Envía un furni de regalo a un usuario |
| `/henviar` | Lleva a un usuario conectado a una sala |
| `/hcatalogo` | Recarga el catálogo del hotel |
| `/hfiltro` | Recarga el filtro de palabras del hotel |
| `/hclones` | Cuentas que comparten IP con un usuario |
| `/htickets` | Reportes abiertos en el hotel |
| `/hregistro` | Últimas acciones del staff con el bot |
| `/hdesvincular` | Desvincula la cuenta de hotel de un usuario de Discord |

</details>

<details>
<summary>🔨 <b>Moderación de Discord</b> (12) · Banear, aislar, advertir y limpiar</summary>

| Comando | Qué hace |
|---|---|
| `/banear` | Banea a un usuario del servidor de Discord |
| `/desbanear` | Quita el baneo a un usuario de Discord |
| `/expulsar` | Expulsa a un usuario del servidor |
| `/aislar` | Aísla temporalmente a un usuario |
| `/desaislar` | Quita el aislamiento a un usuario |
| `/advertir` | Advierte a un usuario |
| `/advertencias` | Lista las advertencias de un usuario |
| `/quitaradvertencia` | Elimina una advertencia por su número |
| `/limpiar` | Borra mensajes recientes del canal |
| `/lento` | Activa el modo lento en el canal |
| `/bloquear` | Impide escribir en este canal |
| `/desbloquear` | Permite escribir otra vez en este canal |

</details>

<details>
<summary>🎉 <b>Comunidad</b> (7) · Tickets, sorteos, eventos, anuncios y sugerencias</summary>

| Comando | Qué hace |
|---|---|
| `/configurar` | Configura los canales y roles que usa el bot |
| `/mantenimiento` | Avisa de que el hotel está en mantenimiento (el bot se pone ausente) |
| `/sugerencia` | Envía una sugerencia para el hotel |
| `/ticket` | Abre un ticket privado con el staff |
| `/sorteo` | Crea un sorteo en este canal |
| `/anuncio` | Publica un anuncio en un canal |
| `/evento` | Anuncia un evento del hotel |

</details>

<details>
<summary>🧰 <b>Utilidad</b> (16) · Recordatorios, encuestas, dados e información</summary>

| Comando | Qué hace |
|---|---|
| `/ayuda` | Lista de comandos del bot |
| `/bot` | Información del bot |
| `/servidor` | Información del servidor de Discord |
| `/usuario` | Información de un usuario de Discord |
| `/avatar` | Avatar de un usuario |
| `/banner` | Banner de un usuario |
| `/rol` | Información de un rol |
| `/canal` | Información de un canal |
| `/recordar` | Te recuerdo algo por mensaje directo |
| `/recordatorios` | Tus recordatorios pendientes |
| `/borrarrecordatorio` | Borra un recordatorio |
| `/encuesta` | Crea una encuesta |
| `/fecha` | Muestra una fecha en la hora local de cada persona |
| `/moneda` | Cara o cruz |
| `/dado` | Tira uno o varios dados |
| `/elegir` | Elige una opción al azar |

</details>

## 🚦 Estado del bot

| Hotel | Bot |
|---|---|
| Funciona | 🟢 En línea, con mensajes que van cambiando |
| En mantenimiento (`/mantenimiento`) | 🌙 Ausente |
| La base de datos o el emulador no responden | ⛔ No molestar |

## 🔒 Seguridad

> [!WARNING]
> **RCON da control total del hotel y su clave viaja sin cifrar.** No abras ese puerto a internet. Si el bot está en otra máquina, usa una red privada o una VPN.

> [!CAUTION]
> `config.json` contiene tus claves. No lo subas a ningún sitio ni lo envíes. Git ya lo ignora.

- **Qué lee:** solo las columnas de [`tablas.js`](herramientas/tablas.js). Con el usuario que crea el asistente **no puede leer** contraseñas, correos, tickets de acceso ni mensajes privados. Sí lee las IP, solo para `/hclones` y los baneos por IP, y nunca las muestra.
- **Qué escribe:** directamente, solo quita placas (`/hquitarplaca`). Todo lo demás se lo pide a Polaris por RCON.
- **Staff:** solo se puede actuar sobre rangos inferiores, y cada acción queda en `/hregistro` y en el canal de logs. Discord muestra estos comandos a quien puede aislar miembros; se cambia en **Ajustes del servidor > Integraciones**.
- **Clave de RCON:** pon una larga en `rcon.secret`. Si la web también usa RCON, necesita la misma (`RCON_SECRET`) o dejará de funcionar.
- **Copias:** guarda la carpeta `data`, que tiene los vínculos, las advertencias, los tickets y el registro del staff.
- **Un token, un bot:** no enciendas dos copias con el mismo token.

## 🩺 Si algo falla

```bash
npm run comprobar
```

Revisa Discord, la base de datos y RCON, y dice qué hay que arreglar. No cambia nada.

| Mensaje | Solución |
|---|---|
| `Used disallowed intents` | Activa **Server Members Intent** (paso 1) y guarda. |
| La base de datos no permite el acceso | Ejecuta el SQL del asistente con una cuenta de administrador. |
| `SELECT command denied` en una tabla | Al usuario del bot le falta ese permiso: repite el SQL del asistente. |
| El emulador cerró la conexión | Añade la IP del bot a `rcon.allowed` y reinicia Polaris. |
| La clave no coincide | Copia `rcon.secret` del `config.ini` al asistente. |
| Los comandos no aparecen en Discord | Reinicia Discord. Si siguen sin salir, `npm run deploy`. |

## 🔄 Actualizar

Apaga el bot y ejecuta:

```bash
git pull
npm ci
npm start
```

Si lo descargaste en ZIP, sustituye los archivos por los nuevos **sin borrar `config.json` ni la carpeta `data`**, y ejecuta `npm ci` y `npm start`.

## 🛠️ Personalizar

<details>
<summary><b>Ajustes de <code>config.json</code></b></summary>

| Ajuste | Qué es |
|---|---|
| `color` | Color principal de los mensajes. |
| `hotel` | Nombre, web y direcciones de las imágenes de kekos y placas. |
| `monedas` | Tipo de cada moneda en `users_currency` (normalmente duckets `0` y diamantes `5`). |
| `limites.monedasPorComando` | Máximo que se puede dar de una vez. |
| `diario` | Recompensa diaria. |
| `presencia` | Cada cuántos segundos cambia el estado, y `streamUrl`: el enlace de Twitch o YouTube de "Transmitiendo" (vacío para no usarlo). |
| `legal` | Enlaces a las condiciones y a la privacidad. Salen en `/privacidad` y, con `npm run perfil`, en la descripción del bot. |

Reinicia el bot después de cambiarlo.

</details>

<details>
<summary><b>Tocar el código</b></summary>

- **Comandos**: en `src/commands`. Cada archivo es una categoría. Discord permite 100 comandos y ya hay 97.
- **Eventos**: en `src/events`, un archivo por evento con `{ name, once, execute }`.
- **Diseño de los mensajes**: en `src/lib/ui.js`.
- **Estados del bot**: en `src/lib/presencia.js`.
- **Datos del hotel**: si un comando lee una columna nueva, añádela en `herramientas/tablas.js` y vuelve a dar permisos al usuario del bot.
- **Pruebas**: `npm test` ejecuta todos los comandos contra un hotel simulado.

</details>

## 📜 Legal

- [Condiciones del servicio](TERMINOS.md)
- [Política de privacidad](PRIVACIDAD.md)
- [Licencia MIT](LICENSE): cubre el código. El nombre y el logo de EanHotel no están incluidos.

Cada persona puede ver o borrar sus datos con `/privacidad`.

<details>
<summary><b>Si instalas el bot: ponlo también en Discord</b></summary>

1. Lee los dos documentos y comprueba que describen cómo lo usas tú. Eres responsable de los datos de tu copia.
2. En el [Developer Portal](https://discord.com/developers/applications), abre tu aplicación. En **General Information**, pega los enlaces en **Terms of Service URL** y **Privacy Policy URL**, y guarda.
3. Pon los mismos enlaces en `legal`, dentro de `config.json`, y ejecuta `npm run perfil`:

```json
"legal": {
    "terminos": "https://...",
    "privacidad": "https://..."
}
```

**Verificar el bot** solo es [obligatorio para pasar de 100 servidores](https://support-dev.discord.com/hc/en-us/articles/6205754771351-How-Do-I-Get-My-App-Verified). Se hace en la pestaña **App Verification** del portal, y el dueño tiene que verificar su identidad.

</details>

---

<div align="center">

**[🏨 Juega en eanhotel.lol](https://eanhotel.lol)**

<sub>Proyecto de fans, sin relación con Habbo, Sulake ni Discord.</sub>

</div>
