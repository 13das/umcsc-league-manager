import React from 'react';
import {createRoot} from 'react-dom/client';
import './styles/index.css';

import Main from "./components/Main"

import PlayerList from './logic/PlayerList'
import {Week} from './logic/Week';
import {getPlayerJSON} from './logic/FileHandler';
import {HashRouter as Router,} from "react-router-dom"

declare global {
    interface Window {
        filesys: {
            readFile: (filepath: string) => Promise<BufferSource>;
            saveFile: (data: string) => Promise<void>;
            saveScoringLog: (data: string) => Promise<void>;
            saveCSVFile: (data: string) => Promise<void>;
            saveBackup: (data: string, filename?: string) => Promise<void>;
            loadBackup: () => Promise<BufferSource | null>;
            savePlayerFile: (data: string) => Promise<void>;
            loadPlayerFile: () => Promise<BufferSource | null>;
        }
    }
}

getPlayerJSON()
.then(jsonData => {
    if (jsonData !== null) {
        return new PlayerList(jsonData)
    } else {
        throw new Error("Something went wrong when generating the player list");
    }})
.then(pl => renderMain(pl))


function renderMain(pl: PlayerList) {
    var week = new Week(pl); 
    const rootElement = document.getElementById('root');
    if (!rootElement) {
        throw new Error('Root element was not found');
    }

    createRoot(rootElement).render(
        <React.StrictMode>
            <Router>
                <Main inweek={week}/>        
            </Router>
        </React.StrictMode>
      );
}
