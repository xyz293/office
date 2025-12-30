/**
 * localStorage 模块封装
 */
export default {
  /**
   * 存储数据到 localStorage
   * @param key 存储键名
   * @param value 存储值（自动序列化为 JSON）
   */
  set(key: string, value: unknown): void {
    localStorage.setItem(key, JSON.stringify(value));
  },

  /**
   * 从 localStorage 读取数据
   * @param key 要读取的键名
   * @param defaultValue 可选默认值（当键不存在或解析失败时返回）
   * @returns 解析后的数据或默认值，键不存在时返回 null
   */
  get<T = unknown>(key: string, defaultValue?: T): T | null {
    const rawValue = localStorage.getItem(key);
    
    // 键不存在时返回默认值或 null
    if (rawValue === null) {
      return defaultValue !== undefined ? defaultValue : null;
    }
    // 尝试解析 JSON
    try {
      return JSON.parse(rawValue) as T;
    } catch (error) {
      // console.error(`[Storage] 解析 ${key} 数据失败:`, error);
      // 当指定了泛型类型时，返回默认值或 null
      return defaultValue !== undefined ? defaultValue : null;
    }
  },

  /**
   * 删除指定键名的 localStorage 数据
   * @param key 要删除的键名
   */
  remove(key: string): void {
    localStorage.removeItem(key);
  },

  /**
   * 清空所有 localStorage 数据
   */
  clear(): void {
    localStorage.clear();
  }
};