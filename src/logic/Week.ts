import Game from './Game';
import Round, {PlayerRoundState} from './Round';
import {MembershipType, Player} from './Player';
import PlayerList from './PlayerList';
import {RankedRoundGenerator, RandomRoundGenerator} from './RoundGenerator';

interface IWeek {
    date: Date;
    rounds: Round[];
    nextround: number;
    players: {"players": Player[]};
    finished: boolean;
    finalized?: boolean;
    scoringLog?: string | null;
    saved: boolean;
}

class Week {
    date: Date;
    rounds: Round[];
    nextround: number = 1;
    players: PlayerList;
    finished: boolean;
    finalized: boolean;
    scoringLog: string | null;
    saved: boolean;
    

    constructor(playerList?: PlayerList) {
        this.date = new Date();
        this.rounds = [];
        this.finished = false;
        this.finalized = false;
        this.scoringLog = null;
        this.saved = false;
        if (playerList) {
            this.players = playerList;
        } else {
            this.players = new PlayerList([]);
        }
        
    }

    /** 
     * Restores a week from backup.
     * 
     * This is an extremely messy and quick solution, which will eventually be replaced
     * with properly defined interfaces and factory methods. For now, it works (just about).
     */
    static fromBackup(backup: IWeek): Week {
        var wk = new Week();
        Object.assign(wk, backup);

        var newPL = Object.assign(new PlayerList([]), wk.players)
        for (const p in newPL.players) {
            Object.assign(new Player(-1, "", MembershipType.NONE, false, 0), p)
        }

        wk.rounds = []
        for (var i = 0; i < backup.rounds.length; i++) {
            let rnd = Object.assign(new Round(0), backup.rounds[i])
            rnd.games = [];

            if (backup.rounds[i].bye !== null) {
                rnd.bye = Object.assign(new Player(-1, "", MembershipType.NONE, false, 0), backup.rounds[i].bye)
            } else {
                rnd.bye = null;
            }
            
            for (var j = 0; j < backup.rounds[i].games.length; j++) {
                let gme = new Game(
                    [new Player(-1, "", MembershipType.NONE, false, 0), new Player(-1, "", MembershipType.NONE, false, 0)],
                    0, 0)

                gme = Object.assign(gme, backup.rounds[i].games[j])
                gme.players = [Object.assign(new Player(-1, "", MembershipType.NONE, false, 0), backup.rounds[i].games[j].players[0]), Object.assign(new Player(-1, "", MembershipType.NONE, false, 0), backup.rounds[i].games[j].players[1])]
                rnd.games.push(gme)
            }
            wk.rounds.push(rnd)
        }

        wk.players = newPL;
        return wk
    }

    /**
     * Generate the first round of the week, with games assigned completely randomly.
     * @returns Round with randomly generated games
     */
    generateInitialRound() {
        return this.generateRound(() => new RandomRoundGenerator(this).generate());
    }

    /**
     * Generate the next rouund, using the current results to assign games @see RoundGenerator 
     * @returns Round with generated games as per algorithm
     */
    generateNextRound(): Round {
        return this.generateRound(() => new RankedRoundGenerator(this).generate());
    }

    private generateRound(generate: () => Round): Round {
        const playerStateBefore = this.capturePlayerRoundState();
        try {
            const round = generate();
            this.players.setRoundPlayerInfo(round.bye?.id);
            round.playerStateBefore = playerStateBefore;
            round.playerGameSinceByeAfter = {};
            for (const player of this.players.getPlayers()) {
                round.playerGameSinceByeAfter[player.id] = player.gamessincebye;
            }
            this.nextround++;
            return round;
        } catch (error) {
            this.restorePlayerRoundState(playerStateBefore);
            throw error;
        }
    }

    private capturePlayerRoundState(): Record<number, PlayerRoundState> {
        const state: Record<number, PlayerRoundState> = {};
        for (const player of this.players.getPlayers()) {
            state[player.id] = {
                gamessincebye: player.gamessincebye,
                inrounds: [...player.inrounds],
                byes: [...player.byes]
            };
        }
        return state;
    }

    private restorePlayerRoundState(state: Record<number, PlayerRoundState>): void {
        for (const player of this.players.getPlayers()) {
            const previousState = state[player.id];
            if (previousState) {
                player.gamessincebye = previousState.gamessincebye;
                player.inrounds = [...previousState.inrounds];
                player.byes = [...previousState.byes];
            }
        }
    }

    canCancelCurrentRound(): boolean {
        if (this.finalized || this.rounds.length === 0) {
            return false;
        }
        const currentRound = this.rounds[this.rounds.length - 1];
        return currentRound.playerStateBefore !== null &&
            currentRound.playerGameSinceByeAfter !== null;
    }

    cancelCurrentRound(): Round | null {
        if (!this.canCancelCurrentRound()) {
            return null;
        }

        const currentRound = this.rounds[this.rounds.length - 1];
        const previousState = currentRound.playerStateBefore;
        const generatedState = currentRound.playerGameSinceByeAfter;
        if (previousState === null || generatedState === null) {
            return null;
        }

        for (const player of this.players.getPlayers()) {
            const stateBefore = previousState[player.id];
            const generatedValue = generatedState[player.id];
            if (stateBefore) {
                if (generatedValue !== undefined && player.gamessincebye === generatedValue) {
                    player.gamessincebye = stateBefore.gamessincebye;
                }
                player.inrounds = [...stateBefore.inrounds];
                player.byes = [...stateBefore.byes];
            }
        }

        this.rounds.pop();
        this.nextround = currentRound.number;
        this.finished = false;
        return currentRound;
    }

    /**
     * Tests whether all currently known games are complete and updates this.finished accordingly.
     * @returns true if all games are finished, otherwise false
     */
    checkFinished() {
        for (const round of this.rounds) {
            for (const game of round.getGames()) {
                if (game.hasFinished === false) {
                    this.finished = false;
                    return
                }
            }
        }
        this.finished = true;
    }


    /** 
     * Calculates each player's ELO based on the games played.
     * 
     * The scoring system works as follows: 
     * 
     * Per game:
     * 1 point for beating a player with a lower ELO than you
     * 1 point + (ELO difference / 5) for beating a player with a higher ELO than you
     * 
     * 0.5 for taking a bye in a round
     * 1 per week for any player who has played a game 
     * 
     * The function returns a string for writing to file, containing all scoring decisions.
     * It also outputs to the console, if it is enabled.
     * 
     * @returns scoring log string, for saving to file
     */
    getLiveRankings(): Player[] {
        const sortPlayers = (players: Player[]) => [...players].sort((playerA, playerB) =>
            playerB.currentelo - playerA.currentelo || playerA.name.localeCompare(playerB.name)
        );

        if (this.finalized) {
            return sortPlayers(this.players.getPlayers().map(player => ({...player})));
        }

        const previewPlayers = new PlayerList(this.players.getPlayers().map(player => ({
            id: player.id,
            name: player.name,
            startingelo: player.startingelo,
            member: player.member,
            ap3: player.ap3,
            played: player.played,
            wins: player.wins,
            gamessincebye: player.gamessincebye
        })));
        const previewWeek = new Week(previewPlayers);
        previewWeek.rounds = this.rounds;
        previewWeek.calculateRankings(false, false);

        return sortPlayers(previewPlayers.getPlayers());
    }

    calculateRankings(final?: boolean, logToConsole = true) {
        var currentElo: Map<number, number> = new Map<number, number>();    // Tracks changing ELO live during the round
        var frozenElo: Map<number, number>;                                 // Holds state of ELO before every round

        var scoringlog = ""
        for (const round of this.rounds) {

            // First pass: ensure all players are in currentElo. This needs to be done 
            // before scoring as adding players half way through a round will change the ranking 
            // scores and negatively affect winning players who played earlier in the round.

            for (const game of round.games) {
                for (const player of game.players) {
                    if (currentElo.get(player.id) === undefined) {
                        currentElo.set(player.id, player.startingelo)
                    }
                }
            }
            if (round.bye && round.bye.id !== -1) {
                if (currentElo.get(round.bye.id) === undefined) {
                    currentElo.set(round.bye.id, round.bye.startingelo)
                }
            }

            frozenElo = new Map(currentElo);
            
            // Freeze the current ELO values before scoring the round
            // (I don't think this matters, but I'm doing it this way out of safety)

            /*  Pass 2: Score the round as follows:
            *   Lower ranked player wins: ELO += 1 + (difference in ELO / 5)
            *   Same or higher ranked player wins: ELO += 1
            *   No change to the losing player
            *   Bye: ELO += 1
            *   1 point per week for playing */

            if (round.bye) { // Handle the bye player (if present first)
                const byeElo = currentElo.get(round.bye.id); // Give the bye player half a point
                if (byeElo !== undefined) {  
                    currentElo.set(round.bye.id, byeElo + 1)
                    if (logToConsole) {
                        console.log(`${round.bye.name} (${byeElo}) received 1 for a bye`)
                    }
                    scoringlog = scoringlog + `\n${round.bye.name} (${byeElo}) received 1 for a bye`
                } else {
                    throw new Error("Player not in ELO ranking during ranking calculation")
                }
            }

            for (const game of round.games) {
                if (game.scores[0] === game.scores[1] || game.scores[0] === null || game.scores[1] === null) {
                    continue; // Game hasn't finished (or has been given the same score- shouldn't happen, but ignore)
                }
                
                // Ensure both players have ELO values already
                const p1Elo = frozenElo.get(game.players[0].id)
                const p2Elo = frozenElo.get(game.players[1].id)
                if (p1Elo === undefined || p2Elo === undefined) {
                    throw new Error("Player not in ELO ranking during ranking calculation")
                }

                const p1 = this.players.getPlayerFromID(game.players[0].id);
                const p2 = this.players.getPlayerFromID(game.players[1].id);

                // Increment played for both players
                p1.played += 1;
                p2.played += 1;

                if (game.scores[0] > game.scores[1]) { // First player (p1) won
                    let rankDiff = p2Elo - p1Elo                // Calculate difference
                    rankDiff = rankDiff < 0 ? 0 : rankDiff      // Make difference zero if p1Elo is greater
                    currentElo.set(game.players[0].id, parseFloat((p1Elo + (rankDiff / 5) + 1).toPrecision(5))) // Add and round to 5

                    // Increment win total
                    p1.wins += 1;

                    // Print and add to scoring log
                    if (logToConsole) {
                        console.log(`${game.players[0].name} (${p1Elo}) beat ${game.players[1].name} (${p2Elo}) for a ranking gain of ${parseFloat(((rankDiff / 5) + 1).toPrecision(5))}`)
                    }
                    scoringlog = scoringlog + `\n${game.players[0].name} (${p1Elo}) beat ${game.players[1].name} (${p2Elo}) for a ranking gain of ${parseFloat(((rankDiff / 5) + 1).toPrecision(5))}`
                } 
                else {                                // Second player (p2) won
                    let rankDiff = p1Elo - p2Elo
                    rankDiff = rankDiff < 0 ? 0 : rankDiff
                    currentElo.set(game.players[1].id, parseFloat((p2Elo + (rankDiff / 5) + 1).toPrecision(5)))

                    // Increment win total
                    p2.wins += 1;

                    if (logToConsole) {
                        console.log(`${game.players[1].name} (${p2Elo}) beat ${game.players[0].name} (${p1Elo}) for a ranking gain of ${parseFloat(((rankDiff / 5) + 1).toPrecision(5))}`)
                    }
                    scoringlog = scoringlog + `\n${game.players[1].name} (${p2Elo}) beat ${game.players[0].name} (${p1Elo}) for a ranking gain of ${parseFloat(((rankDiff / 5) + 1).toPrecision(5))}`
                }
                    
            }
        }

        // Add one to each player for participating in the week
        for (const [playerid, elo] of currentElo.entries()) {
            let pl = this.players.getPlayerFromID(playerid)
            pl.currentelo = elo + 1; // Add 1 for participating in week
            pl.elochange = pl.currentelo - pl.startingelo;
            if (final) {
                pl.startingelo = pl.currentelo
            }
        }
        if (final) {
            this.scoringLog = scoringlog;
            window.filesys.savePlayerFile(this.players.getJSON())
        }
        return scoringlog;
    }

    /**
     * Returns a JSON representation of all data of the week, for backup
     * @returns JSON string representation of the week.
     */
    toJSONBackup() {
        return JSON.stringify(this);
    }

    /**
     * Returns a CSV representation of the current leaderboard
     * @returns CSV representation of the current leaderboard
     */
    getCSVRankings(): string {
        var csvdata = " ,Name,Played,Wins,W/L,Points,+/-\n";
        var players = [...this.players.getPlayers()];

        let prevScore = -1;
        let place = 0;
        let numPlayers = 0;

        players.sort((a, b) => (a.currentelo > b.currentelo) ? -1 : 1);

        for (const p of players) {
            if (p.currentelo === 0) {
                continue
            }

            numPlayers += 1;

            let currScore = (Math.round((p.currentelo + Number.EPSILON) * 1000) / 1000);
            let change = (Math.round((p.elochange + Number.EPSILON) * 1000) / 1000);
            let wlrecord = (Math.round(((p.wins / p.played) + Number.EPSILON) * 1000) / 1000);

            if (currScore !== prevScore) {
                // Only increment the place score if the previous score doesn't match the current one
                place = numPlayers;
                prevScore = currScore;
            }

            let rankstr = place.toString() + "," + p.name + "," + p.played.toString() + "," + p.wins.toString()
                + "," + wlrecord.toString() + "," + currScore.toString() + "," + change.toString() + "\n";

            csvdata = csvdata + rankstr;

        }

        return csvdata
    }

    /**
     * Returns a JSON representation of relevant data of the week, for output at end of week
     * @returns JSON string representation of the week.
     */
    getJSON() {
        // Filters out properties which shouldn't be saved.
        const replacer = (key: string, value: unknown): unknown => {
            if (["currentelo", "inrounds", "byes", "playingState"].includes(key)) {
                return undefined;
            }
            return value
        }
        var baseJSON = JSON.stringify({players: this.players, week: {date: this.date, rounds: this.rounds}}, replacer)
        window.filesys.saveFile(baseJSON);  
    }
}

export type {IWeek}
export {Week, Round};