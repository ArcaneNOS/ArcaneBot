import { EmbedBuilder } from "discord.js";
import { createRequestCloseTicketActionRow } from "./components";

interface TicketDetails {
  readonly ownerId: string;
  readonly supportRoleIds: readonly string[];
  readonly inGameUsername: string;
  readonly issue: string;
  readonly imageUrl?: string;
}

export function createTicketWelcomeMessage(details: TicketDetails) {
  const mentions = details.supportRoleIds.map((roleId) => `<@&${roleId}>`);
  mentions.push(`<@${details.ownerId}>`);
  const embed = new EmbedBuilder()
    .setTitle("Ticket Opened")
    .setDescription(
      "Support request submitted from the ticket form. A team member will answer here when available."
    )
    .setColor(0xf1c40f)
    .addFields(
      { name: "In-Game Username", value: details.inGameUsername, inline: true },
      { name: "Issue", value: details.issue, inline: false }
    )
    .setTimestamp();
  if (details.imageUrl) embed.setImage(details.imageUrl);
  return {
    content: mentions.join(" "),
    embeds: [embed],
    components: [createRequestCloseTicketActionRow()]
  };
}
