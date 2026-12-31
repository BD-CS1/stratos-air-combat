'use strict';
const StratosPWA=(()=>{
 const version='v1.0.0';
 const desktop=matchMedia('(display-mode: standalone)');
 const ios=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 const installed=()=>desktop.matches||navigator.standalone===true||accepted;
 let promptEvent=null,registration=null,accepted=false,applying=false,offlineReady=false;
 let progressTimeout;
 function watchProgress(){
  clearTimeout(progressTimeout);
  progressTimeout=setTimeout(()=>{
   if(state==='loading')report('problem','離線下載尚未完成','連線時間較長。可先遊玩，或在網路穩定時重試下載。')
  },45000)
 }
 let state='loading',status='正在準備離線檔案',detail='首次開啟會下載約 5.5 MB 的任務、地形與音效。';
 const panel=()=>`<div class="app-state">
  <img src="media/icon-192.png" width="58" height="58" alt="">
  <div role="status" aria-live="polite"><strong id="appStatus"></strong><p id="appDetail"></p></div></div>
  <h3 id="appHow"></h3><p id="appDirections"></p>
  <button class="primary app-action" data-app="install" id="doInstall" hidden>${sym('install')}安裝蒼穹戰線</button>
  <button class="primary app-action" data-app="update" id="doUpdate" hidden>套用更新並重新啟動</button>
  <button class="secondary app-action" data-app="check" id="doCheck" hidden>重新檢查</button>
  <p class="tip">飛行紀錄與操控設定存在這部裝置的瀏覽器。清除網站資料會移除紀錄與離線檔案。</p>`;
 function show(){
  const update=!!registration?.waiting;
  const name=update?'更新遊戲':installed()?'離線狀態':'安裝遊戲';
  const button=$('appInfo');
  button.querySelector('span').textContent=name;
  button.title=update?'新版本已就緒':installed()?'離線狀態':'安裝遊戲與離線狀態';
  button.setAttribute('aria-label',button.title);
  button.classList.toggle('update-ready',update);
  if(page!=='install'||!$('appStatus'))return;
  $('appStatus').dataset.state=state;$('appStatus').textContent=status;
  $('appDetail').textContent=detail;
  $('doInstall').hidden=update||installed()||!promptEvent;
  $('doUpdate').hidden=!update;
  $('doCheck').hidden=update||!['ready','problem'].includes(state);
  $('doCheck').textContent=offlineReady?'檢查離線檔案與更新':'重試下載';
  const how=$('appHow'),directions=$('appDirections');
  if(update){
   how.textContent='新版本已就緒';directions.textContent='請先結束其他分頁的飛行，再套用更新。你的設定和已結算的飛行紀錄會保留。';
  }else if(installed()){
   how.textContent='已安裝';directions.textContent='從主畫面或應用程式選單啟動。請等到上方顯示「可離線遊玩」再中斷連線。';
  }else if(promptEvent){
   how.textContent='加入應用程式';directions.textContent='點選下方按鈕，在瀏覽器提示中選擇安裝。完成後就能用遊戲圖示直接啟動。';
  }else if(ios){
   how.textContent='加入主畫面';directions.textContent='在 Safari 開啟遊戲，點選「分享」→「加入主畫面」。若出現「以網頁 App 打開」，請開啟後再點「加入」。從新圖示連網啟動一次，確認可離線遊玩。';
  }else{
   how.textContent='安裝到裝置';directions.textContent='在 Chrome 或 Edge 開啟遊戲，點選網址列的安裝圖示，或從瀏覽器選單選「安裝應用程式」或「加入主畫面」。若沒有安裝選項，也能在網頁遊玩。';
  }
 }
 function report(next,title,description){
  if(next==='loading')watchProgress();else clearTimeout(progressTimeout);
  state=next;status=title;detail=description;offlineReady=next==='ready';show()
 }
 function error(){
  report('problem','尚未備妥離線檔案','連線遊玩仍可使用。請檢查網路和儲存空間，或改用一般瀏覽視窗開啟。')
 }
 async function audit(repair=false){
  const worker=registration?.active;
  if(!worker||worker.state!=='activated')return;
  try{
   const msg=await new Promise((resolve,reject)=>{
    const channel=new MessageChannel();
    const done=result=>{clearTimeout(timer);channel.port1.close();resolve(result)};
    const timer=setTimeout(()=>done(null),repair?90000:8000);
    channel.port1.onmessage=e=>done(e.data);
    worker.postMessage({action:repair?'repair':'audit'},[channel.port2]);
   });
   if(worker!==registration?.active)return;
   if(!msg||!msg.total||msg.total!==msg.count)return error();
   report('ready','可離線遊玩','已備妥 '+msg.total+' 個檔案，包含三個任務、戰機鑑賞和音效。');
  }catch{error()}
 }
 function watch(worker){
  if(!worker)return;
  worker.addEventListener('statechange',()=>{
   if(worker.state==='activated')audit();
   if(worker.state==='installed')setTimeout(show,0);
   if(worker.state==='redundant'&&!registration?.active)error()
  })
 }
 async function register(){
  if(!('serviceWorker' in navigator)||!isSecureContext){
   report('unsupported','目前僅支援連線遊玩','請以支援離線功能的瀏覽器，透過 HTTPS 開啟遊戲。');return
  }
  try{
   watchProgress();
   registration=await navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'});
   if(state==='loading'){detail='正在連線下載任務與音效，完成前請保持連線。';show()}
   watch(registration.installing||registration.waiting);
   registration.addEventListener('updatefound',()=>watch(registration.installing));
   if(registration.active?.state==='activated')await audit();
   else{
    if(!registration.installing&&!registration.waiting&&!registration.active)error();
    navigator.serviceWorker.ready.then(()=>audit())
   }
   show()
  }catch{error()}
 }
 function refresh(){show();audit()}
 async function action(which){
  if(page!=='install'||mode!=='home')return;
  if(which==='install'&&promptEvent){
   const event=promptEvent;promptEvent=null;
   try{await event.prompt();await event.userChoice}catch{}
   show();
  }else if(which==='update'&&registration?.waiting){
   applying=true;$('doUpdate').disabled=true;
   registration.waiting.postMessage({action:'activate'});
  }else if(which==='check'){
   report('loading','正在檢查離線檔案','確認所有任務與音效都能在離線時使用。');
   if(!registration?.active){await register();return}
   if(navigator.onLine)registration.update().catch(()=>{});
   await audit(navigator.onLine)
  }
 }
 window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();promptEvent=e;show()});
 window.addEventListener('appinstalled',()=>{accepted=true;promptEvent=null;show()});
 window.addEventListener('online',()=>{if(state==='problem')register()});
 desktop.addEventListener?.('change',show);
 navigator.serviceWorker?.addEventListener('message',event=>{
  const info=event.data;
  if(info?.type==='stratos-progress'&&state==='loading'){
   watchProgress();
   detail='已下載 '+info.count+' / '+info.total+' 個檔案。完成前請保持連線。';
   show();
  }
 });
 navigator.serviceWorker?.addEventListener('controllerchange',()=>{
  if(applying&&mode==='home'&&page==='install')location.reload();
  else{applying=false;audit()}
 });
 show();register();
 return {version,panel,refresh,action};
})();
