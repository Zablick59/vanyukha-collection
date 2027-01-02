'use strict';
const $=id=>document.getElementById(id);let csrf='',editing=null,items=[],sessionChecked=0,syncing=false;
function message(text,success=false){$('message').textContent=text;$('message').classList.toggle('success',success);}
async function api(path,options={}){const headers={...options.headers};if(options.method&&options.method!=='GET'){headers['X-CSRF-Token']=csrf;if(!(options.body instanceof FormData))headers['Content-Type']='application/json';}const r=await fetch('/api/'+path,{...options,headers});const data=await r.json();if(!r.ok){if(r.status===401&&path!=='login')showLogin();throw Error(data.error||'Не удалось выполнить запрос.');}return data;}
function showLogin(){csrf='';$('owner-panel').hidden=true;$('login-panel').hidden=false;}
async function showOwner(){ $('owner-panel').hidden=false;$('login-panel').hidden=true;reset();await loadItems();await psnStatus();}
function today(){const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;}
function toggleGame(){$('game-fields').hidden=$('category').value!=='games';}
function preview(){$('poster-preview').hidden=!$('image').value;$('poster-preview').src=$('image').value||'/assets/poster-placeholder.svg';}
function ratingButtons(){document.querySelectorAll('[data-rating]').forEach(b=>b.classList.toggle('selected',Number(b.dataset.rating)===Number($('rating').value.replace(',','.'))));}
function reset(){editing=null;$('item-form').reset();$('review-editor').open=false;$('date').value=today();$('poster-results').replaceChildren();$('poster-preview').hidden=true;$('form-heading').textContent='Добавить запись';$('save').textContent='Добавить на сайт';$('cancel-edit').hidden=true;$('delete').hidden=true;toggleGame();ratingButtons();}
async function loadItems(){
  items=(await api('collection')).items;
  recent();
  renderWishlist();
}
function entryButton(item, caption, onClick){
  const button=document.createElement('button');
  button.type='button';
  button.className='recent-item';
  const title=document.createElement('span');
  title.textContent=item.title;
  const meta=document.createElement('small');
  meta.textContent=caption;
  button.append(title,meta);
  button.addEventListener('click',onClick);
  return button;
}
function recent(){
  const query=$('edit-search').value.toLocaleLowerCase('ru').trim();
  const rows=items.filter(item=>item.title.toLocaleLowerCase('ru').includes(query))
    .reverse().slice(0,query?50:12);
  const buttons=rows.map(item=>entryButton(item,item.status==='wishlist'?'В планах':item.rating||'Редактировать',()=>edit(item)));
  $('recent-items').replaceChildren(...(buttons.length?buttons:['Ничего не найдено.']));
}
function renderWishlist(){
  const rows=items.filter(item=>item.status==='wishlist').reverse();
  const buttons=rows.map(item=>entryButton(
    item,item.category==='games'?'Поиграл':'Посмотрел',()=>edit(item,true)
  ));
  $('wishlist-items').replaceChildren(...(buttons.length?buttons:['Список пока пуст.']));
}
function edit(item, markCompleted=false){
  if($('save').disabled)return;
  editing=item;
  for(const key of ['title','category','status','year','comment','review','platform','image']){
    $(key).value=item[key]||'';
  }
  $('rating').value=(item.rating||'').replace('/10','');
  $('hours').value=(item.hours||'').replace(' ч.','');
  $('date').value=item.date?item.date.split('.').reverse().join('-'):'';
  if(markCompleted){
    $('status').value='completed';
    $('date').value=today();
  }
  $('review-editor').open=!!(item.review||'').trim();
  $('form-heading').textContent=markCompleted
    ? (item.category==='games'?'Отметить, что поиграл':'Отметить просмотренным')
    : 'Редактировать запись';
  $('save').textContent='Сохранить изменения';
  $('cancel-edit').hidden=false;
  $('delete').hidden=false;
  $('poster-results').replaceChildren();
  message('');
  toggleGame();
  ratingButtons();
  preview();
  $('form-heading').scrollIntoView({behavior:'smooth',block:'start'});
}
$('login-form').addEventListener('submit',async e=>{e.preventDefault();const b=e.submitter;b.disabled=true;try{csrf=(await api('login',{method:'POST',body:JSON.stringify({password:$('password').value})})).csrf;sessionChecked=Date.now();$('password').value='';message('');await showOwner();}catch(err){message(err.message);}finally{b.disabled=false;}});
$('logout').addEventListener('click',async()=>{try{await api('logout',{method:'POST',body:'{}'});showLogin();message('Ты вышел из панели.');}catch(e){message(e.message);}});
$('category').addEventListener('change',toggleGame);$('image').addEventListener('change',preview);$('rating').addEventListener('input',ratingButtons);$('edit-search').addEventListener('input',recent);$('cancel-edit').addEventListener('click',()=>{reset();message('');});document.querySelectorAll('[data-rating]').forEach(b=>b.addEventListener('click',()=>{$('rating').value=b.dataset.rating;ratingButtons();}));
$('item-form').addEventListener('submit',async e=>{e.preventDefault();const b=$('save');b.disabled=true;try{const payload={};['title','category','status','year','rating','comment','review','platform','hours','image'].forEach(k=>payload[k]=$(k).value);payload.date=$('date').value?$('date').value.split('-').reverse().join('.'):'';if(editing)payload.version=editing.version;await api(editing?'items/'+editing.id:'items',{method:editing?'PUT':'POST',body:JSON.stringify(payload)});reset();message('Сохранено. Запись уже доступна на публичном сайте.',true);await loadItems();}catch(err){message(err.message);}finally{b.disabled=false;}});
$('delete').addEventListener('click',async()=>{if(!editing||!confirm(`Удалить «${editing.title}» из коллекции?`))return;try{await api('items/'+editing.id,{method:'DELETE',body:JSON.stringify({version:editing.version})});reset();await loadItems();message('Запись удалена.',true);}catch(e){message(e.message);}});
$('find-poster').addEventListener('click',async()=>{const b=$('find-poster');if($('title').value.trim().length<2){message('Сначала введи название.');return;}b.disabled=true;b.textContent='Ищу постеры…';try{const data=await api('posters?q='+encodeURIComponent($('title').value));const fragment=document.createDocumentFragment();data.results.forEach(result=>{const wrapper=document.createElement('div');const button=document.createElement('button');button.className='poster-choice';button.type='button';const image=document.createElement('img');image.src=result.image;image.alt=result.title;image.referrerPolicy='no-referrer';const caption=document.createElement('span');caption.textContent=result.title+(result.year?' · '+result.year:'');button.append(image,caption);button.addEventListener('click',()=>{$('image').value=result.image;if(result.year&&!$('year').value)$('year').value=result.year;preview();message('Постер выбран. Сохрани запись, чтобы опубликовать её.',true);});const source=document.createElement('a');source.href=result.url;source.target='_blank';source.rel='noopener noreferrer';source.className='muted';source.textContent=result.source;wrapper.append(button,source);fragment.append(wrapper);});$('poster-results').replaceChildren(fragment);message(data.results.length?'Выбери подходящий постер.':'Постеры не найдены. Попробуй другое название или загрузи свой.',data.results.length>0);}catch(e){message(e.message);}finally{b.disabled=false;b.textContent='Найти по названию';}});
$('poster-file').addEventListener('change',async()=>{const file=$('poster-file').files[0];if(!file)return;const b=$('save');b.disabled=true;try{const bitmap=await createImageBitmap(file);const canvas=document.createElement('canvas');const scale=Math.min(1,1000/bitmap.width,1500/bitmap.height);canvas.width=Math.round(bitmap.width*scale);canvas.height=Math.round(bitmap.height*scale);canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();let blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',0.82));if(!blob||blob.size>512000){blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',0.55));}if(!blob||blob.size>512000)throw Error('Выбери картинку поменьше. Максимум 500 КБ после сжатия.');const form=new FormData();form.append('poster',blob,'poster.jpg');$('image').value=(await api('upload',{method:'POST',body:form})).image;preview();message('Постер загружен. Сохрани запись, чтобы добавить её в коллекцию.',true);}catch(e){message(e.message);}finally{b.disabled=false;$('poster-file').value='';}});
function localTime(value){if(!value)return 'ещё не было';return new Date(value).toLocaleString('ru-RU');}
async function psnStatus(){try{const s=await api('psn');$('psn-schedule').textContent=s.ready===false?'Автообновление пока не подключено.':'Автоматически раз в три дня.';$('psn-status').textContent=(s.running||syncing?'Обновление выполняется…\n':'')+(!s.configured?'Сначала добавь токен в настройках.\n':'')+`Успешно: ${localTime(s.last_success)}\nСледующее: ${localTime(s.next_run)}`+(s.error?'\n'+s.error:'');$('psn-sync').disabled=syncing||s.running||!s.configured||s.ready===false;$('psn-sync').textContent=syncing||s.running?'Обновляю…':'Обновить сейчас';}catch(e){message(e.message);}}
$('psn-sync').addEventListener('click',async()=>{if(syncing)return;syncing=true;$('psn-sync').disabled=true;$('psn-sync').textContent='Обновляю…';message('Получаю свежую статистику PlayStation…',true);try{const result=await api('psn/sync',{method:'POST',body:'{}'});message(result.message||'Синхронизация запущена. Результат появится здесь.',true);await loadItems();}catch(e){message(e.message);}finally{syncing=false;await psnStatus();}});
const settingKey=$('setting-key');
const settingValue=$('setting-value');
const settingsMessage=$('settings-message');
function showSettingsMessage(text,success=false){
  settingsMessage.textContent=text;
  settingsMessage.classList.toggle('success',success);
}
function updateSettingsHelp(){
  const isPlayStation=settingKey.value==='PSN_NPSSO';
  $('psn-token-help').hidden=!isPlayStation;
  if(isPlayStation)settingValue.setAttribute('aria-describedby','psn-token-instructions');
  else settingValue.removeAttribute('aria-describedby');
}
settingKey.addEventListener('change',()=>{
  settingValue.value='';
  showSettingsMessage('');
  updateSettingsHelp();
});
updateSettingsHelp();
$('settings-form').addEventListener('submit',async e=>{
  e.preventDefault();
  const key=settingKey.value;
  let value=settingValue.value.trim();
  if(key==='PSN_NPSSO'){
    if(value.startsWith('{')){
      try{value=JSON.parse(value)?.npsso;}catch{value='';}
    }
    if(typeof value!=='string'||!/^[A-Za-z0-9]{64}$/.test(value)){
      showSettingsMessage('Вставь 64 символа токена NPSSO или весь ответ Sony с полем npsso.');
      return;
    }
  }
  const button=e.submitter;
  button.disabled=true;
  settingKey.disabled=true;
  settingValue.readOnly=true;
  showSettingsMessage('Сохраняю ключ…');
  try{
    await api('settings',{method:'POST',body:JSON.stringify({key,value})});
    settingValue.value='';
    showSettingsMessage('Ключ сохранён.',true);
    await psnStatus();
  }catch(err){
    showSettingsMessage(err.message);
  }finally{
    button.disabled=false;
    settingKey.disabled=false;
    settingValue.readOnly=false;
  }
});
async function refreshSession(){csrf=(await api('session')).csrf;sessionChecked=Date.now();}
(async()=>{try{await refreshSession();await showOwner();}catch{showLogin();}})();
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&csrf&&Date.now()-sessionChecked>60000)refreshSession().catch(()=>{});});
window.addEventListener('pageshow',e=>{if(e.persisted&&csrf)refreshSession().catch(()=>{});});
setInterval(()=>{if(csrf&&!document.hidden)psnStatus();},10000);
