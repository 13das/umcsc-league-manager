import {AppSettings, PoolTableSettings} from "./AppSettings";
import Game from "./Game";
import {Week} from "./Week";

function getGamesInOrder(week: Week): Game[] {
    return week.rounds
        .flatMap(round => round.games)
        .sort((gameA, gameB) =>
            gameA.round - gameB.round || gameA.gameno - gameB.gameno
        );
}

function getOccupiedTableIds(week: Week, exceptGame?: Game): Set<string> {
    const occupied = new Set<string>();
    for (const game of getGamesInOrder(week)) {
        if (game !== exceptGame && game.isPlaying && !game.isFinished() && game.assignedTableId) {
            occupied.add(game.assignedTableId);
        }
    }
    return occupied;
}

export function getAvailableTable(week: Week, settings: AppSettings, game: Game): PoolTableSettings | null {
    if (!settings.poolTablesEnabled) {
        return null;
    }

    const occupied = getOccupiedTableIds(week, game);
    return [...settings.poolTables]
        .filter(table => table.active && !occupied.has(table.id))
        .sort((tableA, tableB) => tableA.number - tableB.number)[0] ?? null;
}

export function reconcileTableAssignments(week: Week, settings: AppSettings): Game[] {
    if (!settings.poolTablesEnabled) {
        return [];
    }

    const configuredTableIds = new Set(settings.poolTables.map(table => table.id));
    const claimedTableIds = new Set<string>();
    const unassignedGames: Game[] = [];

    for (const game of getGamesInOrder(week)) {
        if (game.isFinished()) {
            game.isPlaying = false;
            game.assignedTableId = null;
            continue;
        }
        if (!game.isPlaying) {
            game.assignedTableId = null;
            continue;
        }

        if (game.assignedTableId &&
            configuredTableIds.has(game.assignedTableId) &&
            !claimedTableIds.has(game.assignedTableId)) {
            claimedTableIds.add(game.assignedTableId);
        } else {
            game.assignedTableId = null;
            unassignedGames.push(game);
        }
    }

    const freeTables = [...settings.poolTables]
        .filter(table => table.active && !claimedTableIds.has(table.id))
        .sort((tableA, tableB) => tableA.number - tableB.number);

    for (const game of unassignedGames) {
        const table = freeTables.shift();
        if (!table) {
            break;
        }
        game.assignedTableId = table.id;
        claimedTableIds.add(table.id);
    }

    return unassignedGames.filter(game => game.assignedTableId === null);
}
