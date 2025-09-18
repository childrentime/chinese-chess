import { Boot } from './scenes/Boot';
import { Game as MainGame } from './scenes/Game';
import { AUTO, Game } from 'phaser';
import { Preloader } from './scenes/Preloader';
import { DPR } from '../common';

//  Find out more information about the Game Config at:
//  https://docs.phaser.io/api-documentation/typedef/types-core#gameconfig
const config: Phaser.Types.Core.GameConfig = {
    type: AUTO,
    width: window.innerWidth ,
    height: window.innerHeight ,
    parent: 'game-container',
    backgroundColor: '#FFFFFF',
    scale: {
        width: window.innerWidth * DPR ,
        height: window.innerHeight  * DPR,
    },
    render: {
        antialias: true,
        pixelArt: false,
        roundPixels: true,
    },
    scene: [
        Boot,
        Preloader,
        MainGame,
    ]
};

const StartGame = (parent: string) => {
    const game = new Game({ ...config, parent });
    return game;
}

export default StartGame;
