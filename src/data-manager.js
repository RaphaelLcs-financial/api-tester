// 环境变量和数据提取模块

/**
 * 替换字符串中的环境变量
 * @param {string} str - 包含环境变量的字符串
 * @param {Object} env - 环境变量对象（默认使用 process.env）
 * @returns {string} 替换后的字符串
 */
function replaceEnvVars(str, env = process.env) {
  if (typeof str !== 'string') return str;

  return str.replace(/\$([A-Z_][A-Z0-9_]*)|\$\{([A-Z_][A-Z0-9_]*)\}/g, (match, p1, p2) => {
    const varName = p1 || p2;
    return env[varName] !== undefined ? env[varName] : match;
  });
}

/**
 * 递归替换对象中的所有环境变量
 * @param {*} obj - 任意类型的对象
 * @param {Object} env - 环境变量对象
 * @returns {*} 替换后的对象
 */
function replaceEnvVarsDeep(obj, env = process.env) {
  if (typeof obj === 'string') {
    return replaceEnvVars(obj, env);
  }

  if (Array.isArray(obj)) {
    return obj.map(item => replaceEnvVarsDeep(item, env));
  }

  if (obj && typeof obj === 'object') {
    const result = {};
    for (const [key, value] of Object.entries(obj)) {
      result[key] = replaceEnvVarsDeep(value, env);
    }
    return result;
  }

  return obj;
}

/**
 * 从响应数据中提取数据
 * @param {Object} data - 响应数据
 * @param {string} path - 数据路径（支持点表示法，如 "data.user.id"）
 * @returns {*} 提取的数据
 */
function extractData(data, path) {
  if (!path) return data;

  const keys = path.split('.');
  let result = data;

  for (const key of keys) {
    if (result === undefined || result === null) {
      return undefined;
    }

    // 支持数组索引 [0]
    if (key.includes('[') && key.endsWith(']')) {
      const arrayKey = key.substring(0, key.indexOf('['));
      const index = parseInt(key.substring(key.indexOf('[') + 1, key.indexOf(']')));

      result = result[arrayKey];
      if (Array.isArray(result)) {
        result = result[index];
      }
    } else {
      result = result[key];
    }
  }

  return result;
}

/**
 * 数据提取配置类
 */
class DataExtractor {
  constructor() {
    this.extractions = new Map(); // testName -> { path, name, value }
  }

  /**
   * 添加提取规则
   * @param {string} testName - 测试名称
   * @param {Array} extractions - 提取规则列表
   */
  addExtractions(testName, extractions) {
    this.extractions.set(testName, extractions);
  }

  /**
   * 提取数据
   * @param {string} testName - 测试名称
   * @param {Object} result - 请求结果
   * @returns {Object} 提取的数据
   */
  extract(testName, result) {
    const extractions = this.extractions.get(testName);
    if (!extractions) {
      return {};
    }

    const extracted = {};

    for (const rule of extractions) {
      const value = extractData(result.data, rule.path);
      extracted[rule.name] = value;
    }

    return extracted;
  }

  /**
   * 获取所有已提取的数据
   * @param {Object} results - 测试结果映射
   * @returns {Object} 所有提取的数据
   */
  getAllExtracted(results) {
    const allData = {};

    for (const [testName, result] of Object.entries(results)) {
      const extracted = this.extract(testName, result);
      Object.assign(allData, extracted);
    }

    return allData;
  }

  /**
   * 在请求配置中替换提取的数据
   * @param {Object} request - 请求配置
   * @param {Object} extractedData - 已提取的数据
   * @returns {Object} 替换后的请求配置
   */
  replaceInRequest(request, extractedData) {
    return replaceEnvVarsDeep(request, {
      ...process.env,
      ...extractedData
    });
  }
}

/**
 * 数据存储，用于在测试之间传递数据
 */
class DataStore {
  constructor() {
    this.data = {};
  }

  /**
   * 设置数据
   * @param {string} key - 键名
   * @param {*} value - 值
   */
  set(key, value) {
    this.data[key] = value;
  }

  /**
   * 获取数据
   * @param {string} key - 键名
   * @returns {*} 值
   */
  get(key) {
    return this.data[key];
  }

  /**
   * 检查数据是否存在
   * @param {string} key - 键名
   * @returns {boolean}
   */
  has(key) {
    return key in this.data;
  }

  /**
   * 删除数据
   * @param {string} key - 键名
   */
  delete(key) {
    delete this.data[key];
  }

  /**
   * 清空所有数据
   */
  clear() {
    this.data = {};
  }

  /**
   * 获取所有数据
   * @returns {Object}
   */
  getAll() {
    return { ...this.data };
  }
}

/**
 * 创建重试策略
 * @param {Object} options - 重试选项
 * @returns {Function} 重试函数
 */
function createRetryStrategy(options = {}) {
  const {
    maxRetries = 3,
    retryDelay = 1000,
    backoffMultiplier = 2,
    retryCondition = null
  } = options;

  return async function retryFn(fn) {
    let lastError;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        return await fn();
      } catch (error) {
        lastError = error;

        // 检查是否应该重试
        if (retryCondition && !retryCondition(error, attempt)) {
          throw error;
        }

        // 如果是最后一次尝试，抛出错误
        if (attempt === maxRetries) {
          throw error;
        }

        // 计算延迟时间（指数退避）
        const delay = retryDelay * Math.pow(backoffMultiplier, attempt);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }

    throw lastError;
  };
}

module.exports = {
  replaceEnvVars,
  replaceEnvVarsDeep,
  extractData,
  DataExtractor,
  DataStore,
  createRetryStrategy
};
