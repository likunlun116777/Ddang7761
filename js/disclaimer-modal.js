// ================= 免责声明弹窗功能 =================
(function(){
  function initDisclaimerModal(){
    // 检查用户是否已同意
    if(localStorage.getItem('disclaimerAgreed') === 'true'){
      return; // 已同意，不再显示
    }

    // 创建弹窗遮罩层
    var overlay = document.createElement('div');
    overlay.className = 'disclaimer-overlay';
    overlay.innerHTML =
      '<div class="disclaimer-modal">'+
        '<div class="disclaimer-header">'+
          '<div class="disclaimer-icon">⚠️</div>'+
          '<div class="disclaimer-title">免责声明</div>'+
          '<p class="disclaimer-subtitle">请仔细阅读以下声明</p>'+
        '</div>'+
        '<div class="disclaimer-body">'+
          '<div class="disclaimer-highlight">'+
            '<strong>⚡ 重要提醒：</strong>本平台提供的所有数据仅供用户参考，不构成任何形式的投资建议。投资有风险，入市需谨慎！'+
          '</div>'+
          '<div class="disclaimer-points">'+
            '<div class="point">✓ 数据可能存在延迟，请通过官方渠道核实</div>'+
            '<div class="point">✓ 过去的表现不代表未来的结果</div>'+
            '<div class="point">✓ 请根据自身风险承受能力做出投资决策</div>'+
            '<div class="point">✓ 平台不对因使用信息造成的任何损失承担责任</div>'+
          '</div>'+
          '<a href="disclaimer.html" target="_blank" class="disclaimer-full-link">📖 查看完整免责声明 →</a>'+
        '</div>'+
        '<div class="disclaimer-footer">'+
          '<button class="disclaimer-btn disclaimer-btn-disagree" id="disagreeBtn">不同意</button>'+
          '<button class="disclaimer-btn disclaimer-btn-agree" id="agreeBtn">我已阅读并同意</button>'+
        '</div>'+
      '</div>';

    // 添加样式
    var style = document.createElement('style');
    style.textContent =
      '.disclaimer-overlay{position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,.85);z-index:99999;display:flex;align-items:center;justify-content:center;animation:fadeInOverlay .5s ease-out;backdrop-filter:blur(5px)}'+
      '@keyframes fadeInOverlay{from{opacity:0}to{opacity:1}}'+
      '.disclaimer-overlay.closing{animation:fadeOutOverlay .3s ease-out forwards}'+
      '@keyframes fadeOutOverlay{from{opacity:1}to{opacity:0}}'+
      '.disclaimer-modal{background:linear-gradient(135deg,#1a1f2e 0%,#161b28 100%);border:2px solid #F5C518;border-radius:20px;padding:35px 40px;max-width:500px;width:90%;box-shadow:0 20px 60px rgba(245,197,24,.2),inset 0 1px 0 rgba(255,255,255,.05);animation:scaleIn .4s ease-out;position:relative}'+
      '@keyframes scaleIn{from{transform:scale(.8);opacity:0}to{transform:scale(1);opacity:1}}'+
      '.disclaimer-modal.closing{animation:scaleOut .3s ease-out forwards}'+
      '@keyframes scaleOut{from{transform:scale(1);opacity:1}to{transform:scale(.8);opacity:0}}'+
      '.disclaimer-header{text-align:center;margin-bottom:25px}'+
      '.disclaimer-icon{font-size:48px;margin-bottom:10px;animation:shake 2s infinite}'+
      '@keyframes shake{0%,100%{transform:rotate(0deg)}25%{transform:rotate(-5deg)}75%{transform:rotate(5deg)}}'+
      '.disclaimer-title{font-size:28px;font-weight:700;color:#F5C518;margin-bottom:8px}'+
      '.disclaimer-subtitle{font-size:14px;color:#8899bb}'+
      '.disclaimer-body{margin-bottom:30px}'+
      '.disclaimer-highlight{background:linear-gradient(135deg,rgba(245,197,24,.1) 0%,rgba(212,160,23,.05) 100%);border:1px solid rgba(245,197,24,.3);border-radius:12px;padding:25px;margin-bottom:20px;color:#e8edf5;line-height:1.8;font-size:14px}'+
      '.disclaimer-highlight strong{color:#F5C518}'+
      '.disclaimer-points{margin-bottom:20px}'+
      '.point{color:#b0b8c4;font-size:14px;margin-bottom:10px;padding-left:8px;line-height:1.5}'+
      '.disclaimer-full-link{display:block;text-align:center;color:#64b5f6;font-size:14px;text-decoration:none;padding:12px;background:rgba(100,181,246,.1);border-radius:8px;margin-top:15px;transition:all .3s;font-weight:500}'+
      '.disclaimer-full-link:hover{background:rgba(100,181,246,.2);transform:translateY(-2px)}'+
      '.disclaimer-footer{display:flex;gap:15px}'+
      '.disclaimer-btn{flex:1;padding:14px 20px;border:none;border-radius:10px;font-size:15px;font-weight:600;cursor:pointer;transition:all .3s;font-family:"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif}'+
      '.disclaimer-btn-disagree{background:rgba(255,82,82,.15);color:#ff5252;border:1px solid rgba(255,82,82,.3)}'+
      '.disclaimer-btn-disagree:hover{background:rgba(255,82,82,.25);transform:translateY(-2px)}'+
      '.disclaimer-btn-agree{background:linear-gradient(135deg,#F5C518 0%,#D4A017 100%);color:#0a0e17;border:none;flex:1.5}'+
      '.disclaimer-btn-agree:hover{background:linear-gradient(135deg,#ffd700 0%,#f5c518 100%);transform:translateY(-2px);box-shadow:0 8px 20px rgba(245,197,24,.3)}'+
      '.disclaimer-btn:active{transform:translateY(0)}';
    document.head.appendChild(style);

    // 添加到页面
    document.body.appendChild(overlay);

    // 不同意按钮 - 关闭网站
    document.getElementById('disagreeBtn').addEventListener('click', function(){
      window.close();
      // 如果无法关闭窗口，显示提示
      setTimeout(function(){
        alert('您需要同意免责声明才能使用本网站。');
      }, 100);
    });

    // 同意按钮 - 记录同意状态并关闭弹窗
    document.getElementById('agreeBtn').addEventListener('click', function(){
      localStorage.setItem('disclaimerAgreed', 'true');
      overlay.classList.add('closing');
      setTimeout(function(){
        overlay.remove();
      }, 300);
    });
  }

  // 延迟1秒后显示弹窗（确保页面完全加载）
  setTimeout(initDisclaimerModal, 1000);

})();
