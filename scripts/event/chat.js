import { world, CommandPermissionLevel } from "@minecraft/server";

const patternArg = /^([0-9]+|\*)\+\!.*\+\!.+\+\!.+$/;
const DEFAULT_PATTERN = "*+!§r§7,§r+!§gMember+!§7[{#$}§r§7] §f{>>}: {**}";

world.beforeEvents.chatSend.subscribe((event) => {
    const data = world.getDynamicProperty("rank_pattern") ?? DEFAULT_PATTERN;
    if (typeof data !== "string" || !data) return;

    const { sender, message } = event;

    if (
        (message === "chatrank.import" || message.startsWith("chatrank.import ")) &&
        sender.commandPermissionLevel !== CommandPermissionLevel.Any
    ) {
        event.cancel = true;
        const patternInput = message.slice("chatrank.import".length).trim();
        if (!patternArg.test(patternInput)) {
            sender.sendMessage("§8[§uNexus§8] §eInvalid pattern format. Please use the correct format.");
            return;
        }
        world.setDynamicProperty("rank_pattern", patternInput);
        sender.sendMessage("§8[§uNexus§8] §ePattern updated successfully.");
        return;
    }

    const formattedMessage = getRankPattern(sender, data, message);
    if (!formattedMessage) return;

    event.cancel = true;
    world.sendMessage(formattedMessage);
});

/**
 * Formats a player's chat message using the configured rank pattern.
 * @param {import("@minecraft/server").Player} player
 * @param {string} data
 * @param {string} message
 * @returns {string}
 */
function getRankPattern(player, data, message) {
    const parts = data.split("+!");
    if (parts.length < 4) return "";

    const maxRanksRaw = parts[0].trim();
    const splitter = parts[1];
    const defaultRank = parts[2];
    const template = parts.slice(3).join("+!"); // Rejoin in case the chat template itself contains "+!"

    // Determine max ranks to display ("0" = single rank only, "*" = unlimited)
    let maxRanks = 1;
    if (maxRanksRaw === "*") {
        maxRanks = Infinity;
    } else if (maxRanksRaw === "0") {
        maxRanks = 1;
    } else {
        const parsedMax = parseInt(maxRanksRaw, 10);
        maxRanks = Number.isNaN(parsedMax) || parsedMax < 1 ? 1 : parsedMax;
    }

    // Parse and sort valid rank tags: rank:<weight>:<rankName>
    const parsedRanks = player
        .getTags()
        .filter((tag) => tag.startsWith("rank:"))
        .map((tag) => {
            const segments = tag.split(":");
            if (segments.length < 3) return null;

            const weight = Number(segments[1]);
            const name = segments.slice(2).join(":"); // Preserve colons inside rank names if any
            if (Number.isNaN(weight) || !name) return null;

            return { weight, name };
        })
        .filter((entry) => entry !== null)
        .sort((a, b) => b.weight - a.weight); // Highest weight first

    // Select top ranks or fall back to the default rank
    const displayRank =
        parsedRanks.length > 0
            ? parsedRanks
                    .slice(0, maxRanks)
                    .map((r) => r.name)
                    .join(splitter)
            : defaultRank;

    // Replace scoreboard placeholders: matches both {^${scoreboardId}} and ^${scoreboardId}
    let output = template.replace(/\{?\^\$\{([^}]+)\}\}?/g, (_, scoreboardId) => {
        return String(getPlayerScore(player, scoreboardId.trim()));
    });

    // Replace rank and player name placeholders
    output = output.replaceAll("{#$}", displayRank);
    output = output.replaceAll("{>>}", player.name);

    // Replace message last so players cannot inject placeholders via chat text
    output = output.replaceAll("{**}", message);

    return output;
}

/**
 * Safely retrieves a player's score for a given scoreboard objective ID.
 * @param {import("@minecraft/server").Player} player
 * @param {string} objectiveId
 * @returns {number}
 */
function getPlayerScore(player, objectiveId) {
    try {
        const objective = world.scoreboard.getObjective(objectiveId);
        if (!objective || !player.scoreboardIdentity) return 0;

        return objective.getScore(player.scoreboardIdentity) ?? 0;
    } catch {
        return 0;
    }
}