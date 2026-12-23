const { Events } = require("discord.js");
const config = require("../lib/config");
const local = require("../lib/local");
const { embed, enlace, nota, num, BANNER, conBanner } = require("../lib/ui");

module.exports = {
    name: Events.GuildMemberAdd,
    async execute(member) {
        const id = local.ajuste(member.guild.id, "bienvenida");
        const canal = id && (await member.guild.channels.fetch(id).catch(() => null));
        if (!canal) return;
        await canal.send({
            content: `${member}`,
            files: [BANNER],
            embeds: [conBanner(nota(embed(`👋 ¡Te damos la bienvenida a ${config.hotel.nombre}!`, `${member}, ya eres parte de la comunidad.\n\n**1.** Entra al hotel con el botón de abajo.\n**2.** Vincula tu cuenta con \`/vincular\`.\n**3.** Descubre todo lo demás con \`/ayuda\`.`).setThumbnail(member.displayAvatarURL({ size: 256 })), `Miembro n.º ${num(member.guild.memberCount)}`))],
            components: [enlace("Entrar al hotel", config.hotel.url)],
            allowedMentions: { users: [member.id] },
        });
    },
};
