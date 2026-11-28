import {
    system,
    Player,
    CommandPermissionLevel,
    CustomCommandParamType,
    CustomCommandStatus,
    world,
} from "@minecraft/server";
import { ActionFormData, MessageFormData } from "@minecraft/server-ui";
import "./event/chat.js";

function getTagRankName(tag) {
    return tag.split(":").slice(2).join(":");
}

system.beforeEvents.startup.subscribe((event) => {
    event.customCommandRegistry.registerCommand(
        {
            name: "nexus:chatrank_help",
            description: "Get help for the ChatRank system.",
            permissionLevel: CommandPermissionLevel.GameDirectors,
            cheatsRequired: false,
        },
        (origin) => {
            if (
                !(origin.sourceEntity instanceof Player) ||
                origin.sourceEntity.commandPermissionLevel === CommandPermissionLevel.Any
            ) {
                return { status: CustomCommandStatus.Failure };
            }
            system.run(() => helpUI(origin.sourceEntity));
            return { status: CustomCommandStatus.Success };
        }
    );

    event.customCommandRegistry.registerCommand(
        {
            name: "nexus:chatrank_add",
            description: "Add rank to a player.",
            permissionLevel: CommandPermissionLevel.GameDirectors,
            cheatsRequired: false,
            mandatoryParameters: [
                {
                    name: "player",
                    type: CustomCommandParamType.PlayerSelector,
                },
                {
                    name: "rank",
                    type: CustomCommandParamType.String,
                },
            ],
            optionalParameters: [
                {
                    name: "weight",
                    type: CustomCommandParamType.Float,
                },
            ],
        },
        (origin, players, rank, weight) => {
            if (!players || players.length === 0) {
                return result(CustomCommandStatus.Failure, "No matching players found.", origin);
            }

            const finalWeight = weight ?? 1;
            const targetTag = `rank:${finalWeight}:${rank}`;
            const updatedNames = [];

            for (const player of players) {
                if (player.hasTag(targetTag)) continue;

                // Remove any existing weight for the same rank to prevent duplicate display
                const existingSameRank = player
                    .getTags()
                    .filter((tag) => tag.startsWith("rank:") && getTagRankName(tag) === rank);

                system.run(() => {
                    existingSameRank.forEach((oldTag) => player.removeTag(oldTag));
                    player.addTag(targetTag);
                });
                updatedNames.push(player.name);
            }

            if (updatedNames.length === 0) {
                return result(
                    CustomCommandStatus.Failure,
                    `Target player(s) already have rank ${rank} with weight ${finalWeight}.`,
                    origin
                );
            }

            return result(
                CustomCommandStatus.Success,
                `Added rank ${rank} (weight ${finalWeight}) to: ${updatedNames.join(", ")}.`,
                origin
            );
        }
    );

    event.customCommandRegistry.registerCommand(
        {
            name: "nexus:chatrank_remove",
            description: "Remove rank from a player.",
            permissionLevel: CommandPermissionLevel.GameDirectors,
            cheatsRequired: false,
            mandatoryParameters: [
                {
                    name: "player",
                    type: CustomCommandParamType.PlayerSelector,
                },
                {
                    name: "rank",
                    type: CustomCommandParamType.String,
                },
            ],
        },
        (origin, players, rank) => {
            if (!players || players.length === 0) {
                return result(CustomCommandStatus.Failure, "No matching players found.", origin);
            }

            const updatedNames = [];

            for (const player of players) {
                const tags = player
                    .getTags()
                    .filter((tag) => tag.startsWith("rank:") && getTagRankName(tag) === rank);

                if (tags.length > 0) {
                    system.run(() => tags.forEach((tag) => player.removeTag(tag)));
                    updatedNames.push(player.name);
                }
            }

            if (updatedNames.length === 0) {
                return result(
                    CustomCommandStatus.Failure,
                    `No targeted player has rank ${rank}.`,
                    origin
                );
            }

            return result(
                CustomCommandStatus.Success,
                `Removed rank ${rank} from: ${updatedNames.join(", ")}.`,
                origin
            );
        }
    );

    event.customCommandRegistry.registerCommand(
        {
            name: "nexus:chatrank_list",
            description: "List all ranks of a player.",
            permissionLevel: CommandPermissionLevel.GameDirectors,
            cheatsRequired: false,
            mandatoryParameters: [
                {
                    name: "player",
                    type: CustomCommandParamType.PlayerSelector,
                },
            ],
        },
        (origin, players) => {
            if (!players || players.length === 0) {
                return result(CustomCommandStatus.Failure, "No matching players found.", origin);
            }

            const lines = players.map((player) => {
                const ranks = player
                    .getTags()
                    .filter((tag) => tag.startsWith("rank:"))
                    .map(getTagRankName)
                    .filter(Boolean);

                return ranks.length > 0
                    ? `${player.name}: ${ranks.join(", ")}`
                    : `${player.name}: (none)`;
            });

            return result(CustomCommandStatus.Success, `Ranks — ${lines.join(" | ")}`, origin);
        }
    );

    event.customCommandRegistry.registerCommand(
        {
            name: "nexus:chatrank_clear",
            description: "Clear all ranks of a player.",
            permissionLevel: CommandPermissionLevel.GameDirectors,
            cheatsRequired: false,
            mandatoryParameters: [
                {
                    name: "player",
                    type: CustomCommandParamType.PlayerSelector,
                },
            ],
        },
        (origin, players) => {
            if (!players || players.length === 0) {
                return result(CustomCommandStatus.Failure, "No matching players found.", origin);
            }

            const clearedNames = [];

            for (const player of players) {
                const ranks = player.getTags().filter((tag) => tag.startsWith("rank:"));
                if (ranks.length > 0) {
                    system.run(() => ranks.forEach((tag) => player.removeTag(tag)));
                    clearedNames.push(player.name);
                }
            }

            if (clearedNames.length === 0) {
                return result(
                    CustomCommandStatus.Failure,
                    "None of the targeted players have any ranks.",
                    origin
                );
            }

            return result(
                CustomCommandStatus.Success,
                `Cleared all ranks from: ${clearedNames.join(", ")}.`,
                origin
            );
        }
    );
});

function result(status, message, origin = undefined) {
    if (origin && origin.sourceEntity instanceof Player) {
        origin.sourceEntity.sendMessage("§8[§uNexus§8] §e" + message);
        return { status };
    }
    return { status, message };
}

const MAIN_BODY = [
    "§6Nexus ChatRank made by jasonlaubb (dc@uwu_the_great)",
    "§fWelcome to the §uNexus ChatRank§f Menu!",
    "Website for guides, pattern maker tools and more: §ebit.ly/nexus-chatrank§f",
    "Discord support server: §adiscord.gg/ChAY2FFrAV",
].join("\n");

const SLASH_COMMAND_BODY = [
    "/chatrank_help - Show help UI of Nexus ChatRank",
    "§aCommands that can also be used by command blocks:§f",
    "/chatrank_add <player> <rank> [weight: number] - Add a rank to a player. (Higher weight means higher display priority)",
    "/chatrank_remove <player> <rank> - Remove a rank from a player.",
    "/chatrank_list <player> - List all ranks of a player.",
    "/chatrank_clear <player> - Remove all ranks from a player.",
    "§bTip: You can also use /tag to manage ranks. A rank tag looks like §erank:weight:THE_CHAT_RANK§b",
].join("\n");

const CUSTOM_PATTERN_BODY = [
    "You are highly recommended to use our rank maker on §ebit.ly/nexus-chatrank§f to design visually.",
    "You can also join our Discord server for community presets: discord.gg/ChAY2FFrAV",
    "A rank pattern should look like:",
    "§a5§7+!§a,§7+!§gMember§7+!§aThe chat rank pattern",
    "Where §a5§f is the max number of ranks shown, 0 for single rank, * for unlimited ranks",
    "And §a,§f is the separator between multiple ranks.",
    "'§gMember§f' is the default rank shown when a player has no rank.",
    "For §aThe chat rank pattern§f:",
    "It should look like:",
    "[§e{#$}§f] (Level §a^${level}§f) §g{>>}§f : §b{**}",
    "Placeholders:",
    "§e{#$}§f : The ranks",
    "§g{>>}§f : Player's name",
    "§b{**}§f : Player's message",
    "§a^${scoreboardId}§f : Scoreboard value of the player (Optional; supports multiple)",
    "After designing your custom rank pattern, import it by typing 'chatrank.import YOUR_RANK_PATTERN' in chat.",
].join("\n");

const IMPORT_BODY = [
    "1) Import via chat",
    "Type '§echatrank.import YOUR_PATTERN§f' in chat to apply your chat rank pattern.",
    "2) Import from website",
    "Scroll down on the rank maker page",
    "Click the 'Export' button",
    "Paste and send the copied message in chat to apply the pattern.",
].join("\n");

async function helpUI(player) {
    const res = await new ActionFormData()
        .title("Nexus ChatRank")
        .body(MAIN_BODY)
        .button("Slash Command List (/)")
        .button("Tutorial for custom pattern")
        .button("Import an existing pattern")
        .button("Reset pattern to default")
        .button("Close")
        .show(player);
    if (res.canceled) return;

    switch (res.selection) {
        case 0: {
            const sub = await new ActionFormData()
                .title("Slash Command List")
                .body(SLASH_COMMAND_BODY)
                .button("Back")
                .show(player);
            if (!sub.canceled) helpUI(player);
            break;
        }
        case 1: {
            const sub = await new ActionFormData()
                .title("Tutorial for custom pattern")
                .body(CUSTOM_PATTERN_BODY)
                .button("Back")
                .show(player);
            if (!sub.canceled) helpUI(player);
            break;
        }
        case 2: {
            const sub = await new ActionFormData()
                .title("Import an existing pattern")
                .body(IMPORT_BODY)
                .button("Back")
                .show(player);
            if (!sub.canceled) helpUI(player);
            break;
        }
        case 3: {
            const confirm = await new MessageFormData()
                .title("Are you sure you want to reset?")
                .body("ChatRank pattern will be reset to default, and this action cannot be undone.")
                .button1("§2Yes, RESET IT.")
                .button2("§4No")
                .show(player);
            if (confirm.canceled) return;
            if (confirm.selection === 0) {
                world.setDynamicProperty("rank_pattern", undefined);
                player.sendMessage("§8[§uNexus§8] §eChat rank pattern has been reset successfully.");
            } else {
                helpUI(player);
            }
            break;
        }
    }
}