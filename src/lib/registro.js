// Registro de acciones de staff: base de datos local + canal de logs.
const local = require("./local");
const { embed, campos, limpio } = require("./ui");

async function enCanal(guild, contenido) {
    const id = local.ajuste(guild.id, "logs");
    if (!id) return;
    const canal = await guild.channels.fetch(id).catch(() => null);
    await canal?.send({ embeds: [contenido] }).catch((e) => console.error("[logs]", e.message));
}
async function registrar(i, staff, accion, objetivo, detalle = "") {
    local.ejecutar("INSERT INTO registro (fecha, discord_id, staff, accion, objetivo, detalle) VALUES (?, ?, ?, ?, ?, ?)", Math.floor(Date.now() / 1000), i.user.id, staff, accion, objetivo, detalle);
    await enCanal(i.guild, campos(embed(`🛡️ ${accion}`, null, /^(Banear|Desconectar|Silenciar|Quitar placa|Desvincular)/.test(accion) ? "sancion" : undefined), { "👮 Staff": `**${limpio(staff)}**\n<@${i.user.id}>`, "🎯 Objetivo": limpio(objetivo), "📝 Detalle": limpio(detalle) }).setTimestamp());
}
module.exports = { registrar, enCanal };
