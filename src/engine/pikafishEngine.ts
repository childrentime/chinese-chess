// 简单AI引擎接口
interface SimpleAIEngine {
  getBestMoveBinding: (position: string, depth: number) => Promise<string>;
  destroy: () => void;
}

// 简单的随机AI引擎实现
class RandomAIEngine implements SimpleAIEngine {
  async getBestMoveBinding(_position: string, _depth: number): Promise<string> {
    // 忽略position和depth参数，直接返回随机走法
    // 这里返回一个示例走法格式，实际会在gameStore中被随机走法覆盖
    return Promise.resolve('a0a1');
  }

  destroy(): void {
    // 简单AI不需要清理资源
  }
}

// 引擎实例
let engineInstance: SimpleAIEngine | null = null;

// 获取简单AI引擎实例
export const getPikafishEngine = async (): Promise<SimpleAIEngine> => {
  if (!engineInstance) {
    engineInstance = new RandomAIEngine();
  }
  return engineInstance;
};

// 清理引擎
export const destroyEngine = () => {
  if (engineInstance) {
    engineInstance.destroy();
    engineInstance = null;
  }
};
