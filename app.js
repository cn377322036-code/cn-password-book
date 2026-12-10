const DB_KEY = 'xiaoman-vault-v1';
const CATEGORIES = ['全部', '社交', '购物', '邮箱', '金融', '工作', '其他'];
const view = document.querySelector('#view');
const tabs = document.querySelector('#tabs');
let key = null, vault = null, activeTab = 'home', activeCategory = '全部', toastTimer;

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const initials = s => [...(s || '?')].slice(0,1).join('').toUpperCase();
const getStored = () => { try { return JSON.parse(localStorage.getItem(DB_KEY)); } catch { return null; } };
const save = async () => {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const plain = new TextEncoder().encode(JSON.stringify(vault));
  const encrypted = await crypto.subtle.encrypt({name:'AES-GCM',iv},key,plain);
  localStorage.setItem(DB_KEY, JSON.stringify({version:1,salt:getStored().salt,iv:b64(iv),data:b64(new Uint8Array(encrypted))}));
};
const b64 = bytes => btoa(String.fromCharCode(...bytes));
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function derive(password, salt) {
  const material = await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:310000,hash:'SHA-256'},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
function toast(message) { const el=document.querySelector('#toast');el.textContent=message;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),2300); }
function setTabs(show) { tabs.hidden=!show; }
function lock() { key=null;vault=null;setTabs(false);renderUnlock(); }

function renderUnlock(error='') {
  const existing=!!getStored();
  view.innerHTML=`<section class="welcome"><div class="eyebrow">YOUR PRIVATE SPACE</div><h1>欢迎回来曹宁。</h1><p>${existing?'输入主密码，打开你的本地保险箱。':'创建一个主密码。以后只需要记住这一个。'}</p></section>
    <form id="unlock-form" class="card form-card"><label class="label" for="master">${existing?'主密码':'设置主密码'}</label><div class="input-row"><input id="master" class="input" type="password" minlength="8" autocomplete="${existing?'current-password':'new-password'}" placeholder="至少 8 位" required><button class="show-btn" type="button" data-toggle="master">显示</button></div>
    ${existing?'':`<label class="label" for="master2">再输入一次主密码</label><input id="master2" class="input" type="password" minlength="8" autocomplete="new-password" placeholder="确认主密码" required>`}
    <button class="primary" type="submit">${existing?'解锁保险箱':'创建我的保险箱'}</button>${error?`<p class="hint" style="color:#a44335">${esc(error)}</p>`:''}
    <div class="secure-note"><span>✦</span><div>密码只在这台设备上加密保存。主密码遗失后无法找回，请务必记在安全的地方。</div></div></form>
    <p class="hint" style="text-align:center;margin-top:18px">小满不会把你的密码上传到服务器。</p>`;
  document.querySelector('#unlock-form').addEventListener('submit', async e=>{
    e.preventDefault(); const password=document.querySelector('#master').value;
    if(password.length<8){renderUnlock('请设置至少 8 位主密码。');return;}
    const stored=getStored();
    if(!stored){if(password!==document.querySelector('#master2').value){renderUnlock('两次输入不一致，请重新确认。');return;}
      const salt=crypto.getRandomValues(new Uint8Array(16));key=await derive(password,salt);vault={entries:[]};
      localStorage.setItem(DB_KEY,JSON.stringify({version:1,salt:b64(salt)}));await save();openApp();
    } else {try{key=await derive(password,unb64(stored.salt));const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(stored.iv)},key,unb64(stored.data));vault=JSON.parse(new TextDecoder().decode(plain));openApp();}catch{key=null;renderUnlock('主密码不正确，请再试一次。');}}
  });
  document.querySelector('[data-toggle="master"]').onclick=()=>togglePassword('master');
}
function openApp(){setTabs(true);activeTab='home';renderHome();resetIdle();}
function nav(tab){activeTab=tab;document.querySelectorAll('.tab').forEach(b=>b.classList.toggle('active',b.dataset.tab===tab));if(tab==='home')renderHome();if(tab==='settings')renderSettings();}
function renderHome(filter=''){
  activeTab='home';document.querySelectorAll('.tab').forEach(b=>b.classList.toggle('active',b.dataset.tab==='home'));
  const entries=vault.entries.filter(e=>(activeCategory==='全部'||e.category===activeCategory)&&(`${e.title} ${e.username} ${e.url}`).toLowerCase().includes(filter.toLowerCase()));
  view.innerHTML=`<div class="dashboard-head"><div><div class="small-label">你的保险箱</div><h1>密码都在这里</h1></div><span class="count">${vault.entries.length} 条记录</span></div>
  <div class="search"><input id="search" class="input" placeholder="搜索账号用途或用户名…" value="${esc(filter)}"></div>
  <div class="category-row">${CATEGORIES.map(c=>`<button class="category ${c===activeCategory?'active':''}" data-category="${c}">${c}</button>`).join('')}</div>
  <div class="section-title">${filter?'搜索结果':'最近保存'}</div>
  ${entries.length?`<div class="entry-list">${entries.map(e=>`<button class="entry" data-entry="${e.id}"><span class="site-icon">${esc(initials(e.title))}</span><span class="entry-info"><strong>${esc(e.title)}</strong><span>${esc(e.username||e.url||'无账号信息')}</span></span><span class="entry-arrow">›</span></button>`).join('')}</div>`:`<div class="card empty"><div class="empty-icon">${filter?'⌕':'✦'}</div><h3>${filter?'没有找到记录':'你的保险箱还空着'}</h3><p>${filter?'换个关键词试试。':'点右下角的「＋」添加第一个网站账号。建议先从不太重要的账号开始熟悉。'}</p></div>`}`;
  document.querySelectorAll('[data-category]').forEach(b=>b.onclick=()=>{activeCategory=b.dataset.category;renderHome(document.querySelector('#search')?.value||'')});
  document.querySelector('#search').oninput=e=>renderHome(e.target.value);
  document.querySelectorAll('[data-entry]').forEach(b=>b.onclick=()=>renderDetail(b.dataset.entry));
  const fab=document.createElement('button');fab.className='fab';fab.textContent='+';fab.setAttribute('aria-label','添加密码');fab.onclick=()=>renderForm();view.append(fab);
}
function renderDetail(id){const e=vault.entries.find(x=>x.id===id);if(!e)return renderHome();setTabs(true);activeTab='home';
  view.innerHTML=`<div class="toolbar"><button class="back" id="back">‹ 返回列表</button><span class="small-label">账号详情</span></div><div class="detail-hero"><div class="site-icon">${esc(initials(e.title))}</div><h1>${esc(e.title)}</h1>${e.url?`<a href="${esc(e.url)}" target="_blank" rel="noreferrer">${esc(e.url)}</a>`:''}</div>
  <div class="card">${field('用户名',e.username||'未填写','username',e.id)}${field('密码','••••••••••','password',e.id)}${e.note?`<div class="field-view"><label>备注</label><div class="field-value"><code>${esc(e.note)}</code></div></div>`:''}<div class="field-view"><label>分类</label><div class="field-value"><code>${esc(e.category)}</code></div></div></div>
  <div class="detail-actions"><button class="secondary" id="edit">编辑</button><button class="danger" id="delete">删除</button></div>`;
  document.querySelector('#back').onclick=()=>renderHome();document.querySelector('#edit').onclick=()=>renderForm(e);document.querySelector('#delete').onclick=()=>confirmDelete(e);
  document.querySelectorAll('[data-reveal]').forEach(b=>b.onclick=()=>{const code=document.querySelector(`#value-${b.dataset.reveal}`);if(b.dataset.reveal==='password'){code.textContent=code.textContent==='••••••••••'?e.password:'••••••••••';b.textContent=code.textContent==='••••••••••'?'显示':'隐藏';}else copy(e[b.dataset.reveal]||'');});
}
function field(label,value,id,entryId){return `<div class="field-view"><label>${label}</label><div class="field-value"><code id="value-${id}">${esc(value)}</code><button class="small-btn" data-reveal="${id}" data-entry-id="${entryId}">${id==='password'?'显示':'复制'}</button></div></div>`;}
function renderForm(entry=null){const isEdit=!!entry;view.innerHTML=`<div class="toolbar"><button class="back" id="cancel">‹ 返回</button><span class="small-label">${isEdit?'编辑账号':'添加账号'}</span></div><form class="card" id="entry-form"><label class="label">账号用途 *</label><input class="input" name="title" required maxlength="80" placeholder="例如：微信聊天、网购、工作邮箱" value="${esc(entry?.title||'')}">
  <label class="label">用户名 / 邮箱</label><input class="input" name="username" autocomplete="username" value="${esc(entry?.username||'')}">
  <label class="label">密码 *</label><div class="input-row"><input class="input" name="password" required autocomplete="new-password" value="${esc(entry?.password||'')}"><button class="show-btn" type="button" data-toggle="entry-password">显示</button></div>
  <label class="label">分类</label><select class="input" name="category">${CATEGORIES.slice(1).map(c=>`<option ${c===(entry?.category||'其他')?'selected':''}>${c}</option>`).join('')}</select>
  <label class="label">备注（可选）</label><input class="input" name="note" maxlength="200" placeholder="例如：工作账号" value="${esc(entry?.note||'')}">
  <button class="primary" type="submit">${isEdit?'保存修改':'保存到保险箱'}</button></form>`;
  document.querySelector('#cancel').onclick=()=>entry?renderDetail(entry.id):renderHome();document.querySelector('[data-toggle]').onclick=()=>togglePassword('entry-password');
  document.querySelector('#entry-form').onsubmit=async ev=>{ev.preventDefault();const d=Object.fromEntries(new FormData(ev.currentTarget));if(isEdit)Object.assign(entry,d);else vault.entries.unshift({id:crypto.randomUUID(),...d,createdAt:Date.now()});await save();toast(isEdit?'已保存修改':'已安全保存');renderHome();};
}
function confirmDelete(e){if(!confirm(`确定删除「${e.title}」这条记录吗？`))return;vault.entries=vault.entries.filter(x=>x.id!==e.id);save().then(()=>{toast('记录已删除');renderHome();});}
function renderSettings(){activeTab='settings';document.querySelectorAll('.tab').forEach(b=>b.classList.toggle('active',b.dataset.tab==='settings'));
 view.innerHTML=`<div class="small-label" style="margin-top:29px">账户与数据</div><h1 class="settings-title">设置</h1><p class="muted">你的数据保存在这台设备的浏览器里。</p>
 <div class="card setting-card"><div class="setting-row"><div><h3>加密备份</h3><p>导出加密文件，可用于迁移或恢复。</p></div><span>↗</span></div><div class="setting-buttons"><button class="secondary" id="export">导出备份</button><button class="secondary" id="import">导入备份</button></div></div>
 <div class="card setting-card"><div class="setting-row"><div><h3>自动锁定</h3><p>离开后 2 分钟自动锁定当前页面。</p></div><span>◷</span></div><p class="hint">自动锁定不能替代手机本身的锁屏。关闭网页后请锁定手机。</p></div>
 <div class="card setting-card"><div class="setting-row"><div><h3>当前版本</h3><p>小满 0.1 · 本地加密原型</p></div><span>✦</span></div><p class="hint">这是用于学习和体验的原型，尚未经过独立安全审计。请先用不重要的账号试用。</p></div>
 <div style="margin-top:16px"><button class="danger" id="lock-settings" style="width:100%">立即锁定</button></div>`;
 document.querySelector('#export').onclick=exportBackup;document.querySelector('#import').onclick=()=>document.querySelector('#import-file').click();document.querySelector('#lock-settings').onclick=lock;
}
function exportBackup(){const blob=new Blob([JSON.stringify(getStored(),null,2)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='xiaoman-encrypted-backup.json';a.click();URL.revokeObjectURL(a.href);toast('已导出加密备份，请妥善保存');}
document.querySelector('#import-file').onchange=async e=>{const file=e.target.files[0];if(!file)return;try{const data=JSON.parse(await file.text());if(data.version!==1||!data.salt||!data.iv||!data.data)throw Error();if(!confirm('导入会替换本机现有保险箱数据。请确认已经备份。'))return;localStorage.setItem(DB_KEY,JSON.stringify(data));lock();toast('已导入备份，请用备份时的主密码解锁');}catch{toast('文件格式不正确，无法导入');}finally{e.target.value='';}};
async function copy(text){if(!text)return;try{await navigator.clipboard.writeText(text);toast('已复制到剪贴板');}catch{toast('复制失败，请检查浏览器剪贴板权限');}}
function togglePassword(id){const input=document.getElementById(id);if(!input)return;input.type=input.type==='password'?'text':'password';const btn=document.querySelector(`[data-toggle="${id}"]`);if(btn)btn.textContent=input.type==='password'?'显示':'隐藏';}
document.querySelector('#lock-now').onclick=lock;
document.querySelectorAll('.tab').forEach(b=>b.onclick=()=>nav(b.dataset.tab));
let idleTimer;const resetIdle=()=>{if(!key)return;clearTimeout(idleTimer);idleTimer=setTimeout(lock,120000);};['pointerdown','keydown','touchstart','visibilitychange'].forEach(ev=>document.addEventListener(ev,()=>{if(document.hidden)lock();else resetIdle();},{passive:true}));resetIdle();
if('serviceWorker' in navigator && location.protocol!=='file:')navigator.serviceWorker.register('./sw.js').catch(()=>{});
renderUnlock();
