import {describe, expect, it} from "vitest";
import {AppSettings} from "./AppSettings";
import Game from "./Game";
import {MembershipType} from "./Player";
import PlayerList from "./PlayerList";
import Round from "./Round";
import {getAvailableTable, reconcileTableAssignments} from "./TableAssignments";
import {Week} from "./Week";

function createWeekWithGames(gameCount: number): {week: Week; games: Game[]} {
    const players = new PlayerList(Array.from({length: gameCount * 2}, (_, index) => ({
        id: index + 1,
        name: `Player ${index + 1}`,
        startingelo: 100,
        member: MembershipType.MEMBER,
        ap3: false,
        played: 0,
        wins: 0,
        gamessincebye: 0
    })));
    const round = new Round(1);
    const games = Array.from({length: gameCount}, (_, index) => {
        const game = new Game([
            players.getPlayerFromID(index * 2 + 1),
            players.getPlayerFromID(index * 2 + 2)
        ], 1, index + 1);
        round.addGame(game);
        return game;
    });
    const week = new Week(players);
    week.rounds.push(round);
    return {week, games};
}

function createSettings(tableNumbers: number[], enabled = true): AppSettings {
    return {
        version: 1,
        poolTablesEnabled: enabled,
        poolTables: tableNumbers.map(number => ({
            id: `table-${number}`,
            number,
            active: true,
            position: {x: 0.5, y: 0.5}
        })),
        deskPosition: {x: 0.5, y: 0.9},
        syncGameAnimations: false,
        colorTheme: "purple",
        menuLogo: "default",
        dynamicMatchPairing: false
    };
}

describe("table assignments", () => {
    it("chooses the lowest-numbered free active table", () => {
        const {week, games} = createWeekWithGames(3);
        const settings = createSettings([7, 4]);
        games[0].isPlaying = true;
        games[0].assignedTableId = "table-4";

        expect(getAvailableTable(week, settings, games[1])?.number).toBe(7);

        games[1].isPlaying = true;
        games[1].assignedTableId = "table-7";
        expect(getAvailableTable(week, settings, games[2])).toBeNull();
    });

    it("reconciles old unassigned matches deterministically and reports overflow", () => {
        const {week, games} = createWeekWithGames(3);
        games.forEach(game => {
            game.isPlaying = true;
        });

        const unassigned = reconcileTableAssignments(week, createSettings([7, 4]));

        expect(games.map(game => game.assignedTableId)).toEqual([
            "table-4",
            "table-7",
            null
        ]);
        expect(unassigned).toEqual([games[2]]);

        games[0].isPlaying = false;
        const remainingUnassigned = reconcileTableAssignments(week, createSettings([7, 4]));

        expect(games[2].assignedTableId).toBe("table-4");
        expect(remainingUnassigned).toEqual([]);
    });

    it("keeps an occupied deactivated table assigned and does not use it for another game", () => {
        const {week, games} = createWeekWithGames(2);
        const settings = createSettings([4, 7]);
        settings.poolTables[0].active = false;
        games[0].isPlaying = true;
        games[0].assignedTableId = "table-4";
        games[1].isPlaying = true;

        expect(reconcileTableAssignments(week, settings)).toEqual([]);
        expect(games.map(game => game.assignedTableId)).toEqual(["table-4", "table-7"]);
    });

    it("releases assignments on a completed game", () => {
        const {week, games} = createWeekWithGames(1);
        games[0].isPlaying = true;
        games[0].assignedTableId = "table-4";
        games[0].scores = [3, 0];

        expect(reconcileTableAssignments(week, createSettings([4]))).toEqual([]);
        expect(games[0].isPlaying).toBe(false);
        expect(games[0].assignedTableId).toBeNull();
    });

    it("does not alter assignments when the feature is disabled", () => {
        const {week, games} = createWeekWithGames(1);
        games[0].isPlaying = true;

        expect(reconcileTableAssignments(week, createSettings([4], false))).toEqual([]);
        expect(games[0].isPlaying).toBe(true);
        expect(games[0].assignedTableId).toBeNull();
    });
});
