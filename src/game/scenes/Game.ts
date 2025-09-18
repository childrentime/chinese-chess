import { EventBus } from '../EventBus';
import { Scene } from 'phaser';
import { useGameStore } from '../../store/gameStore';
import type { Piece, Position, PieceColor } from '../../store/gameStore';
import { DPR } from '../../common';

export class Game extends Scene
{
    camera: Phaser.Cameras.Scene2D.Camera;
    
    // 棋盘相关
    boardBackground: Phaser.GameObjects.Graphics;
    boardLines: Phaser.GameObjects.Graphics;
    palaceLines: Phaser.GameObjects.Graphics;
    pieces: Phaser.GameObjects.Container;
    pieceSprites: (Phaser.GameObjects.Text | null)[][];
    
    // 交互相关
    selectedIndicator: Phaser.GameObjects.Graphics | null = null;
    moveIndicators: Phaser.GameObjects.Graphics[] = [];
    
    // UI相关
    titleText: Phaser.GameObjects.Text;
    statusText: Phaser.GameObjects.Text;
    resetButton: Phaser.GameObjects.Container;
    victoryModal: Phaser.GameObjects.Container | null = null;
    
    // 棋盘配置 - 简单布局，适合屏幕
    readonly SCREEN_WIDTH = window.innerWidth * DPR;
    readonly SCREEN_HEIGHT = window.innerHeight * DPR;
    readonly BOARD_WIDTH = this.SCREEN_WIDTH * 0.95;
    readonly BOARD_HEIGHT = this.BOARD_WIDTH * 1.1;
    readonly BOARD_X = this.SCREEN_WIDTH / 2;
    readonly BOARD_Y = this.SCREEN_HEIGHT / 2;
    readonly BOARD_PADDING = 20 * DPR; // 棋盘内边距
    readonly RIVER_GAP = 50 * DPR; // 楚河汉界间隙,宽为棋盘宽，高为50px
    readonly INNER_BOARD_WIDTH = this.BOARD_WIDTH - 2 * this.BOARD_PADDING;
    readonly INNER_BOARD_HEIGHT = this.BOARD_HEIGHT - 2 * this.BOARD_PADDING - this.RIVER_GAP;
    readonly CELL_WIDTH = this.INNER_BOARD_WIDTH / 8;
    readonly CELL_HEIGHT = this.INNER_BOARD_HEIGHT / 8;
    readonly PIECE_SIZE = Math.min(this.CELL_WIDTH, this.CELL_HEIGHT) * 0.8;
    
    // 游戏状态订阅
    private unsubscribe: (() => void) | null = null;

    constructor ()
    {
        super('Game');
    }

    create ()
    {
        this.camera = this.cameras.main;
        this.camera.setBackgroundColor(0xFFFFFF); // 白色背景
        
        // 创建棋盘
        this.createBoard();
        
        // 创建UI
        this.createUI();
        
        // 初始化棋子容器
        this.pieces = this.add.container(0, 0);
        this.pieceSprites = Array(10).fill(null).map(() => Array(9).fill(null));
        
        // 订阅游戏状态
        this.subscribeToGameState();
        
        // 初始渲染
        this.updateDisplay();

        EventBus.emit('current-scene-ready', this);
    }
    
    createBoard()
    {
        // 棋盘背景 - 木色背景
        this.boardBackground = this.add.graphics();
        this.boardBackground.fillStyle(0xF5DEB3); // 木色背景
        // 绘制在屏幕中心
        this.boardBackground.fillRect(
            this.BOARD_X - this.BOARD_WIDTH/2, 
            this.BOARD_Y - this.BOARD_HEIGHT/2, 
            this.BOARD_WIDTH, 
            this.BOARD_HEIGHT
        );
        
        // 棋盘边框 - 黑色边框
        this.boardBackground.lineStyle(4, 0x000000);
        this.boardBackground.strokeRect(
            this.BOARD_X - this.BOARD_WIDTH/2, 
            this.BOARD_Y - this.BOARD_HEIGHT/2, 
            this.BOARD_WIDTH, 
            this.BOARD_HEIGHT
        );
        
        // 绘制网格线
        this.drawBoardLines();
        
        // 绘制九宫格对角线
        this.drawPalaceLines();
        
        // 添加交互区域
        this.addBoardInteraction();
    }
    
    drawBoardLines()
    {
        this.boardLines = this.add.graphics();
        this.boardLines.lineStyle(2, 0x000000); // 简单线条
        
        const startX = this.BOARD_X - this.BOARD_WIDTH/2 + this.BOARD_PADDING;
        const startY = this.BOARD_Y - this.BOARD_HEIGHT/2 + this.BOARD_PADDING;
        const boardCenterY = startY  + 4 * this.CELL_HEIGHT;
        
        // 垂直线 (9条) - 在内边距范围内绘制，中间有河界间隙
        for (let i = 0; i <= 8; i++) {
            const x = startX + i * this.CELL_WIDTH;
            // 上半部分 (0-4行) d
            this.boardLines.moveTo(x, startY);
            this.boardLines.lineTo(x, boardCenterY);
            // 下半部分 (5-9行)
            this.boardLines.moveTo(x, boardCenterY + this.RIVER_GAP);
            this.boardLines.lineTo(x, boardCenterY + this.RIVER_GAP + 4 * this.CELL_HEIGHT);
        }
        
        // 水平线 (10条) - 在内边距范围内绘制
        for (let i = 0; i <= 9; i++) {
            let y = startY + i * this.CELL_HEIGHT;
            if ( i >= 5) {
                y = y + this.RIVER_GAP - this.CELL_HEIGHT;
            } 
            this.boardLines.moveTo(startX, y);
            this.boardLines.lineTo(startX + this.INNER_BOARD_WIDTH, y);
        }
        
        // 绘制楚河汉界文字
        this.drawRiverText(startX, startY,);
        
        this.boardLines.strokePath();
    }
    
    drawRiverText(startX: number, startY: number)
    {
        const riverY = startY  + 4 * this.CELL_HEIGHT + this.RIVER_GAP / 2;
        const leftTextX = startX  + 2 * this.CELL_WIDTH;
        const rightTextX = startX  + 6 * this.CELL_WIDTH;
        // "楚河"文字
        this.add.text(leftTextX, riverY, '楚河', {
            fontFamily: '"Microsoft YaHei", "SimHei", Arial',
            fontSize: `${20 * DPR}px`,
            color: '#8B4513',
            fontStyle: 'bold'
        }).setOrigin(0.5);
        
        // "汉界"文字
        this.add.text(rightTextX, riverY, '汉界', {
            fontFamily: '"Microsoft YaHei", "SimHei", Arial',
            fontSize: `${20 * DPR}px`,
            color: '#8B4513',
            fontStyle: 'bold'
        }).setOrigin(0.5);
    }
    
    drawPalaceLines()
    {
        this.palaceLines = this.add.graphics();
        this.palaceLines.lineStyle(2, 0x000000); // 简单对角线
        
        const startX = this.BOARD_X - this.BOARD_WIDTH/2;
        const startY = this.BOARD_Y - this.BOARD_HEIGHT/2;
        
        // 上方九宫格对角线 - 考虑内边距
        const topPalaceX = startX + this.BOARD_PADDING + 3 * this.CELL_WIDTH;
        const topPalaceY = startY + this.BOARD_PADDING;
        const palaceWidth = 2 * this.CELL_WIDTH;
        const palaceHeight = 2 * this.CELL_HEIGHT;
        
        // 上方对角线
        this.palaceLines.moveTo(topPalaceX, topPalaceY);
        this.palaceLines.lineTo(topPalaceX + palaceWidth, topPalaceY + palaceHeight);
        this.palaceLines.moveTo(topPalaceX + palaceWidth, topPalaceY);
        this.palaceLines.lineTo(topPalaceX, topPalaceY + palaceHeight);
        
        // 下方九宫格对角线 - 考虑内边距
        const bottomPalaceY = startY + this.BOARD_PADDING + 6 * this.CELL_HEIGHT + this.RIVER_GAP;
        this.palaceLines.moveTo(topPalaceX, bottomPalaceY);
        this.palaceLines.lineTo(topPalaceX + palaceWidth, bottomPalaceY + palaceHeight);
        this.palaceLines.moveTo(topPalaceX + palaceWidth, bottomPalaceY);
        this.palaceLines.lineTo(topPalaceX, bottomPalaceY + palaceHeight);
        
        this.palaceLines.strokePath();
    }
    
    addBoardInteraction()
    {
        for (let row = 0; row < 10; row++) {
            for (let col = 0; col < 9; col++) {
                // Use the same position calculation as pieces to ensure proper alignment
                const x = this.BOARD_X - this.BOARD_WIDTH/2 + this.BOARD_PADDING + col * this.CELL_WIDTH;
                let y = this.BOARD_Y - this.BOARD_HEIGHT/2 + this.BOARD_PADDING + row * this.CELL_HEIGHT;
                if (row >= 5) {
                    y = y + this.RIVER_GAP - this.CELL_HEIGHT;
                }
                
                const interactiveArea = this.add.rectangle(x, y, this.CELL_WIDTH, this.CELL_HEIGHT, 0x000000, 0);
                interactiveArea.setInteractive();
                interactiveArea.on('pointerdown', () => this.onCellClick(row, col));
                interactiveArea.on('pointerover', () => {
                    interactiveArea.setFillStyle(0xFFFFFF, 0.1);
                });
                interactiveArea.on('pointerout', () => {
                    interactiveArea.setFillStyle(0x000000, 0);
                });
            }
        }
    }
    
    createUI()
    {
        // 计算UI位置 - 确保不与棋盘重叠，距离更远
        const boardTop = this.BOARD_Y - this.BOARD_HEIGHT/2;
        const titleY = Math.max(boardTop - 60 * DPR); 
        const statusY = Math.max(boardTop - 30 * DPR); 
        
        // 游戏标题 - 棋盘上方，更大字体
        this.titleText = this.add.text(this.BOARD_X, titleY, 'AI象棋', {
            fontFamily: '"Microsoft YaHei", "SimHei", Arial',
            fontSize: `${24 * DPR}px`,
            color: '#000000',
            fontStyle: 'bold'
        }).setOrigin(0.5);
        
        // 状态文本 - 标题下方，更大字体
        this.statusText = this.add.text(this.BOARD_X, statusY, '您的回合', {
            fontFamily: '"Microsoft YaHei", "SimHei", Arial',
            fontSize: `${20 * DPR}px`,
            color: '#000000'
        }).setOrigin(0.5);
        
        // 重置按钮
        this.createResetButton();
    }
    
    createResetButton()
    {
        // 按钮放在棋盘下方
        const buttonY = this.BOARD_Y + this.BOARD_HEIGHT/2 + 40 * DPR;
        
        this.resetButton = this.add.container(this.BOARD_X, Math.min(buttonY, this.SCREEN_HEIGHT - 80));
        
        const buttonWidth = 160 * DPR;
        const buttonHeight = 40 * DPR; 
        
        const buttonBg = this.add.graphics();
        buttonBg.fillStyle(0x000000);
        buttonBg.fillRoundedRect(-buttonWidth/2, -buttonHeight/2, buttonWidth, buttonHeight, 8);
        buttonBg.lineStyle(2, 0x000000);
        buttonBg.strokeRoundedRect(-buttonWidth/2, -buttonHeight/2, buttonWidth, buttonHeight, 8);
        
        const buttonText = this.add.text(0, 0, '重新开始', {
            fontFamily: '"Microsoft YaHei", "SimHei", Arial',
            fontSize: `${24 * DPR}px`,
            color: '#FFFFFF',
            fontStyle: 'bold'
        }).setOrigin(0.5);
        
        this.resetButton.add([buttonBg, buttonText]);
        this.resetButton.setSize(buttonWidth, buttonHeight);
        this.resetButton.setInteractive();
        this.resetButton.on('pointerdown', () => {
            useGameStore.getState().resetGame();
        });
        this.resetButton.on('pointerover', () => {
            buttonBg.clear();
            buttonBg.fillStyle(0x333333);
            buttonBg.fillRoundedRect(-buttonWidth/2, -buttonHeight/2, buttonWidth, buttonHeight, 8);
            buttonBg.lineStyle(2, 0x333333);
            buttonBg.strokeRoundedRect(-buttonWidth/2, -buttonHeight/2, buttonWidth, buttonHeight, 8);
        });
        this.resetButton.on('pointerout', () => {
            buttonBg.clear();
            buttonBg.fillStyle(0x000000);
            buttonBg.fillRoundedRect(-buttonWidth/2, -buttonHeight/2, buttonWidth, buttonHeight, 8);
            buttonBg.lineStyle(2, 0x000000);
            buttonBg.strokeRoundedRect(-buttonWidth/2, -buttonHeight/2, buttonWidth, buttonHeight, 8);
        });
    }
    
    subscribeToGameState()
    {
        // 订阅游戏状态变化
        this.unsubscribe = useGameStore.subscribe(() => {
            this.updateDisplay();
        });
    }
    
    updateDisplay()
    {
        const gameState = useGameStore.getState();
        
        // 更新棋子显示
        this.updatePieces(gameState.board);
        
        // 更新选择指示器
        this.updateSelectedIndicator(gameState.selectedPiece);
        
        // 更新移动指示器
        this.updateMoveIndicators(gameState.possibleMoves);
        
        // 更新状态文本
        this.updateStatusText(gameState.currentPlayer);
        
        // 更新胜利弹窗
        if (gameState.showVictoryModal) {
            this.showVictoryModal(gameState.victoryMessage);
        } else {
            this.hideVictoryModal();
        }
    }
    
    updatePieces(board: (Piece | null)[][])
    {
        // 清除现有棋子
        this.pieces.removeAll(true);
        this.pieceSprites = Array(10).fill(null).map(() => Array(9).fill(null));
        
        // 绘制棋子
        for (let row = 0; row < 10; row++) {
            for (let col = 0; col < 9; col++) {
                const piece = board[row][col];
                if (piece) {
                    this.createPiece(piece, row, col);
                }
            }
        }
    }
    
    createPiece(piece: Piece, row: number, col: number)
    {
        const x = this.BOARD_X - this.BOARD_WIDTH/2 + this.BOARD_PADDING + col * this.CELL_WIDTH;
        let y = this.BOARD_Y - this.BOARD_HEIGHT/2 + this.BOARD_PADDING + row * this.CELL_HEIGHT;
        if (row >= 5) {
            y = y + this.RIVER_GAP - this.CELL_HEIGHT;
        }
        
        // 棋子背景圆圈 - 纯色背景
        const pieceBg = this.add.graphics();
        const bgColor = piece.color === 'red' ? 0xFF0000 : 0x000000;
        pieceBg.fillStyle(bgColor); // 红色或黑色纯色背景
        pieceBg.fillCircle(0, 0, this.PIECE_SIZE/2);
        
        pieceBg.setPosition(x, y);
        
        // 棋子文字 - 占满整个棋子大小，白色文字
        const pieceText = this.add.text(x, y, piece.type, {
            fontFamily: '"Microsoft YaHei", "SimHei", "黑体", Arial',
            fontSize: `${Math.floor(this.PIECE_SIZE * 0.7)}px`, // 更大的字体，占满棋子
            color: '#FFFFFF', // 白色文字
            fontStyle: 'bold'
        }).setOrigin(0.5);
        
        // 添加到容器
        this.pieces.add([pieceBg, pieceText]);
        this.pieceSprites[row][col] = pieceText;
    }
    
    updateSelectedIndicator(selectedPiece: Position | null)
    {
        if (this.selectedIndicator) {
            this.selectedIndicator.destroy();
            this.selectedIndicator = null;
        }
        
        if (selectedPiece) {
            // Use the same position calculation logic as createPiece to ensure alignment
            const x = this.BOARD_X - this.BOARD_WIDTH/2 + this.BOARD_PADDING + selectedPiece.col * this.CELL_WIDTH;
            let y = this.BOARD_Y - this.BOARD_HEIGHT/2 + this.BOARD_PADDING + selectedPiece.row * this.CELL_HEIGHT;
            if (selectedPiece.row >= 5) {
                y = y + this.RIVER_GAP - this.CELL_HEIGHT;
            }
            
            this.selectedIndicator = this.add.graphics();
            this.selectedIndicator.lineStyle(3, 0xFF0000, 1.0);
            
            // 绘制四个角标记
            const cornerSize = 8 * DPR; // 角标记的长度
            const offset = this.PIECE_SIZE/2 + 4 * DPR; // 距离棋子中心的距离
            
            // 左上角 「
            this.selectedIndicator.moveTo(x - offset, y - offset + cornerSize);
            this.selectedIndicator.lineTo(x - offset, y - offset);
            this.selectedIndicator.lineTo(x - offset + cornerSize, y - offset);
            
            // 右上角 」
            this.selectedIndicator.moveTo(x + offset - cornerSize, y - offset);
            this.selectedIndicator.lineTo(x + offset, y - offset);
            this.selectedIndicator.lineTo(x + offset, y - offset + cornerSize);
            
            // 左下角 ⌊
            this.selectedIndicator.moveTo(x - offset, y + offset - cornerSize);
            this.selectedIndicator.lineTo(x - offset, y + offset);
            this.selectedIndicator.lineTo(x - offset + cornerSize, y + offset);
            
            // 右下角 ⌋
            this.selectedIndicator.moveTo(x + offset - cornerSize, y + offset);
            this.selectedIndicator.lineTo(x + offset, y + offset);
            this.selectedIndicator.lineTo(x + offset, y + offset - cornerSize);
            
            this.selectedIndicator.strokePath();
        }
    }
    
    updateMoveIndicators(possibleMoves: Position[])
    {
        // 清除现有指示器
        this.moveIndicators.forEach(indicator => indicator.destroy());
        this.moveIndicators = [];
        
        // 创建新的移动指示器 - 简洁无动画，考虑内边距
        possibleMoves.forEach(move => {
            const x = this.BOARD_X - this.BOARD_WIDTH/2 + this.BOARD_PADDING + move.col * this.CELL_WIDTH;
            let y = this.BOARD_Y - this.BOARD_HEIGHT/2 + this.BOARD_PADDING + move.row * this.CELL_HEIGHT;
            if (move.row >= 5) {
                y = y + this.RIVER_GAP - this.CELL_HEIGHT;
            }
            
            const indicator = this.add.graphics();
            indicator.fillStyle(0x00AA00, 0.8); // 更深的绿色
            indicator.fillCircle(x, y, 20); // 更大的圆点
            
            // 添加白色边框
            indicator.lineStyle(3, 0xFFFFFF, 1);
            indicator.strokeCircle(x, y, 20);
            
            // 不添加动画，保持静态
            
            this.moveIndicators.push(indicator);
        });
    }
    
    updateStatusText(currentPlayer: PieceColor)
    {
        const text = currentPlayer === 'red' ? '您的回合' : 'AI思考中...';
        this.statusText.setText(text);
    }
    
    onCellClick(row: number, col: number)
    {
        const gameState = useGameStore.getState();
        const piece = gameState.board[row][col];
        
        if (gameState.selectedPiece && gameState.possibleMoves.some(move => move.row === row && move.col === col)) {
            // 移动棋子
            gameState.movePiece(gameState.selectedPiece, { row, col });
        } else if (piece && piece.color === 'red' && gameState.currentPlayer === 'red') {
            // 只能选择红方棋子，且只有在轮到红方时
            gameState.selectPiece({ row, col });
        } else {
            // 取消选择
            gameState.clearSelection();
        }
    }
    
    showVictoryModal(message: string)
    {
        if (this.victoryModal) {
            return; // 已经显示了
        }
        
        this.victoryModal = this.add.container(400, 500); // 适配新尺寸居中
        
        // 遮罩层
        const overlay = this.add.graphics();
        overlay.fillStyle(0x000000, 0.7);
        overlay.fillRect(-400, -500, 800, 1000); // 全屏
        
        // 弹窗背景 - 黑白风格
        const modalBg = this.add.graphics();
        modalBg.fillStyle(0xFFFFFF);
        modalBg.fillRoundedRect(-250, -120, 500, 240, 15);
        modalBg.lineStyle(3, 0x000000);
        modalBg.strokeRoundedRect(-250, -120, 500, 240, 15);
        
        // 标题
        const titleText = this.add.text(0, -60, '游戏结束', {
            fontFamily: '"Microsoft YaHei", "SimHei", Arial',
            fontSize: '32px',
            color: '#000000',
            fontStyle: 'bold'
        }).setOrigin(0.5);
        
        // 消息
        const messageText = this.add.text(0, -10, message, {
            fontFamily: '"Microsoft YaHei", "SimHei", Arial',
            fontSize: '22px',
            color: '#000000',
            align: 'center',
            wordWrap: { width: 400 }
        }).setOrigin(0.5);
        
        // 按钮容器
        const buttonContainer = this.add.container(0, 60);
        
        // 再来一局按钮
        const playAgainBtn = this.createModalButton('再来一局', 0x000000, -100, 0);
        playAgainBtn.on('pointerdown', () => {
            useGameStore.getState().closeVictoryModal();
            useGameStore.getState().resetGame();
        });
        
        // 关闭按钮
        const closeBtn = this.createModalButton('关闭', 0x666666, 100, 0);
        closeBtn.on('pointerdown', () => {
            useGameStore.getState().closeVictoryModal();
        });
        
        buttonContainer.add([playAgainBtn, closeBtn]);
        
        this.victoryModal.add([overlay, modalBg, titleText, messageText, buttonContainer]);
    }
    
    createModalButton(text: string, color: number, x: number, y: number): Phaser.GameObjects.Container
    {
        const button = this.add.container(x, y);
        
        const buttonBg = this.add.graphics();
        buttonBg.fillStyle(color);
        buttonBg.fillRoundedRect(-60, -20, 120, 40, 10);
        
        const buttonText = this.add.text(0, 0, text, {
            fontFamily: '"Microsoft YaHei", "SimHei", Arial',
            fontSize: '18px',
            color: '#FFFFFF',
            fontStyle: 'bold'
        }).setOrigin(0.5);
        
        button.add([buttonBg, buttonText]);
        button.setSize(120, 40);
        button.setInteractive();
        
        button.on('pointerover', () => {
            buttonBg.clear();
            buttonBg.fillStyle(color, 0.8);
            buttonBg.fillRoundedRect(-60, -20, 120, 40, 10);
        });
        
        button.on('pointerout', () => {
            buttonBg.clear();
            buttonBg.fillStyle(color);
            buttonBg.fillRoundedRect(-60, -20, 120, 40, 10);
        });
        
        return button;
    }
    
    hideVictoryModal()
    {
        if (this.victoryModal) {
            this.victoryModal.destroy();
            this.victoryModal = null;
        }
    }

    destroy()
    {
        // 取消订阅
        if (this.unsubscribe) {
            this.unsubscribe();
        }
        
        // 清理 Phaser 对象
        if (this.selectedIndicator) {
            this.selectedIndicator.destroy();
        }
        
        this.moveIndicators.forEach(indicator => indicator.destroy());
        this.moveIndicators = [];
        
        if (this.victoryModal) {
            this.victoryModal.destroy();
        }
    }

    changeScene ()
    {
        this.scene.start('GameOver');
    }
}
