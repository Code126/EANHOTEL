// npm run perfil: pone el banner, la descripción y las etiquetas del bot en Discord.
// El avatar solo se cambia si el bot todavía no tiene uno. Las imágenes están en recursos/.
const fs = require("node:fs");
const path = require("node:path");
const config = require("../src/lib/config");

const { nombre, url } = config.hotel;
const LEGAL = [["Condiciones", config.legal.terminos], ["Privacidad", config.legal.privacidad]].filter(([, u]) => u).map(([t, u]) => `[${t}](${u})`).join(" · ");
const DESCRIPCION = `🏨 **El bot oficial de ${nombre}**
Haz amigos, decora tu sala y participa en eventos.

🎮 **Juega gratis:** ${url}

🔗 Vincula tu cuenta con \`/vincular\`
📖 Mira todos los comandos con \`/ayuda\`${LEGAL ? `\n\n${LEGAL}` : ""}`;
const ETIQUETAS = ["Hotel", "Comunidad", "Juegos", "Eventos", "Moderación"];

const imagen = (f) => `data:image/png;base64,${fs.readFileSync(path.join(__dirname, "../recursos", f)).toString("base64")}`;
async function discord(ruta, body) {
    const r = await fetch(`https://discord.com/api/v10${ruta}`, {
        method: body ? "PATCH" : "GET", body: body && JSON.stringify(body), signal: AbortSignal.timeout(30000),
        headers: { Authorization: `Bot ${config.token}`, "Content-Type": "application/json" },
    });
    const datos = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(r.status === 429 ? "Has cambiado el perfil demasiadas veces. Espera un rato y repítelo." : `Discord respondió ${r.status}: ${JSON.stringify(datos.errors ?? datos.message)}`);
    return datos;
}

(async () => {
    const yo = await discord("/users/@me");
    await discord("/users/@me", { banner: imagen("banner.png"), ...(yo.avatar ? {} : { avatar: imagen("avatar.png") }) });
    await discord("/applications/@me", { description: DESCRIPCION, tags: ETIQUETAS });
    console.log(`Perfil de ${yo.username} actualizado. Si no lo ves, reinicia Discord.`);
})().catch((e) => {
    console.error(`No se pudo cambiar el perfil: ${e.message}`);
    process.exitCode = 1;
});
