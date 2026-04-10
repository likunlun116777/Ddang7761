// ================= 天气通知功能 =================
(function(){
  var weatherNotified = false;

  function initWeatherNotify(){
    if(weatherNotified) return;
    weatherNotified = true;

    // 创建天气通知元素
    var notify = document.createElement('div');
    notify.className = 'weather-notify';
    notify.innerHTML = '<div class="weather-notify-header"><span class="weather-notify-title">🌤️ 天气提醒</span><button class="weather-notify-close">×</button></div><div class="weather-notify-content"><div class="weather-notify-icon">☀️</div><div class="weather-notify-info"><div class="weather-notify-temp">25°C</div><div class="weather-notify-desc">今日天气晴朗，适合出行</div><div class="weather-notify-details"><div class="weather-notify-detail">💧 湿度: 45%</div><div class="weather-notify-detail">💨 风速: 3.2m/s</div><div class="weather-notify-detail">🌡️ 体感: 27°C</div></div></div></div>';

    // 添加样式
    var style = document.createElement('style');
    style.textContent = '.weather-notify{position:fixed;bottom:20px;right:20px;width:300px;background:linear-gradient(135deg,#667ea6 0%,#764ba2 100%);color:#fff;border-radius:12px;box-shadow:0 8px 32px rgba(0,0,0,.3);z-index:9999;font-family:"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;animation:slideIn .3s ease-out}.weather-notify.closing{animation:slideOut .3s ease-out forwards}@keyframes slideIn{from{transform:translateX(400px);opacity:0}to{transform:translateX(0);opacity:1}}@keyframes slideOut{from{transform:translateX(0);opacity:1}to{transform:translateX(400px);opacity:0}}.weather-notify-header{display:flex;justify-content:space-between;align-items:center;padding:12px 16px;border-bottom:1px solid rgba(255,255,255,.2)}.weather-notify-title{font-size:15px;font-weight:600}.weather-notify-close{background:rgba(255,255,255,.2);border:none;color:#fff;width:24px;height:24px;border-radius:50%;cursor:pointer;font-size:18px;display:flex;align-items:center;justify-content:center;transition:all .2s}.weather-notify-close:hover{background:rgba(255,255,255,.3);transform:scale(1.1)}.weather-notify-content{display:flex;align-items:center;padding:12px 16px}.weather-notify-icon{font-size:40px;margin-right:12px}.weather-notify-info{flex:1}.weather-notify-temp{font-size:32px;font-weight:bold;margin-bottom:4px}.weather-notify-desc{font-size:13px;margin-bottom:8px;opacity:.9}.weather-notify-details{display:flex;gap:12px;font-size:11px;opacity:.8}.weather-notify-detail{display:flex;align-items:center;gap:4px}';
    document.head.appendChild(style);

    // 添加到页面
    document.body.appendChild(notify);

    // 关闭按钮事件
    notify.querySelector('.weather-notify-close').addEventListener('click', function(){
      notify.classList.add('closing');
      setTimeout(function(){notify.remove();}, 300);
    });

    // 检查是否已关闭过
    if(localStorage.getItem('weatherNotificationClosed') === 'true'){
      notify.remove();
      return;
    }

    // 自动获取天气数据
    fetchWeatherData(notify);
  }

  function fetchWeatherData(notify){
    // 检查用户之前的位置权限决策
    var locationPermission = localStorage.getItem('locationPermission');

    // 如果用户已经选择过位置权限（无论是允许还是拒绝），都不再弹窗
    if(locationPermission === 'denied' || locationPermission === 'granted'){
      if(locationPermission === 'granted'){
        // 之前允许过，但可能缓存的位置已过期，使用北京坐标
        useDefaultLocation(notify);
      }
      return;
    }

    // 如果用户没有选择过，才请求位置权限
    if(navigator.geolocation){
      navigator.geolocation.getCurrentPosition(
        function(position){
          // 用户同意了位置权限，保存决策
          localStorage.setItem('locationPermission', 'granted');

          var lat = position.coords.latitude;
          var lon = position.coords.longitude;

          // 调用Open-Meteo API
          fetch('https://api.open-meteo.com/v1/forecast?latitude=' + lat + '&longitude=' + lon + '&current=temperature_2m,relative_humidity_2m,wind_speed_10m,apparent_temperature&timezone=auto')
            .then(function(response){return response.json();})
            .then(function(data){
              if(data.current){
                var current = data.current;
                notify.querySelector('.weather-notify-temp').textContent = current.temperature_2m.toFixed(1) + '°C';
                notify.querySelector('.weather-notify-desc').textContent = getWeatherDesc(current.temperature_2m);
                notify.querySelectorAll('.weather-notify-detail')[0].textContent = '💧 湿度: ' + current.relative_humidity_2m + '%';
                notify.querySelectorAll('.weather-notify-detail')[1].textContent = '💨 风速: ' + current.wind_speed_10m + 'm/s';
                notify.querySelectorAll('.weather-notify-detail')[2].textContent = '🌡️ 体感: ' + current.apparent_temperature.toFixed(1) + '°C';
              }
            })
            .catch(function(error){
              console.log('获取天气数据失败:', error);
            });
        },
        function(error){
          // 用户拒绝了位置权限，保存决策
          localStorage.setItem('locationPermission', 'denied');
          console.log('用户拒绝位置权限，使用默认位置（北京）');

          // 使用北京坐标
          useDefaultLocation(notify);
        }
      );
    }else{
      console.log('浏览器不支持地理定位');
      useDefaultLocation(notify);
    }
  }

  // 使用默认位置（北京）获取天气
  function useDefaultLocation(notify){
    fetch('https://api.open-meteo.com/v1/forecast?latitude=39.9042&longitude=116.4074&current=temperature_2m,relative_humidity_2m,wind_speed_10m,apparent_temperature&timezone=Asia%2FShanghai')
      .then(function(response){return response.json();})
      .then(function(data){
        if(data.current){
          var current = data.current;
          notify.querySelector('.weather-notify-temp').textContent = current.temperature_2m.toFixed(1) + '°C';
          notify.querySelector('.weather-notify-desc').textContent = getWeatherDesc(current.temperature_2m) + '（北京）';
          notify.querySelectorAll('.weather-notify-detail')[0].textContent = '💧 湿度: ' + current.relative_humidity_2m + '%';
          notify.querySelectorAll('.weather-notify-detail')[1].textContent = '💨 风速: ' + current.wind_speed_10m + 'm/s';
          notify.querySelectorAll('.weather-notify-detail')[2].textContent = '🌡️ 体感: ' + current.apparent_temperature.toFixed(1) + '°C';
        }
      })
      .catch(function(error){
        console.log('获取默认位置天气失败:', error);
      });
  }

  function getWeatherDesc(temp){
    if(temp < 10) return '今日天气较冷，注意保暖';
    if(temp < 20) return '今日天气凉爽，适宜出行';
    if(temp < 30) return '今日天气舒适，适合户外活动';
    return '今日天气炎热，注意防暑';
  }

  // 延迟5秒后显示
  setTimeout(initWeatherNotify, 5000);

})();
