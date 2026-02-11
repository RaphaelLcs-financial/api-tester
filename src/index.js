#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const { program } = require('commander');
const chalk = require('chalk');
const axios = require('axios');

// 默认配置文件
const DEFAULT_CONFIG = './api-tests.json';

// 读取配置文件
function loadConfig(configPath) {
  const fullPath = path.resolve(configPath);
  
  if (!fs.existsSync(fullPath)) {
    console.log(chalk.red(`错误: 配置文件不存在: ${configPath}`));
    process.exit(1);
  }
  
  const content = fs.readFileSync(fullPath, 'utf-8');
  
  try {
    return JSON.parse(content);
  } catch (e) {
    console.log(chalk.red(`错误: 配置文件 JSON 解析失败: ${e.message}`));
    process.exit(1);
  }
}

// 执行单个 API 请求
async function executeRequest(request) {
  const startTime = Date.now();
  
  try {
    const response = await axios({
      method: request.method || 'GET',
      url: request.url,
      headers: request.headers || {},
      data: request.data,
      params: request.params,
      timeout: request.timeout || 30000,
      validateStatus: () => true // 不自动抛出错误
    });
    
    const duration = Date.now() - startTime;
    
    return {
      success: true,
      status: response.status,
      duration,
      headers: response.headers,
      data: response.data
    };
  } catch (error) {
    const duration = Date.now() - startTime;
    
    return {
      success: false,
      duration,
      error: error.message,
      details: error.response ? {
        status: error.response.status,
        data: error.response.data
      } : null
    };
  }
}

// 验证响应
function validateResponse(result, request) {
  const validations = [];
  
  // 状态码验证
  if (request.expectStatus) {
    const statusMatch = result.status === request.expectStatus;
    validations.push({
      name: `状态码 = ${request.expectStatus}`,
      pass: statusMatch,
      actual: result.status,
      expected: request.expectStatus
    });
  }
  
  // 响应体验证
  if (request.expectBody) {
    try {
      const bodyStr = JSON.stringify(result.data);
      for (const [key, value] of Object.entries(request.expectBody)) {
        const bodyMatch = result.data && result.data[key] === value;
        validations.push({
          name: `body.${key} = ${value}`,
          pass: bodyMatch,
          actual: result.data?.[key],
          expected: value
        });
      }
    } catch (e) {
      validations.push({
        name: '响应体验证',
        pass: false,
        error: e.message
      });
    }
  }
  
  // JSON Schema 验证（简单版本）
  if (request.schema) {
    for (const [key, type] of Object.entries(request.schema)) {
      const actualType = Array.isArray(result.data?.[key]) ? 'array' : typeof result.data?.[key];
      const typeMatch = actualType === type;
      validations.push({
        name: `body.${key} type = ${type}`,
        pass: typeMatch,
        actual: actualType,
        expected: type
      });
    }
  }
  
  // 自定义验证
  if (request.validate && typeof request.validate === 'function') {
    try {
      const customResult = request.validate(result);
      validations.push({
        name: '自定义验证',
        pass: customResult.pass,
        message: customResult.message
      });
    } catch (e) {
      validations.push({
        name: '自定义验证',
        pass: false,
        error: e.message
      });
    }
  }
  
  return validations;
}

// 打印请求结果
function printRequestResult(request, result, validations, verbose) {
  console.log(chalk.cyan(`\n${request.method || 'GET'} ${request.name || request.url}`));
  
  if (!result.success) {
    console.log(chalk.red(`  ✗ 请求失败 (${result.duration}ms)`));
    console.log(chalk.gray(`  错误: ${result.error}`));
    if (result.details) {
      console.log(chalk.gray(`  状态: ${result.details.status}`));
    }
    return false;
  }
  
  const statusColor = result.status >= 200 && result.status < 300 ? 'green' : 'yellow';
  console.log(chalk[statusColor](`  ${result.status} ${result.duration}ms`));
  
  // 显示验证结果
  if (validations.length > 0) {
    const allPassed = validations.every(v => v.pass);
    console.log();
    
    for (const validation of validations) {
      if (validation.pass) {
        console.log(chalk.green(`  ✓ ${validation.name}`));
      } else {
        console.log(chalk.red(`  ✗ ${validation.name}`));
        if (validation.actual !== undefined) {
          console.log(chalk.gray(`    实际: ${validation.actual}`));
          console.log(chalk.gray(`    期望: ${validation.expected}`));
        }
        if (validation.error) {
          console.log(chalk.gray(`    错误: ${validation.error}`));
        }
        if (validation.message) {
          console.log(chalk.gray(`    ${validation.message}`));
        }
      }
    }
    
    return allPassed;
  }
  
  return result.status >= 200 && result.status < 300;
}

// 执行测试
async function runTests(requests, options) {
  console.log(chalk.yellow(`\n执行 ${requests.length} 个测试...\n`));
  
  const results = [];
  
  for (const request of requests) {
    // 跳过禁用的测试
    if (request.disabled) {
      console.log(chalk.gray(`⊘ ${request.name || request.url} (已禁用)`));
      continue;
    }
    
    const result = await executeRequest(request);
    const validations = validateResponse(result, request);
    const passed = printRequestResult(request, result, validations, options.verbose);
    
    results.push({
      request,
      result,
      validations,
      passed
    });
    
    // 详细输出
    if (options.verbose && result.success) {
      console.log(chalk.gray(`  响应:`, JSON.stringify(result.data, null, 2).split('\n').map(l => '    ' + l).join('\n')));
    }
  }
  
  return results;
}

// 生成示例配置
function generateConfig() {
  const exampleConfig = {
    "version": "1.0",
    "baseUrl": "https://api.example.com",
    "requests": [
      {
        "name": "获取用户列表",
        "method": "GET",
        "url": "/users",
        "expectStatus": 200,
        "schema": {
          "data": "array",
          "total": "number"
        }
      },
      {
        "name": "创建用户",
        "method": "POST",
        "url": "/users",
        "headers": {
          "Content-Type": "application/json"
        },
        "data": {
          "name": "Test User",
          "email": "test@example.com"
        },
        "expectStatus": 201,
        "expectBody": {
          "success": true
        }
      },
      {
        "name": "获取用户详情",
        "method": "GET",
        "url": "/users/1",
        "expectStatus": 200
      }
    ]
  };
  
  if (fs.existsSync(DEFAULT_CONFIG)) {
    console.log(chalk.yellow(`配置文件已存在: ${DEFAULT_CONFIG}`));
    console.log(chalk.gray('使用 --force 覆盖'));
    process.exit(1);
  }
  
  fs.writeFileSync(DEFAULT_CONFIG, JSON.stringify(exampleConfig, null, 2));
  console.log(chalk.green(`✓ 生成配置文件: ${DEFAULT_CONFIG}`));
  console.log(chalk.cyan('\n编辑配置文件，然后运行: api-test run\n'));
}

// CLI 配置
program
  .name('api-test')
  .description('API 测试工具 - 简单的 HTTP 请求测试和验证')
  .version('1.0.0');

program
  .command('init')
  .option('-f, --force', '覆盖已存在的配置文件')
  .description('生成示例配置文件')
  .action((options) => {
    if (options.force && fs.existsSync(DEFAULT_CONFIG)) {
      fs.unlinkSync(DEFAULT_CONFIG);
    }
    generateConfig();
  });

program
  .command('run')
  .option('-c, --config <path>', '配置文件路径', DEFAULT_CONFIG)
  .option('-v, --verbose', '详细输出')
  .option('-r, --request <name>', '只执行指定请求')
  .description('执行 API 测试')
  .action(async (options) => {
    const config = loadConfig(options.config);
    
    // 构建请求列表
    let requests = config.requests || [];
    
    // 添加 baseUrl
    if (config.baseUrl) {
      requests = requests.map(r => ({
        ...r,
        url: r.url.startsWith('http') ? r.url : config.baseUrl + r.url
      }));
    }
    
    // 过滤指定请求
    if (options.request) {
      requests = requests.filter(r => r.name === options.request || r.url.includes(options.request));
    }
    
    if (requests.length === 0) {
      console.log(chalk.yellow('没有找到要执行的请求'));
      process.exit(0);
    }
    
    // 执行测试
    const results = await runTests(requests, options);
    
    // 统计
    const executed = results.length;
    const passed = results.filter(r => r.passed).length;
    const failed = executed - passed;
    
    console.log(chalk.cyan(`\n${'='.repeat(50)}`));
    console.log(chalk.cyan(`总计: ${executed} | 通过: ${chalk.green(passed)} | 失败: ${chalk.red(failed)}`));
    
    if (failed === 0) {
      console.log(chalk.green('\n✓ 所有测试通过\n'));
      process.exit(0);
    } else {
      console.log(chalk.red('\n✗ 部分测试失败\n'));
      process.exit(1);
    }
  });

program.parse();
