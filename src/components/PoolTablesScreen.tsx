import React, {useEffect, useRef, useState} from "react";
import {Link} from "react-router-dom";
import Game from "../logic/Game";
import {AppSettings, LayoutPosition} from "../logic/AppSettings";
import {Week} from "../logic/Week";
import "../styles/PoolTablesScreen.css";

type PoolTablesScreenProps = {
    settings: AppSettings;
    week: Week;
    saveError: string | null;
    onSettingsChange: (settings: AppSettings) => boolean;
}

type LayoutBounds = {
    minX: number;
    minY: number;
    width: number;
    height: number;
}

const LAYOUT_WIDTH = 1000;
const LAYOUT_HEIGHT = 650;
const LAYOUT_PADDING = 48;
const LAYOUT_BORDER = 2;
const TABLE_WIDTH = 240;
const TABLE_HEIGHT = 160;
const DESK_WIDTH = 180;
const DESK_HEIGHT = 72;

function clampPosition(position: LayoutPosition): LayoutPosition {
    const snap = (value: number) => Math.min(0.95, Math.max(0.05, Math.round(value * 20) / 20));
    return {x: snap(position.x), y: snap(position.y)};
}

function getLayoutBounds(settings: AppSettings): LayoutBounds {
    const objects = [
        ...settings.poolTables.map(table => ({
            position: table.position,
            width: TABLE_WIDTH,
            height: TABLE_HEIGHT
        })),
        {
            position: settings.deskPosition,
            width: DESK_WIDTH,
            height: DESK_HEIGHT
        }
    ];
    const minX = Math.min(...objects.map(item => item.position.x * LAYOUT_WIDTH - item.width / 2));
    const minY = Math.min(...objects.map(item => item.position.y * LAYOUT_HEIGHT - item.height / 2));
    const maxX = Math.max(...objects.map(item => item.position.x * LAYOUT_WIDTH + item.width / 2));
    const maxY = Math.max(...objects.map(item => item.position.y * LAYOUT_HEIGHT + item.height / 2));

    return {
        minX,
        minY,
        width: maxX - minX + LAYOUT_PADDING * 2,
        height: maxY - minY + LAYOUT_PADDING * 2
    };
}

function getAssignedGame(week: Week, tableId: string): Game | undefined {
    return week.rounds
        .flatMap(round => round.games)
        .find(game => game.isPlaying && !game.isFinished() && game.assignedTableId === tableId);
}

function PoolTablesScreen(props: PoolTablesScreenProps) {
    const [editing, setEditing] = useState(false);
    const [layout, setLayout] = useState<AppSettings>(props.settings);
    const draggingId = useRef<string | null>(null);
    const draggingBounds = useRef<LayoutBounds | null>(null);

    useEffect(() => {
        setLayout(props.settings);
    }, [props.settings]);

    function getPosition(event: React.PointerEvent<HTMLDivElement>): LayoutPosition {
        const bounds = event.currentTarget.getBoundingClientRect();
        const layoutBounds = draggingBounds.current ?? getLayoutBounds(layout);
        return clampPosition({
            x: (event.clientX - bounds.left - LAYOUT_BORDER + layoutBounds.minX - LAYOUT_PADDING) / LAYOUT_WIDTH,
            y: (event.clientY - bounds.top - LAYOUT_BORDER + layoutBounds.minY - LAYOUT_PADDING) / LAYOUT_HEIGHT
        });
    }

    function updateDraftPosition(id: string, position: LayoutPosition): AppSettings {
        const nextPosition = clampPosition(position);
        const nextLayout = id === "desk"
            ? {...layout, deskPosition: nextPosition}
            : {
                ...layout,
                poolTables: layout.poolTables.map(table =>
                    `table:${table.id}` === id ? {...table, position: nextPosition} : table
                )
            };
        setLayout(nextLayout);
        return nextLayout;
    }

    function onPointerDown(event: React.PointerEvent<HTMLDivElement>) {
        if (!editing) {
            return;
        }
        const target = (event.target as HTMLElement).closest<HTMLElement>("[data-layout-id]");
        const id = target?.dataset.layoutId;
        if (!id) {
            return;
        }
        event.preventDefault();
        draggingId.current = id;
        draggingBounds.current = getLayoutBounds(layout);
        event.currentTarget.setPointerCapture(event.pointerId);
    }

    function onPointerMove(event: React.PointerEvent<HTMLDivElement>) {
        if (draggingId.current) {
            updateDraftPosition(draggingId.current, getPosition(event));
        }
    }

    function onPointerUp(event: React.PointerEvent<HTMLDivElement>) {
        const id = draggingId.current;
        if (!id) {
            return;
        }
        const updatedLayout = updateDraftPosition(id, getPosition(event));
        draggingId.current = null;
        draggingBounds.current = null;
        props.onSettingsChange(updatedLayout);
    }

    const unassignedGames = props.week.rounds
        .flatMap(round => round.games)
        .filter(game => game.isPlaying && !game.isFinished() && game.assignedTableId === null);
    const layoutBounds = draggingBounds.current ?? getLayoutBounds(layout);

    return (
        <main className="pool-tables-screen">
            <header className="pool-tables-header">
                <div>
                    <h1>Pool Tables</h1>
                    <p>{props.settings.poolTables.length} configured table(s)</p>
                </div>
                <div className="pool-tables-actions">
                    <button
                        type="button"
                        className="pool-tables-action"
                        onClick={() => setEditing(!editing)}
                    >
                        {editing ? "Finish arranging" : "Arrange tables"}
                    </button>
                    <Link className="pool-tables-action" to="/settings">Table settings</Link>
                </div>
            </header>

            {unassignedGames.length > 0 && (
                <div className="pool-tables-warning" role="alert">
                    <strong>{unassignedGames.length} in-progress game(s) have no assigned table:</strong>
                    <ul>
                        {unassignedGames.map(game => (
                            <li key={`${game.round}-${game.gameno}`}>
                                Round {game.round}, Game {game.gameno}: {game.players[0].name} vs {game.players[1].name}
                            </li>
                        ))}
                    </ul>
                </div>
            )}
            {props.saveError && <p className="pool-tables-warning" role="alert">{props.saveError}</p>}

            {props.settings.poolTables.length === 0 && (
                <p className="pool-tables-empty">
                    No tables are configured. Add table numbers in <Link to="/settings">Settings</Link>.
                </p>
            )}

            <div
                className={`pool-layout${editing ? " is-editing" : ""}`}
                style={{
                    width: `${layoutBounds.width + LAYOUT_BORDER * 2}px`,
                    height: `${layoutBounds.height + LAYOUT_BORDER * 2}px`
                }}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={onPointerUp}
            >
                {layout.poolTables.map(table => {
                    const game = getAssignedGame(props.week, table.id);
                    return (
                        <div
                            key={table.id}
                            className={`pool-layout-table${table.active ? " active" : " inactive"}${game ? " occupied" : ""}`}
                            data-layout-id={`table:${table.id}`}
                            style={{
                                left: `${table.position.x * LAYOUT_WIDTH - layoutBounds.minX + LAYOUT_PADDING - TABLE_WIDTH / 2}px`,
                                top: `${table.position.y * LAYOUT_HEIGHT - layoutBounds.minY + LAYOUT_PADDING - TABLE_HEIGHT / 2}px`
                            }}
                            title={editing ? "Drag to arrange this table" : undefined}
                        >
                            <strong>Table {table.number}</strong>
                            {game ? (
                                <>
                                    <span>Round {game.round}, Game {game.gameno}</span>
                                    <span>{game.players[0].name} vs {game.players[1].name}</span>
                                    {!table.active && <span className="pool-table-state">Deactivating after game</span>}
                                </>
                            ) : (
                                <span className="pool-table-state">{table.active ? "Available" : "Inactive"}</span>
                            )}
                        </div>
                    );
                })}
                <div
                    className="pool-layout-desk"
                    data-layout-id="desk"
                    style={{
                        left: `${layout.deskPosition.x * LAYOUT_WIDTH - layoutBounds.minX + LAYOUT_PADDING - DESK_WIDTH / 2}px`,
                        top: `${layout.deskPosition.y * LAYOUT_HEIGHT - layoutBounds.minY + LAYOUT_PADDING - DESK_HEIGHT / 2}px`
                    }}
                    title={editing ? "Drag to arrange the tournament desk" : undefined}
                >
                    Tournament Desk
                </div>
            </div>
            <p className="pool-layout-help">
                {editing ? "Drag tables and the desk to match the room layout. Positions snap to a grid and save automatically." :
                    "Occupied tables show their current match. Deactivated tables with a game assigned remain occupied until that game ends."}
            </p>
        </main>
    );
}

export default PoolTablesScreen;
