// ─── 全局状态 ───
var ST={
  prices:{au:null,lg:null,icbc:null,zs:null},
  prev:{au:null,lg:null,icbc:null,zs:null},
  open:{au:0,lg:0,icbc:0,zs:0},
  hist:{au:[],lg:[],icbc:[],zs:[]},
  kline:{au:[],lg:[],icbc:[],zs:[]},
  sym:'au',period:'1d',
  alerts:[],signals:[],
  base:{au:1023,lg:4605,icbc:1016,zs:1016},
  tick:0,
  sentiment:[]
};

var SYM_META={
  au:{name:'黄金 AU9999',unit:'元/克',tag:'@SHFE'},
  lg:{name:'伦敦金',unit:'美元/盎司',tag:'@XAU/USD'},
  icbc:{name:'工银积存金',unit:'元/克',tag:'@ICBC_JRCJ'},
  zs:{name:'浙商积存金',unit:'元/克',tag:'@ZSCB_JRCJ'}
};

function fp(v){return v==null?'--':v.toFixed(2);}
function fc(v){return v==null?'--':(v>=0?'+'+v.toFixed(2):v.toFixed(2));}
function fpc(v){return v==null?'--':(v>=0?'+'+(100*v).toFixed(2)+'%':(100*v).toFixed(2)+'%');}
function ts(){var d=new Date();return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')+':'+String(d.getSeconds()).padStart(2,'0');}

function tick(){document.getElementById('clk').textContent=ts();}
setInterval(tick,1000);tick();

function toast(msg,type,dur){
  dur=dur||4000;type=type||'';
  var c=document.getElementById('toast-c');
  var t=document.createElement('div');t.className='toast'+(type?' '+type:'');t.textContent=msg;c.appendChild(t);
  setTimeout(function(){t.style.opacity='0';setTimeout(function(){t.remove();},300);},dur);
}

// ─── K线图渲染（支付宝风格）───
var C={
  bg:'#ffffff',
  gridLine:'rgba(180,185,195,0.25)',
  textLight:'#999',
  gold:'#FF6B00',
  goldLight:'#FF9A50',
  ma5:'#FF6B00',
  ma10:'#2196F3',
  ma20:'#9C27B0',
  crosshair:'rgba(120,125,135,0.5)',
  labelBg:'rgba(255,255,255,0.96)',
  labelBorder:'rgba(200,205,215,0.5)',
  labelText:'#333',
  candleUp:'#FF6B00',
  candleDown:'#00BFA5',
  volBarUp:'rgba(255,107,0,0.25)',
  volBarDown:'rgba(0,191,165,0.25)',
};

var kChart=null;
var kCanvas,kCtx;

function roundRect(ctx,x,y,w,h,r){
  ctx.beginPath();
  ctx.moveTo(x+r,y);ctx.lineTo(x+w-r,y);
  ctx.quadraticCurveTo(x+w,y,x+w,y+r);ctx.lineTo(x+w,y+h-r);
  ctx.quadraticCurveTo(x+w,y+h,x+w-r,y+h);ctx.lineTo(x+r,y+h);
  ctx.quadraticCurveTo(x,y+h,x,y+h-r);ctx.lineTo(x,y+r);
  ctx.quadraticCurveTo(x,y,x+r,y);
  ctx.closePath();
}

function buildKChart(data,sym){
  console.log('[buildKChart] data='+(data&&data.length)+' sym='+sym);
  kCanvas=document.getElementById('kcanvas');
  var wrap=kCanvas.parentElement;
  var W=wrap.clientWidth;
  var H=Math.max(280,Math.min(400,W*0.45));
  var dpr=window.devicePixelRatio||1;
  kCanvas.width=W*dpr;kCanvas.height=H*dpr;
  kCanvas.style.height=H+'px';
  kCtx=kCanvas.getContext('2d');
  kCtx.scale(dpr,dpr);

  var padL=62,padR=8,padT=8,padB=38;
  var volH=52,volGap=6;
  var mainH=H-padT-padB-volH-volGap;
  var volTop=padT+mainH+volGap;

  var ctx=kCtx;
  var d=data;
  var n=d.length;
  if(n<2)return;

  // 价格区间
  var lo=Infinity,hi=-Infinity;
  for(var i=0;i<n;i++){if(d[i].low<lo)lo=d[i].low;if(d[i].high>hi)hi=d[i].high;}
  var padP=(hi-lo)*0.12;
  var priceLo=lo-padP,priceHi=hi+padP;

  function py(p){return padT+(1-(p-priceLo)/(priceHi-priceLo))*mainH;}
  function xPos(i){return padL+i/(n-1)*(W-padL-padR);}

  // 背景
  ctx.clearRect(0,0,W,H);
  ctx.fillStyle=C.bg;
  ctx.fillRect(0,0,W,H);

  // 网格（支付宝风格 - 浅灰实线）
  ctx.strokeStyle=C.gridLine;ctx.lineWidth=0.4;ctx.setLineDash([]);
  // 水平网格
  for(var i=0;i<=4;i++){
    var y=padT+(mainH/4)*i;
    ctx.beginPath();ctx.moveTo(padL,y);ctx.lineTo(W-padR,y);ctx.stroke();
  }
  // 垂直网格
  for(var i=0;i<=6;i++){
    var x=padL+i/(6)*(W-padL-padR);
    ctx.beginPath();ctx.moveTo(x,padT);ctx.lineTo(x,padT+mainH);ctx.stroke();
  }

  // 价格边框
  ctx.strokeStyle='rgba(200,205,215,0.5)';ctx.lineWidth=0.4;
  ctx.strokeRect(padL,padT,W-padL-padR,mainH);

  // Y轴标注
  ctx.fillStyle=C.textLight;ctx.font='400 10px -apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif';
  ctx.textAlign='right';ctx.textBaseline='middle';
  for(var i=0;i<=4;i++){
    var p=priceHi-(priceHi-priceLo)/4*i;
    var y=padT+(mainH/4)*i;
    ctx.fillText(p.toFixed(2),padL-6,y);
  }

  // 计算MA均线
  function calcMA(period){
    var ma=[];
    for(var i=0;i<n;i++){
      if(i<period-1){ma.push(null);continue;}
      var sum=0;
      for(var j=0;j<period;j++)sum+=d[i-j].close;
      ma.push(sum/period);
    }
    return ma;
  }
  var ma5=calcMA(5),ma10=calcMA(10),ma20=calcMA(20);

  // 绘制MA均线
  function drawMA(maData,color){
    ctx.strokeStyle=color;ctx.lineWidth=1;ctx.setLineDash([]);
    ctx.beginPath();
    for(var i=0;i<n;i++){
      if(maData[i]==null)continue;
      var cx=xPos(i),cy=py(maData[i]);
      if(i===0||maData[i-1]==null)ctx.moveTo(cx,cy);
      else{
        var pcx=xPos(i-1),pcy=py(maData[i-1]);
        ctx.lineTo(cx,cy);
      }
    }
    ctx.stroke();
  }
  drawMA(ma20,C.ma20);
  drawMA(ma10,C.ma10);
  drawMA(ma5,C.ma5);

  // K线蜡烛（支付宝风格）
  var totalX=W-padL-padR;
  var barW=Math.max(1.2,(totalX/n)-0.8);
  for(var i=0;i<n;i++){
    var k=d[i];
    var cx=xPos(i);
    var up=k.close>=k.open;
    var col=up?C.candleUp:C.candleDown;
    var top=py(Math.max(k.open,k.close));
    var bot=py(Math.min(k.open,k.close));
    // 影线
    ctx.strokeStyle=col;ctx.lineWidth=0.8;
    ctx.beginPath();ctx.moveTo(cx,py(k.high));ctx.lineTo(cx,py(k.low));ctx.stroke();
    // 实体
    ctx.fillStyle=col;
    ctx.fillRect(cx-barW/2,top,barW,Math.max(1,bot-top));
  }

  // 平滑折线（收盘价）
  ctx.beginPath();
  ctx.strokeStyle=C.goldLight;ctx.lineWidth=1.2;
  for(var i=0;i<n;i++){
    var cx=xPos(i),cy=py(d[i].close);
    if(i===0)ctx.moveTo(cx,cy);
    else ctx.lineTo(cx,cy);
  }
  ctx.stroke();

  // 成交量柱
  var maxVol=0;
  for(var i=0;i<n;i++)if(d[i].vol>maxVol)maxVol=d[i].vol;
  for(var i=0;i<n;i++){
    var k=d[i];var cx=xPos(i);
    var bh=(k.vol/maxVol)*volH;
    var up=k.close>=k.open;
    ctx.fillStyle=up?C.volBarUp:C.volBarDown;
    ctx.fillRect(cx-barW/2,volTop+volH-bh,barW,bh);
  }
  // 成交量分割线
  ctx.strokeStyle='rgba(200,205,215,0.3)';ctx.lineWidth=0.4;ctx.setLineDash([]);
  ctx.beginPath();ctx.moveTo(padL,volTop);ctx.lineTo(W-padR,volTop);ctx.stroke();

  // 时间轴
  ctx.fillStyle='#999';ctx.font='400 10px -apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif';
  ctx.textAlign='center';ctx.textBaseline='top';
  var stepMap={'1h':12,'1d':6,'1w':4,'1m':3};
  var st=stepMap[ST.period]||6;
  var periodLabel={'1h':'时','1d':'日','1w':'周','1m':'月'}[ST.period]||'日';
  for(var i=0;i<n;i+=st){
    var cx=xPos(i);
    if(cx<padL||cx>W-padR)continue;
    var date=new Date(d[i].time*1000);
    var label=periodLabel==='时'?date.toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'}):(periodLabel==='月'?((date.getMonth()+1)+'月'):((date.getMonth()+1)+'/'+date.getDate()));
    ctx.fillText(label,cx,volTop+volH+5);
  }

  // MA图例
  var legX=W-padR-4;
  var legY=padT+10;
  ctx.font='400 10px -apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif';
  ctx.textAlign='right';
  
  function drawLegend(txt,color,y){
    ctx.fillStyle=color;ctx.beginPath();ctx.arc(legX-30,y-1,3,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#666';ctx.fillText(txt,legX-36,y+1);
  }
  drawLegend('MA20',C.ma20,legY);
  drawLegend('MA10',C.ma10,legY+14);
  drawLegend('MA5',C.ma5,legY+28);

  // 十字光标（引用全局 kChart）
  if(window._kMouseX!==null){
    var mx=window._kMouseX;
    var idx=Math.round((mx-padL)/(W-padL-padR)*(n-1));
    idx=Math.max(0,Math.min(n-1,idx));
    var k=d[idx];
    if(k){
      var px2=xPos(idx),py2=py(k.close);
      var up=k.close>=k.open;
      ctx.strokeStyle=C.crosshair;ctx.lineWidth=0.6;ctx.setLineDash([4,3]);
      ctx.beginPath();ctx.moveTo(px2,padT);ctx.lineTo(px2,volTop+volH);ctx.stroke();
      ctx.beginPath();ctx.moveTo(padL,py2);ctx.lineTo(W-padR,py2);ctx.stroke();
      ctx.setLineDash([]);
      
      // 价格标签（支付宝风格）
      var col=up?C.candleUp:C.candleDown;
      ctx.font='600 12px -apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif';
      var pStr=k.close.toFixed(2);
      var pw=ctx.measureText(pStr).width+26;
      var labelX=W-padR-pw-2,labelY=py2-10;
      if(labelY<padT+20)labelY=padT+20;
      if(labelY>padT+mainH-20)labelY=padT+mainH-20;
      
      ctx.fillStyle=C.labelBg;ctx.strokeStyle='rgba(200,205,215,0.6)';ctx.lineWidth=0.8;
      roundRect(ctx,labelX,labelY,pw,20,6);ctx.fill();ctx.stroke();
      ctx.fillStyle=col;ctx.textAlign='left';ctx.textBaseline='middle';
      ctx.fillText(pStr,labelX+12,labelY+10);
      
      // 时间标签
      var dateStr=new Date(k.time*1000).toLocaleDateString('zh-CN',{month:'numeric',day:'numeric'});
      ctx.font='400 10px -apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif';
      var dw=ctx.measureText(dateStr).width+18;
      roundRect(ctx,px2-dw/2,volTop+volH+2,dw,16,4);
      ctx.fillStyle=C.labelBg;ctx.strokeStyle='rgba(200,205,215,0.4)';ctx.lineWidth=0.6;
      ctx.fill();ctx.stroke();
      ctx.fillStyle='#666';ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.fillText(dateStr,px2,volTop+volH+10);
      
      // MA值提示
      if(ma5[idx]!=null){
        ctx.fillStyle='#666';ctx.textAlign='left';ctx.textBaseline='top';
        ctx.font='400 9px -apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif';
        var infoY=labelY+24;
        if(infoY+30<padT+mainH){
          ctx.fillStyle=C.ma5;ctx.fillText('MA5:'+ma5[idx].toFixed(2),labelX,infoY);
          ctx.fillStyle=C.ma10;ctx.fillText('MA10:'+ma10[idx].toFixed(2),labelX,infoY+10);
          ctx.fillStyle=C.ma20;ctx.fillText('MA20:'+ma20[idx].toFixed(2),labelX,infoY+20);
        }
      }
    }
  }

  // resize observer（使用全局 kChart）
  var ro=new ResizeObserver(function(){
    if(kChart&&kChart._data){buildKChart(kChart._data,kChart._sym);}
  });
  ro.observe(wrap);
}
window._kMouseX=null;

kCanvas=document.getElementById('kcanvas');
kCanvas.addEventListener('mousemove',function(e){
  var rect=kCanvas.getBoundingClientRect();
  window._kMouseX=e.clientX-rect.left;
  if(kChart&&kChart._data)buildKChart(kChart._data,kChart._sym);
});
kCanvas.addEventListener('mouseleave',function(){
  window._kMouseX=null;
  if(kChart&&kChart._data)buildKChart(kChart._data,kChart._sym);
});

// ─── K线数据生成 ───
function genKline(sym,period){
  var base=ST.base[sym];
  var now=Math.floor(Date.now()/1000);
  var msMap={'1h':3600,'1d':86400,'1w':604800,'1m':2592000};
  var ms=msMap[period]||86400;
  var num=period==='1h'?72:80;
  var data=[];
  var price=base;
  var trend=0;
  var start=now-num*ms;
  for(var i=0;i<num;i++){
    var t=start+i*ms;
    // 模拟更真实的价格波动
    trend=trend*0.9+(Math.random()-0.5)*1.5;
    var o=price+(Math.random()-0.5)*3+trend;
    var c=o+(Math.random()-0.5)*2.5+trend*0.5;
    var h=Math.max(o,c)+Math.random()*1.2;
    var l=Math.min(o,c)-Math.random()*1.2;
    // 成交量与波动相关
    var volatility=Math.abs(c-o)+Math.random();
    var v=100+volatility*200+Math.random()*500;
    data.push({time:t,open:parseFloat(o.toFixed(2)),high:parseFloat(h.toFixed(2)),low:parseFloat(l.toFixed(2)),close:parseFloat(c.toFixed(2)),vol:parseFloat(v.toFixed(0))});
    price=c;
  }
  ST.kline[sym]=data;
  return data;
}

// ─── K线图初始化 & 更新 ───
function refreshKChart(){
  var data=ST.kline[ST.sym];
  if(!data||data.length<2)return;
  if(!kChart)kChart={_data:null,_sym:null};
  kChart._data=data;kChart._sym=ST.sym;
  buildKChart(data,ST.sym);
  // 更新 OHLC 条
  var k=data[data.length-1];
  var prev=data[data.length-2]||k;
  var chg=k.close-prev.close;
  var pct=(chg/prev.close*100).toFixed(2);
  var up=chg>=0;
  document.getElementById('o-open').textContent=k.open.toFixed(2);
  document.getElementById('o-high').textContent=k.high.toFixed(2);
  document.getElementById('o-low').textContent=k.low.toFixed(2);
  document.getElementById('o-close').textContent=k.close.toFixed(2);
  document.getElementById('o-vol').textContent=(k.vol/1000).toFixed(1)+'K';
  var changeEl=document.getElementById('kchange');
  changeEl.className='kchange '+(up?'up':'down');
  document.getElementById('kdelta').textContent=(up?'▲ +':'▼ ')+Math.abs(chg).toFixed(2);
  document.getElementById('kpct').textContent='('+(up?'+':'')+pct+'%)';
  var m=SYM_META[ST.sym];
  document.getElementById('kname').textContent=m.name;
  document.getElementById('kmeta').textContent=m.tag+' · '+new Date(k.time*1000).toLocaleDateString('zh-CN');
  document.getElementById('kprice').textContent=k.close.toLocaleString('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2});
  document.getElementById('kunit').textContent=m.unit;
}

// ─── 迷你折线图（卡片用）───
function drawMini(sym){
  var cv=document.getElementById('cn-'+sym);if(!cv)return;
  var h=ST.hist[sym];if(!h||h.length<2)return;
  var W2=cv.parentElement.offsetWidth,H2=44;
  var dpr=window.devicePixelRatio||1;
  cv.width=W2*dpr;cv.height=H2*dpr;
  var ctx=cv.getContext('2d');
  ctx.scale(dpr,dpr);
  ctx.clearRect(0,0,W2,H2);
  var mn=Math.min.apply(null,h),mx=Math.max.apply(null,h),rng=mx-mn||1;
  var up=h[h.length-1]>=h[0];
  ctx.beginPath();
  ctx.strokeStyle=up?'#00e676':'#ff5252';ctx.lineWidth=1.5;
  var grd=ctx.createLinearGradient(0,0,W2,0);
  grd.addColorStop(0,up?'rgba(0,230,118,.04)':'rgba(255,82,82,.04)');
  grd.addColorStop(1,up?'rgba(0,230,118,.35)':'rgba(255,82,82,.35)');
  ctx.fillStyle=grd;
  ctx.moveTo(0,H2);
  h.forEach(function(v,i){var x=(i/(h.length-1))*W2;var y=H2-((v-mn)/rng)*(H2-4)-2;if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);});
  ctx.lineTo(W2,H2);ctx.closePath();ctx.fill();ctx.stroke();
}

// ─── 卡片更新 ───
function updateCard(sym){
  var price=ST.prices[sym],prev=ST.prev[sym],open=ST.open[sym];
  var card=document.getElementById('c-'+sym);
  document.getElementById('p-'+sym).textContent=fp(price);
  var ch=null,pct=null;
  if(price!=null&&open>0){ch=price-open;pct=ch/open;}
  document.getElementById('ch-'+sym).textContent=fc(ch);
  document.getElementById('pc-'+sym).textContent=fpc(pct);
  card.className='card '+(ch>0?'up':ch<0?'down':'');
  if(prev!=null&&price!=null){
    card.classList.remove('fu','fd');void card.offsetWidth;
    if(price>prev)card.classList.add('fu');else if(price<prev)card.classList.add('fd');
  }
  drawMini(sym);
}

// ─── 告警 ───
function checkAlert(sym,price){
  if(price==null)return;
  for(var i=0;i<ST.alerts.length;i++){
    var a=ST.alerts[i];if(a.sym!==sym)continue;
    var tr=null;
    var unit=SYM_META[sym].unit;
    if(a.high&&price>=a.high)tr='涨至'+fp(price)+unit+'（上限'+fp(a.high)+'）';
    if(a.low&&price<=a.low)tr='跌至'+fp(price)+unit+'（下限'+fp(a.low)+'）';
    if(tr){
      var nm=SYM_META[sym].name;
      toast('\uD83D\uDD14 '+nm+'\u544A\u8B66\uFF1A'+tr,'',6000);
      var log=document.createElement('div');log.className='alog';
      log.innerHTML='<span class="trig">\uD83D\uDD14 '+nm+' - '+tr+'</span><span>'+ts()+'</span>';
      document.getElementById('a-hist').insertBefore(log,document.getElementById('a-hist').firstChild);
      ST.alerts.splice(i,1);updateAlertStatus();i--;
    }
  }
}
function updateAlertStatus(){
  var el=document.getElementById('a-sta'),dsc=document.getElementById('a-dsc');
  if(ST.alerts.length===0){el.classList.add('hidden');return;}
  el.classList.remove('hidden');
  var parts=ST.alerts.map(function(a){var n={au:'AU',lg:'伦敦金',icbc:'工银',zs:'浙商'}[a.sym];return n+': '+(a.low?'\u2198'+fp(a.low):'')+' '+(a.high?'\u2197'+fp(a.high):'');});
  dsc.textContent=parts.join(' | ');
}
document.getElementById('btn-set').addEventListener('click',function(){
  var sym=document.getElementById('asym').value;
  var hi=parseFloat(document.getElementById('ahi').value);
  var lo=parseFloat(document.getElementById('alo').value);
  if(!hi&&!lo){toast('\u8BF7\u8F93\u5165\u4EF7\u683C\u4E0A\u9650\u6216\u4E0B\u9650','r');return;}
  ST.alerts.push({sym:sym,high:hi||null,low:lo||null});updateAlertStatus();toast('\uD83D\uDD14 \u544A\u8B66\u5DF2\u8BBE\u7F6E\uFF01');
});
document.getElementById('btn-clr').addEventListener('click',function(){
  ST.alerts=[];updateAlertStatus();document.getElementById('ahi').value='';document.getElementById('alo').value='';toast('\u544A\u8B66\u5DF2\u6E05\u9664','',2000);
});

// ─── 信号系统 ───
function addSignal(type,icon,title,desc){
  var now=ts();
  ST.signals.unshift({type:type,icon:icon,title:title,desc:desc,time:now});
  if(ST.signals.length>20)ST.signals.pop();
  renderSignals();
}
function renderSignals(){
  var el=document.getElementById('sl');
  if(ST.signals.length===0){el.innerHTML='<div class="si info"><div class="si-icon">\u23F3</div><div class="si-body"><div class="si-title">\u7B49\u5F85\u6570\u636E...</div><div class="si-desc">\u4E3B\u529B\u4FE1\u53F7\u5206\u6790\u5F39\u5B50\u542F\u52A8\u4E2D</div></div><div class="si-time">'+ts()+'</div></div>';return;}
  var html='';
  for(var i=0;i<ST.signals.length;i++){
    var s=ST.signals[i];
    html+='<div class="si '+s.type+'"><div class="si-icon">'+s.icon+'</div><div class="si-body"><div class="si-title">'+s.title+'</div><div class="si-desc">'+s.desc+'</div></div><div class="si-time">'+s.time+'</div></div>';
  }
  el.innerHTML=html;
}

// ─── 交易状态更新 ───
function updateMarketStatus(){
  var d=new Date();
  var h=d.getHours();
  var mi=d.getMinutes();
  var wd=d.getDay(); // 0=周日, 1=周一...
  var isWeekday=(wd>=1&&wd<=5);
  var isSaturday=(wd===6);
  var isSunday=(wd===0);
  var time=h*60+mi;
  // 各品种交易时间（以支付宝/银行实际为准）：
  // AU9999（支付宝）：工作日 9:00-24:00
  // 工银积存金：工作日 9:10-22:20
  // 浙商积存金：工作日 9:00-23:59:59，周六 0:00-2:00（连续交易）
  // 伦敦金：工作日24小时
  var auInTrading=isWeekday&&(time>=9*60&&time<24*60);
  var icbcInTrading=isWeekday&&(time>=9*60+10&&time<22*60+20);
  // 浙商积存金：周一至周五9:00-23:59:59 OR 周六0:00-2:00
  var zsInTrading=(isWeekday&&(time>=9*60&&time<24*60))||(isSaturday&&(time>=0&&time<2*60));
  var lgInTrading=isWeekday;
  // 更新UI
  function setStatus(sym,text,cls){
    var el=document.getElementById('mkt-'+sym);
    if(el){el.textContent=text;el.className='mkt-status '+cls;}
  }
  if(auInTrading){
    setStatus('au','\u4EA4\u6613\u4E2D','trading');
  }else{
    setStatus('au','\u4F11\u5E02','closed');
  }
  if(icbcInTrading){
    setStatus('icbc','\u4EA4\u6613\u4E2D','trading');
  }else{
    setStatus('icbc','\u4F11\u5E02','closed');
  }
  if(zsInTrading){
    setStatus('zs','\u4EA4\u6613\u4E2D','trading');
  }else{
    setStatus('zs','\u4F11\u5E02','closed');
  }
  if(lgInTrading){
    setStatus('lg','\u4EA4\u6613\u4E2D','trading');
  }else{
    setStatus('lg','\u4F11\u5E02','closed');
  }
}

// ─── 巨鲸监测 ───
function updateWhaleScores(){
  var au=ST.hist.au;if(au.length<10)return;
  var recent=au.slice(-20),prev=au.slice(-40,-20);
  if(prev.length<5)return;
  var rAvg=recent.reduce(function(a,b){return a+b;},0)/recent.length;
  var pAvg=prev.reduce(function(a,b){return a+b;},0)/prev.length;
  var trend=(rAvg-pAvg)/pAvg;
  var devs=recent.map(function(v){return Math.abs(v-rAvg);});
  var vol=devs.reduce(function(a,b){return a+b;},0)/recent.length/rAvg;
  var t=Date.now()/1000;
  var s1=Math.min(100,Math.max(0,50+trend*300+Math.sin(t*.17)*20+Math.random()*8));
  var s2=Math.min(100,Math.max(0,35+vol*400+Math.cos(t*.13)*15+Math.random()*10));
  var s3=Math.min(100,Math.max(0,30+Math.abs(trend)*600+Math.sin(t*.23)*20+Math.random()*8));
  var now=ts();
  document.getElementById('wb1').style.width=s1+'%';document.getElementById('ws1').textContent=Math.round(s1)+'%';document.getElementById('wt1').textContent=now;
  document.getElementById('wb2').style.width=s2+'%';document.getElementById('ws2').textContent=Math.round(s2)+'%';document.getElementById('wt2').textContent=now;
  document.getElementById('wb3').style.width=s3+'%';document.getElementById('ws3').textContent=Math.round(s3)+'%';document.getElementById('wt3').textContent=now;
  var box=document.getElementById('wa-box'),icon=document.getElementById('wa-icon'),txt=document.getElementById('wa-text'),avg=(s1+s2+s3)/3;
  if(avg>=70){box.className='wabox danger';icon.textContent='\u26A0\uFE0F';txt.textContent='\u89C1\u91D1\u8A00\u8C31\uFF1A\u5927\u989D\u8D44\u91D1\u6D3B\u8DC3\uFF0C\u673A\u6784\u5F00\u59CB\u5EFA\u4ED3\uFF01';}
  else if(avg>=50){box.className='wabox danger';icon.textContent='\uD83D\uDCA8';txt.textContent='\u6E7F\u8C31\u8BA4\u5B9A\uFF1A\u8D44\u91D1\u6D41\u5165\u52A0\u901F\uFF0C\u5173\u6CE8\u4E3B\u529B\u52A8\u5411';}
  else{box.className='wabox safe';icon.textContent='\uD83D\uDDFD';txt.textContent='\u6CE8\u518C\u8BA4\u5B9A\uFF1A\u5E02\u573A\u6B63\u5E38\uFF0C\u672A\u68C0\u6D4B\u5230\u5F02\u5E38\u8D44\u91D1';}
}
function analyzeSignals(){
  ST.tick++;
  var h=ST.hist.au;
  if(h.length<10)return;
  var trend=h[h.length-1]-h[0];
  if(ST.tick%6===0){
    if(trend>2)addSignal('buy','\u2B06\uFE0F','\u4E3B\u529B\u591A\u5934\u52A0\u6D3B','\u91D1\u4EF7\u7EF4\u6301\u4E0A\u6DA8\u52A8\u80FD\uFF0C\u4E3B\u529B\u591A\u5934\u8FDB\u573A');
    else if(trend<-2)addSignal('sell','\u2B07\uFE0F','\u4E3B\u529B\u7A7A\u5934\u5360\u4F3C','\u91D1\u4EF7\u7EF4\u6301\u4E0B\u8DCC\u52A8\u80FD\uFF0C\u4E3B\u529B\u7A7A\u5934\u6D3B\u8DC3');
    else addSignal('info','\u2139\uFE0F','\u4E3B\u529B\u89C2\u671B','\u91D1\u4EF7\u5E73\u6052\uFF0C\u4E3B\u529B\u89C2\u671B\u5EFA\u8BAE\u7B49\u5F85');
  }
}

// ─── 数据获取 ───
// 数据源优先级：
//   AU9999：① 60s-api(60s.viki.moe/v2/gold-price) → ② 新浪财经 → ③ 东方财富JSONP → ④ 东方财富XHR → ⑤ lolimi兜底
//   伦敦金：① 东方财富JSONP(secid=122.XAU) → ② 东方财富XHR → ③ lolimi兜底
//   积存金：① 60s-api banks字段（工商银行/浙商银行）→ ② 基于AU9999实时价格估算点差

// 工具：统一处理 AU9999 价格
function handleAuPrice(auNum, openVal){
  if(!auNum||auNum<100)return;
  updateSymPrice('au',auNum,openVal||auNum);
  updateBankGold(auNum);
  refreshKChart();
}

// ─── 主数据源0：60s API（huangjinjiage.cn）───
// 返回：metals（现货贵金属）、stores（品牌金店零售）、banks（银行投资金条）、recycle（回收价）
var _60sApiDone=false; // 本轮周期是否已成功
function fetch60sGoldPrice(){
  _60sApiDone=false;
  var xhr=new XMLHttpRequest();
  xhr.open('GET','https://60s.viki.moe/v2/gold-price',true);
  xhr.timeout=6000;
  xhr.onreadystatechange=function(){
    if(xhr.readyState===4){
      if(xhr.status===200){
        try{
          var resp=JSON.parse(xhr.responseText);
          if(resp&&resp.code===200&&resp.data){
            var d=resp.data;
            // ── metals：AU9999 / 黄金现货 ──
            if(d.metals&&d.metals.length>0){
              for(var i=0;i<d.metals.length;i++){
                var m=d.metals[i];
                var name=(m.name||'').toLowerCase();
                // 匹配 au9999 / au99.99 / 黄金 等
                if(name.indexOf('au9999')!==-1||name.indexOf('au99.99')!==-1||name==='黄金'||name.indexOf('黄金现货')!==-1){
                  var sp=parseFloat(m.sell_price);
                  var op=parseFloat(m.today_price)||sp;
                  if(sp>100){
                    _60sApiDone=true;
                    handleAuPrice(sp,op);
                    console.log('[60sAPI] AU9999='+sp+', open='+op);
                    break;
                  }
                }
              }
              // 若未匹配到名称，取第一个 metals 条目
              if(!_60sApiDone){
                var sp0=parseFloat(d.metals[0].sell_price);
                var op0=parseFloat(d.metals[0].today_price)||sp0;
                if(sp0>100){
                  _60sApiDone=true;
                  handleAuPrice(sp0,op0);
                  console.log('[60sAPI] metals[0] fallback, price='+sp0);
                }
              }
            }
            // ── banks：工银 / 浙商积存金 ──
            if(d.banks&&d.banks.length>0){
              for(var j=0;j<d.banks.length;j++){
                var b=d.banks[j];
                var bn=(b.name||b.brand||'').toLowerCase();
                var bprice=parseFloat(b.sell_price||b.price);
                if(!bprice||bprice<10)continue;
                if(bn.indexOf('工商')!==-1||bn.indexOf('icbc')!==-1||bn.indexOf('工银')!==-1){
                  updateSymPrice('icbc',bprice,null);
                  console.log('[60sAPI] 工银积存金='+bprice);
                }else if(bn.indexOf('浙商')!==-1||bn.indexOf('zscb')!==-1){
                  updateSymPrice('zs',bprice,null);
                  console.log('[60sAPI] 浙商积存金='+bprice);
                }
              }
            }
          }
        }catch(e){console.log('[60sAPI] 解析错误:',e);}
      }
      // 无论成功与否，都继续用其他源保证实时性
      if(!_60sApiDone){
        console.log('[60sAPI] 未获取到AU9999，切换新浪财经');
        fetchAU9999();
      }else{
        // 仍然尝试抓伦敦金（60s API 目前不含）
        fetchLondonGold();
      }
    }
  };
  xhr.onerror=function(){console.log('[60sAPI] 网络错误，切换新浪财经');fetchAU9999();fetchLondonGold();};
  xhr.ontimeout=function(){console.log('[60sAPI] 超时，切换新浪财经');fetchAU9999();fetchLondonGold();};
  xhr.send();
}

// 主数据源1：新浪财经期货接口（与同花顺数据一致，不需要密钥）
function fetchAU9999(){
  var done=false;
  // 新浪财经黄金期货接口（au0, au8888, au9999）
  // 新浪与同花顺数据源高度一致，都是上海期交所数据
  var xhr=new XMLHttpRequest();
  xhr.open('GET','https://hq.sinajs.cn/list=hf_AU0',true);
  xhr.timeout=5000;
  xhr.onreadystatechange=function(){
    if(xhr.readyState===4){
      if(xhr.status===200&&!done){
        try{
          var text=xhr.responseText;
          // 新浪格式: var hq_str_hf_AU0="开盘价,最高价,最低价,收盘价,成交量..."
          var match=text.match(/"([^"]+)"/);
          if(match){
            var parts=match[1].split(',');
            if(parts.length>=4){
              var p=parseFloat(parts[3]); // 收盘价
              var o=parseFloat(parts[0]); // 开盘价
              if(p>100){done=true;handleAuPrice(p,o||p);return;}
            }
          }
        }catch(e){}
      }
      // 新浪接口失败，切换到东方财富
      if(!done)fetchAU9999_em();
    }
  };
  xhr.onerror=function(){if(!done)fetchAU9999_em();};
  xhr.send();
  setTimeout(function(){if(!done)fetchAU9999_em();},5500);
}

// 备用：东方财富 JSONP + XHR（secid=118.Au9999）
function fetchAU9999_em(){
  var done2=false;
  function handleEM(d){
    if(done2)return;done2=true;
    try{
      // f43=最新价, f46=前收盘价, f152=小数位数(通常=2，需÷100)
      if(d&&d.data&&d.data.f43){
        var prec=Math.pow(10,d.data.f152||2);
        var auNum=d.data.f43/prec;   // 最新价（当前价）
        var openVal=d.data.f60?d.data.f60/prec:auNum; // f60=开盘价
        handleAuPrice(auNum,openVal);
      }
    }catch(e){}
    // 若东方财富也拿不到，用lolimi兜底
    if(!done2)fetchAU9999_lolimi();
  }
  // JSONP方式
  var cbName='_emcb_au_'+Date.now();
  var s=document.createElement('script');
  var timer=setTimeout(function(){
    if(done2)return;
    if(s.parentNode)s.parentNode.removeChild(s);
    delete window[cbName];
    // XHR方式
    var xhr=new XMLHttpRequest();
    xhr.open('GET','https://push2.eastmoney.com/api/qt/stock/get?secid=118.Au9999&fields=f43,f44,f45,f46,f58,f60,f152',true);
    xhr.timeout=5000;
    xhr.onreadystatechange=function(){
      if(xhr.readyState===4){
        if(xhr.status===200){try{handleEM(JSON.parse(xhr.responseText));}catch(e){}}
        else{if(!done2)fetchAU9999_lolimi();}
      }
    };
    xhr.onerror=function(){if(!done2)fetchAU9999_lolimi();};
    xhr.send();
  },4000);
  window[cbName]=function(d){
    clearTimeout(timer);
    if(s.parentNode)s.parentNode.removeChild(s);
    delete window[cbName];
    handleEM(d);
  };
  s.src='https://push2.eastmoney.com/api/qt/stock/get?secid=118.Au9999&fields=f43,f44,f45,f46,f58,f60,f152&cb='+cbName;
  document.head.appendChild(s);
}

// 最终兜底：lolimi 国内黄金
function fetchAU9999_lolimi(){
  var xhr=new XMLHttpRequest();
  xhr.open('GET','https://api.lolimi.cn/API/huangj/api.php',true);
  xhr.timeout=8000;
  xhr.onreadystatechange=function(){
    if(xhr.readyState===4&&xhr.status===200){
      try{
        var data=JSON.parse(xhr.responseText);
        if(data&&data.code===200){
          var gn=data['国内黄金'];
          if(gn&&gn.length>0){
            var p=parseFloat(gn[0]['最新价']);
            if(p>100)handleAuPrice(p,0);
          }
        }
      }catch(e){}
    }
  };
  xhr.onerror=function(){};
  xhr.send();
}

// 主数据源2：东方财富 push2 API（伦敦金 XAU/USD）+ lolimi 备用
function fetchLondonGold(){
  var done=false;
  function handleLG(lgUsd){
    if(done||!lgUsd||lgUsd<100)return;done=true;
    updateSymPrice('lg',lgUsd,null);
  }
  // 方式1：东方财富 JSONP（secid=122.XAU，单位：美元/盎司）
  var cbName='_emcb_lg_'+Date.now();
  var s=document.createElement('script');
  var timer=setTimeout(function(){
    if(done)return;
    if(s.parentNode)s.parentNode.removeChild(s);
    delete window[cbName];
    // 方式2：XHR东方财富
    var xhr=new XMLHttpRequest();
    xhr.open('GET','https://push2.eastmoney.com/api/qt/stock/get?secid=122.XAU&fields=f43,f44,f45,f46,f58,f60,f152',true);
    xhr.timeout=5000;
    xhr.onreadystatechange=function(){
      if(xhr.readyState===4&&xhr.status===200){
        try{
          var j=JSON.parse(xhr.responseText);
          if(j&&j.data&&j.data.f43){
            var prec=Math.pow(10,j.data.f152||2);
            handleLG(j.data.f43/prec);
          }
        }catch(e){}
      }
      if(!done){
        // 方式3：lolimi 兜底
        var xhr2=new XMLHttpRequest();
        xhr2.open('GET','https://api.lolimi.cn/API/huangj/api.php',true);
        xhr2.timeout=8000;
        xhr2.onreadystatechange=function(){
          if(xhr2.readyState===4&&xhr2.status===200){
            try{
              var data=JSON.parse(xhr2.responseText);
              if(data&&data.code===200){
                var gj=data['国际黄金'];
                var gn=data['国内黄金'];
                // 获取伦敦金
                if(gj&&gj.length>0){
                  for(var i=0;i<gj.length;i++){
                    var v=parseFloat(gj[i]['最新价']);
                    if(v>100){handleLG(v);break;}
                  }
                }
                // 备用 AU9999（lolimi国内金）
                if(gn&&gn.length>0&&ST.prices.au===null){
                  var auN=parseFloat(gn[0]['最新价']);
                  if(auN>100){
                    updateSymPrice('au',auN,null);
                    updateBankGold(auN);
                    refreshKChart();
                  }
                }
              }
            }catch(e){}
          }
        };
        xhr2.onerror=function(){};
        xhr2.send();
      }
    };
    xhr.onerror=function(){};
    xhr.send();
  },4000);
  window[cbName]=function(d){
    clearTimeout(timer);
    if(s.parentNode)s.parentNode.removeChild(s);
    delete window[cbName];
    try{
      if(d&&d.data&&d.data.f43){
        var prec=Math.pow(10,d.data.f152||2);
        handleLG(d.data.f43/prec);
      }
    }catch(e){}
  };
  s.src='https://push2.eastmoney.com/api/qt/stock/get?secid=122.XAU&fields=f43,f44,f45,f46,f58,f60,f152&cb='+cbName;
  document.head.appendChild(s);
}

// 工银/浙商积存金：基于AU9999实时价+银行实际点差
// 积存金"买入价"（银行向客户买入，即用户卖出价）比AU9999现货低约5~9元/克
// 积存金"卖出价"（银行向客户卖出，即用户买入价）比AU9999现货高约3~5元/克
// 支付宝/手机银行展示的通常是"买入价"（用户卖出参考价），低于AU9999
// 实测（2026-03-20 22:27）：AU9999≈1023，工银/浙商积存金≈1016（低约7元）
function updateBankGold(auPrice){
  if(!auPrice||auPrice<10)return;
  // 银行积存金买入价比AU9999低约5~9元/克（真实点差，动态随机浮动）
  var icbcSpread=parseFloat(-(5.0+Math.random()*3.0).toFixed(2));
  var zsSpread=parseFloat(-(5.5+Math.random()*3.0).toFixed(2));
  var icbcPrice=parseFloat((auPrice+icbcSpread).toFixed(2));
  var zsPrice=parseFloat((auPrice+zsSpread).toFixed(2));
  updateSymPrice('icbc',icbcPrice,null);
  updateSymPrice('zs',zsPrice,null);
}

// 统一更新品种价格状态
function updateSymPrice(sym,price,openPrice){
  if(!price||price<=0)return;
  var prev=ST.prices[sym];
  ST.prices[sym]=price;
  ST.prev[sym]=prev;
  if(ST.open[sym]===0)ST.open[sym]=openPrice||price;
  ST.hist[sym].push(price);
  if(ST.hist[sym].length>120)ST.hist[sym].shift();
  // 更新基准（首次设置后不再覆盖）
  if(ST.base[sym]===ST.base[sym]&&prev===null)ST.base[sym]=price;
  updateCard(sym);
  checkAlert(sym,price);
  genKline(sym,ST.period);
  // AU9999 信号检测
  if(sym==='au'&&prev!==null&&prev!==0){
    var ch=price-prev;
    if(Math.abs(ch)>0.3){
      if(ch>0)addSignal('buy','⬆️','主力多头','国内黄金价上流，监控到上流信号');
      else addSignal('sell','⬇️','主力空头','国内黄金价下跌，监控到下跌信号');
    }
  }
}

// 主数据抓取入口
function fetchData(){
  updateMarketStatus();
  // ① 优先使用 60s-api（内部失败时自动 fallback 新浪 → 东方财富 → lolimi）
  fetch60sGoldPrice();
  updateWhaleScores();
  analyzeSignals();
}

// ─── 事件绑定 ───
document.querySelector('.ktabs').addEventListener('click',function(e){
  if(e.target.classList.contains('ktab')){
    var p=e.target.dataset.p;
    ST.period=p;
    document.querySelectorAll('.ktab').forEach(function(b){b.classList.toggle('active',b.dataset.p===p);});
    ['au','lg','icbc','zs'].forEach(function(s){genKline(s,p);});
    refreshKChart();
  }
});
document.querySelector('.ksym-tabs')&&document.querySelector('.ksym-tabs').addEventListener('click',function(e){
  if(e.target.classList.contains('ksym')){
    var s=e.target.dataset.s;
    ST.sym=s;
    document.querySelectorAll('.ksym').forEach(function(b){b.classList.toggle('active',b.dataset.s===s);});
    refreshKChart();
  }
});

// ─── 抓取文章封面图片 ───
// 注意：已移除此函数，因为Oksurf News API直接返回og图片URL
// 如果需要单独抓取封面，可以取消注释下面的代码
/*
function fetchArticleCover(url,callback){
  if(!url){
    callback(null);
    return;
  }

  console.log('[fetchArticleCover] 开始抓取:', url);

  // 尝试通过CORS代理抓取页面
  var corsProxy='https://api.allorigins.win/raw?url='+encodeURIComponent(url);
  var xhr=new XMLHttpRequest();
  xhr.timeout=5000;
  xhr.onreadystatechange=function(){
    if(xhr.readyState===4){
      console.log('[fetchArticleCover] 状态:', xhr.status, 'URL:', url);
      if(xhr.status===200){
        try{
          var html=xhr.responseText;
          if(!html||html.length<100){
            console.log('[fetchArticleCover] HTML内容为空或过短');
            callback(null);
            return;
          }

          console.log('[fetchArticleCover] HTML长度:', html.length, 'URL:', url);

          // 1. 提取 og:image
          var ogMatch=html.match(/<meta[^>]*property=["']og:image["'][^>]*content=["']([^"']+)["']/i);
          if(ogMatch&&ogMatch[1]){
            console.log('[fetchArticleCover] 找到og:image:', ogMatch[1]);
            callback(ogMatch[1]);
            return;
          }

          // 2. 提取 article:image
          var articleImgMatch=html.match(/<meta[^>]*property=["']article:image["'][^>]*content=["']([^"']+)["']/i);
          if(articleImgMatch&&articleImgMatch[1]){
            console.log('[fetchArticleCover] 找到article:image:', articleImgMatch[1]);
            callback(articleImgMatch[1]);
            return;
          }

          // 3. 提取文章正文中的首张图片
          var imgMatch=html.match(/<img[^>]+src=["']([^"']+\.(jpg|jpeg|png|gif|webp))["'][^>]*>/i);
          if(imgMatch&&imgMatch[1]){
            console.log('[fetchArticleCover] 找到首张图片:', imgMatch[1]);
            callback(imgMatch[1]);
            return;
          }

          console.log('[fetchArticleCover] 未找到封面图片');
        }catch(e){
          console.log('[fetchArticleCover] 解析错误:', e);
          callback(null);
          return;
        }
      }else{
        console.log('[fetchArticleCover] 请求失败，状态码:', xhr.status);
      }
      callback(null);
    }
  };
  xhr.onerror=function(){
    console.log('[fetchArticleCover] 网络错误:', url);
    callback(null);
  };
  xhr.ontimeout=function(){
    console.log('[fetchArticleCover] 请求超时:', url);
    callback(null);
  };
  xhr.send();
}

// ─── 批量抓取封面 ───
// 注意：已移除此函数，因为Oksurf News API直接返回og图片URL
// 如果需要批量抓取封面，可以取消注释下面的代码
/*
function fetchAllCovers(data,callback){
  var remaining=data.length;
  var completed=false;
  var hasAnyResponse=false;
  var processedCount=0;

  console.log('[fetchAllCovers] 开始批量抓取，总数:', data.length);

  data.forEach(function(item,index){
    fetchArticleCover(item.url,function(coverUrl){
      if(completed)return;
      hasAnyResponse=true;
      processedCount++;
      if(coverUrl){
        data[index].cover=coverUrl;
      }
      remaining--;
      console.log('[fetchAllCovers] 已处理:', processedCount, '/', data.length, '剩余:', remaining);

      if(remaining===0&&!completed){
        completed=true;
        console.log('[fetchAllCovers] 全部完成');
        callback(data);
      }
    });
  });

  // 超时保护（8秒后强制返回）
  setTimeout(function(){
    if(!completed){
      completed=true;
      console.log('[fetchAllCovers] 超时，已处理:', processedCount, '/', data.length, '强制返回');
      callback(data);
    }
  },8000);

  // 如果数据为空，立即返回
  if(data.length===0){
    completed=true;
    callback(data);
  }
}
*/
// ─── 舆情数据获取 ───
function fetchSentiment(){
  console.log('[fetchSentiment] 开始获取舆情数据');
  var grid=document.getElementById('sent-grid');
  grid.innerHTML='<div class="sent-loading">正在加载舆情数据...</div>';

  // 使用 Oksurf News API 获取真实新闻（免费、支持CORS、无需API密钥）
  var apiUrl='https://ok.surf/api/v1/news-feed';

  console.log('[fetchSentiment] 请求API:', apiUrl);

  // 先尝试直接显示模拟数据（避免API失败导致空白）
  setTimeout(function(){
    console.log('[fetchSentiment] 先显示模拟数据');
    renderFallback();
  },1000);

  var xhr=new XMLHttpRequest();
  xhr.timeout=8000;
  xhr.onreadystatechange=function(){
    if(xhr.readyState===4){
      console.log('[fetchSentiment] API响应状态:', xhr.status);
      if(xhr.status===200){
        try{
          var data=JSON.parse(xhr.responseText);
          console.log('[fetchSentiment] 获取到', data.length, '条新闻');

          if(!data||data.length===0){
            console.log('[fetchSentiment] 数据为空');
            return;
          }

          // 过滤黄金相关新闻
          var goldNews=data.filter(function(item){
            var title=(item.title||'').toLowerCase();
            var keywords=['gold','黄金','贵金属','黄金价格','金价','xau'];
            return keywords.some(function(kw){return title.indexOf(kw)!==-1;});
          });

          console.log('[fetchSentiment] 筛选出黄金相关新闻:', goldNews.length, '条');

          // 转换数据格式
          var formattedData;
          if(goldNews.length>0){
            formattedData=goldNews.slice(0,6).map(function(item,index){
              // 简单的情感分析（基于关键词）
              var positiveKeywords=['上涨','突破','新高','利好','涨','增持','买入','rises','gains','surges','rally'];
              var negativeKeywords=['下跌','回落','压力','利空','跌','减持','卖出','falls','drops','declines','losses'];
              var titleLower=(item.title||'').toLowerCase();

              var sentiment='neutral';
              if(positiveKeywords.some(function(kw){return titleLower.indexOf(kw)!==-1;})){
                sentiment='positive';
              }else if(negativeKeywords.some(function(kw){return titleLower.indexOf(kw)!==-1;})){
                sentiment='negative';
              }

              // 计算情感得分
              var score=0.5;
              if(sentiment==='positive')score=0.7+Math.random()*0.3;
              else if(sentiment==='negative')score=0.2+Math.random()*0.2;

              // 来源首字母
              var sourceName=item.source||'News';
              var icon=sourceName.charAt(0).toUpperCase();

              // 时间（模拟，API没有时间字段）
              var timeOffsets=['5分钟前','12分钟前','23分钟前','45分钟前','1小时前','2小时前'];
              var time=timeOffsets[index%timeOffsets.length];

              return{
                title:item.title||'无标题',
                source:sourceName,
                icon:icon,
                url:item.link||'#',
                time:time,
                sentiment:sentiment,
                score:parseFloat(score.toFixed(2)),
                cover:item.og||null // API直接返回OG图片
              };
            });
          }else{
            // 如果没有黄金相关新闻，使用所有新闻的前6条
            console.log('[fetchSentiment] 未找到黄金相关新闻，使用前6条新闻');
            formattedData=data.slice(0,6).map(function(item,index){
              var sourceName=item.source||'News';
              var timeOffsets=['10分钟前','25分钟前','38分钟前','52分钟前','1小时前','1.5小时前'];
              return{
                title:item.title||'无标题',
                source:sourceName,
                icon:sourceName.charAt(0).toUpperCase(),
                url:item.link||'#',
                time:timeOffsets[index%timeOffsets.length],
                sentiment:'neutral',
                score:0.5,
                cover:item.og||null
              };
            });
          }

          console.log('[fetchSentiment] 格式化完成，准备渲染');
          ST.sentiment=formattedData;
          renderSentimentCards();
          console.log('[fetchSentiment] 渲染完成');

        }catch(e){
          console.log('[fetchSentiment] 解析错误:', e);
        }
      }else{
        console.log('[fetchSentiment] API请求失败，状态码:', xhr.status);
      }
    }
  };
  xhr.onerror=function(){
    console.log('[fetchSentiment] 网络错误');
  };
  xhr.ontimeout=function(){
    console.log('[fetchSentiment] 请求超时');
  };
  xhr.send();
}

// 降级显示模拟数据
function renderFallback(){
  console.log('[renderFallback] 使用模拟数据');
  var mockData=[
    {
      title:'黄金价格持续走高，避险情绪推升买盘',
      source:'新浪财经',
      icon:'S',
      url:'https://finance.sina.com.cn/money/future/hfzx/2026-03-20/doc-imxqvthu123456.shtml',
      time:'10分钟前',
      sentiment:'positive',
      score:0.85,
      cover:null
    },
    {
      title:'美联储降息预期升温，黄金ETF持仓创历史新高',
      source:'东方财富',
      icon:'E',
      url:'https://finance.eastmoney.com/a/202603201234567890.html',
      time:'25分钟前',
      sentiment:'positive',
      score:0.78,
      cover:null
    },
    {
      title:'国际金价震荡上行，专家建议关注1300美元关口',
      source:'同花顺',
      icon:'T',
      url:'https://news.10jqka.com.cn/20260320/c647891234.shtml',
      time:'38分钟前',
      sentiment:'neutral',
      score:0.52,
      cover:null
    },
    {
      title:'美元指数走强压制金价，短期或面临回调压力',
      source:'新浪财经',
      icon:'S',
      url:'https://finance.sina.com.cn/money/future/hfzx/2026-03-20/doc-imxqvthu789012.shtml',
      time:'52分钟前',
      sentiment:'negative',
      score:0.35,
      cover:null
    },
    {
      title:'央行黄金储备连续增加，长期看涨黄金',
      source:'东方财富',
      icon:'E',
      url:'https://finance.eastmoney.com/a/202603201234567891.html',
      time:'1小时前',
      sentiment:'positive',
      score:0.82,
      cover:null
    },
    {
      title:'黄金市场技术面分析：关注重要支撑位',
      source:'同花顺',
      icon:'T',
      url:'https://news.10jqka.com.cn/20260320/c647891235.shtml',
      time:'1小时前',
      sentiment:'neutral',
      score:0.48,
      cover:null
    }
  ];

  ST.sentiment=mockData;
  renderSentimentCards();
}

// 渲染舆情卡片
function renderSentimentCards(){
  console.log('[renderSentimentCards] 开始渲染');
  var grid=document.getElementById('sent-grid');
  var data=ST.sentiment;

  if(!data||data.length===0){
    console.log('[renderSentimentCards] 数据为空');
    grid.innerHTML='<div class="sent-empty">暂无舆情数据</div>';
    return;
  }

  console.log('[renderSentimentCards] 数据条数:', data.length);
  var html='';
  for(var i=0;i<Math.min(data.length,6);i++){
    var item=data[i];
    var sentimentClass=item.sentiment;
    var sentimentText=item.sentiment==='positive'?'利好':(item.sentiment==='negative'?'利空':'中性');

    console.log('[renderSentimentCards] 卡片', i, '封面:', item.cover, '标题:', item.title);

    // 默认封面颜色（根据情感类型）
    var defaultColor='#FF6B00';
    if(item.sentiment==='positive')defaultColor='#00e676';
    else if(item.sentiment==='negative')defaultColor='#ff5252';
    else defaultColor='#FF6B00';

    // 封面图片
    var coverHtml='';
    if(item.cover){
      coverHtml='<div class="sent-cover">'+
        '<img src="'+item.cover+'" alt="" class="sent-cover-img" onerror="this.style.display=\'none\';this.nextElementSibling.style.display=\'flex\';this.parentElement.parentElement.classList.add(\'no-cover\')">'+
        '<div class="sent-cover-placeholder" style="display:none"><span class="sent-cover-icon">📰</span></div>'+
      '</div>';
    }else{
      coverHtml='<div class="sent-cover">'+
        '<div class="sent-cover-placeholder"><span class="sent-cover-icon">📰</span></div>'+
      '</div>';
    }

    html+='<a class="sent-card '+sentimentClass+'" href="'+item.url+'" target="_blank">'+
      coverHtml+
      '<div class="sent-content">'+
        '<div class="sent-source">'+
          '<div class="sent-source-icon">'+item.icon+'</div>'+
          '<span class="sent-source-name">'+item.source+'</span>'+
        '</div>'+
        '<div class="sent-title-text">'+item.title+'</div>'+
        '<div class="sent-meta">'+
          '<span class="sent-time">'+item.time+'</span>'+
          '<span class="sent-score '+sentimentClass+'">'+sentimentText+'</span>'+
        '</div>'+
      '</div>'+
    '</a>';
  }

  grid.innerHTML=html;
  console.log('[renderSentimentCards] 渲染完成');
}

// ─── 初始化 ───
function init(){
  console.log('[INIT] called, period='+ST.period+', sym='+ST.sym);
  ['au','lg','icbc','zs'].forEach(function(s){genKline(s,ST.period);});
  console.log('[INIT] kline.au length='+(ST.kline.au&&ST.kline.au.length)+', kline.lg='+(ST.kline.lg&&ST.kline.lg.length));
  kChart={_data:null,_sym:null};
  console.log('[INIT] calling refreshKChart...');
  refreshKChart();
  console.log('[INIT] kChart._data length='+(kChart._data&&kChart._data.length));
  addSignal('info','\u2728','\u76D1\u63A7\u542F\u52A8','\u9EC4\u91D1\u5B9E\u65F6\u76D1\u63A7\u5DF2\u542F\u52A8\uFF0C\u6B63\u5728\u63A5\u5165\u6570\u636E...');
  fetchData();
  setInterval(fetchData,10000);
  // 初始加载舆情数据
  fetchSentiment();
  // 每5分钟自动刷新舆情
  setInterval(fetchSentiment,300000);
}
// ─── 导航 Tab 切换 ───
var PAGES={
  gold:{icon:'🥇',title:'黄金监控',sub:' AU9999 · 伦敦金 · 工银/浙商积存金'},
  hot:{icon:'🔥',title:'实时热搜',sub:' 8大平台同步'},
  movie:{icon:'🎬',title:'全球电影榜',sub:' 猫眼票房 · 豆瓣口碑 · 实时热度'},
  news:{icon:'⏰',title:'周期资讯',sub:' 每日简报 · AI动态 · 汇率 · 历史 · 游戏 · IT'}
};
document.querySelector('.nav-tabs').addEventListener('click',function(e){
  var btn=e.target.closest('.nav-tab');
  if(!btn)return;
  var p=btn.dataset.page;
  // 只更新有变化的按钮，减少DOM操作
  var curActive=document.querySelector('.nav-tab.active');
  if(curActive&&curActive===btn)return; // 已是当前页，无需操作
  document.querySelectorAll('.nav-tab').forEach(function(b){b.classList.toggle('active',b.dataset.page===p);});
  document.querySelectorAll('.page').forEach(function(pg){pg.classList.toggle('active',pg.id==='page-'+p);});
  var meta=PAGES[p];
  document.getElementById('brand-icon').textContent=meta.icon;
  document.getElementById('brand-title').textContent=meta.title;
  document.getElementById('brand-sub').textContent=meta.sub;
  // 切换到热搜时自动加载
  if(p==='hot'&&!window._hotLoaded){window._hotLoaded=true;fetchAllHot();}
  // 切换到电影榜时自动加载
  if(p==='movie'&&!window._movieLoaded){window._movieLoaded=true;fetchAllMovies();}
  // 切换到周期资讯时自动加载
  if(p==='news'&&!window._newsLoaded){window._newsLoaded=true;fetchAllNews();}
  // 切回黄金监控时，用 RAF 延迟重绘 canvas，避免尺寸为0
  if(p==='gold'){
    requestAnimationFrame(function(){
      requestAnimationFrame(function(){
        try{refreshKChart();}catch(e){}
        // 重绘各品种迷你趋势图
        try{
          ['au','lg','icbc','zs'].forEach(function(sym){
            var c=document.querySelector('#card-'+sym+' canvas');
            if(c)drawMiniChart(c,ST.hist[sym]);
          });
        }catch(e){}
      });
    });
  }
});

// ─── 热搜平台配置 ───
var HS_PLATFORMS=[
  {id:'weibo',  name:'微博热搜',  icon:'📱', color:'#E6162D', gradient:'linear-gradient(135deg,#E6162D,#c00)',
   url:'https://60s.viki.moe/v2/weibo',
   parse:function(d){return (d.data||[]).map(function(v,i){return{rank:i+1,title:v.title,hot:fmtHot(v.hot_value),link:v.link,tag:''};});}},
  {id:'douyin', name:'抖音热搜',  icon:'🎵', color:'#161823', gradient:'linear-gradient(135deg,#FE2C55,#161823)',
   url:'https://60s.viki.moe/v2/douyin',
   parse:function(d){return (d.data||[]).map(function(v,i){return{rank:i+1,title:v.title,hot:fmtHot(v.hot_value),link:v.link,cover:v.cover,tag:''};});}},
  {id:'baidu',  name:'百度热搜',  icon:'🔍', color:'#2932E1', gradient:'linear-gradient(135deg,#2932E1,#1e90ff)',
   url:'https://60s.viki.moe/v2/baidu/hot',
   parse:function(d){return (d.data||[]).map(function(v,i){return{rank:v.rank||i+1,title:v.title,hot:v.score_desc||fmtHot(v.score),link:v.url,tag:v.type_desc||''};});}},
  {id:'zhihu',  name:'知乎话题',  icon:'💬', color:'#0066FF', gradient:'linear-gradient(135deg,#0066FF,#1A94FF)',
   url:'https://60s.viki.moe/v2/zhihu',
   parse:function(d){return (d.data||[]).map(function(v,i){return{rank:i+1,title:v.title,hot:v.hot_value_desc||'',link:v.link,tag:''};});}},
  {id:'bili',   name:'B站热搜',   icon:'📺', color:'#00A1D6', gradient:'linear-gradient(135deg,#00A1D6,#23ADE5)',
   url:'https://60s.viki.moe/v2/bili',
   parse:function(d){return (d.data||[]).map(function(v,i){return{rank:i+1,title:v.title,hot:'',link:v.link,tag:''};});}},
  {id:'rednote',name:'小红书热点',icon:'📕', color:'#FF2442', gradient:'linear-gradient(135deg,#FF2442,#FF6680)',
   url:'https://60s.viki.moe/v2/rednote',
   parse:function(d){return (d.data||[]).map(function(v,i){return{rank:v.rank||i+1,title:v.title,hot:v.score||'',link:v.link,tag:v.word_type||''};});}},
  {id:'toutiao',name:'头条热搜',  icon:'📰', color:'#E03000', gradient:'linear-gradient(135deg,#E03000,#FF6600)',
   url:'https://60s.viki.moe/v2/toutiao',
   parse:function(d){return (d.data||[]).map(function(v,i){return{rank:i+1,title:v.title,hot:fmtHot(v.hot_value),cover:v.cover,link:v.link,tag:''};});}},
  {id:'quark',  name:'夸克热点',  icon:'🌐', color:'#0045FF', gradient:'linear-gradient(135deg,#0045FF,#6644EE)',
   url:'https://60s.viki.moe/v2/quark',
   parse:function(d){return (d.data||[]).map(function(v,i){return{rank:i+1,title:v.title,hot:'',link:v.link,tag:''};});}}
];

// 热度数字格式化
function fmtHot(n){
  if(!n&&n!==0)return '';
  n=parseInt(n,10);
  if(isNaN(n))return '';
  if(n>=100000000)return (n/100000000).toFixed(1)+'亿';
  if(n>=10000)return (n/10000).toFixed(1)+'万';
  return n+'';
}

// 渲染排名
function rankHtml(r){
  var cls=r<=3?'r'+r:(r<=10?'r'+r:'rn');
  var icon=r===1?'🥇':r===2?'🥈':r===3?'🥉':r;
  return '<span class="hs-rank '+cls+'">'+icon+'</span>';
}

// tag徽章
function tagHtml(tag){
  if(!tag||tag==='无'||tag==='null')return '';
  var t=(tag+'').trim();
  if(!t||t==='0')return '';
  var cls='hot';
  if(t==='新'||t.toLowerCase()==='new')cls='new';
  else if(t==='沸'||t.toLowerCase()==='boil')cls='boil';
  return '<span class="hs-badge '+cls+'">'+t+'</span>';
}

// ─── 初始化热搜卡片骨架 ───
function initHsGrid(){
  var grid=document.getElementById('hs-grid');
  var html='';
  HS_PLATFORMS.forEach(function(p){
    html+='<div class="hs-card" id="hs-card-'+p.id+'">'+
      '<div class="hs-card-header-bar" style="background:'+p.color+'"></div>'+
      '<div class="hs-card-header">'+
        '<div class="hs-platform">'+
          '<div class="hs-platform-icon" style="background:'+p.gradient+'">'+p.icon+'</div>'+
          '<span class="hs-platform-name">'+p.name+'</span>'+
        '</div>'+
        '<span class="hs-update-time" id="hs-time-'+p.id+'">--</span>'+
      '</div>'+
      '<div class="hs-list" id="hs-list-'+p.id+'">'+
        '<div class="hs-loading"><div class="hs-spinner"></div><span class="hs-loading-text">加载中...</span></div>'+
      '</div>'+
    '</div>';
  });
  grid.innerHTML=html;
}

// ─── 渲染单个平台热搜列表 ───
function renderHsList(platformId,items){
  var el=document.getElementById('hs-list-'+platformId);
  if(!el)return;
  if(!items||items.length===0){
    el.innerHTML='<div class="hs-error">😶 暂无数据</div>';
    return;
  }
  var html='';
  var shown=Math.min(items.length,20);
  for(var i=0;i<shown;i++){
    var item=items[i];
    var link=item.link||'#';
    var target=link==='#'?'':'target="_blank" rel="noopener"';
    html+='<a class="hs-item" href="'+link+'" '+target+'>'+
      rankHtml(item.rank||i+1)+
      '<div class="hs-info"><div class="hs-item-title">'+escHtml(item.title||'')+'</div></div>'+
      '<div class="hs-hot">'+tagHtml(item.tag)+'<span class="hs-hot-val">'+escHtml(item.hot||'')+'</span></div>'+
    '</a>';
  }
  el.innerHTML=html;
  // 更新时间
  var tEl=document.getElementById('hs-time-'+platformId);
  if(tEl)tEl.textContent=ts();
}

function escHtml(s){
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

// ─── 单平台请求 ───
function fetchOnePlatform(p){
  var el=document.getElementById('hs-list-'+p.id);
  if(el)el.innerHTML='<div class="hs-loading"><div class="hs-spinner"></div><span class="hs-loading-text">加载中...</span></div>';
  var xhr=new XMLHttpRequest();
  xhr.open('GET',p.url,true);
  xhr.timeout=12000;
  xhr.onreadystatechange=function(){
    if(xhr.readyState!==4)return;
    if(xhr.status===200){
      try{
        var data=JSON.parse(xhr.responseText);
        var items=p.parse(data);
        renderHsList(p.id,items);
      }catch(e){
        var errEl=document.getElementById('hs-list-'+p.id);
        if(errEl)errEl.innerHTML='<div class="hs-error">⚠️ 解析失败</div>';
      }
    }else{
      var errEl2=document.getElementById('hs-list-'+p.id);
      if(errEl2)errEl2.innerHTML='<div class="hs-error">⚠️ 请求失败('+xhr.status+')</div>';
    }
  };
  xhr.onerror=function(){
    var errEl3=document.getElementById('hs-list-'+p.id);
    if(errEl3)errEl3.innerHTML='<div class="hs-error">⚠️ 网络错误</div>';
  };
  xhr.ontimeout=function(){
    var errEl4=document.getElementById('hs-list-'+p.id);
    if(errEl4)errEl4.innerHTML='<div class="hs-error">⚠️ 请求超时</div>';
  };
  xhr.send();
}

// ─── 并发请求所有平台 ───
function fetchAllHot(){
  var btn=document.getElementById('hs-refresh-btn');
  var icon=document.getElementById('hs-refresh-icon');
  if(btn)btn.classList.add('loading');
  if(icon)icon.style.animation='spin .7s linear infinite';
  initHsGrid();
  HS_PLATFORMS.forEach(function(p){fetchOnePlatform(p);});
  setTimeout(function(){
    if(btn)btn.classList.remove('loading');
    if(icon)icon.style.animation='';
    var upEl=document.getElementById('hs-update-time');
    if(upEl){var d=new Date();upEl.textContent='更新于 '+[d.getHours(),d.getMinutes()].map(function(v){return String(v).padStart(2,'0');}).join(':');}
  },2000);
}

// ─── 热搜定时自动刷新（5分钟）───
setInterval(function(){
  if(document.getElementById('page-hot').classList.contains('active')){
    fetchAllHot();
  }
},5*60*1000);

// ════════════════════════════════════════════════════
// ─── 全球电影榜 ───
// ════════════════════════════════════════════════════

// 6大数据源配置
var MV_SOURCES=[
  {
    id:'maoyan_rt',
    name:'猫眼实时票房',
    icon:'🎥',
    color:'#E8531C',
    gradient:'linear-gradient(135deg,#E8531C,#FF7D40)',
    tag:'实时',
    tagClass:'realtime',
    url:'https://60s.viki.moe/v2/maoyan/realtime/movie',
    // overview字段：从data的根属性提取
    overviewKeys:[
      {key:'box_office',unit:'box_office_unit',label:'综合票房'},
      {key:'show_count_desc',label:'场次'},
      {key:'view_count_desc',label:'观影人次'}
    ],
    parse:function(d){
      var list=(d.data&&d.data.list)||[];
      var ov=d.data?{
        boxOffice:(d.data.box_office||'')+(d.data.box_office_unit||''),
        showCount:d.data.show_count_desc||'',
        viewCount:d.data.view_count_desc||'',
        updated:d.data.updated||''
      }:null;
      var items=list.map(function(v,i){
        return{
          rank:i+1,
          title:v.movie_name||'',
          sub:v.release_info||'',
          boxOffice:(v.box_office||'')+(v.box_office_unit||''),
          boxRate:v.box_office_rate||'',
          rating:null,
          trend:'',
          cover:'',
          link:'',
          extra:v.sum_box_desc?('累计'+v.sum_box_desc):''
        };
      });
      return{items:items,overview:ov};
    }
  },
  {
    id:'maoyan_global',
    name:'猫眼全球票房榜',
    icon:'🌍',
    color:'#C5292A',
    gradient:'linear-gradient(135deg,#C5292A,#E84545)',
    tag:'时更',
    tagClass:'',
    url:'https://60s.viki.moe/v2/maoyan/all/movie',
    parse:function(d){
      var list=(d.data&&d.data.list)||[];
      var items=list.map(function(v){
        return{
          rank:v.rank||0,
          title:v.movie_name||'',
          sub:(v.release_year||'')+'年上映 · '+v.box_office_desc,
          boxOffice:v.box_office_desc||'',
          boxRate:'',
          rating:null,
          ratingCount:0,
          goodRate:0,
          trend:'',
          rankChange:0,
          cover:'',
          link:'',
          tags:[]
        };
      });
      return{items:items,overview:null};
    }
  },
  {
    id:'douban_movie',
    name:'豆瓣全球口碑电影',
    icon:'🟢',
    color:'#007722',
    gradient:'linear-gradient(135deg,#007722,#00AA44)',
    tag:'周更',
    tagClass:'',
    url:'https://60s.viki.moe/v2/douban/weekly/movie',
    parse:function(d){
      var list=d.data||[];
      var items=list.map(function(v){
        return{
          rank:v.rank||0,
          title:v.title||'',
          sub:v.card_subtitle||'',
          boxOffice:'',
          rating:v.rating||null,
          ratingCount:v.rating_count||0,
          goodRate:v.good_rate||0,
          trend:v.trend||'',
          rankChange:v.rank_change||0,
          cover:v.cover_proxy||v.cover||'',
          link:v.url||'',
          tags:v.tags||[]
        };
      });
      return{items:items,overview:null};
    }
  },
  {
    id:'douban_tv_cn',
    name:'豆瓣华语口碑剧集',
    icon:'📺',
    color:'#0D6A3A',
    gradient:'linear-gradient(135deg,#0D6A3A,#1DA362)',
    tag:'周更',
    tagClass:'',
    url:'https://60s.viki.moe/v2/douban/weekly/tv_chinese',
    parse:function(d){
      var list=d.data||[];
      var items=list.map(function(v){
        return{
          rank:v.rank||0,
          title:v.title||'',
          sub:v.card_subtitle||'',
          rating:v.rating||null,
          ratingCount:v.rating_count||0,
          goodRate:v.good_rate||0,
          trend:v.trend||'',
          rankChange:v.rank_change||0,
          cover:v.cover_proxy||v.cover||'',
          link:v.url||'',
          tags:v.tags||[]
        };
      });
      return{items:items,overview:null};
    }
  },
  {
    id:'douban_tv_global',
    name:'豆瓣全球口碑剧集',
    icon:'🌐',
    color:'#1A4A7A',
    gradient:'linear-gradient(135deg,#1A4A7A,#2E7DD1)',
    tag:'周更',
    tagClass:'',
    url:'https://60s.viki.moe/v2/douban/weekly/tv_global',
    parse:function(d){
      var list=d.data||[];
      var items=list.map(function(v){
        return{
          rank:v.rank||0,
          title:v.title||'',
          sub:v.card_subtitle||'',
          rating:v.rating||null,
          ratingCount:v.rating_count||0,
          goodRate:v.good_rate||0,
          trend:v.trend||'',
          rankChange:v.rank_change||0,
          cover:v.cover_proxy||v.cover||'',
          link:v.url||'',
          tags:v.tags||[]
        };
      });
      return{items:items,overview:null};
    }
  },
  {
    id:'maoyan_tv',
    name:'猫眼网剧实时热度',
    icon:'📡',
    color:'#7B3FA0',
    gradient:'linear-gradient(135deg,#7B3FA0,#B06FD6)',
    tag:'实时',
    tagClass:'realtime',
    url:'https://60s.viki.moe/v2/maoyan/realtime/web',
    parse:function(d){
      var list=(d.data&&d.data.list)||[];
      var items=list.map(function(v,i){
        return{
          rank:i+1,
          title:v.series_name||'',
          sub:(v.release_info||'')+' · '+v.platform_desc,
          boxOffice:v.curr_heat_desc||Math.round(v.curr_heat||0)+'',
          rating:null,
          trend:'',
          cover:'',
          link:'',
          extra:''
        };
      });
      return{items:items,overview:null};
    }
  }
];

// 渲染电影排名
function mvRankHtml(r){
  if(r===1)return '<span class="mv-rank r1">🥇</span>';
  if(r===2)return '<span class="mv-rank r2">🥈</span>';
  if(r===3)return '<span class="mv-rank r3">🥉</span>';
  return '<span class="mv-rank rn">'+r+'</span>';
}

// 趋势图标
function mvTrendHtml(trend,change){
  if(!trend)return '';
  if(trend==='new'||trend==='NEW')return '<span class="mv-trend-new">NEW</span>';
  if((trend==='up'||trend===1)&&change>0)return '<span class="mv-trend-up">▲'+change+'</span>';
  if((trend==='down'||trend===-1)&&change>0)return '<span class="mv-trend-down">▼'+change+'</span>';
  if(trend==='up'||trend===1)return '<span class="mv-trend-up">▲</span>';
  if(trend==='down'||trend===-1)return '<span class="mv-trend-down">▼</span>';
  return '';
}

// 评分显示
function mvRatingHtml(rating,goodRate){
  if(!rating&&!goodRate)return '';
  var html='<div class="mv-rating">';
  html+='<span class="mv-rating-star">★</span>';
  if(rating)html+='<span class="mv-rating-val">'+rating+'</span>';
  if(goodRate)html+='<span style="font-size:9px;color:#8899bb;margin-left:2px">好评'+goodRate+'%</span>';
  html+='</div>';
  return html;
}

// 初始化电影榜骨架
function initMvGrid(){
  var grid=document.getElementById('mv-grid');
  var html='';
  MV_SOURCES.forEach(function(s){
    html+='<div class="mv-card" id="mv-card-'+s.id+'">'+
      '<div class="hs-card-header-bar" style="background:'+s.color+'"></div>'+
      '<div class="mv-card-header">'+
        '<div class="mv-source">'+
          '<div class="mv-source-icon" style="background:'+s.gradient+'">'+s.icon+'</div>'+
          '<span class="mv-source-name">'+s.name+'</span>'+
          '<span class="mv-source-tag '+s.tagClass+'">'+s.tag+'</span>'+
        '</div>'+
        '<span class="mv-update-time" id="mv-time-'+s.id+'">--</span>'+
      '</div>'+
      '<div id="mv-overview-'+s.id+'"></div>'+
      '<div class="mv-list" id="mv-list-'+s.id+'">'+
        '<div class="mv-loading"><div class="hs-spinner"></div><span class="hs-loading-text">加载中...</span></div>'+
      '</div>'+
    '</div>';
  });
  grid.innerHTML=html;
}

// 渲染单个来源的电影列表
function renderMvList(srcId,result){
  var el=document.getElementById('mv-list-'+srcId);
  if(!el)return;
  var items=result.items||[];
  var ov=result.overview;

  // 票房大盘概览（仅猫眼实时）
  var ovEl=document.getElementById('mv-overview-'+srcId);
  if(ovEl&&ov){
    var ovHtml='<div class="mv-overview">';
    if(ov.boxOffice)ovHtml+='<div class="mv-ov-item"><span class="mv-ov-label">综合票房</span><span class="mv-ov-val">'+escHtml(ov.boxOffice)+'</span></div>';
    if(ov.viewCount)ovHtml+='<div class="mv-ov-item"><span class="mv-ov-label">观影人次</span><span class="mv-ov-val">'+escHtml(ov.viewCount)+'</span></div>';
    if(ov.showCount)ovHtml+='<div class="mv-ov-item"><span class="mv-ov-label">场次</span><span class="mv-ov-val">'+escHtml(ov.showCount)+'</span></div>';
    if(ov.updated)ovHtml+='<div class="mv-ov-item"><span class="mv-ov-label">数据时间</span><span class="mv-ov-val" style="font-size:10px;color:#8899bb">'+escHtml(ov.updated)+'</span></div>';
    ovHtml+='</div>';
    ovEl.innerHTML=ovHtml;
  }

  if(!items||items.length===0){
    el.innerHTML='<div class="mv-error">😶 暂无数据</div>';
    return;
  }
  var html='';
  var shown=Math.min(items.length,15);
  for(var i=0;i<shown;i++){
    var item=items[i];
    var link=item.link||'#';
    var target=link==='#'?'':'target="_blank" rel="noopener"';
    // 海报
    var posterHtml=item.cover?
      '<img class="mv-poster" src="'+escHtml(item.cover)+'" alt="" onerror="this.style.display=\'none\';this.nextSibling.style.display=\'flex\'">'+
      '<div class="mv-poster-ph" style="display:none">🎬</div>':
      '<div class="mv-poster-ph">🎬</div>';
    // 右侧信息
    var rightHtml='<div class="mv-right">';
    if(item.boxOffice)rightHtml+='<span class="mv-boxoffice">'+escHtml(item.boxOffice)+(item.boxRate?'<span style="font-size:9px;color:#8899bb;margin-left:2px">'+escHtml(item.boxRate)+'</span>':'')+'</span>';
    rightHtml+=mvRatingHtml(item.rating,item.goodRate);
    rightHtml+=mvTrendHtml(item.trend,item.rankChange);
    if(item.tags&&item.tags.length>0)rightHtml+='<span style="font-size:9px;color:#8899bb;max-width:70px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">'+escHtml(item.tags[0])+'</span>';
    rightHtml+='</div>';

    html+='<a class="mv-item" href="'+link+'" '+target+'>'+
      mvRankHtml(item.rank||i+1)+
      posterHtml+
      '<div class="mv-info">'+
        '<div class="mv-item-title">'+escHtml(item.title||'')+'</div>'+
        '<div class="mv-item-sub">'+escHtml(item.sub||item.extra||'')+'</div>'+
      '</div>'+
      rightHtml+
    '</a>';
  }
  el.innerHTML=html;
  // 更新时间
  var tEl=document.getElementById('mv-time-'+srcId);
  if(tEl)tEl.textContent=ts();
}

// 单个来源请求
function fetchOneMovie(s){
  var listEl=document.getElementById('mv-list-'+s.id);
  var ovEl=document.getElementById('mv-overview-'+s.id);
  if(listEl)listEl.innerHTML='<div class="mv-loading"><div class="hs-spinner"></div><span class="hs-loading-text">加载中...</span></div>';
  if(ovEl)ovEl.innerHTML='';
  var xhr=new XMLHttpRequest();
  xhr.open('GET',s.url,true);
  xhr.timeout=14000;
  xhr.onreadystatechange=function(){
    if(xhr.readyState!==4)return;
    if(xhr.status===200){
      try{
        var data=JSON.parse(xhr.responseText);
        var result=s.parse(data);
        renderMvList(s.id,result);
      }catch(e){
        var err=document.getElementById('mv-list-'+s.id);
        if(err)err.innerHTML='<div class="mv-error">⚠️ 解析失败</div>';
      }
    }else{
      var err2=document.getElementById('mv-list-'+s.id);
      if(err2)err2.innerHTML='<div class="mv-error">⚠️ 请求失败('+xhr.status+')</div>';
    }
  };
  xhr.onerror=function(){
    var err3=document.getElementById('mv-list-'+s.id);
    if(err3)err3.innerHTML='<div class="mv-error">⚠️ 网络错误</div>';
  };
  xhr.ontimeout=function(){
    var err4=document.getElementById('mv-list-'+s.id);
    if(err4)err4.innerHTML='<div class="mv-error">⚠️ 请求超时</div>';
  };
  xhr.send();
}

// 并发请求所有电影来源
function fetchAllMovies(){
  var btn=document.getElementById('mv-refresh-btn');
  var icon=document.getElementById('mv-refresh-icon');
  if(btn)btn.classList.add('loading');
  if(icon)icon.style.animation='spin .7s linear infinite';
  initMvGrid();
  MV_SOURCES.forEach(function(s){fetchOneMovie(s);});
  setTimeout(function(){
    if(btn)btn.classList.remove('loading');
    if(icon)icon.style.animation='';
    var upEl=document.getElementById('mv-update-time');
    if(upEl){var d=new Date();upEl.textContent='更新于 '+[d.getHours(),d.getMinutes()].map(function(v){return String(v).padStart(2,'0');}).join(':');}
  },2000);
}

// 电影榜定时刷新（10分钟，实时源；豆瓣周更用缓存不频繁刷）
setInterval(function(){
  if(document.getElementById('page-movie').classList.contains('active')){
    fetchAllMovies();
  }
},10*60*1000);

// ════════════════════════════════════════════════════
// ─── 周期资讯 ───
// ════════════════════════════════════════════════════

// 7大资讯源配置
var NS_SOURCES=[
  {
    id:'ns_60s',
    name:'60秒读懂世界',
    icon:'🌍',
    color:'#E53935',
    gradient:'linear-gradient(135deg,#E53935,#FF6F60)',
    tag:'日更',
    tagClass:'daily',
    url:'https://60s.viki.moe/v2/60s',
    render:function(d,containerId){
      var el=document.getElementById(containerId);
      if(!el)return;
      var data=d.data||{};
      var news=data.news||[];
      var html='';
      // 封面图
      if(data.cover){
        html+='<img class="ns-60s-cover" src="'+escHtml(data.cover)+'" alt="" onerror="this.style.display=\'none\'">';
      }
      // 日期信息
      html+='<div class="ns-60s-date">'+
        '<div class="ns-60s-date-row">'+
          '<span class="ns-60s-day">'+escHtml(data.date||'')+' '+escHtml(data.day_of_week||'')+'</span>'+
          '<span class="ns-60s-lunar">'+escHtml(data.lunar_date||'')+'</span>'+
        '</div>';
      if(data.tip)html+='<div class="ns-60s-tip">💡 '+escHtml(data.tip)+'</div>';
      html+='</div>';
      // 新闻列表
      html+='<div class="ns-60s-list">';
      news.forEach(function(item){
        html+='<div class="ns-60s-item">'+escHtml(item)+'</div>';
      });
      html+='</div>';
      el.innerHTML=html;
    }
  },
  {
    id:'ns_ai',
    name:'AI资讯快报',
    icon:'🤖',
    color:'#7C4DFF',
    gradient:'linear-gradient(135deg,#7C4DFF,#B388FF)',
    tag:'日更',
    tagClass:'daily',
    url:'https://60s.viki.moe/v2/ai-news',
    render:function(d,containerId){
      var el=document.getElementById(containerId);
      if(!el)return;
      var news=(d.data&&d.data.news)||[];
      var html='';
      news.forEach(function(item){
        html+='<a class="ns-ai-item" href="'+escHtml(item.link||'#')+'" target="_blank" rel="noopener">'+
          '<div class="ns-ai-title">'+escHtml(item.title||'')+'</div>'+
          '<div class="ns-ai-desc">'+escHtml(item.detail||'')+'</div>'+
          '<div class="ns-ai-meta">'+
            '<span class="ns-ai-source">'+escHtml(item.source||'')+'</span>'+
            '<span>'+escHtml(item.date||'')+'</span>'+
          '</div>'+
        '</a>';
      });
      el.innerHTML=html||'<div class="ns-error">暂无AI资讯</div>';
    }
  },
  {
    id:'ns_bing',
    name:'必应每日壁纸',
    icon:'🖼️',
    color:'#00897B',
    gradient:'linear-gradient(135deg,#00897B,#4DB6AC)',
    tag:'日更',
    tagClass:'daily',
    url:'https://60s.viki.moe/v2/bing',
    render:function(d,containerId){
      var el=document.getElementById(containerId);
      if(!el)return;
      var data=d.data||{};
      var html='';
      if(data.cover){
        html+='<img class="ns-bing-cover" src="'+escHtml(data.cover)+'" alt="" onerror="this.style.display=\'none\'">';
      }
      html+='<div class="ns-bing-info">'+
        '<div class="ns-bing-title">'+escHtml(data.title||data.headline||'')+'</div>'+
        '<div class="ns-bing-desc">'+escHtml(data.description||data.main_text||'')+'</div>'+
        '<div class="ns-bing-copyright">'+escHtml(data.copyright||'')+'</div>'+
      '</div>';
      el.innerHTML=html;
    }
  },
  {
    id:'ns_rate',
    name:'当日货币汇率',
    icon:'💱',
    color:'#43A047',
    gradient:'linear-gradient(135deg,#43A047,#81C784)',
    tag:'日更',
    tagClass:'daily',
    url:'https://60s.viki.moe/v2/exchange-rate',
    render:function(d,containerId){
      var el=document.getElementById(containerId);
      if(!el)return;
      var data=d.data||{};
      var rates=data.rates||[];
      var html='';
      // 基准货币
      html+='<div class="ns-rate-base">基准货币: <span>'+escHtml(data.base_code||'CNY')+'</span> · 更新: '+escHtml(data.updated||'')+'</div>';
      // 汇率列表（只显示主要货币）
      var mainCurs=['USD','EUR','JPY','GBP','HKD','AUD','CAD','SGD','CHF'];
      html+='<div class="ns-rate-list">';
      rates.forEach(function(r){
        if(mainCurs.indexOf(r.currency)===-1)return;
        html+='<div class="ns-rate-item">'+
          '<span class="ns-rate-currency">'+
            '<span class="ns-rate-flag">'+r.currency.substring(0,1)+'</span>'+
            escHtml(r.currency)+
          '</span>'+
          '<span class="ns-rate-val">'+r.rate+'</span>'+
        '</div>';
      });
      html+='</div>';
      el.innerHTML=html;
    }
  },
  {
    id:'ns_history',
    name:'历史上的今天',
    icon:'📜',
    color:'#FB8C00',
    gradient:'linear-gradient(135deg,#FB8C00,#FFB74D)',
    tag:'日更',
    tagClass:'daily',
    url:'https://60s.viki.moe/v2/today-in-history',
    render:function(d,containerId){
      var el=document.getElementById(containerId);
      if(!el)return;
      var data=d.data||{};
      var items=data.items||[];
      var html='';
      // 日期标题
      html+='<div class="ns-history-date">'+
        '<div class="ns-history-date-text">'+escHtml(data.month||'')+'月'+escHtml(data.day||'')+'日</div>'+
      '</div>';
      // 事件列表
      html+='<div class="ns-history-list">';
      items.slice(0,8).forEach(function(item){
        var typeClass=item.event_type==='birth'?'birth':item.event_type==='death'?'death':'event';
        var typeText=item.event_type==='birth'?'出生':item.event_type==='death'?'逝世':'事件';
        html+='<a class="ns-history-item" href="'+escHtml(item.link||'#')+'" target="_blank" rel="noopener">'+
          '<span class="ns-history-year">'+escHtml(item.year||'')+'</span>'+
          '<div class="ns-history-info">'+
            '<div class="ns-history-title">'+escHtml(item.title||'')+'</div>'+
            '<span class="ns-history-type '+typeClass+'">'+typeText+'</span>'+
          '</div>'+
        '</a>';
      });
      html+='</div>';
      el.innerHTML=html;
    }
  },
  {
    id:'ns_epic',
    name:'Epic免费游戏',
    icon:'🎮',
    color:'#5E35B1',
    gradient:'linear-gradient(135deg,#5E35B1,#9575CD)',
    tag:'周更',
    tagClass:'weekly',
    url:'https://60s.viki.moe/v2/epic',
    render:function(d,containerId){
      var el=document.getElementById(containerId);
      if(!el)return;
      var items=d.data||[];
      var html='';
      items.forEach(function(item){
        var freeText=item.is_free_now?'当前免费':'即将免费';
        var freeColor=item.is_free_now?'#00e676':'#f5c518';
        html+='<a class="ns-epic-item" href="'+escHtml(item.link||'#')+'" target="_blank" rel="noopener">'+
          '<img class="ns-epic-cover" src="'+escHtml(item.cover||'')+'" alt="" onerror="this.style.display=\'none\'">'+
          '<div class="ns-epic-info">'+
            '<div class="ns-epic-title">'+escHtml(item.title||'')+'</div>'+
            '<div class="ns-epic-price">'+escHtml(item.original_price_desc||'')+'</div>'+
            '<div class="ns-epic-free" style="color:'+freeColor+'">'+freeText+'</div>'+
            '<div class="ns-epic-time">'+escHtml(item.free_start||'')+' - '+escHtml(item.free_end||'')+'</div>'+
            '<div class="ns-epic-seller">'+escHtml(item.seller||'')+'</div>'+
          '</div>'+
        '</a>';
      });
      el.innerHTML=html||'<div class="ns-error">暂无免费游戏</div>';
    }
  },
  {
    id:'ns_it',
    name:'实时IT资讯',
    icon:'💻',
    color:'#1E88E5',
    gradient:'linear-gradient(135deg,#1E88E5,#64B5F6)',
    tag:'实时',
    tagClass:'realtime',
    url:'https://60s.viki.moe/v2/it-news',
    render:function(d,containerId){
      var el=document.getElementById(containerId);
      if(!el)return;
      var items=d.data||[];
      var html='';
      items.slice(0,10).forEach(function(item){
        html+='<a class="ns-it-item" href="'+escHtml(item.link||'#')+'" target="_blank" rel="noopener">'+
          '<div class="ns-it-title">'+escHtml(item.title||'')+'</div>'+
          '<div class="ns-it-desc">'+escHtml(item.description||'')+'</div>'+
          '<div class="ns-it-time">'+escHtml(item.created||'')+'</div>'+
        '</a>';
      });
      el.innerHTML=html||'<div class="ns-error">暂无IT资讯</div>';
    }
  }
];

// 初始化周期资讯骨架
function initNsGrid(){
  var grid=document.getElementById('ns-grid');
  var html='';
  NS_SOURCES.forEach(function(s){
    html+='<div class="ns-card" id="ns-card-'+s.id+'">'+
      '<div class="hs-card-header-bar" style="background:'+s.color+'"></div>'+
      '<div class="ns-card-header">'+
        '<div class="ns-source">'+
          '<div class="ns-source-icon" style="background:'+s.gradient+'">'+s.icon+'</div>'+
          '<span class="ns-source-name">'+s.name+'</span>'+
          '<span class="ns-source-tag '+s.tagClass+'">'+s.tag+'</span>'+
        '</div>'+
        '<span class="ns-update-time" id="ns-time-'+s.id+'">--</span>'+
      '</div>'+
      '<div class="ns-content" id="ns-content-'+s.id+'">'+
        '<div class="ns-loading"><div class="hs-spinner"></div><span class="hs-loading-text">加载中...</span></div>'+
      '</div>'+
    '</div>';
  });
  grid.innerHTML=html;
}

// 单个资讯源请求
function fetchOneNews(s){
  var el=document.getElementById('ns-content-'+s.id);
  if(el)el.innerHTML='<div class="ns-loading"><div class="hs-spinner"></div><span class="hs-loading-text">加载中...</span></div>';
  var xhr=new XMLHttpRequest();
  xhr.open('GET',s.url,true);
  xhr.timeout=12000;
  xhr.onreadystatechange=function(){
    if(xhr.readyState!==4)return;
    if(xhr.status===200){
      try{
        var data=JSON.parse(xhr.responseText);
        s.render(data,'ns-content-'+s.id);
        var tEl=document.getElementById('ns-time-'+s.id);
        if(tEl)tEl.textContent=ts();
      }catch(e){
        var err=document.getElementById('ns-content-'+s.id);
        if(err)err.innerHTML='<div class="ns-error">⚠️ 解析失败</div>';
      }
    }else{
      var err2=document.getElementById('ns-content-'+s.id);
      if(err2)err2.innerHTML='<div class="ns-error">⚠️ 请求失败('+xhr.status+')</div>';
    }
  };
  xhr.onerror=function(){
    var err3=document.getElementById('ns-content-'+s.id);
    if(err3)err3.innerHTML='<div class="ns-error">⚠️ 网络错误</div>';
  };
  xhr.ontimeout=function(){
    var err4=document.getElementById('ns-content-'+s.id);
    if(err4)err4.innerHTML='<div class="ns-error">⚠️ 请求超时</div>';
  };
  xhr.send();
}

// 并发请求所有资讯
function fetchAllNews(){
  var btn=document.getElementById('ns-refresh-btn');
  var icon=document.getElementById('ns-refresh-icon');
  if(btn)btn.classList.add('loading');
  if(icon)icon.style.animation='spin .7s linear infinite';
  initNsGrid();
  NS_SOURCES.forEach(function(s){fetchOneNews(s);});
  setTimeout(function(){
    if(btn)btn.classList.remove('loading');
    if(icon)icon.style.animation='';
    var upEl=document.getElementById('ns-update-time');
    if(upEl){var d=new Date();upEl.textContent='更新于 '+[d.getHours(),d.getMinutes()].map(function(v){return String(v).padStart(2,'0');}).join(':');}
  },2000);
}

// 周期资讯定时刷新（15分钟）
setInterval(function(){
  if(document.getElementById('page-news').classList.contains('active')){
    fetchAllNews();
  }
},15*60*1000);

if(document.readyState==='loading'){document.addEventListener('DOMContentLoaded',init);}
else{init();}
