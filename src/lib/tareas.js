// Recordatorios y sorteos: se guardan en disco, así que sobreviven a un reinicio.
const crypto = require("node:crypto");
const local = require("./local");
const privacidad = require("./privacidad");
const { embed, limpio, aviso } = require("./ui");

async function recordar(client, r) {
    local.ejecutar("DELETE FROM recordatorios WHERE id = ?", r.id);
    const usuario = await client.users.fetch(r.user_id);
    await usuario.send({ embeds: [embed("⏰ Recordatorio", `Me pediste que te recordara esto:\n>>> ${r.texto}`)] }).catch(async () => {
        // Mensajes directos cerrados: se avisa en el canal, sin revelar el texto.
        const canal = await client.channels.fetch(r.channel_id);
        await canal.send({ content: `<@${r.user_id}>, tenías un recordatorio, pero tienes los mensajes directos cerrados.`, allowedMentions: { users: [r.user_id] } });
    });
}

async function terminarSorteo(client, s) {
    if (!local.ejecutar("UPDATE sorteos SET terminado = 1 WHERE message_id = ? AND terminado = 0", s.message_id).changes) return;
    const bolsa = local.todas("SELECT user_id FROM participantes WHERE message_id = ?", s.message_id).map((p) => p.user_id);
    const ganadores = [];
    while (bolsa.length && ganadores.length < s.ganadores) ganadores.push(bolsa.splice(crypto.randomInt(bolsa.length), 1)[0]);
    const canal = await client.channels.fetch(s.channel_id);
    const texto = ganadores.length ? `🏆 ${ganadores.length === 1 ? "Ganador" : "Ganadores"}: ${ganadores.map((g) => `<@${g}>`).join(", ")}` : "No participó nadie.";
    const mensaje = await canal.messages.fetch(s.message_id).catch(() => null);
    await mensaje?.edit({ embeds: [embed("🎉 Sorteo terminado", `### ${limpio(s.premio)}\n${texto}`, "ok")], components: [] });
    await canal.send({ content: ganadores.map((g) => `<@${g}>`).join(" ") || undefined, embeds: [aviso(`🎉 Sorteo de **${limpio(s.premio)}** terminado.\n${texto}`)], allowedMentions: { users: ganadores } });
}

async function revisar(client) {
    const ahora = Math.floor(Date.now() / 1000);
    const trabajos = [
        ...local.todas("SELECT * FROM recordatorios WHERE fecha <= ?", ahora).map((r) => () => recordar(client, r)),
        ...local.todas("SELECT * FROM sorteos WHERE fecha <= ? AND terminado = 0", ahora).map((s) => () => terminarSorteo(client, s)),
    ];
    for (const t of trabajos) await t().catch((e) => console.error("[tareas]", e.message));
}

function iniciar(client) {
    const limpiar = () => { try { privacidad.limpiar(); } catch (e) { console.error("[limpieza]", e.message); } };
    limpiar();
    setInterval(limpiar, 6 * 3600_000);
    let ocupado = false;
    setInterval(async () => {
        if (ocupado) return;
        ocupado = true;
        await revisar(client).finally(() => (ocupado = false));
    }, 10_000);
}
module.exports = { iniciar, revisar };
