import {describe, expect, it} from "vitest";
import Game from "./Game";
import {MembershipType} from "./Player";
import PlayerList from "./PlayerList";
import {Round, Week} from "./Week";

describe("Week.getLiveRankings", () => {
    it("calculates standings from scores without mutating the week", () => {
        const players = new PlayerList([
            {
                id: 1,
                name: "Lower Rated",
                startingelo: 90,
                member: MembershipType.MEMBER,
                ap3: false,
                played: 2,
                wins: 1,
                gamessincebye: 0
            },
            {
                id: 2,
                name: "Higher Rated",
                startingelo: 100,
                member: MembershipType.MEMBER,
                ap3: false,
                played: 3,
                wins: 2,
                gamessincebye: 0
            }
        ]);
        const lowerRated = players.getPlayerFromID(1);
        const higherRated = players.getPlayerFromID(2);
        const game = new Game([lowerRated, higherRated], 1, 1, [3, 0]);
        const round = new Round(1);
        round.addGame(game);
        const week = new Week(players);
        week.rounds.push(round);

        const rankings = week.getLiveRankings();

        expect(rankings.map(player => [player.id, player.currentelo])).toEqual([
            [2, 101],
            [1, 94]
        ]);
        expect(rankings.find(player => player.id === 1)).toMatchObject({played: 3, wins: 2});
        expect(game.scores).toEqual([3, 0]);
        expect(lowerRated).toMatchObject({startingelo: 90, currentelo: 90, elochange: 0, played: 2, wins: 1});
        expect(higherRated).toMatchObject({startingelo: 100, currentelo: 100, elochange: 0, played: 3, wins: 2});
    });
});
