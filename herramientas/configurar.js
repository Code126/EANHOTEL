// npm run configurar: asistente que pregunta, prueba cada conexión y guarda config.json.
// Las claves se quedan en este equipo: solo se usan para conectar con Discord y con el hotel.
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const readline = require("node:readline");
const p = require("./pruebas");
const { sqlUsuario } = require("./tablas");

const raiz = path.join(__dirname, "..");
const archivo = process.env.EANBOT_CONFIG ?? path.join(raiz, "config.json");
const leer = (f) => JSON.parse(fs.readFileSync(f, "utf8").replace(/^\uFEFF/, ""));
const base = leer(path.join(raiz, "config.example.json"));
const previa = fs.existsSync(archivo) ? leer(archivo) : {};
const c = { ...base, ...previa };
for (const k of ["hotel", "mysql", "rcon", "rangos", "monedas", "limites", "diario", "presencia", "legal"]) c[k] = { ...base[k], ...previa[k] };

// --- Preguntas ---
const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const escribir = rl._writeToOutput?.bind(rl);
let oculto = false;
// Con "oculto" solo se dibuja la pregunta, nunca lo que se teclea.
if (escribir) rl._writeToOutput = (t) => escribir(!oculto || /^[\r\n]+$/.test(t) ? t : t.startsWith(rl.getPrompt()) ? rl.getPrompt() : "");
const lineas = [], esperando = [];
rl.on("line", (l) => (esperando.length ? esperando.shift()(l) : lineas.push(l)));
rl.on("close", () => { if (!terminado) { console.log("\nCancelado. No se ha guardado nada."); process.exit(1); } });
let terminado = false;

const siguiente = () => (lineas.length ? Promise.resolve(lineas.shift()) : new Promise((r) => esperando.push(r)));
async function pregunta(texto, defecto = "", secreta = false) {
    const pista = defecto === "" ? "" : secreta ? " [Enter para dejar la actual]" : ` [${defecto}]`;
    rl.setPrompt(`${texto}${pista}: `);
    rl.prompt();
    oculto = secreta;
    const r = (await siguiente()).trim();
    if (secreta && !rl.terminal) process.stdout.write("\n");
    oculto = false;
    return r || String(defecto);
}
async function siNo(texto, defecto) {
    const r = (await pregunta(`${texto} (s/n)`, defecto ? "s" : "n")).toLowerCase();
    return r.startsWith("s") || r.startsWith("y");
}
async function numero(texto, defecto, min, max) {
    for (;;) {
        const n = Number(await pregunta(texto, defecto || ""));
        if (Number.isInteger(n) && n >= min && n <= max) return n;
        console.log(`  Escribe un número entre ${min} y ${max}.`);
    }
}
const titulo = (t) => console.log(`\n=== ${t} ===`);

async function pasoDiscord() {
    titulo("1 de 3: Discord");
    console.log("Crea una aplicación en https://discord.com/developers/applications, entra en Bot,\nactiva Server Members Intent y copia el token (Reset Token).");
    let d;
    for (;;) {
        c.token = await pregunta("Token del bot (no se ve al escribir)", c.token, true);
        try {
            d = await p.discord(c.token);
            console.log(`  [OK] ${d.nombre}`);
            if (!d.faltan.length) break;
            console.log(`  Falta activar y guardar en Discord: ${d.faltan.join(", ")}`);
            await pregunta("Pulsa Enter cuando este hecho");
        } catch (e) { console.log(`  [FALLO] ${e.message}`); c.token = ""; }
    }
    while (!d.servidores.length) {
        console.log(`\nEl bot no está en ningún servidor. Invítalo con este enlace:\n${d.invitacion}`);
        await pregunta("Pulsa Enter cuando este dentro");
        d = await p.discord(c.token).catch(() => d);
    }
    console.log("\nServidores donde está el bot:");
    d.servidores.forEach((s, i) => console.log(`  ${i + 1}. ${s.name}`));
    const actual = d.servidores.findIndex((s) => s.id === c.guildId);
    c.guildId = d.servidores[(await numero("Servidor oficial del hotel", actual < 0 ? 1 : actual + 1, 1, d.servidores.length)) - 1].id;
}

async function pasoBase() {
    titulo("2 de 3: Base de datos del hotel");
    const m = c.mysql;
    for (;;) {
        m.host = await pregunta("Dirección", m.host);
        m.port = await numero("Puerto", m.port, 1, 65535);
        m.database = await pregunta("Nombre de la base de datos", m.database);
        if (await siNo("¿Crear un usuario solo para el bot, con permisos mínimos? (recomendado)", !m.user)) {
            const local = ["127.0.0.1", "localhost", "::1"].includes(m.host);
            const origenes = local ? ["localhost", "127.0.0.1"] : [await pregunta("IP desde la que se conectara el bot")];
            const clave = crypto.randomBytes(24).toString("base64url");
            try {
                const sql = sqlUsuario({ base: m.database, usuario: "eanbot", clave, origenes });
                console.log(`\nEjecuta esto en la base de datos con una cuenta de administrador\n(HeidiSQL, phpMyAdmin o la consola). Ya incluye una contraseña aleatoria:\n\n${sql}\n`);
                m.user = "eanbot";
                m.password = clave;
                await pregunta("Pulsa Enter cuando lo hayas ejecutado");
            } catch (e) { console.log(`  [FALLO] ${e.message}`); continue; }
        } else {
            m.user = await pregunta("Usuario", m.user);
            m.password = await pregunta("Contraseña (no se ve al escribir)", m.password, true);
        }
        try {
            const r = await p.baseDatos(m);
            if (r.problemas.length) {
                console.log("  [FALLO] Hay tablas que el bot no puede leer:");
                r.problemas.forEach((x) => console.log(`    - ${x}`));
            } else {
                console.log("  [OK] Conexión, tablas y permisos correctos");
                if (r.sobra) console.log("  [AVISO] Este usuario puede leer las contraseñas; es mejor usar uno con permisos mínimos.");
                m.activado = true;
                console.log("\nRangos del hotel:");
                r.rangos.forEach((x) => console.log(`  ${x.id}. ${x.rank_name}${x.hidden_rank ? " (oculto)" : ""}`));
                const existe = async (texto, defecto) => {
                    for (;;) {
                        const n = await numero(texto, defecto, 1, 100000);
                        if (r.rangos.some((x) => x.id === n)) return n;
                        console.log("  Ese rango no existe.");
                    }
                };
                console.log("Moderador: avisar, expulsar, silenciar y banear. Administrador: ademas, monedas, placas,\nrangos y alertas a todo el hotel. Vale desde el rango que elijas hacia arriba.");
                c.rangos.moderador = await existe("Moderador, desde el rango", c.rangos.moderador);
                for (;;) {
                    c.rangos.administrador = await existe("Administrador, desde el rango", c.rangos.administrador);
                    if (c.rangos.administrador >= c.rangos.moderador) return;
                    console.log("  Tiene que ser igual o superior al de moderador.");
                }
            }
        } catch (e) { console.log(`  [FALLO] ${p.explicar(e)}`); }
        if (!(await siNo("¿Volver a intentarlo?", true))) { m.activado = false; return; }
    }
}

async function pasoRcon() {
    titulo("3 de 3: Emulador (RCON)");
    console.log("Los datos están en el config.ini de Polaris: rcon.host, rcon.port, rcon.allowed y rcon.secret.");
    const r = c.rcon;
    for (;;) {
        r.host = await pregunta("Dirección", r.host);
        r.port = await numero("Puerto", r.port, 1, 65535);
        r.secreto = await pregunta("Clave rcon.secret (vacío si no hay; \"-\" para borrarla)", r.secreto, true);
        if (r.secreto === "-") r.secreto = "";
        try {
            await p.rcon(r);
            r.activado = true;
            console.log("  [OK] Conexión y clave correctas");
            if (!r.secreto) console.log(`  [AVISO] RCON no tiene clave. Puedes usar esta en rcon.secret (y en la web, si usa RCON):\n          ${crypto.randomBytes(24).toString("base64url")}\n          Después reinicia el emulador y repite este asistente.`);
            return;
        } catch (e) { console.log(`  [FALLO] ${e.message}`); }
        if (!(await siNo("¿Volver a intentarlo?", true))) { r.activado = false; return; }
    }
}

(async () => {
    console.log("Asistente de EANBOT. Enter acepta el valor entre corchetes. Ctrl+C cancela sin guardar.");
    await pasoDiscord();
    await pasoBase();
    await pasoRcon();
    titulo("Extra");
    c.diario.activado = await siNo("¿Activar la recompensa diaria (/diario)?", c.diario.activado);
    if (c.diario.activado) c.diario.creditos = await numero("Créditos por día", c.diario.creditos, 1, 1000000);
    c.limites.monedasPorComando = await numero("Máximo de monedas que un administrador puede dar de una vez", c.limites.monedasPorComando, 1, 1000000);

    // Se escribe aparte y se renombra, para no dejar nunca un archivo a medias.
    fs.writeFileSync(`${archivo}.tmp`, JSON.stringify(c, null, 4) + "\n", { mode: 0o600 });
    fs.renameSync(`${archivo}.tmp`, archivo);
    terminado = true;
    rl.close();
    console.log("\nGuardado en config.json. No lo compartas: contiene las claves.");
    console.log(c.mysql.activado && c.rcon.activado ? "Enciende el bot con: npm start\n" : "Queda algo sin conectar. Revisalo con: npm run comprobar\n");
})().catch((e) => { terminado = true; console.error("Error:", e.message); process.exit(1); });
