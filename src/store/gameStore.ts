import { create } from 'zustand';

// 棋子类型
export type PieceType = '帅' | '将' | '車' | '馬' | '相' | '象' | '仕' | '士' | '炮' | '兵' | '卒';
export type PieceColor = 'red' | 'black';

export interface Piece {
  type: PieceType;
  color: PieceColor;
  position: [number, number]; // [row, col]
}

export interface Position {
  row: number;
  col: number;
}

interface GameState {
  board: (Piece | null)[][];
  selectedPiece: Position | null;
  possibleMoves: Position[];
  currentPlayer: PieceColor; // 当前轮到谁走棋
  gameStatus: 'playing' | 'red-win' | 'black-win' | 'draw';
  // 胜利弹窗状态
  showVictoryModal: boolean;
  victoryMessage: string;
}

interface GameActions {
  selectPiece: (position: Position) => void;
  movePiece: (from: Position, to: Position) => void;
  resetGame: () => void;
  clearSelection: () => void;
  makeAIMove: () => void; // AI走棋方法
  closeVictoryModal: () => void; // 关闭胜利弹窗
}

// 初始棋盘布局 - 10行 (0-9)
const createInitialBoard = (): (Piece | null)[][] => [
  // Row 0: 黑方 - 车 马 象 士 将 士 象 马 车
  [
    { type: '車', color: 'black', position: [0, 0] },
    { type: '馬', color: 'black', position: [0, 1] },
    { type: '象', color: 'black', position: [0, 2] },
    { type: '士', color: 'black', position: [0, 3] },
    { type: '将', color: 'black', position: [0, 4] },
    { type: '士', color: 'black', position: [0, 5] },
    { type: '象', color: 'black', position: [0, 6] },
    { type: '馬', color: 'black', position: [0, 7] },
    { type: '車', color: 'black', position: [0, 8] },
  ],
  // Row 1: 空行
  [null, null, null, null, null, null, null, null, null],
  // Row 2: 黑方 - 炮的位置
  [
    null,
    { type: '炮', color: 'black', position: [2, 1] },
    null,
    null,
    null,
    null,
    null,
    { type: '炮', color: 'black', position: [2, 7] },
    null,
  ],
  // Row 3: 黑方 - 卒的位置（5个卒）
  [
    { type: '卒', color: 'black', position: [3, 0] },
    null,
    { type: '卒', color: 'black', position: [3, 2] },
    null,
    { type: '卒', color: 'black', position: [3, 4] },
    null,
    { type: '卒', color: 'black', position: [3, 6] },
    null,
    { type: '卒', color: 'black', position: [3, 8] },
  ],
  [null, null, null, null, null, null, null, null, null],
  [null, null, null, null, null, null, null, null, null],
  // Row 6: 红方 - 兵的位置（5个兵）
  [
    { type: '兵', color: 'red', position: [6, 0] },
    null,
    { type: '兵', color: 'red', position: [6, 2] },
    null,
    { type: '兵', color: 'red', position: [6, 4] },
    null,
    { type: '兵', color: 'red', position: [6, 6] },
    null,
    { type: '兵', color: 'red', position: [6, 8] },
  ],
  // Row 7: 红方 - 炮的位置
  [
    null,
    { type: '炮', color: 'red', position: [7, 1] },
    null,
    null,
    null,
    null,
    null,
    { type: '炮', color: 'red', position: [7, 7] },
    null,
  ],
  // Row 8: 空行
  [null, null, null, null, null, null, null, null, null],
  // Row 9: 红方 - 车 马 相 仕 帅 仕 相 马 车
  [
    { type: '車', color: 'red', position: [9, 0] },
    { type: '馬', color: 'red', position: [9, 1] },
    { type: '相', color: 'red', position: [9, 2] },
    { type: '仕', color: 'red', position: [9, 3] },
    { type: '帅', color: 'red', position: [9, 4] },
    { type: '仕', color: 'red', position: [9, 5] },
    { type: '相', color: 'red', position: [9, 6] },
    { type: '馬', color: 'red', position: [9, 7] },
    { type: '車', color: 'red', position: [9, 8] },
  ],
];

// 检查位置是否在棋盘范围内
const isInBounds = (row: number, col: number): boolean => {
  return row >= 0 && row <= 9 && col >= 0 && col <= 8;
};

// 检查位置是否为有效停留位置（河界只是视觉分隔，棋子可以正常通过和停留）
const isValidStopPosition = (row: number, col: number): boolean => {
  return isInBounds(row, col);
};

// 检查位置是否可以通过（包括河界，用于路径检测）
const canPassThrough = (row: number, col: number): boolean => {
  return isInBounds(row, col);
};

// 检查位置是否在九宫格内
const isInPalace = (row: number, col: number, color: PieceColor): boolean => {
  if (color === 'red') {
    // 红方九宫格：行7-9，列3-5
    return row >= 7 && row <= 9 && col >= 3 && col <= 5;
  } else {
    // 黑方九宫格：行0-2，列3-5
    return row >= 0 && row <= 2 && col >= 3 && col <= 5;
  }
};

// 检查是否过河
const hasCrossedRiver = (row: number, color: PieceColor): boolean => {
  if (color === 'red') {
    return row < 5; // 红方过河：行数小于5
  } else {
    return row > 4; // 黑方过河：行数大于4
  }
};

// 检查两个将帅是否面对面（白脸将）
const areKingsFacing = (board: (Piece | null)[][], kingRow: number, kingCol: number): boolean => {
  // 找到对方的将/帅
  let opponentKing: { row: number; col: number } | null = null;
  
  for (let r = 0; r <= 9; r++) {
    for (let c = 0; c <= 8; c++) {
      const piece = board[r][c];
      if (piece && (piece.type === '将' || piece.type === '帅') && 
          (r !== kingRow || c !== kingCol)) {
        opponentKing = { row: r, col: c };
        break;
      }
    }
    if (opponentKing) break;
  }
  
  if (!opponentKing || opponentKing.col !== kingCol) {
    return false; // 不在同一列
  }
  
  // 检查两个将帅之间是否有棋子
  const minRow = Math.min(kingRow, opponentKing.row);
  const maxRow = Math.max(kingRow, opponentKing.row);
  
  for (let r = minRow + 1; r < maxRow; r++) {
    if (board[r][kingCol]) {
      return false; // 中间有棋子，不是白脸将
    }
  }
  
  return true; // 白脸将
};

// 将棋盘转换为 FEN 格式（简化版本，保留供未来使用）
// const boardToFEN = (board: (Piece | null)[][]): string => {
//   return 'rnbakabnr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C5C1/9/RNBAKABNR b - - 0 1';
// };

// 解析走法字符串（如 "a0a1"）
const parseMove = (moveString: string): { from: Position; to: Position } | null => {
  if (moveString.length !== 4) return null;
  
  const fromFile = moveString.charCodeAt(0) - 97; // 'a' = 97
  const fromRank = parseInt(moveString[1]);
  const toFile = moveString.charCodeAt(2) - 97;
  const toRank = parseInt(moveString[3]);
  
  if (fromFile < 0 || fromFile > 8 || fromRank < 0 || fromRank > 9 ||
      toFile < 0 || toFile > 8 || toRank < 0 || toRank > 9) {
    return null;
  }
  
  return {
    from: { row: fromRank, col: fromFile },
    to: { row: toRank, col: toFile }
  };
};

// 检查 AI 走法是否有效
const isValidAIMove = (board: (Piece | null)[][], move: { from: Position; to: Position }): boolean => {
  const piece = board[move.from.row][move.from.col];
  if (!piece || piece.color !== 'black') return false;
  
  const possibleMoves = calculatePossibleMoves(piece, board);
  return possibleMoves.some(pos => pos.row === move.to.row && pos.col === move.to.col);
};

// 执行 AI 走法
const executeAIMove = (board: (Piece | null)[][], move: { from: Position; to: Position }, set: any, currentPlayer: PieceColor) => {
  
  const newBoard = board.map(row => [...row]);
  const movingPiece = newBoard[move.from.row][move.from.col];
  
  if (movingPiece) {
    // 检查目标位置是否有棋子被吃掉
    const capturedPiece = board[move.to.row][move.to.col];
    
    // AI执行移动/吃子
    newBoard[move.to.row][move.to.col] = movingPiece;
    newBoard[move.from.row][move.from.col] = null;
    movingPiece.position = [move.to.row, move.to.col];
    
    // 检查胜利条件
    let newGameStatus: 'playing' | 'red-win' | 'black-win' | 'draw' = 'playing';
    let showModal = false;
    let message = '';
    
    if (capturedPiece && (capturedPiece.type === '将' || capturedPiece.type === '帅')) {
      newGameStatus = 'black-win';
      showModal = true;
      message = '😔 很遗憾！你败了！AI吃掉了你的' + capturedPiece.type + '！';
    }
    
    set({
      board: newBoard,
      currentPlayer: newGameStatus === 'playing' ? 'red' : currentPlayer,
      gameStatus: newGameStatus,
      showVictoryModal: showModal,
      victoryMessage: message,
    });
  }
};

// 获取随机走法（备用方案）
const getRandomMove = (board: (Piece | null)[][]): string => {
  const blackPieces: { piece: Piece; position: Position }[] = [];
  
  board.forEach((row, rowIndex) => {
    row.forEach((piece, colIndex) => {
      if (piece && piece.color === 'black') {
        blackPieces.push({
          piece,
          position: { row: rowIndex, col: colIndex }
        });
      }
    });
  });
  
  if (blackPieces.length === 0) return 'a0a1';
  
  const randomPiece = blackPieces[Math.floor(Math.random() * blackPieces.length)];
  const possibleMoves = calculatePossibleMoves(randomPiece.piece, board);
  
  if (possibleMoves.length === 0) return 'a0a1';
  
  const randomMove = possibleMoves[Math.floor(Math.random() * possibleMoves.length)];
  
  // 转换为字符串格式
  const fromFile = String.fromCharCode(97 + randomPiece.position.col);
  const fromRank = randomPiece.position.row.toString();
  const toFile = String.fromCharCode(97 + randomMove.col);
  const toRank = randomMove.row.toString();
  
  return fromFile + fromRank + toFile + toRank;
};

// 简单 AI 执行（备用方案）
const executeSimpleAI = (board: (Piece | null)[][], set: any, currentPlayer: PieceColor) => {
  const randomMoveString = getRandomMove(board);
  const move = parseMove(randomMoveString);
  if (move && isValidAIMove(board, move)) {
    executeAIMove(board, move, set, currentPlayer);
  }
};

// 根据棋子类型计算可能的移动位置
const calculatePossibleMoves = (piece: Piece, board: (Piece | null)[][]): Position[] => {
  const moves: Position[] = [];
  const [row, col] = piece.position;
  
  switch (piece.type) {
    case '帅':
    case '将': {
      // 帅/将：九宫格内横竖一格
      const directions = [[-1, 0], [1, 0], [0, -1], [0, 1]];
      
      for (const [dr, dc] of directions) {
        const newRow = row + dr;
        const newCol = col + dc;
        
        if (isValidStopPosition(newRow, newCol) && isInPalace(newRow, newCol, piece.color)) {
          const targetPiece = board[newRow][newCol];
          // 吃子逻辑：帅/将可以移动到空位或吃掉敌方棋子
          if (!targetPiece || targetPiece.color !== piece.color) {
            // 检查是否会造成白脸将
            const tempBoard = board.map(r => [...r]);
            tempBoard[newRow][newCol] = piece;
            tempBoard[row][col] = null;
            
            if (!areKingsFacing(tempBoard, newRow, newCol)) {
              moves.push({ row: newRow, col: newCol });
            }
          }
        }
      }
      break;
    }
    
    case '仕':
    case '士': {
      // 仕/士：九宫格内对角线一格
      const directions = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
      
      for (const [dr, dc] of directions) {
        const newRow = row + dr;
        const newCol = col + dc;
        
        if (isValidStopPosition(newRow, newCol) && isInPalace(newRow, newCol, piece.color)) {
          const targetPiece = board[newRow][newCol];
          // 吃子逻辑：仕/士可以移动到空位或吃掉敌方棋子
          if (!targetPiece || targetPiece.color !== piece.color) {
            moves.push({ row: newRow, col: newCol });
          }
        }
      }
      break;
    }
    
    case '相':
    case '象': {
      // 相/象：田字对角，不过河，不塞象眼
      const directions = [[-2, -2], [-2, 2], [2, -2], [2, 2]];
      
      for (const [dr, dc] of directions) {
        const newRow = row + dr;
        const newCol = col + dc;
        const eyeRow = row + dr / 2;
        const eyeCol = col + dc / 2;
        
        if (isValidStopPosition(newRow, newCol) && !hasCrossedRiver(newRow, piece.color)) {
          // 检查象眼是否被塞
          if (!board[eyeRow][eyeCol]) {
            const targetPiece = board[newRow][newCol];
            // 吃子逻辑：相/象可以移动到空位或吃掉敌方棋子（不塞象眼的前提下）
            if (!targetPiece || targetPiece.color !== piece.color) {
              moves.push({ row: newRow, col: newCol });
            }
          }
        }
      }
      break;
    }
    
    case '馬': {
      // 马：日字形，不蹩马腿
      const horseMoves = [
        { dr: -2, dc: -1, legR: -1, legC: 0 }, // 上左
        { dr: -2, dc: 1, legR: -1, legC: 0 },  // 上右
        { dr: 2, dc: -1, legR: 1, legC: 0 },   // 下左
        { dr: 2, dc: 1, legR: 1, legC: 0 },    // 下右
        { dr: -1, dc: -2, legR: 0, legC: -1 }, // 左上
        { dr: 1, dc: -2, legR: 0, legC: -1 },  // 左下
        { dr: -1, dc: 2, legR: 0, legC: 1 },   // 右上
        { dr: 1, dc: 2, legR: 0, legC: 1 }     // 右下
      ];
      
      for (const move of horseMoves) {
        const newRow = row + move.dr;
        const newCol = col + move.dc;
        const legRow = row + move.legR;
        const legCol = col + move.legC;
        
        if (isValidStopPosition(newRow, newCol)) {
          // 检查马腿是否被蹩
          if (!board[legRow][legCol]) {
            const targetPiece = board[newRow][newCol];
            // 吃子逻辑：马可以移动到空位或吃掉敌方棋子（不蹩马腿的前提下）
            if (!targetPiece || targetPiece.color !== piece.color) {
              moves.push({ row: newRow, col: newCol });
            }
          }
        }
      }
      break;
    }
    
    case '車': {
      // 车：横竖直线，不能越过棋子，可以通过河界
      const directions = [[-1, 0], [1, 0], [0, -1], [0, 1]];
      
      for (const [dr, dc] of directions) {
        for (let step = 1; step <= 9; step++) {
          const newRow = row + dr * step;
          const newCol = col + dc * step;
          
          if (!canPassThrough(newRow, newCol)) break;
          
          const targetPiece = board[newRow][newCol];
          if (targetPiece) {
            // 吃子逻辑：车遇到敌方棋子可以吃掉，遇到己方棋子则停止
            if (targetPiece.color !== piece.color) {
              moves.push({ row: newRow, col: newCol }); // 可以吃子
            }
            break; // 遇到棋子停止（无论敌我）
          } else {
            moves.push({ row: newRow, col: newCol }); // 可以移动到空位
          }
        }
      }
      break;
    }
    
    case '炮': {
      // 炮：直线移动，隔子吃子，可以通过河界
      const directions = [[-1, 0], [1, 0], [0, -1], [0, 1]];
      
      for (const [dr, dc] of directions) {
        let hasJumped = false;
        
        for (let step = 1; step <= 9; step++) {
          const newRow = row + dr * step;
          const newCol = col + dc * step;
          
          if (!canPassThrough(newRow, newCol)) break;
          
          const targetPiece = board[newRow][newCol];
          
          if (!hasJumped) {
            // 还没跳过棋子
            if (targetPiece) {
              hasJumped = true; // 遇到第一个棋子，作为炮台
            } else {
              moves.push({ row: newRow, col: newCol }); // 可以移动到空位
            }
          } else {
            // 已经跳过一个棋子（炮台）
            if (targetPiece) {
              // 吃子逻辑：炮隔子吃子，跳过炮台后遇到的第一个敌方棋子可以吃掉
              if (targetPiece.color !== piece.color) {
                moves.push({ row: newRow, col: newCol }); // 可以吃子
              }
              break; // 遇到棋子停止（无论敌我）
            }
          }
        }
      }
      break;
    }
    
    case '兵':
    case '卒': {
      // 兵/卒：过河前只能向前，过河后可以左右
      const isRed = piece.color === 'red';
      const forwardDir = isRed ? -1 : 1;
      const crossed = hasCrossedRiver(row, piece.color);
      
      // 向前走
      const frontRow = row + forwardDir;
      if (isValidStopPosition(frontRow, col)) {
        const targetPiece = board[frontRow][col];
        // 吃子逻辑：兵/卒向前可以移动到空位或吃掉敌方棋子
        if (!targetPiece || targetPiece.color !== piece.color) {
          moves.push({ row: frontRow, col });
        }
      }
      
      // 如果已过河，可以左右走
      if (crossed) {
        for (const dc of [-1, 1]) {
          const newCol = col + dc;
          if (isValidStopPosition(row, newCol)) {
            const targetPiece = board[row][newCol];
            // 吃子逻辑：过河后的兵/卒左右移动时可以移动到空位或吃掉敌方棋子
            if (!targetPiece || targetPiece.color !== piece.color) {
              moves.push({ row, col: newCol });
            }
          }
        }
      }
      break;
    }
  }
  
  return moves;
};

export const useGameStore = create<GameState & GameActions>((set, get) => ({
  // 状态
  board: createInitialBoard(),
  selectedPiece: null,
  possibleMoves: [],
  currentPlayer: 'red', // 红方先走
  gameStatus: 'playing',
  showVictoryModal: false,
  victoryMessage: '',

  // 动作
  selectPiece: (position: Position) => {
    const { board, currentPlayer, gameStatus } = get();
    
    // 游戏结束时不能选择棋子
    if (gameStatus !== 'playing') {
      return;
    }
    
    const piece = board[position.row][position.col];
    
    // 只能选择当前玩家的棋子，且只允许红方玩家操作
    if (!piece || piece.color !== currentPlayer || currentPlayer !== 'red') {
      return;
    }

    const possibleMoves = calculatePossibleMoves(piece, board);
    
    set({
      selectedPiece: position,
      possibleMoves,
    });
  },

  movePiece: (from: Position, to: Position) => {
    const { board, possibleMoves, currentPlayer } = get();
    
    // 检查是否为有效移动
    const isValidMove = possibleMoves.some(
      move => move.row === to.row && move.col === to.col
    );
    
    if (!isValidMove || currentPlayer !== 'red') {
      return;
    }

    const newBoard = board.map(row => [...row]);
    const movingPiece = newBoard[from.row][from.col];
    
    if (movingPiece) {
      // 检查目标位置是否有棋子被吃掉
      const capturedPiece = board[to.row][to.col];
      
      // 执行移动/吃子：将棋子移动到目标位置，如果目标位置有敌方棋子则自动被吃掉（覆盖）
      newBoard[to.row][to.col] = movingPiece;
      newBoard[from.row][from.col] = null;
      movingPiece.position = [to.row, to.col];
      
      // 检查胜利条件：是否吃掉了将/帅
      let newGameStatus: 'playing' | 'red-win' | 'black-win' | 'draw' = 'playing';
      let showModal = false;
      let message = '';
      
      if (capturedPiece && (capturedPiece.type === '将' || capturedPiece.type === '帅')) {
        newGameStatus = 'red-win'; // 红方（玩家）获胜
        showModal = true;
        message = '🎉 恭喜！你获胜了！成功击败了对手的' + capturedPiece.type + '！';
      }
      
      set({
        board: newBoard,
        selectedPiece: null,
        possibleMoves: [],
        currentPlayer: newGameStatus === 'playing' ? 'black' : currentPlayer, // 如果游戏结束则不切换玩家
        gameStatus: newGameStatus,
        showVictoryModal: showModal,
        victoryMessage: message,
      });
      
      // 只有在游戏继续时才执行AI走棋
      if (newGameStatus === 'playing') {
        setTimeout(() => {
          get().makeAIMove();
        }, 1000);
      }
    }
  },

  makeAIMove: async () => {
    const { board, currentPlayer } = get();
    
    if (currentPlayer !== 'black') return;
    
    console.log('🤖 AI正在思考...');
    
    // 直接使用简单随机AI
    executeSimpleAI(board, set, currentPlayer);
  },

  clearSelection: () => {
    set({
      selectedPiece: null,
      possibleMoves: [],
    });
  },

  resetGame: () => {
    set({
      board: createInitialBoard(),
      selectedPiece: null,
      possibleMoves: [],
      currentPlayer: 'red',
      gameStatus: 'playing',
      showVictoryModal: false,
      victoryMessage: '',
    });
  },

  closeVictoryModal: () => {
    set({
      showVictoryModal: false,
      victoryMessage: '',
    });
  },
}));
