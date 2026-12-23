const { ActionRowBuilder, StringSelectMenuBuilder } = require("discord.js");
const { embed } = require("./ui");

const CATEGORIAS = {
    hotel: "🏨 Hotel", cuenta: "👤 Mi cuenta", staff: "🛡️ Staff del hotel",
    moderacion: "🔨 Moderación de Discord", comunidad: "🎉 Comunidad", utilidad: "🧰 Utilidad",
};
module.exports = (comandos, elegida = "hotel") => {
    const cmds = comandos.filter((c) => c.categoria === elegida);
    const menu = new StringSelectMenuBuilder().setCustomId("ayuda").setPlaceholder("Elige una categoría")
        .addOptions(Object.entries(CATEGORIAS).map(([value, label]) => ({ value, label, default: value === elegida })));
    return {
        embeds: [embed(CATEGORIAS[elegida], `Elige otra categoría en el menú de abajo.\n\n${cmds.map((c) => `**\`/${c.data.name}\`** ${c.data.description}`).join("\n")}`).setFooter({ text: `${cmds.size} comandos aquí · ${comandos.size} en total` })],
        components: [new ActionRowBuilder().addComponents(menu)],
    };
};
