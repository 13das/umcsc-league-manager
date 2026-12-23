import React, {useEffect, useState} from "react";
import {Link} from "react-router-dom";
import {AppSettings, PoolTableSettings} from "../logic/AppSettings";
import "../styles/SettingsScreen.css";

type SettingsScreenProps = {
    settings: AppSettings;
    occupiedTableIds: Set<string>;
    saveError: string | null;
    onSettingsChange: (settings: AppSettings) => boolean;
}

type PoolTableRowProps = {
    table: PoolTableSettings;
    occupied: boolean;
    onRename: (table: PoolTableSettings, value: string) => boolean;
    onRemove: (table: PoolTableSettings) => void;
    onActiveChange: (tableId: string, active: boolean) => void;
}

function createTableId(): string {
    return `table-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function PoolTableRow(props: PoolTableRowProps) {
    const [numberDraft, setNumberDraft] = useState(String(props.table.number));
    useEffect(() => setNumberDraft(String(props.table.number)), [props.table.number]);

    return (
        <li>
            <label>
                Table number
                <input
                    type="number"
                    min="1"
                    step="1"
                    value={numberDraft}
                    disabled={props.occupied}
                    onChange={event => setNumberDraft(event.target.value)}
                />
            </label>
            <button
                type="button"
                disabled={props.occupied || numberDraft === String(props.table.number)}
                onClick={() => props.onRename(props.table, numberDraft)}
            >
                Save number
            </button>
            <label>
                <input
                    type="checkbox"
                    checked={props.table.active}
                    onChange={event => props.onActiveChange(props.table.id, event.target.checked)}
                />
                Active
            </label>
            {props.occupied && <span className="table-occupied-label">Game in progress</span>}
            <button
                type="button"
                disabled={props.occupied}
                title={props.occupied ? "Finish or stop the assigned game before removing this table." : undefined}
                onClick={() => props.onRemove(props.table)}
            >
                Remove
            </button>
        </li>
    );
}

function SettingsScreen(props: SettingsScreenProps) {
    const [newTableNumber, setNewTableNumber] = useState("");
    const [validationMessage, setValidationMessage] = useState<string | null>(null);

    function updateTable(tableId: string, changes: Partial<PoolTableSettings>) {
        props.onSettingsChange({
            ...props.settings,
            poolTables: props.settings.poolTables.map(table =>
                table.id === tableId ? {...table, ...changes} : table
            )
        });
    }

    function addTable(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const tableNumber = Number(newTableNumber);
        if (!Number.isInteger(tableNumber) || tableNumber < 1) {
            setValidationMessage("Enter a positive whole-number table number.");
            return;
        }
        if (props.settings.poolTables.some(table => table.number === tableNumber)) {
            setValidationMessage(`Table ${tableNumber} is already configured.`);
            return;
        }

        const index = props.settings.poolTables.length;
        const columns = Math.min(4, index + 1);
        const rows = Math.ceil((index + 1) / columns);
        const column = index % columns;
        const row = Math.floor(index / columns);
        const nextTable: PoolTableSettings = {
            id: createTableId(),
            number: tableNumber,
            active: true,
            position: {
                x: columns === 1 ? 0.25 : 0.15 + column * (0.7 / (columns - 1)),
                y: rows === 1 ? 0.5 : 0.18 + row * (0.54 / (rows - 1))
            }
        };
        if (props.onSettingsChange({
            ...props.settings,
            poolTables: [...props.settings.poolTables, nextTable].sort((a, b) => a.number - b.number)
        })) {
            setNewTableNumber("");
            setValidationMessage(null);
        }
    }

    function renameTable(table: PoolTableSettings, value: string): boolean {
        const tableNumber = Number(value);
        if (!Number.isInteger(tableNumber) || tableNumber < 1) {
            setValidationMessage("Enter a positive whole-number table number.");
            return false;
        }
        if (props.settings.poolTables.some(other =>
            other.id !== table.id && other.number === tableNumber
        )) {
            setValidationMessage(`Table ${tableNumber} is already configured.`);
            return false;
        }
        if (props.occupiedTableIds.has(table.id)) {
            setValidationMessage(`Table ${table.number} cannot be renumbered while a game is assigned to it.`);
            return false;
        }

        if (props.onSettingsChange({
            ...props.settings,
            poolTables: props.settings.poolTables
                .map(item => item.id === table.id ? {...item, number: tableNumber} : item)
                .sort((a, b) => a.number - b.number)
        })) {
            setValidationMessage(null);
            return true;
        }
        return false;
    }

    function removeTable(table: PoolTableSettings) {
        if (props.occupiedTableIds.has(table.id)) {
            setValidationMessage(`Table ${table.number} cannot be removed while a game is assigned to it.`);
            return;
        }
        if (props.onSettingsChange({
            ...props.settings,
            poolTables: props.settings.poolTables.filter(item => item.id !== table.id)
        })) {
            setValidationMessage(null);
        }
    }

    return (
        <main className="settings-screen">
            <h1>Settings</h1>
            <section className="settings-section" aria-labelledby="pool-table-settings-title">
                <h2 id="pool-table-settings-title">Pool Tables</h2>
                <label className="settings-toggle">
                    <input
                        type="checkbox"
                        checked={props.settings.poolTablesEnabled}
                        onChange={event => {
                            setValidationMessage(null);
                            props.onSettingsChange({
                                ...props.settings,
                                poolTablesEnabled: event.target.checked
                            });
                        }}
                    />
                    Enable pool table assignments and layout
                </label>
                <p>
                    The number of configured tables is {props.settings.poolTables.length}.
                    Settings are saved separately from weekly backups.
                </p>
                {props.settings.poolTablesEnabled && (
                    <p><Link to="/pool-tables">Open the live pool table layout</Link></p>
                )}

                <form className="pool-table-add-form" onSubmit={addTable}>
                    <label htmlFor="new-pool-table-number">Table number</label>
                    <input
                        id="new-pool-table-number"
                        type="number"
                        min="1"
                        step="1"
                        value={newTableNumber}
                        onChange={event => setNewTableNumber(event.target.value)}
                    />
                    <button type="submit">Add Table</button>
                </form>

                {props.settings.poolTables.length === 0 ? (
                    <p>No pool tables configured yet.</p>
                ) : (
                    <ul className="pool-table-settings-list">
                        {props.settings.poolTables.map(table => (
                            <PoolTableRow
                                key={table.id}
                                table={table}
                                occupied={props.occupiedTableIds.has(table.id)}
                                onRename={renameTable}
                                onRemove={removeTable}
                                onActiveChange={(tableId, active) => updateTable(tableId, {active})}
                            />
                        ))}
                    </ul>
                )}
                {validationMessage && <p className="settings-error" role="alert">{validationMessage}</p>}
                {props.saveError && <p className="settings-error" role="alert">{props.saveError}</p>}
            </section>
        </main>
    );
}

export default SettingsScreen;
