// Comunidad: ajustes del servidor, tickets, sorteos y anuncios.
const { ActionRowBuilder, ButtonBuilder, ButtonStyle, ChannelType, PermissionFlagsBits: P } = require("discord.js");
const config = require("../lib/config");
const local = require("../lib/local");
const { enCanal } = require("../lib/registro");
const { ErrorUsuario } = require("../lib/errores");
const { mantenimiento, actualizar } = require("../lib/presencia");
const { comando, texto, elegir, entero } = require("../lib/comando");
const { limpio, fecha, embed, nota, enlace, campos, responder, duracion } = require("../lib/ui");

const boton = (id, etiqueta, estilo) => new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId(id).setLabel(etiqueta).setStyle(estilo));
const canalTexto = (b, n, d, req = false) => b.addChannelOption((o) => o.setName(n).setDescription(d).setRequired(req).addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement));
const NOMBRES = { bienvenida: "👋 Bienvenida", logs: "📜 Registro", sugerencias: "💡 Sugerencias", tickets: "🎫 Tickets", staff: "🛡️ Rol de staff", verificado: "✅ Rol de verificado" };
const AJUSTES = { bienvenida: "canal", logs: "canal", sugerencias: "canal", tickets: "categoria", staff: "rol", verificado: "rol" };

module.exports = [
    comando("configurar", "Configura los canales y roles que usa el bot", (b) => {
        canalTexto(b, "bienvenida", "Canal de bienvenidas");
        canalTexto(b, "logs", "Canal privado para el registro del staff");
        canalTexto(b, "sugerencias", "Canal de sugerencias");
        b.addChannelOption((o) => o.setName("tickets").setDescription("Categoría donde se crean los tickets").addChannelTypes(ChannelType.GuildCategory));
        b.addRoleOption((o) => o.setName("staff").setDescription("Rol que atiende los tickets"));
        b.addRoleOption((o) => o.setName("verificado").setDescription("Rol para quien vincula su cuenta del hotel"));
    }, async (i) => {
        const rol = i.options.getRole("verificado");
        if (rol && (rol.managed || rol.id === i.guildId || rol.permissions.any([P.Administrator, P.ManageGuild, P.ManageRoles, P.ManageChannels, P.ManageMessages, P.ManageWebhooks, P.BanMembers, P.KickMembers, P.ModerateMembers, P.MentionEveryone]))) throw new ErrorUsuario("El rol de verificado no puede tener permisos de moderación ni ser un rol automático.");
        for (const clave of Object.keys(AJUSTES)) {
            const valor = i.options.get(clave)?.value;
            if (valor) local.guardarAjuste(i.guildId, clave, valor);
        }
        const ver = (clave) => { const v = local.ajuste(i.guildId, clave); return v ? (AJUSTES[clave] === "rol" ? `<@&${v}>` : `<#${v}>`) : "⚪ Sin configurar"; };
        await responder(i, campos(embed("⚙️ Configuración", "Usa las opciones de `/configurar` para cambiar cada valor."), Object.fromEntries(Object.keys(AJUSTES).map((c) => [NOMBRES[c], ver(c)]))), true);
    }, { permiso: P.ManageGuild }),

    comando("mantenimiento", "Avisa de que el hotel está en mantenimiento (el bot se pone ausente)", (b) => { elegir(b, "estado", "Activar o quitar", { Activar: "activar", Quitar: "quitar" }); texto(b, "mensaje", "Lo que se verá en el estado del bot", { req: false, max: 100 }); }, async (i) => {
        if (config.guildId && i.guildId !== config.guildId) throw new ErrorUsuario("Este comando solo funciona en el servidor oficial.");
        const activar = i.options.getString("estado") === "activar";
        const mensaje = i.options.getString("mensaje") ?? "Hotel en mantenimiento. ¡Volvemos pronto!";
        activar ? mantenimiento.activar(mensaje) : mantenimiento.quitar();
        await actualizar(i.client);
        await enCanal(i.guild, embed(activar ? "🔧 Mantenimiento activado" : "✅ Mantenimiento terminado", `Por ${i.user}`, activar ? "aviso" : "ok").setTimestamp());
        await responder(i, activar ? embed("🔧 Mantenimiento activado", `> ${limpio(mensaje)}\n\nCuando termine, usa \`/mantenimiento\` y elige **Quitar**.`, "aviso") : embed("✅ Mantenimiento terminado", "El bot vuelve a seguir el estado real del hotel.", "ok"));
    }, { espera: true, permiso: P.ManageGuild }),

    comando("sugerencia", "Envía una sugerencia para el hotel", (b) => texto(b, "texto", "Tu sugerencia", { min: 10, max: 1500 }), async (i) => {
        const id = local.ajuste(i.guildId, "sugerencias");
        const canal = id && (await i.guild.channels.fetch(id).catch(() => null));
        if (!canal) throw new ErrorUsuario("El canal de sugerencias no está configurado.");
        const m = await canal.send({ embeds: [nota(embed("💡 Nueva sugerencia", `>>> ${i.options.getString("texto")}`), "Vota con 👍 o 👎").setAuthor({ name: i.user.tag, iconURL: i.user.displayAvatarURL() }).setTimestamp()] });
        await responder(i, `✅ Sugerencia enviada: ${m.url}`);
        for (const r of ["👍", "👎"]) await m.react(r).catch(() => {});
    }, { espera: true, privado: true, cooldown: 60 }),

    comando("ticket", "Abre un ticket privado con el staff", (b) => texto(b, "asunto", "¿En qué te ayudamos?", { max: 300 }), async (i) => {
        const [categoria, rol] = [local.ajuste(i.guildId, "tickets"), local.ajuste(i.guildId, "staff")];
        if (!categoria || !rol) throw new ErrorUsuario("Los tickets no están configurados todavía.");
        const previo = local.una("SELECT channel_id FROM tickets WHERE guild_id = ? AND user_id = ?", i.guildId, i.user.id);
        if (previo) {
            if (await i.guild.channels.fetch(previo.channel_id).catch(() => null)) throw new ErrorUsuario(`Ya tienes un ticket abierto: <#${previo.channel_id}>`);
            local.ejecutar("DELETE FROM tickets WHERE channel_id = ?", previo.channel_id);
        }
        const ver = [P.ViewChannel, P.SendMessages, P.ReadMessageHistory, P.AttachFiles];
        const canal = await i.guild.channels.create({
            name: `ticket-${i.user.username}`, type: ChannelType.GuildText, parent: categoria,
            permissionOverwrites: [{ id: i.guildId, deny: [P.ViewChannel] }, { id: i.user.id, allow: ver }, { id: rol, allow: ver }, { id: i.client.user.id, allow: [...ver, P.ManageChannels] }],
        });
        local.ejecutar("INSERT INTO tickets VALUES (?, ?, ?, ?)", canal.id, i.guildId, i.user.id, Math.floor(Date.now() / 1000));
        await canal.send({ content: `${i.user} <@&${rol}>`, embeds: [nota(embed("🎫 Ticket abierto", `Hola, ${i.user}. El staff te atenderá aquí en cuanto pueda.\n\n**Asunto**\n>>> ${i.options.getString("asunto")}`).setThumbnail(i.user.displayAvatarURL()), "Cuando esté resuelto, pulsa Cerrar ticket")], components: [boton("cerrarticket", "Cerrar ticket", ButtonStyle.Danger)], allowedMentions: { users: [i.user.id], roles: [rol] } });
        await responder(i, `✅ Ticket abierto: ${canal}`);
    }, { espera: true, privado: true, cooldown: 30 }),

    comando("sorteo", "Crea un sorteo en este canal", (b) => { texto(b, "premio", "Premio", { max: 200 }); texto(b, "duracion", "Ejemplos: 30m, 1d", { max: 20 }); entero(b, "ganadores", "Número de ganadores", 1, 20, false); }, async (i) => {
        const premio = i.options.getString("premio");
        const fin = Math.floor(Date.now() / 1000) + duracion(i.options.getString("duracion"), 60 * 86400);
        const n = i.options.getInteger("ganadores") ?? 1;
        const m = await i.channel.send({ embeds: [nota(campos(embed("🎉 ¡Sorteo!", `### ${limpio(premio)}\nPulsa el botón para participar.`), { "🏆 Ganadores": n, "⏳ Termina": `${fecha(fin)}\n${fecha(fin, "f")}`, "🙋 Organiza": `${i.user}` }), "Pulsa otra vez para salir")], components: [boton("sorteo", "🎉 Participar", ButtonStyle.Primary)] });
        local.ejecutar("INSERT INTO sorteos (message_id, channel_id, premio, ganadores, fecha) VALUES (?, ?, ?, ?, ?)", m.id, i.channelId, premio, n, fin);
        await responder(i, "✅ Sorteo creado.");
    }, { espera: true, privado: true, permiso: P.ManageEvents }),

    comando("anuncio", "Publica un anuncio en un canal", (b) => { canalTexto(b, "canal", "Canal", true); texto(b, "titulo", "Título", { max: 200 }); texto(b, "mensaje", "Mensaje (usa \\n para saltos de línea)", { max: 3000 }); b.addAttachmentOption((o) => o.setName("imagen").setDescription("Imagen opcional")); }, async (i) => {
        const imagen = i.options.getAttachment("imagen");
        if (imagen && !imagen.contentType?.startsWith("image/")) throw new ErrorUsuario("El archivo adjunto tiene que ser una imagen.");
        const e = embed(`📢 ${i.options.getString("titulo")}`, i.options.getString("mensaje").replaceAll("\\n", "\n")).setTimestamp();
        if (imagen) e.setImage(`attachment://${imagen.name}`);
        const m = await i.options.getChannel("canal").send({ embeds: [e], files: imagen ? [{ attachment: imagen.url, name: imagen.name }] : [] });
        await responder(i, `✅ Anuncio publicado: ${m.url}`);
    }, { espera: true, privado: true, permiso: P.ManageGuild }),

    comando("evento", "Anuncia un evento del hotel", (b) => { texto(b, "nombre", "Nombre del evento", { max: 150 }); texto(b, "empieza_en", "Ejemplos: 15m, 2h", { max: 20 }); texto(b, "premio", "Premio", { req: false, max: 200 }); entero(b, "sala", "ID de la sala", 1, 2147483647, false); b.addRoleOption((o) => o.setName("avisar").setDescription("Rol al que avisar")); }, async (i) => {
        const inicio = Math.floor(Date.now() / 1000) + duracion(i.options.getString("empieza_en"), 60 * 86400);
        const rol = i.options.getRole("avisar");
        const sala = i.options.getInteger("sala");
        await responder(i, {
            content: rol ? `${rol}` : undefined,
            embeds: [campos(embed(`🎪 ${i.options.getString("nombre")}`, "¡Os esperamos en el hotel!"), { "🕒 Empieza": `${fecha(inicio)}\n${fecha(inicio, "f")}`, "🎁 Premio": limpio(i.options.getString("premio")), "🚪 Sala": sala ? `\`/ir ${sala}\`` : "Se anunciará", "🙋 Organiza": `${i.user}` })],
            components: [enlace("Entrar al hotel", config.hotel.url)],
            allowedMentions: { roles: rol && rol.id !== i.guildId ? [rol.id] : [] },
        });
    }, { permiso: P.ManageEvents }),
];
