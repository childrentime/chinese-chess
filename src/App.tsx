import { useRef } from 'react';
import { PhaserGame, IRefPhaserGame } from './PhaserGame';

function App() {
  const phaserRef = useRef<IRefPhaserGame | null>(null);

  const currentActiveScene = (scene: Phaser.Scene) => {
    // 可以在这里处理场景切换的逻辑
    console.log('Current active scene:', scene.scene.key);
  };

  return (
      <PhaserGame ref={phaserRef} currentActiveScene={currentActiveScene} />
  );
}

export default App
