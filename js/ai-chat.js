// ================= AI客服功能 =================
(function(){
  // API配置（支持DeepSeek官方API和硅基流动第三方API）
  // 方案1：硅基流动（推荐，免费额度更多，支持联网搜索）
  var apiKey = 'sk-ltwayeilwhdlujaeunpbbifsncklarhhnqiwzzpyjwhkktwt'; // 硅基流动 API Key
  var apiEndpoint = 'https://api.siliconflow.cn/v1/chat/completions';
  var apiModel = 'deepseek-ai/DeepSeek-V3.2'; // 最新版本，支持联网搜索

  // 方案2：DeepSeek官方API（需要自行获取）
  // var apiKey = ''; // 请在此处填入您的DeepSeek API Key
  // var apiEndpoint = 'https://api.deepseek.com/v1/chat/completions';
  // var apiModel = 'deepseek-chat';

  var chatOpen = false;
  var conversationHistory = [];

  function initAICustomerService(){
    // 创建AI客服小人
    var aiAgent = document.createElement('div');
    aiAgent.className = 'ai-agent-avatar';
    aiAgent.style.width = '80px';
    aiAgent.style.height = '80px';
    aiAgent.style.borderRadius = '50%';
    aiAgent.style.backgroundImage = 'url(images/aikefu.png)';
    aiAgent.style.backgroundSize = 'cover';
    aiAgent.style.backgroundPosition = 'center';
    aiAgent.title = '点击与AI客服聊天';

    // 创建聊天窗口
    var chatWindow = document.createElement('div');
    chatWindow.className = 'ai-chat-window';
    chatWindow.innerHTML =
      '<div class="ai-chat-header">'+
        '<div class="ai-chat-title">'+
          '<div class="ai-icon ai-title-icon"></div> AI黄金助手'+
        '</div>'+
        '<button class="ai-chat-close">×</button>'+
      '</div>'+
      '<div class="ai-chat-body">'+
        '<div class="ai-message ai-message-bot">'+
          '<div class="ai-message-avatar ai-bot-avatar"></div>'+
          '<div class="ai-message-content">'+
            '<div class="ai-message-text">您好！我是AI黄金助手，可以帮您解答黄金相关问题。</div>'+
          '</div>'+
        '</div>'+
        '<div class="ai-preset-topics">'+
          '<span class="ai-topic-label">💡 快捷话题：</span>'+
          '<button class="ai-topic-btn" data-topic="预测未来7天黄金价格走势">预测黄金走势</button>'+
          '<button class="ai-topic-btn" data-topic="现在投资黄金是否合适？">投资建议</button>'+
          '<button class="ai-topic-btn" data-topic="影响黄金价格的主要因素有哪些？">黄金影响因素</button>'+
        '</div>'+
        '<div id="aiMessagesContainer" class="ai-messages-container"></div>'+
      '</div>'+
      '<div class="ai-chat-footer">'+
        '<textarea id="aiChatInput" class="ai-chat-input" placeholder="输入您的问题..." rows="1"></textarea>'+
        '<button id="aiSendBtn" class="ai-send-btn">发送</button>'+
      '</div>';

    // 添加样式
    var style = document.createElement('style');
    style.textContent = getAIChatStyles();
    document.head.appendChild(style);

    // 添加到页面
    document.body.appendChild(aiAgent);
    document.body.appendChild(chatWindow);

    var messagesContainer = document.getElementById('aiMessagesContainer');
    var chatInput = document.getElementById('aiChatInput');
    var sendBtn = document.getElementById('aiSendBtn');
    var closeBtn = chatWindow.querySelector('.ai-chat-close');

    // 切换聊天窗口
    aiAgent.addEventListener('click', function(){
      chatOpen = !chatOpen;
      chatWindow.classList.toggle('show', chatOpen);
      if(chatOpen){
        chatInput.focus();
      }
    });

    // 关闭聊天窗口
    closeBtn.addEventListener('click', function(){
      chatOpen = false;
      chatWindow.classList.remove('show');
    });

    // 预设话题点击
    var topicBtns = chatWindow.querySelectorAll('.ai-topic-btn');
    topicBtns.forEach(function(btn){
      btn.addEventListener('click', function(){
        var topic = this.getAttribute('data-topic');
        sendUserMessage(topic);
      });
    });

    // 发送消息
    function sendMessage(){
      var message = chatInput.value.trim();
      if(!message) return;
      sendUserMessage(message);
    }

    // 发送用户消息
    function sendUserMessage(message){
      // 添加用户消息
      appendMessage(message, 'user');
      chatInput.value = '';

      // 显示加载状态
      var loadingId = appendLoadingMessage();

      // 调用DeepSeek API
      callDeepSeekAPI(message, function(response){
        removeMessage(loadingId);
        appendMessage(response, 'bot');
      }, function(error){
        removeMessage(loadingId);
        appendMessage('抱歉，我遇到了一些问题：' + error, 'bot');
      });
    }

    // 添加消息到界面
    function appendMessage(text, type){
      var msgDiv = document.createElement('div');
      msgDiv.className = 'ai-message ai-message-' + type;
      var avatarClass = type === 'bot' ? 'ai-bot-avatar' : 'ai-user-avatar';
      var avatarHtml = '';
      if(type === 'bot'){
        avatarHtml = '<div class="ai-message-avatar ' + avatarClass + '"></div>';
      } else {
        // 生成随机头像URL
        var randomSeed = Math.floor(Math.random() * 10000);
        var avatarUrl = 'https://api.dicebear.com/7.x/avataaars/svg?seed=' + randomSeed + '&backgroundColor=2196f3';
        avatarHtml = '<div class="ai-message-avatar ' + avatarClass + '"><img src="' + avatarUrl + '" alt="用户头像"></div>';
      }
      msgDiv.innerHTML =
        avatarHtml +
        '<div class="ai-message-content">'+
          '<div class="ai-message-text">' + text + '</div>'+
        '</div>';
      messagesContainer.appendChild(msgDiv);
      messagesContainer.scrollTop = messagesContainer.scrollHeight;
      return msgDiv;
    }

    // 添加加载消息
    function appendLoadingMessage(){
      var msgDiv = document.createElement('div');
      msgDiv.className = 'ai-message ai-message-bot ai-message-loading';
      var loadingId = 'loading-' + Date.now();
      msgDiv.id = loadingId;
      msgDiv.innerHTML =
        '<div class="ai-message-avatar ai-bot-avatar"></div>'+
        '<div class="ai-message-content">'+
          '<div class="ai-message-text">'+
            '<div class="ai-dots">'+
              '<div class="ai-dot"></div>'+
              '<div class="ai-dot"></div>'+
              '<div class="ai-dot"></div>'+
            '</div>'+
          '</div>'+
        '</div>';
      messagesContainer.appendChild(msgDiv);
      messagesContainer.scrollTop = messagesContainer.scrollHeight;
      return loadingId;
    }

    // 移除消息
    function removeMessage(id){
      var el = document.getElementById(id);
      if(el) el.remove();
    }

    // 调用AI API（支持硅基流动和DeepSeek官方）
    function callDeepSeekAPI(message, onSuccess, onError){
      var currentDate = new Date();
      var dateString = currentDate.toLocaleDateString('zh-CN', {year: 'numeric', month: 'long', day: 'numeric'});

      var prompt = '你是一个专业的黄金投资顾问助手。请用简洁、专业但易懂的语言回答用户关于黄金投资、金价走势、影响因素等问题。回答长度控制在100-200字之间。\n\n重要信息：\n- 当前日期：' + dateString + '\n- 你具备联网搜索能力，可以实时获取最新的黄金价格、市场动态和相关新闻\n- 本系统也提供实时黄金价格数据，可以参考页面上的实时金价信息\n\n用户问题：' + message;

      // 检查是否有API Key
      if(!apiKey || apiKey.trim() === ''){
        console.log('未配置API Key，使用本地模拟回复');
        var mockReply = getMockReply(message);
        onSuccess(mockReply);
        return;
      }

      // 调用API
      fetch(apiEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + apiKey
        },
        body: JSON.stringify({
          model: apiModel,
          messages: [
            {role: 'system', content: prompt},
            ...conversationHistory,
            {role: 'user', content: message}
          ],
          max_tokens: 500,
          temperature: 0.7
        })
      })
      .then(function(response){
        if(!response.ok) throw new Error('API请求失败: ' + response.status);
        return response.json();
      })
      .then(function(data){
        var reply = data.choices[0].message.content;
        conversationHistory.push({role: 'user', content: message});
        conversationHistory.push({role: 'assistant', content: reply});
        if(conversationHistory.length > 10) conversationHistory = conversationHistory.slice(-10);
        onSuccess(reply);
      })
      .catch(function(error){
        // API调用失败时，使用本地模拟回复
        console.log('AI API调用失败，使用本地模拟回复:', error.message);
        var mockReply = getMockReply(message);
        onSuccess(mockReply);
      });
    }

    // 本地模拟回复（当API调用失败时使用）
    function getMockReply(message){
      var msg = message.toLowerCase();
      var replies = [
        // 黄金走势相关
        {
          keywords: ['走势', '预测', '趋势', '涨', '跌'],
          reply: '基于当前市场分析，黄金价格短期内可能维持震荡上行趋势。主要影响因素包括美联储货币政策、地缘政治风险和美元指数走势。建议关注实时数据，投资有风险，入市需谨慎。'
        },
        // 投资建议相关
        {
          keywords: ['投资', '建议', '买', '卖', '持仓'],
          reply: '投资黄金需要综合考虑全球经济形势、通胀预期和利率走势。黄金通常在经济不确定性增加时表现较好。建议根据您的风险承受能力和投资期限做出决策，分散投资是降低风险的有效策略。'
        },
        // 影响因素相关
        {
          keywords: ['因素', '影响', '原因', '为什么'],
          reply: '影响黄金价格的主要因素包括：1）美元汇率走势；2）美联储货币政策；3）全球通胀水平；4）地缘政治风险；5）央行黄金储备；6）市场避险情绪。建议多维度分析市场动态。'
        },
        // 价格相关
        {
          keywords: ['价格', '多少钱', '金价'],
          reply: '当前黄金实时价格可在页面顶部的黄金监控区域查看。黄金价格实时波动，建议关注市场数据。投资黄金需谨慎，请根据自身情况做出决策。'
        },
        // ETF相关
        {
          keywords: ['etf', '基金'],
          reply: '黄金ETF是投资黄金的便捷方式，可以通过证券账户交易。建议关注ETF的规模、费用率和流动性。投资前请仔细阅读基金合同，了解相关风险。'
        }
      ];

      // 查找匹配的回复
      for(var i = 0; i < replies.length; i++){
        for(var j = 0; j < replies[i].keywords.length; j++){
          if(msg.indexOf(replies[i].keywords[j]) !== -1){
            return replies[i].reply;
          }
        }
      }

      // 默认回复
      return '感谢您的提问。关于这个问题，我建议您关注黄金市场的实时数据和权威分析。黄金投资需要综合考虑多种因素，包括经济形势、政策走向和市场情绪等。如有具体问题，建议咨询专业投资顾问。';
    }

    // 按钮发送
    sendBtn.addEventListener('click', sendMessage);

    // 回车发送
    chatInput.addEventListener('keypress', function(e){
      if(e.key === 'Enter' && !e.shiftKey){
        e.preventDefault();
        sendMessage();
      }
    });
  }

  function getAIChatStyles(){
    return ''+
      '.ai-agent-avatar{position:fixed;left:20px;top:50%;transform:translateY(-50%);width:80px;height:80px;background:linear-gradient(135deg,#F5C518,#D4A017);border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:36px;cursor:pointer;z-index:9998;box-shadow:0 8px 24px rgba(245,197,24,.4);transition:all .3s ease;animation:agentFloat 3s ease-in-out infinite}'+
      '@keyframes agentFloat{0%,100%{transform:translateY(-50%)}50%{transform:translateY(calc(-50% - 10px))}}'+
      '.ai-agent-avatar:hover{transform:translateY(-50%) scale(1.15);box-shadow:0 12px 32px rgba(245,197,24,.6)}'+
      '.ai-agent-avatar::after{content:"点击聊天";position:absolute;bottom:-30px;left:50%;transform:translateX(-50%);white-space:nowrap;font-size:12px;color:#8899bb;opacity:0;transition:opacity .3s}'+
      '.ai-agent-avatar:hover::after{opacity:1}'+
      '.ai-chat-window{position:fixed;left:110px;top:50%;transform:translateY(-50%);width:400px;height:600px;background:linear-gradient(135deg,#1a1f2e 0%,#161b28 100%);border:2px solid #F5C518;border-radius:20px;box-shadow:0 20px 60px rgba(245,197,24,.2),inset 0 1px 0 rgba(255,255,255,.05);z-index:9997;display:flex;flex-direction:column;animation:slideInRight .3s ease-out;opacity:0;visibility:hidden;transition:all .3s ease}'+
      '.ai-chat-window.show{opacity:1;visibility:visible}'+
      '@keyframes slideInRight{from{transform:translateY(-50%) translateX(-20px);opacity:0}to{transform:translateY(-50%) translateX(0);opacity:1}}'+
      '.ai-chat-header{display:flex;justify-content:space-between;align-items:center;padding:20px;border-bottom:1px solid rgba(245,197,24,.2)}'+
      '.ai-chat-title{display:flex;align-items:center;gap:10px;font-size:18px;font-weight:700;color:#F5C518}'+
      '.ai-icon{width:32px;height:32px;border-radius:50%;background-size:cover;background-position:center;background-image:url(images/aikefu.png)}'+
      '.ai-chat-close{background:rgba(255,82,82,.15);border:none;color:#ff5252;width:32px;height:32px;border-radius:50%;cursor:pointer;font-size:24px;display:flex;align-items:center;justify-content:center;transition:all .2s;line-height:1}'+
      '.ai-chat-close:hover{background:rgba(255,82,82,.3);transform:scale(1.1)}'+
      '.ai-chat-body{flex:1;overflow-y:auto;padding:20px;display:flex;flex-direction:column}'+
      '.ai-chat-body::-webkit-scrollbar{width:6px}'+
      '.ai-chat-body::-webkit-scrollbar-track{background:rgba(245,197,24,.05)}'+
      '.ai-chat-body::-webkit-scrollbar-thumb{background:rgba(245,197,24,.3);border-radius:3px}'+
      '.ai-preset-topics{display:flex;flex-wrap:wrap;gap:8px;margin:15px 0;padding:12px;background:rgba(245,197,24,.05);border-radius:10px;border:1px solid rgba(245,197,24,.15)}'+
      '.ai-topic-label{font-size:12px;color:#8899bb;margin-bottom:4px;display:block;width:100%}'+
      '.ai-topic-btn{background:linear-gradient(135deg,rgba(245,197,24,.2),rgba(212,160,23,.1));border:1px solid rgba(245,197,24,.3);color:#F5C518;padding:6px 12px;border-radius:8px;font-size:12px;cursor:pointer;transition:all .2s;font-family:"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;flex:1;min-width:fit-content}'+
      '.ai-topic-btn:hover{background:linear-gradient(135deg,rgba(245,197,24,.3),rgba(212,160,23,.2));transform:translateY(-2px);box-shadow:0 4px 12px rgba(245,197,24,.2)}'+
      '.ai-messages-container{flex:1;overflow-y:auto;display:flex;flex-direction:column;gap:15px;padding-top:10px}'+
      '.ai-message{display:flex;gap:12px;animation:messageSlide .3s ease-out}'+
      '@keyframes messageSlide{from{transform:translateY(10px);opacity:0}to{transform:translateY(0);opacity:1}}'+
      '.ai-message-user{flex-direction:row-reverse}'+
      '.ai-message-avatar{width:40px;height:40px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:20px;background:rgba(245,197,24,.15);flex-shrink:0;overflow:hidden}'+
      '.ai-bot-avatar{background-image:url(images/aikefu.png);background-size:cover;background-position:center;background-color:transparent}'+
      '.ai-user-avatar img{width:100%;height:100%;object-fit:cover}'+
      '.ai-message-content{max-width:280px}'+
      '.ai-message-text{background:linear-gradient(135deg,rgba(245,197,24,.15),rgba(212,160,23,.1));color:#e8edf5;padding:12px 16px;border-radius:12px;border-top-left-radius:4px;line-height:1.6;font-size:14px}'+
      '.ai-message-user .ai-message-text{background:linear-gradient(135deg,rgba(100,181,246,.15),rgba(33,150,243,.1));border-radius:12px;border-top-right-radius:4px}'+
      '.ai-message-loading .ai-message-text{display:flex;align-items:center;gap:8px;padding:12px 16px}'+
      '.ai-dots{display:flex;gap:4px}'+
      '.ai-dot{width:8px;height:8px;border-radius:50%;background:#F5C518;animation:dotBounce 1.4s infinite ease-in-out}'+
      '.ai-dot:nth-child(1){animation-delay:-0.32s}.ai-dot:nth-child(2){animation-delay:-0.16s}'+
      '@keyframes dotBounce{0%,80%,100%{transform:scale(0)}40%{transform:scale(1)}}'+
      '.ai-chat-footer{display:flex;gap:10px;padding:20px;border-top:1px solid rgba(245,197,24,.2)}'+
      '.ai-chat-input{flex:1;background:rgba(245,197,24,.05);border:1px solid rgba(245,197,24,.2);border-radius:10px;padding:12px 16px;color:#e8edf5;font-size:14px;font-family:"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;resize:none;outline:none;transition:border-color .2s;max-height:100px;overflow-y:auto}'+
      '.ai-chat-input:focus{border-color:#F5C518;box-shadow:0 0 0 3px rgba(245,197,24,.1)}'+
      '.ai-chat-input::placeholder{color:#8899bb}'+
      '.ai-send-btn{background:linear-gradient(135deg,#F5C518,#D4A017);border:none;color:#0a0e17;padding:12px 24px;border-radius:10px;font-size:14px;font-weight:600;cursor:pointer;transition:all .2s;font-family:"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;white-space:nowrap}'+
      '.ai-send-btn:hover{background:linear-gradient(135deg,#ffd700,#f5c518);transform:translateY(-2px);box-shadow:0 6px 16px rgba(245,197,24,.3)}'+
      '.ai-send-btn:disabled{opacity:.5;cursor:not-allowed;transform:none;box-shadow:none}'+
      '@media (max-width:768px){'+
      '.ai-agent-avatar{width:60px;height:60px;font-size:28px;left:10px}'+
      '.ai-chat-window{left:10px;right:10px;top:50%;transform:translateY(-50%);width:auto;height:70vh;max-height:500px}'+
      '.ai-message-content{max-width:240px}'+
      '}';
  }

  // 初始化
  setTimeout(initAICustomerService, 1500);

})();
