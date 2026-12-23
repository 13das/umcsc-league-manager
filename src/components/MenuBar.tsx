import React from 'react';
import logo from "../img/logo.png";
import wpcLogo from "../img/wpcLogo.png";
import type {MenuLogo} from "../logic/AppSettings";
import "../styles/MenuBar.css"
import "./PlayerSelect"
import {Link} from "react-router-dom"

type MenuBarProps = {
    currentScreen: "matches" | "scores" | "settings" | "pool-tables"
    weekFinished: boolean
    canCancelRound: boolean
    poolTablesEnabled: boolean
    menuLogo: MenuLogo
    callbacks: {
        generateRound: () => void
        cancelRound: () => void
        weekEnd: () => void
        backupLoad: () => void
    }
}

class MenuBar extends React.Component<MenuBarProps> {
    constructor(props: MenuBarProps) {
        super(props);
        this.onGenerateClick = this.onGenerateClick.bind(this);
        this.onCancelRoundClick = this.onCancelRoundClick.bind(this);
        this.onWeekEndClick = this.onWeekEndClick.bind(this);
        this.onBackupLoadClick = this.onBackupLoadClick.bind(this);
    }

    onGenerateClick(): void {
        this.props.callbacks.generateRound();
    }

    onCancelRoundClick(): void {
        this.props.callbacks.cancelRound();
    }

    onWeekEndClick(): void {
        this.props.callbacks.weekEnd();
    }

    onBackupLoadClick(): void {
        this.props.callbacks.backupLoad();
    }

    render() {
        return (
            <div className="menubar">
                <img id="logo" src={this.props.menuLogo === "wpc" ? wpcLogo : logo} alt=""/>

                <Link id="playerMenuButton"
                className="btn btn-pink"
                role="button"
                to="/players">
                    Players
                </Link>
                {this.props.currentScreen === "matches" ? (
                    <Link id="liveTableMenuButton" className="btn btn-pink" role="button" to="/scoreboard">
                        Live Table
                    </Link>
                ) : (
                    <Link id="matchesMenuButton" className="btn btn-pink" role="button" to="/">
                        Matches
                    </Link>
                )}
                <Link id="settingsMenuButton" className="btn btn-pink" role="button" to="/settings">
                    Settings
                </Link>
                {this.props.poolTablesEnabled && (
                    <Link id="poolTablesMenuButton" className="btn btn-pink" role="button" to="/pool-tables">
                        Pool Tables
                    </Link>
                )}
                <button id="backupRestoreButton" onClick={this.onBackupLoadClick}>Load Backup</button>

                
                <div className="spacer"></div>
                <button id="genRoundButton" disabled={this.props.weekFinished} onClick={this.onGenerateClick}>
                    Generate Next Round
                </button>
                <button
                    id="cancelRoundButton"
                    disabled={this.props.weekFinished || !this.props.canCancelRound}
                    title={this.props.weekFinished
                        ? "A finalized week cannot be changed"
                        : this.props.canCancelRound
                            ? "Cancel the most recently generated round"
                            : "No round available, or this backup lacks rollback data"}
                    onClick={this.onCancelRoundClick}
                >
                    Cancel Current Round
                </button>
                <button id="finishWeekButton" disabled={this.props.weekFinished} onClick={this.onWeekEndClick}>
                    {this.props.weekFinished ? "Week Finished" : "Finish Week"}
                </button>
            </div>
        )
    }
}

export default MenuBar;