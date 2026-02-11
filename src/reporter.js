// 报告生成模块

/**
 * 生成 HTML 测试报告
 * @param {Array} results - 测试结果列表
 * @param {Object} options - 报告选项
 * @returns {string} HTML 报告内容
 */
function generateHtmlReport(results, options = {}) {
  const {
    title = 'API 测试报告',
    timestamp = new Date().toISOString(),
    duration = 0
  } = options;

  const total = results.length;
  const passed = results.filter(r => r.passed).length;
  const failed = total - passed;
  const passRate = total > 0 ? ((passed / total) * 100).toFixed(1) : 0;

  let html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${title}</title>
    <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; line-height: 1.6; color: #333; background: #f5f5f5; padding: 20px; }
        .container { max-width: 1200px; margin: 0 auto; background: white; border-radius: 8px; box-shadow: 0 2px 8px rgba(0,0,0,0.1); overflow: hidden; }
        .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; }
        .header h1 { font-size: 28px; margin-bottom: 10px; }
        .header .meta { font-size: 14px; opacity: 0.9; }
        .summary { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 20px; padding: 30px; background: #f9fafb; border-bottom: 1px solid #e5e7eb; }
        .summary-card { background: white; padding: 20px; border-radius: 8px; box-shadow: 0 1px 3px rgba(0,0,0,0.1); text-align: center; }
        .summary-card .label { font-size: 14px; color: #6b7280; margin-bottom: 5px; }
        .summary-card .value { font-size: 32px; font-weight: bold; }
        .summary-card.passed .value { color: #10b981; }
        .summary-card.failed .value { color: #ef4444; }
        .summary-card.rate .value { color: #667eea; }
        .tests { padding: 30px; }
        .tests h2 { font-size: 20px; margin-bottom: 20px; color: #111827; }
        .test-item { border: 1px solid #e5e7eb; border-radius: 8px; margin-bottom: 15px; overflow: hidden; }
        .test-item.passed { border-left: 4px solid #10b981; }
        .test-item.failed { border-left: 4px solid #ef4444; }
        .test-header { padding: 15px 20px; display: flex; justify-content: space-between; align-items: center; background: #f9fafb; cursor: pointer; }
        .test-header:hover { background: #f3f4f6; }
        .test-info { flex: 1; }
        .test-name { font-weight: 600; font-size: 16px; margin-bottom: 5px; }
        .test-meta { font-size: 13px; color: #6b7280; }
        .test-status { font-weight: 600; padding: 6px 12px; border-radius: 20px; font-size: 13px; }
        .test-status.passed { background: #d1fae5; color: #065f46; }
        .test-status.failed { background: #fee2e2; color: #991b1b; }
        .test-details { padding: 0 20px; max-height: 0; overflow: hidden; transition: max-height 0.3s ease; }
        .test-details.open { max-height: 2000px; padding: 20px; border-top: 1px solid #e5e7eb; }
        .detail-section { margin-bottom: 15px; }
        .detail-label { font-weight: 600; font-size: 13px; color: #374151; margin-bottom: 8px; }
        .detail-content { background: #1f2937; color: #f9fafb; padding: 12px; border-radius: 6px; font-size: 13px; overflow-x: auto; font-family: 'Courier New', monospace; }
        .validations { margin-top: 10px; }
        .validation-item { padding: 8px 12px; border-radius: 4px; margin-bottom: 5px; font-size: 14px; }
        .validation-item.pass { background: #d1fae5; color: #065f46; }
        .validation-item.fail { background: #fee2e2; color: #991b1b; }
        .validation-item .diff { font-size: 12px; margin-top: 5px; color: #6b7280; }
        pre { white-space: pre-wrap; word-wrap: break-word; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>${title}</h1>
            <div class="meta">生成时间: ${timestamp} | 总耗时: ${duration}ms</div>
        </div>
        <div class="summary">
            <div class="summary-card">
                <div class="label">总测试数</div>
                <div class="value">${total}</div>
            </div>
            <div class="summary-card passed">
                <div class="label">通过</div>
                <div class="value">${passed}</div>
            </div>
            <div class="summary-card failed">
                <div class="label">失败</div>
                <div class="value">${failed}</div>
            </div>
            <div class="summary-card rate">
                <div class="label">通过率</div>
                <div class="value">${passRate}%</div>
            </div>
        </div>
        <div class="tests">
            <h2>测试详情</h2>
`;

  for (const [index, result] of results.entries()) {
    const { request, result: testResult, validations, passed } = result;
    const statusClass = passed ? 'passed' : 'failed';
    const statusText = passed ? '通过' : '失败';

    html += `
            <div class="test-item ${statusClass}">
                <div class="test-header" onclick="toggleDetails(${index})">
                    <div class="test-info">
                        <div class="test-name">${request.name || request.url}</div>
                        <div class="test-meta">${request.method || 'GET'} ${request.url} | ${testResult.duration}ms</div>
                    </div>
                    <div class="test-status ${statusClass}">${statusText}</div>
                </div>
                <div class="test-details" id="details-${index}">
                    <div class="detail-section">
                        <div class="detail-label">请求信息</div>
                        <div class="detail-content">
                            <pre>${JSON.stringify({
  method: request.method || 'GET',
  url: request.url,
  headers: request.headers,
  data: request.data,
  params: request.params
}, null, 2)}</pre>
                        </div>
                    </div>
                    <div class="detail-section">
                        <div class="detail-label">响应信息</div>
                        <div class="detail-content">
                            <pre>${JSON.stringify({
  status: testResult.status,
  duration: testResult.duration,
  success: testResult.success,
  data: testResult.data
}, null, 2)}</pre>
                        </div>
                    </div>
`;

    if (validations && validations.length > 0) {
      html += `
                    <div class="detail-section">
                        <div class="detail-label">验证结果</div>
                        <div class="validations">
`;

      for (const validation of validations) {
        const vClass = validation.pass ? 'pass' : 'fail';
        const vText = validation.pass ? '✓' : '✗';
        html += `
                            <div class="validation-item ${vClass}">
                                <strong>${vText} ${validation.name}</strong>
`;

        if (!validation.pass) {
          if (validation.actual !== undefined || validation.expected !== undefined) {
            html += `
                                <div class="diff">实际: ${JSON.stringify(validation.actual)} | 期望: ${JSON.stringify(validation.expected)}</div>
`;
          }
          if (validation.error) {
            html += `
                                <div class="diff">错误: ${validation.error}</div>
`;
          }
          if (validation.message) {
            html += `
                                <div class="diff">${validation.message}</div>
`;
          }
        }

        html += `
                            </div>
`;
      }

      html += `
                        </div>
                    </div>
`;
    }

    html += `
                </div>
            </div>
`;
  }

  html += `
        </div>
    </div>
    <script>
        function toggleDetails(index) {
            const details = document.getElementById('details-' + index);
            details.classList.toggle('open');
        }
    </script>
</body>
</html>`;

  return html;
}

/**
 * 生成 JUnit XML 测试报告
 * @param {Array} results - 测试结果列表
 * @param {Object} options - 报告选项
 * @returns {string} JUnit XML 报告内容
 */
function generateJUnitReport(results, options = {}) {
  const {
    name = 'API Tests',
    timestamp = new Date().toISOString(),
    time = 0
  } = options;

  const tests = results.length;
  const failures = results.filter(r => !r.passed).length;
  const errors = 0;

  let xml = `<?xml version="1.0" encoding="UTF-8"?>
<testsuites name="${name}" tests="${tests}" failures="${failures}" errors="${errors}" time="${time}" timestamp="${timestamp}">
  <testsuite name="${name}" tests="${tests}" failures="${failures}" errors="${errors}" time="${time}" timestamp="${timestamp}">
`;

  for (const result of results) {
    const { request, result: testResult, validations, passed } = result;
    const testName = request.name || request.url.replace(/[^a-zA-Z0-9_-]/g, '_');
    const testTime = (testResult.duration / 1000).toFixed(3);

    xml += `    <testcase name="${testName}" time="${testTime}" classname="API">
`;

    if (!passed) {
      const failureDetails = [];

      if (testResult.error) {
        failureDetails.push(`请求失败: ${testResult.error}`);
      }

      if (validations && validations.length > 0) {
        for (const validation of validations) {
          if (!validation.pass) {
            const detail = [];
            detail.push(`验证失败: ${validation.name}`);
            if (validation.actual !== undefined) {
              detail.push(`实际值: ${JSON.stringify(validation.actual)}`);
            }
            if (validation.expected !== undefined) {
              detail.push(`期望值: ${JSON.stringify(validation.expected)}`);
            }
            if (validation.error) {
              detail.push(`错误: ${validation.error}`);
            }
            if (validation.message) {
              detail.push(`消息: ${validation.message}`);
            }
            failureDetails.push(detail.join('\\n'));
          }
        }
      }

      xml += `      <failure message="${testName} failed" type="AssertionError"><![CDATA[
${failureDetails.join('\\n\\n')}
]]></failure>
`;
    }

    xml += `    </testcase>
`;
  }

  xml += `  </testsuite>
</testsuites>`;

  return xml;
}

/**
 * 生成 JSON 测试报告
 * @param {Array} results - 测试结果列表
 * @param {Object} options - 报告选项
 * @returns {string} JSON 报告内容
 */
function generateJsonReport(results, options = {}) {
  const {
    title = 'API 测试报告',
    timestamp = new Date().toISOString(),
    duration = 0
  } = options;

  const total = results.length;
  const passed = results.filter(r => r.passed).length;
  const failed = total - passed;

  return JSON.stringify({
    title,
    timestamp,
    duration,
    summary: {
      total,
      passed,
      failed,
      passRate: total > 0 ? ((passed / total) * 100).toFixed(1) : 0
    },
    results: results.map(r => ({
      name: r.request.name || r.request.url,
      method: r.request.method || 'GET',
      url: r.request.url,
      passed: r.passed,
      duration: r.result.duration,
      status: r.result.status,
      validations: r.validations
    }))
  }, null, 2);
}

module.exports = {
  generateHtmlReport,
  generateJUnitReport,
  generateJsonReport
};
