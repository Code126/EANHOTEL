const { SlashCommandBuilder, InteractionContextType } = require("discord.js");

/**
 * Crea un comando con barra.
 * Extras: hotel (necesita MySQL), rcon (necesita RCON), staff ("moderador" | "administrador"),
 * permiso (permiso de Discord), privado (solo lo ve quien lo usa), espera (defer), cooldown (segundos).
 */
function comando(nombre, descripcion, opciones, ejecutar, extra = {}) {
    const data = new SlashCommandBuilder().setName(nombre).setDescription(descripcion).setContexts(InteractionContextType.Guild);
    opciones?.(data);
    if (extra.permiso) data.setDefaultMemberPermissions(extra.permiso);
    return { data, ejecutar, cooldown: 3, ...extra, espera: extra.espera ?? Boolean(extra.hotel || extra.rcon || extra.staff) };
}

const texto = (b, n, d, { req = true, max, min } = {}) =>
    b.addStringOption((o) => {
        o.setName(n).setDescription(d).setRequired(req);
        if (max) o.setMaxLength(max);
        if (min) o.setMinLength(min);
        return o;
    });
const elegir = (b, n, d, valores, req = true) =>
    b.addStringOption((o) => o.setName(n).setDescription(d).setRequired(req).addChoices(Object.entries(valores).map(([name, value]) => ({ name, value }))));
const entero = (b, n, d, min, max, req = true) => b.addIntegerOption((o) => o.setName(n).setDescription(d).setRequired(req).setMinValue(min).setMaxValue(max));
const usuario = (b, n, d, req = true) => b.addUserOption((o) => o.setName(n).setDescription(d).setRequired(req));
const habbo = (b, req = true, n = "usuario") => texto(b, n, "Nombre del usuario en el hotel", { req, max: 25 });

module.exports = { comando, texto, elegir, entero, usuario, habbo };
