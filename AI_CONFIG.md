# AI客服API配置说明

## 概述

本项目的AI客服功能支持两种免费API方案：

1. **硅基流动SiliconFlow**（推荐）- 第三方API，免费额度更多
2. **DeepSeek官方API** - 官方API，可能需要付费

## 方案一：硅基流动SiliconFlow（推荐，已配置）

### 优势

- ✅ 新用户注册可能赠送2000万Token免费额度
- ✅ 国内直连，速度快，延迟低
- ✅ 无需翻墙，访问稳定
- ✅ 免费额度相对充足，适合开发测试

### 当前配置

**API Key状态**：✅ 已配置
**配置文件**：`js/ai-chat.js` 第5行
**模型**：`deepseek-ai/DeepSeek-V3.2`（最新版本，支持联网搜索）
**功能特点**：
- ✅ 联网搜索能力：可以实时获取最新金价和市场动态
- ✅ 工具调用：支持多种工具功能
- ✅ 长文本处理：更好的上下文理解
- ✅ Vibe Coding：增强的编码和逻辑推理能力

### 配置步骤

#### 1. 注册账号
访问 [硅基流动官网](https://siliconflow.cn/) 进行注册：
- 使用手机号接收验证码完成注册
- 注册成功后自动登录进入控制台

#### 2. 查看免费额度
- 在控制台左侧导航栏点击 **"余额与账单"**
- 确认账户中的免费Token额度
- 新用户通常会有赠送的免费额度

#### 3. 获取API Key
- 在控制台左侧导航栏找到 **"API密钥"** 选项
- 点击生成新的API密钥
- **重要**：妥善保管API Key，不要泄露给他人

#### 4. 配置到项目中

**当前状态**：✅ 已配置

打开 `js/ai-chat.js` 文件，在文件开头找到以下代码：

```javascript
// API配置（支持DeepSeek官方API和硅基流动第三方API）
// 方案1：硅基流动（推荐，免费额度更多）
var apiKey = 'sk-ltwayeilwhdlujaeunpbbifsncklarhhnqiwzzpyjwhkktwt'; // 已配置硅基流动 API Key
var apiEndpoint = 'https://api.siliconflow.cn/v1/chat/completions';
var apiModel = 'deepseek-ai/DeepSeek-V3';
```

如果您需要更换API Key，只需替换 `apiKey` 变量的值即可。

**注意**：首次使用需要完成步骤1-3获取有效的API Key。

#### 5. 测试功能
刷新网页，点击左侧AI客服小人，发送消息测试。

## 方案二：DeepSeek官方API

### 优势

- ✅ 官方支持，稳定性高
- ✅ 模型更新及时
- ✅ 文档完善

### 配置步骤

#### 1. 注册账号
访问 [DeepSeek平台](https://platform.deepseek.com/) 注册账号。

#### 2. 获取API Key
- 进入控制台
- 创建新的API Key
- 复制API Key

#### 3. 配置到项目中

打开 `js/ai-chat.js` 文件，注释掉方案1，取消注释方案2：

```javascript
// 方案2：DeepSeek官方API（需要自行获取）
var apiKey = ''; // 请在此处填入您的DeepSeek API Key
var apiEndpoint = 'https://api.deepseek.com/v1/chat/completions';
var apiModel = 'deepseek-chat';
```

## 降级方案

### 本地模拟回复

如果未配置API Key或API调用失败，系统会自动降级到本地模拟回复：

- 基于关键词匹配的预设回复
- 涵盖黄金走势、投资建议、影响因素等常见问题
- 完全免费，无任何限制

### 功能保障

无论是否配置API，AI客服功能都能正常使用：
- 未配置API Key → 自动使用本地模拟回复
- API调用失败 → 自动降级到本地模拟回复
- 用户体验不受影响

## 注意事项

### API Key安全

- ❌ 不要将API Key提交到Git仓库
- ❌ 不要在公开场所分享API Key
- ✅ 将API Key保存在本地环境变量中
- ✅ 定期更换API Key

### 额度管理

- 定期查看剩余额度
- 设置用量提醒（建议设置为免费额度的80%）
- 超额使用会按阶梯计费
- 额度通常按月重置

### 调用限制

- 硅基流动可能有并发限制
- 注意API调用频率
- 避免短时间内大量请求

## 故障排查

### 问题1：API调用失败

**症状**：回复显示"抱歉，我遇到了一些问题"

**解决方法**：
1. 检查API Key是否正确填写
2. 检查网络连接是否正常
3. 查看浏览器控制台错误信息
4. 确认API额度是否充足

### 问题2：回复质量差

**症状**：AI回答不相关或质量较低

**解决方法**：
1. 确认使用的是正确的模型名称
2. 检查API endpoint是否正确
3. 尝试重新发送问题
4. 考虑切换到另一个API方案

### 问题3：配置后仍使用本地回复

**症状**：配置了API Key，但仍在使用本地模拟回复

**解决方法**：
1. 确认API Key已正确填写（非空字符串）
2. 检查浏览器控制台是否有错误
3. 刷新页面清除缓存
4. 验证API Key是否有效

## 技术支持

如遇到问题，可以：

1. 查看浏览器控制台的日志信息
2. 检查API服务商的官方文档
3. 测试API Key是否有效（使用Postman等工具）
4. 参考项目README中的技术说明

## 更新日志

- **2026-03-25**: 配置硅基流动API Key（sk-ltwayeilwhdlujaeunpbbifsncklarhhnqiwzzpyjwhkktwt），AI客服功能已启用
- **2026-03-24**: 添加硅基流动API支持，优化API配置灵活性
- **2026-03-24**: 从OpenAI API切换到DeepSeek API
