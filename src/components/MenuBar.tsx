import React from 'react';
import logo from "../img/logo.png";
import "../styles/MenuBar.css"
import "./PlayerSelect"
import {Link} from "react-router-dom"

type MenuBarProps = {
    currentScreen: "matches" | "scores"
    weekFinished: boolean
    callbacks: {
        generateRound: () => void
        weekEnd: () => void
        backupLoad: () => void
    }
}

class MenuBar extends React.Component<MenuBarProps> {
    constructor(props: MenuBarProps) {
        super(props);
        this.onGenerateClick = this.onGenerateClick.bind(this);
        this.onWeekEndClick = this.onWeekEndClick.bind(this);
        this.onBackupLoadClick = this.onBackupLoadClick.bind(this);
    }

    onGenerateClick(): void {
        this.props.callbacks.generateRound();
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
                <img id="logo" src={logo} alt=""/>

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
                <button id="backupRestoreButton" onClick={this.onBackupLoadClick}>Load Backup</button>

                
                <div className="spacer"></div>
                <button id="genRoundButton" disabled={this.props.weekFinished} onClick={this.onGenerateClick}>
                    Generate Next Round
                </button>
                <button id="finishWeekButton" disabled={this.props.weekFinished} onClick={this.onWeekEndClick}>
                    {this.props.weekFinished ? "Week Finished" : "Finish Week"}
                </button>
            </div>
        )
    }
}

export default MenuBar;