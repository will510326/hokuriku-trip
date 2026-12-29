import { TRIP, PLACES, STAYS, STAY_NOTE, RENTAL, DAYS, BUDGET, RISKS, SNOW_STATS, DRIVING_RULES, FOOD, LINKS, EMERGENCY, PACKING, PACKING_TIP } from './data.js';
import { createWorld, DAY_COLORS } from './scene.js';
import { TRIPS, currentTrip, tripStatus, fmtRange } from './trips.js';
import { createLedger, CATS } from './ledger.js';

const ACTIVE = currentTrip();

const $ = (s, el = document) => el.querySelector(s);
const yen = (n) => '¥' + n.toLocaleString();
const twd = (n) => 'NT$' + Math.round(n * TRIP.rate).toLocaleString();
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const gmap = (r) => `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(r.from)}&destination=${encodeURIComponent(r.to)}&travelmode=${r.m === 'walk' ? 'walking' : 'driving'}`;
const gmapHere = (r) => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(r.to)}&travelmode=${r.m === 'walk' ? 'walking' : 'driving'}`; // 從目前位置出發
const TONE = { blue: '#3b82f6', amber: '#f59e0b', green: '#10b981', red: '#ef4444' };
const dayCost = (n) => BUDGET.rows[n - 1].reduce((a, b) => a + b, 0);
const TOTAL = DAYS.reduce((a, d) => a + dayCost(d.n), 0);
const daysUntil = (iso) => Math.ceil((new Date(iso) - new Date()) / 86400000);

// ---------- 當天模式 ----------
// 以日本時間判斷今天是第幾天；網址加 ?today=2027-01-18 可以預覽某一天
const TODAY_Q = new URLSearchParams(location.search).get('today');
const jstDate = () => (/^\d{4}-\d{2}-\d{2}$/.test(TODAY_Q || '') ? TODAY_Q : new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tokyo' }).format(new Date()));
const todayN = () => { const n = Math.round((Date.parse(jstDate()) - Date.parse(TRIP.start)) / 86400000) + 1; return n >= 1 && n <= DAYS.length ? n : 0; };
function todayCard(n) {
  const d = DAYS[n - 1], next = DAYS[n], stay = d.stay && STAYS.find((s) => s.place === d.stay);
  return `<div class="today">
    <div class="today-h">📍 今天・Day ${n}／${DAYS.length}<small>${d.date}${TODAY_Q ? '（預覽）' : ''}</small></div>
    ${d.routes.length ? `<div class="today-l">今天的導航（從目前位置出發）</div>${d.routes.map((r) => `<a class="go" href="${gmapHere(r)}" target="_blank" rel="noopener"><span>${r.m === 'walk' ? '🚶' : '🚗'} ${r.to}</span><b>${r.t} ▸</b></a>`).join('')}` : ''}
    ${stay ? `<div class="today-l">今晚住宿</div><a class="go stay-go" href="${esc(stay.url)}" target="_blank" rel="noopener"><span>🛏 ${stay.name}${stay.checkin ? `<small>${stay.checkin}</small>` : ''}</span><b>訂房頁 ▸</b></a>`
      : `<div class="today-l">今晚</div><div class="go"><span>🛫 ${TRIP.flights.out}</span></div>`}
    ${next ? `<button class="today-next" data-day="${n + 1}">明天 Day ${n + 1}：${next.title}<small>${next.blocks[0].title}</small></button>` : ''}
  </div>`;
}

// ---------- 行前任務（存在 localStorage） ----------
const TASKS = [
  { id: 'ghibli', due: '2026-11-10', text: '吉卜力 1/20 Standard 平日票（已在 Klook 購買）', tag: '票券', done: true },
  { id: 'onestay', due: '2026-12-14', text: '名古屋 OneStay（已訂）：免費取消期限 12/14 下午3:00', tag: '住宿' },
  { id: 'sakura', due: '2026-12-30', text: '高山櫻庵（已訂）：免費取消期限 12/30 前', tag: '住宿' },
  { id: 'kanazawa', due: '2027-01-11', text: '金澤 Airbnb（已訂）：免費取消期限 1/11 下午4:00', tag: '住宿' },
  { id: 'okada', due: '2027-01-14', text: '岡田旅館已取消（Day 6 改住中尾平）', tag: '住宿', done: true },
  { id: 'nakao2', due: '2027-01-09', text: '中尾平（已訂・Booking）：1/11 前可免費取消、1/9 前不需付款；傳訊告知 16:00–16:30 到，並問能否加訂晚餐、房內能否吃外食', tag: '住宿' },
  { id: 'dinner118', due: '2027-01-10', text: '1/18 晚餐：旅館不能加訂就買外帶，查古川 FamilyMart 新栄町店、神岡 Valor（0578-83-0201）營業時間', tag: '餐廳' },
  { id: 'lodge', due: '2027-01-14', text: '瀨戶 Lodge（已訂）：免費取消期限 1/14 下午3:00，之後不退款', tag: '住宿' },
  { id: 'idp', due: '2026-12-31', text: '每位駕駛申請台灣駕照日文譯本（監理站辦理；日本不承認台灣核發的國際駕照）', tag: '自駕' },
  { id: 'rental', due: '2026-11-30', text: '租車已訂：日產租車 SERENA e-POWER＋全面支援計劃', tag: '自駕', done: true },
  { id: 'car', due: '2027-01-13', text: '取車時確認：雪胎已裝、雪鏈、全面支援計劃與所有駕駛都寫在合約上', tag: '自駕' },
  { id: 'crab', due: '2027-01-10', text: '金澤 1/17 蟹料理晚餐訂位（確認整隻蟹／時價／服務費）', tag: '餐廳' },
  { id: 'model', due: '2027-01-10', text: '郡上八幡食品模型體驗電話預約 0575-65-3378', tag: '體驗' },
  { id: 'shiroyama', due: '2027-01-12', text: '電洽白川鄉觀光協會：城山展望台冬季是否開放 05769-6-1013', tag: '確認' },
  { id: 'gear', due: '2027-01-12', text: '防滑鞋、防寒衣物、暖暖包準備', tag: '裝備' },
  { id: 'road158', due: '2027-01-18', text: '前一晚查路況：國道 158 是否仍封閉、國道 471／41 與東海北陸道有無管制', tag: '確認' },
  { id: 'ropeway', due: '2027-01-18', text: '前一晚查新穗高纜車「運行情報」與天氣', tag: '確認' },
];
// 每趟行程分開存；舊版的 'trip-tasks' 自動搬到第一趟
const TASK_KEY = `trip-tasks:${ACTIVE.id}`;
if (!localStorage.getItem(TASK_KEY) && localStorage.getItem('trip-tasks')) localStorage.setItem(TASK_KEY, localStorage.getItem('trip-tasks'));
const doneSet = new Set(JSON.parse(localStorage.getItem(TASK_KEY) || '[]'));
TASKS.forEach((t) => t.done && doneSet.add(t.id)); // 已確定完成的任務
const ledger = createLedger(ACTIVE.id, TRIP.rate);
const saveTasks = () => { localStorage.setItem(TASK_KEY, JSON.stringify([...doneSet])); renderStatus(); };
// 打包清單：{ done: [id...], custom: [{ id, text }] }
const PACK_KEY = `trip-pack:${ACTIVE.id}`;
let pack;
try { pack = JSON.parse(localStorage.getItem(PACK_KEY)); } catch { pack = null; }
if (!pack || !Array.isArray(pack.done) || !Array.isArray(pack.custom)) pack = { done: [], custom: [] };
const savePack = () => localStorage.setItem(PACK_KEY, JSON.stringify(pack));
const taskTabs = (on) => `<div class="seg"><button data-tab="tasks" class="${on === 'tasks' ? 'on' : ''}">✅ 行前任務</button><button data-tab="pack" class="${on === 'pack' ? 'on' : ''}">🧳 打包清單</button></div>`;
function bindTabs() { panel.querySelectorAll('[data-tab]').forEach((b) => (b.onclick = () => (b.dataset.tab === 'pack' ? VIEWS.packing() : VIEWS.tasks()))); }

// ---------- 3D 世界 ----------
const world = createWorld($('#world'), { onPick: (key) => openPlace(key) });
window.tripWorld = world; // 方便在瀏覽器主控台檢查畫面

// ---------- 面板 ----------
const panel = $('#panel');
let current = null;
let back = null; // 每日行程詳細頁的「返回」目標 { label, go }
let lastPlace = null;
function show(name, html, title) {
  current = name;
  const isDay = name.startsWith('days:');
  document.querySelectorAll('.rail button').forEach((b) => b.classList.toggle('on', b.dataset.view === name.split(':')[0]));
  panel.innerHTML = `<header>${isDay && back ? `<button class="back">← ${back.label}</button>` : ''}<h2>${title}</h2><button class="x" aria-label="關閉">✕</button></header><div class="body">${html}</div>`;
  panel.classList.add('open');
  world.setPanelOffset(240);
  $('.x', panel).onclick = closePanel;
  if (isDay && back) $('.back', panel).onclick = () => { world.highlightDay(null); world.home(); back.go(); };
  panel.querySelectorAll('[data-day]').forEach((el) => (el.onclick = () => openDay(+el.dataset.day)));
  panel.querySelectorAll('[data-place]').forEach((el) => (el.onclick = (e) => { e.stopPropagation(); world.flyToPlace(el.dataset.place, 18); world.selectPlace(el.dataset.place); }));
  panel.querySelectorAll('img[data-zoom]').forEach((img) => (img.onclick = () => openLightbox(img.src, img.alt)));
  $('.body', panel).scrollTop = 0;
}
function closePanel() {
  panel.classList.remove('open'); current = null;
  world.setPanelOffset(0);
  document.querySelectorAll('.rail button').forEach((b) => b.classList.remove('on'));
  world.highlightDay(null);
}

const VIEWS = {
  overview() {
    const d = daysUntil(TRIP.start);
    const chain = ['airport', 'nagoya', 'gujo', 'takayama', 'shirakawa', 'kanazawa', 'furukawa', 'kamioka', 'okuhida', 'shinhotaka', 'seto', 'ghibli', 'airport'];
    show('overview', `
      <div class="hero">
        <div class="hero-t">${TRIP.title}</div>
        <div class="hero-s">2027/1/13（三）– 1/20（三）｜四人自駕｜8天7夜</div>
        <div class="kpis">
          <div><b>${d > 0 ? d : 0}</b><span>天後出發</span></div>
          <div><b>11</b><span>個地點</span></div>
          <div><b>5</b><span>處住宿</span></div>
          <div><b>${twd(TOTAL)}</b><span>人均預估</span></div>
        </div>
      </div>
      <h3>路線</h3>
      <div class="chain">${chain.map((k, i) => `<button class="chip" data-place="${k}">${PLACES[k].name}</button>${i < chain.length - 1 ? '<i>→</i>' : ''}`).join('')}</div>
      <h3>航班</h3>
      <div class="card row"><span class="ico">🛬</span><div>${TRIP.flights.in}<small>入境領行李約 1~1.5 小時；租車預約 13:00，實際約 14:00 取車</small></div></div>
      <div class="card row"><span class="ico">🛫</span><div>${TRIP.flights.out}<small>16:00 離開吉卜力，18:15 前到航廈報到</small></div></div>
      <h3>每日一覽</h3>
      ${DAYS.map(dayCard).join('')}
      <div class="note">💡 設計優點：只需搬 4 次行李（名古屋→高山→金澤→奧飛驒→瀨戶），高山、金澤各連住兩晚，雪天被砍的行程隔天還能補回。</div>
    `, '世界總覽');
  },
  days() { show('days', DAYS.map(dayCard).join(''), '每日行程'); },
  stays() {
    show('stays', `
      <h3>🚗 租車</h3>
      <div class="card rental">
        <div class="kv"><span>租車公司</span><b>${RENTAL.url ? `<a href="${esc(RENTAL.url)}" target="_blank" rel="noopener">${RENTAL.company} ↗</a>` : RENTAL.company}</b></div>
        <div class="kv"><span>車型</span><b>${RENTAL.car}</b></div>
        <div class="kv"><span>預約編號</span><b>${RENTAL.booking}</b></div>
        <div class="kv"><span>費用</span><b>${RENTAL.price}</b></div>
        <div class="kv"><span>取車</span><b>${RENTAL.pickup}</b></div>
        <div class="kv"><span>還車</span><b>${RENTAL.dropoff}</b></div>
        <div class="kv"><span>免費取消</span><b>${RENTAL.cancel}</b></div>
        <div class="muted" style="margin-top:6px">取車時當場確認：</div>
        <div class="checks">${RENTAL.checks.map((c) => `<span class="badge">☐ ${c}</span>`).join('')}</div>
        ${RENTAL.insurance ? `<div class="muted" style="margin-top:8px">🛡 ${RENTAL.insurance}</div>` : ''}
        ${RENTAL.sos ? `<div class="muted" style="margin-top:8px">🚨 出事時的電話（24 小時）：</div>${RENTAL.sos.map(([n, l]) => `<a class="kv" href="tel:${n}"><span>${n}</span><b>${l}</b></a>`).join('')}` : ''}
      </div>
      <h3>🏨 住宿</h3>
      <p class="lead">固定兩處連住兩晚，減少搬運行李；最後一晚住瀨戶（近吉卜力公園）。</p>
      ${STAYS.map((s) => `
        <div class="card stay">
          <div class="stay-h"><span class="badge">${s.days}・${s.date}</span>${s.booked ? `<span class="booked">✅ ${s.booked}</span>` : ''}<span class="nights">${s.nights} 晚</span></div>
          <a class="stay-n" href="${esc(s.url)}" target="_blank" rel="noopener">${s.name} ↗</a>
          <div class="where" data-place="${s.place}">📍 ${PLACES[s.place].name}（在地圖上看）</div>
          <div class="price">${s.price}${s.alt ? `<small>${s.alt}</small>` : ''}</div>
          ${s.checkin ? `<div class="muted">🕒 ${s.checkin}</div>` : ''}
          <div class="muted">${s.note}</div>
        </div>`).join('')}
      <div class="note">⚠️ ${STAY_NOTE}</div>
    `, '住宿・租車');
  },
  budget() {
    const totals = BUDGET.cols.map((_, c) => BUDGET.rows.reduce((a, r) => a + r[c], 0));
    const all = totals.reduce((a, b) => a + b, 0);
    const max = Math.max(...BUDGET.rows.map((r) => r.reduce((a, b) => a + b, 0)));
    let acc = 0;
    const conic = totals.map((t, i) => { const a = acc; acc += (t / all) * 360; return `${BUDGET.colors[i]} ${a}deg ${acc}deg`; }).join(',');
    show('budget', `
      <div class="kpi-grid">
        <div class="card kpi"><span>人均 8 天</span><b>${twd(all)}</b><small>${yen(all)}</small></div>
        <div class="card kpi"><span>人均每日</span><b>${twd(all / 8)}</b><small>${yen(Math.round(all / 8))} / 天</small></div>
        <div class="card kpi wide"><span>4 人總開銷</span><b>${twd(all * 4)}</b><small>${yen(all * 4)}｜匯率 ¥1 ≈ NT$${TRIP.rate}</small></div>
      </div>
      <h3>開銷結構</h3>
      <div class="card donut-wrap">
        <div class="donut" style="background:conic-gradient(${conic})"><div>${yen(all)}</div></div>
        <ul class="legend">${BUDGET.cols.map((c, i) => `<li><i style="background:${BUDGET.colors[i]}"></i>${c}<b>${Math.round((totals[i] / all) * 100)}%</b><small>${yen(totals[i])}</small></li>`).join('')}</ul>
      </div>
      <h3>每日人均（JPY）</h3>
      <div class="card bars">
        ${BUDGET.rows.map((r, d) => { const sum = r.reduce((a, b) => a + b, 0); return `
          <div class="bar-row" data-day="${d + 1}"><span class="bl">D${d + 1}</span>
            <div class="bar">${r.map((v, i) => `<i style="width:${(v / max) * 100}%;background:${BUDGET.colors[i]}" title="${BUDGET.cols[i]} ${yen(v)}"></i>`).join('')}</div>
            <span class="bv">${yen(sum)}</span></div>`; }).join('')}
      </div>
      <div class="note">${BUDGET.note}</div>
    `, '8 天開銷預估');
  },
  snow() {
    const maxDepth = Math.max(...SNOW_STATS.map((s) => s.depthNum));
    show('snow', `
      <h3>四個優化方向</h3>
      ${RISKS.map((r) => `
        <details class="card risk"><summary><span class="no">${r.no}</span><b>${r.title}</b><span class="lv ${r.level === '高風險' ? 'hi' : ''}">${r.level}</span></summary>
          <p>${r.desc}</p><ul>${r.fix.map((f) => `<li>${f}</li>`).join('')}</ul></details>`).join('')}
      <h3>每日 Checkpoint（硬性判斷點）</h3>
      <div class="card"><table class="tbl"><tr><th>天</th><th>判斷條件</th><th>對應動作</th></tr>
        ${DAYS.filter((d) => d.checkpoint).map((d) => `<tr data-day="${d.n}"><td><b>D${d.n}</b></td><td>${d.checkpoint.when}</td><td>${d.checkpoint.act}</td></tr>`).join('')}</table></div>
      <h3>下雪時的調整</h3>
      ${DAYS.filter((d) => d.snow).map((d) => `<div class="card row" data-day="${d.n}"><span class="ico">❄️</span><div><b>Day ${d.n}</b>　${d.snow}</div></div>`).join('')}
      <h3>1 月平均最深積雪（氣象庁平年值 1991–2020）</h3>
      <div class="card bars">
        ${SNOW_STATS.map((s) => `<div class="bar-row"><span class="bl wide">${s.place}</span><div class="bar"><i style="width:${(s.depthNum / maxDepth) * 100}%;background:#60a5fa"></i></div><span class="bv">${s.depth}</span></div>
          <div class="sub muted">降雪總量 ${s.total}・${s.days}・均溫 ${s.temp}</div>`).join('')}
      </div>
      <h3>開車原則</h3>
      ${DRIVING_RULES.map((r) => `<div class="card row"><span class="ico">${r.icon}</span><div><b>${r.title}</b><small>${r.text}</small></div></div>`).join('')}
      <div class="note">路面結冰、能見度差、除雪影響車流是這幾個地點 1 月中旬的日常，不是運氣不好才會遇到。</div>
    `, '雪況應變');
  },
  food() {
    show('food', FOOD.map((f) => `
      <h3><span data-place="${f.place}" class="link">📍 ${f.area}</span><span class="badge">${f.day}</span></h3>
      ${f.items.map(([n, d]) => `<div class="card food"><b>${n}</b><small>${d}</small></div>`).join('')}`).join('') +
      '<div class="note">整理自 Threads 網友分享（食記為個人經驗，出發前請再次確認營業狀態與價格）。</div>', '在地美食');
  },
  info() {
    show('info', `
      <h3>🆘 緊急電話</h3>
      <div class="sos">${EMERGENCY.map(([n, l]) => `<a class="card" href="tel:${n.replace('#', '%23')}"><b>${n}</b><small>${l}</small></a>`).join('')}</div>
      ${LINKS.map((g) => `<h3>${g.group}</h3>${g.items.map(([i, t, u, d]) => `<a class="card row link-card" href="${u}" target="_blank" rel="noopener"><span class="ico">${i}</span><div><b>${t} ↗</b><small>${d}</small></div></a>`).join('')}`).join('')}
      <div class="note">📶 這個網站支援離線：在手機上用瀏覽器打開一次後「加到主畫面」，山區沒訊號也能看行程（外部連結仍需網路）。</div>
    `, '實用資訊');
  },
  ledger() {
    const L = ledger, D = L.data, s = L.summary(), t = L.settle(), nt = (v) => 'NT$' + Math.round(v).toLocaleString();
    const est = TOTAL * TRIP.rate, per = s.total / D.members.length;
    const opt = (arr, sel) => arr.map((m, i) => `<option value="${i}"${i === sel ? ' selected' : ''}>${esc(m)}</option>`).join('');
    const dayName = (n) => (n ? `Day ${n}・${DAYS[n - 1].date}` : '行前（訂房、門票等）');
    const groups = [0, ...DAYS.map((d) => d.n)].map((n) => [n, D.items.filter((x) => x.day === n)]).filter(([, a]) => a.length);
    show('ledger', `
      <p class="lead">記下誰付了什麼，自動算出每個人該給誰多少。資料只存在這台手機，用下面的「分享」傳給其他人。</p>
      <div class="kpi-grid">
        <div class="card kpi"><span>目前總花費</span><b>${nt(s.total)}</b><small>${D.items.length} 筆</small></div>
        <div class="card kpi"><span>平均每人</span><b>${nt(per)}</b><small>預估 ${nt(est)}（${est ? Math.round((per / est) * 100) : 0}%）</small></div>
      </div>
      <h3>➕ 新增一筆</h3>
      <form class="card lform" id="lform">
        <input name="desc" placeholder="項目，例如：高山晚餐" required maxlength="40">
        <div class="lrow"><input name="amt" type="number" inputmode="decimal" min="1" step="any" placeholder="金額" required>
          <select name="cur"><option value="JPY">¥ 日圓</option><option value="TWD">NT$ 台幣</option></select></div>
        <div class="lrow"><label>誰付的<select name="payer">${opt(D.members, 0)}</select></label>
          <label>分類<select name="cat">${CATS.map((c) => `<option${c === '餐飲' ? ' selected' : ''}>${c}</option>`).join('')}</select></label></div>
        <label>哪一天<select name="day">${[0, ...DAYS.map((d) => d.n)].map((n) => `<option value="${n}"${n === todayN() ? ' selected' : ''}>${dayName(n)}</option>`).join('')}</select></label>
        <div class="lsplit"><span>分給誰</span>${D.members.map((m, i) => `<label><input type="checkbox" name="split" value="${i}" checked>${esc(m)}</label>`).join('')}</div>
        <button class="lbtn primary">加入</button>
      </form>
      <h3>💸 結算（誰該給誰）</h3>
      ${t.length ? t.map((x) => `<div class="card settle"><span>${esc(D.members[x.from])} <i>→</i> ${esc(D.members[x.to])}</span><b>${nt(x.amt)}</b></div>`).join('')
        : `<div class="card muted">${D.items.length ? '已經結清，不用轉帳 🎉' : '還沒有任何紀錄'}</div>`}
      <h3>👥 每個人</h3>
      <div class="card ltable">
        <div class="lt-h"><span>成員</span><span>已付</span><span>應付</span><span>差額</span></div>
        ${D.members.map((m, i) => `<div><span>${esc(m)}</span><span>${nt(s.paid[i])}</span><span>${nt(s.share[i])}</span><span class="${s.balance[i] >= 0 ? 'pos' : 'neg'}">${s.balance[i] >= 0 ? '+' : '−'}${nt(Math.abs(s.balance[i])).slice(3)}</span></div>`).join('')}
      </div>
      <div class="muted small">差額為正：別人要給他；為負：他要給別人。</div>
      ${D.items.length ? `<h3>📊 分類（全部人合計）</h3><div class="card">${CATS.filter((c) => s.byCat[c]).map((c) => `<div class="kv"><span>${c}</span><b>${nt(s.byCat[c])}</b></div>`).join('')}</div>` : ''}
      <h3>🧾 明細</h3>
      ${groups.length ? groups.map(([n, items]) => `<div class="muted small lday">${dayName(n)}</div>${items.map((x) => `
        <div class="card litem"><div><b>${esc(x.desc)}</b><small>${esc(D.members[x.payer] ?? '?')} 付・${x.split.length === D.members.length ? '全部人分' : '分給 ' + x.split.map((i) => esc(D.members[i] ?? '?')).join('、')}・${x.cat}</small></div>
          <div class="lamt"><b>${x.cur === 'JPY' ? yen(x.amt) : nt(x.amt)}</b>${x.cur === 'JPY' ? `<small>≈ ${nt(L.toTwd(x))}</small>` : ''}</div>
          <button class="ldel" data-del="${x.id}" aria-label="刪除 ${esc(x.desc)}">✕</button></div>`).join('')}`).join('') : '<div class="card muted">還沒有任何紀錄</div>'}
      <h3>⚙️ 設定</h3>
      <div class="card">
        <div class="muted small">成員名字（只存在這台手機，不會公開）</div>
        <div class="lnames">${D.members.map((m, i) => `<input data-member="${i}" value="${esc(m)}" maxlength="12" aria-label="成員 ${i + 1} 名字">`).join('')}</div>
        <label class="lrate">匯率 ¥1 ≈ NT$ <input id="lrate" type="number" step="0.001" min="0.01" value="${D.rate}"></label>
      </div>
      <div class="lactions">
        <button class="lbtn" id="lshare">🔗 分享帳本連結</button>
        <button class="lbtn" id="lcopy">📋 複製結算文字</button>
        <button class="lbtn danger" id="lclear">🗑 清空紀錄</button>
      </div>
      <div class="note">📱 帳本不會自動同步。建議固定一個人記帳，要對帳時按「分享帳本連結」傳給其他人；對方打開連結後可以選擇載入（會取代他手機上原本的帳本）。</div>
    `, '記帳・分帳');
    const form = $('#lform', panel);
    form.onsubmit = (e) => {
      e.preventDefault();
      const f = new FormData(form), split = f.getAll('split').map(Number), amt = +f.get('amt');
      if (!split.length) return alert('至少要勾選一個人來分攤');
      if (!(amt > 0)) return;
      L.add({ desc: f.get('desc').trim(), amt, cur: f.get('cur'), payer: +f.get('payer'), cat: f.get('cat'), day: +f.get('day'), split });
      VIEWS.ledger();
    };
    panel.querySelectorAll('[data-del]').forEach((b) => (b.onclick = () => { if (confirm('刪除這筆紀錄？')) { L.remove(b.dataset.del); VIEWS.ledger(); } }));
    panel.querySelectorAll('[data-member]').forEach((i) => (i.onchange = () => { L.setMember(+i.dataset.member, i.value); VIEWS.ledger(); }));
    $('#lrate', panel).onchange = (e) => { L.setRate(+e.target.value); VIEWS.ledger(); };
    const flash = (b, msg) => { const o = b.textContent; b.textContent = msg; setTimeout(() => (b.textContent = o), 1600); };
    const copy = async (text, b) => { try { await navigator.clipboard.writeText(text); flash(b, '✅ 已複製'); } catch { prompt('請手動複製：', text); } };
    $('#lshare', panel).onclick = async (e) => {
      const url = L.shareUrl();
      if (navigator.share) { try { await navigator.share({ title: '旅費帳本', url }); return; } catch { /* 取消分享就改用複製 */ } }
      copy(url, e.currentTarget);
    };
    $('#lcopy', panel).onclick = (e) => copy(L.text(nt), e.currentTarget);
    $('#lclear', panel).onclick = () => { if (confirm(`清空全部 ${D.items.length} 筆紀錄？成員名字會保留。這個動作無法復原。`)) { L.clear(); VIEWS.ledger(); } };
  },
  tasks() {
    const sorted = [...TASKS].sort((a, b) => a.due.localeCompare(b.due));
    show('tasks', `
      ${taskTabs('tasks')}
      <p class="lead">勾選會存在這台裝置的瀏覽器裡。</p>
      ${sorted.map((t) => { const d = daysUntil(t.due); return `
        <label class="card task ${doneSet.has(t.id) ? 'done' : ''}">
          <input type="checkbox" data-task="${t.id}" ${doneSet.has(t.id) ? 'checked' : ''}>
          <div><div>${t.text}</div><small><span class="badge">${t.tag}</span> 期限 ${t.due.slice(5).replace('-', '/')}
          ${doneSet.has(t.id) ? '' : `<em class="${d <= 14 ? 'urgent' : ''}">${d >= 0 ? `剩 ${d} 天` : '已過期'}</em>`}</small></div>
        </label>`; }).join('')}
    `, '行前任務');
    panel.querySelectorAll('[data-task]').forEach((cb) => (cb.onchange = () => {
      cb.checked ? doneSet.add(cb.dataset.task) : doneSet.delete(cb.dataset.task);
      saveTasks(); VIEWS.tasks();
    }));
    bindTabs();
  },
  packing() {
    const done = new Set(pack.done);
    const groups = [...PACKING, ...(pack.custom.length ? [{ group: '我自己加的', items: pack.custom.map((c) => [c.id, c.text, true]) }] : [])];
    const all = groups.flatMap((g) => g.items.map(([id]) => id));
    const n = all.filter((id) => done.has(id)).length;
    const row = ([id, text, mine]) => `
      <label class="card task ${done.has(id) ? 'done' : ''}">
        <input type="checkbox" data-pack="${id}" ${done.has(id) ? 'checked' : ''}>
        <div><div>${mine ? esc(text) : text}</div></div>
        ${mine ? `<button class="ldel" data-pdel="${id}" aria-label="刪除">✕</button>` : ''}
      </label>`;
    show('tasks:pack', `
      ${taskTabs('pack')}
      <p class="lead">每個人在自己手機勾選；已打包 <b>${n}/${all.length}</b>。</p>
      <div class="note">🧥 ${PACKING_TIP}</div>
      ${groups.map((g) => `<h3>${g.group}</h3>${g.items.map(row).join('')}`).join('')}
      <form class="lrow pack-add"><input id="padd" placeholder="自己加項目，例如：隱形眼鏡" maxlength="60"><button class="lbtn primary">加入</button></form>
      <button class="lbtn" id="preset" style="margin-top:8px;width:100%">全部取消勾選</button>
    `, '打包清單');
    panel.querySelectorAll('[data-pack]').forEach((cb) => (cb.onchange = () => {
      const id = cb.dataset.pack;
      pack.done = cb.checked ? [...new Set([...pack.done, id])] : pack.done.filter((x) => x !== id);
      savePack(); VIEWS.packing();
    }));
    panel.querySelectorAll('[data-pdel]').forEach((b) => (b.onclick = (e) => {
      e.preventDefault();
      const id = b.dataset.pdel;
      pack.custom = pack.custom.filter((c) => c.id !== id); pack.done = pack.done.filter((x) => x !== id);
      savePack(); VIEWS.packing();
    }));
    $('.pack-add', panel).onsubmit = (e) => {
      e.preventDefault();
      const t = $('#padd', panel).value.trim();
      if (!t) return;
      pack.custom.push({ id: 'c' + Date.now().toString(36), text: t });
      savePack(); VIEWS.packing();
    };
    $('#preset', panel).onclick = () => { if (confirm('把打包清單全部取消勾選？自己加的項目會保留。')) { pack.done = []; savePack(); VIEWS.packing(); } };
    bindTabs();
  },
};

function dayCard(d) {
  return `<button class="card day" data-day="${d.n}" style="--c:${DAY_COLORS[d.n - 1]}">
    <span class="dn">D${d.n}</span>
    <span class="dt"><b>${d.title}</b><small>${d.date}${d.stay ? '・住 ' + PLACES[d.stay].name : '・返台'}</small></span>
    <span class="tag" style="background:${TONE[d.tone]}">${d.tag}</span>
  </button>`;
}

const BACK_LABELS = { ledger: '記帳', overview: '總覽', days: '每日行程', budget: '預算', snow: '雪況應變', stays: '住宿', food: '美食', tasks: '任務', info: '資訊' };
function openDay(n) {
  // 從清單頁進來時記住返回目標；在各天之間切換（D3→D5）則沿用
  if (!current || !current.startsWith('days:')) {
    if (current === 'place' && lastPlace) { const k = lastPlace; back = { label: PLACES[k].name, go: () => openPlace(k) }; }
    else if (current && VIEWS[current]) { const v = current; back = { label: BACK_LABELS[v], go: () => VIEWS[v]() }; }
    else back = { label: '每日行程', go: () => VIEWS.days() };
  }
  const d = DAYS[n - 1];
  world.highlightDay(n);
  show('days:' + n, `
    <div class="day-head" style="--c:${DAY_COLORS[n - 1]}">
      <div><span class="tag" style="background:${TONE[d.tone]}">${d.tag}</span> <span class="muted">${d.date}</span></div>
      <div class="cost">本日人均 <b>${yen(dayCost(n))}</b> ≈ ${twd(dayCost(n))}</div>
      <div class="pager">${n > 1 ? `<button data-day="${n - 1}">← D${n - 1}</button>` : '<span></span>'}${n < 8 ? `<button data-day="${n + 1}">D${n + 1} →</button>` : ''}</div>
    </div>
    ${n === todayN() ? todayCard(n) : ''}
    ${d.checkpoint ? `<div class="checkpoint">⏰ <b>Checkpoint</b>　${d.checkpoint.when} → ${d.checkpoint.act}</div>` : ''}
    <div class="timeline">${d.blocks.map((b) => `
      <div class="tl"><span class="tl-i">${b.icon}</span><div><b>${b.title}</b>${b.items.length ? `<ul>${b.items.map((i) => `<li>${i}</li>`).join('')}</ul>` : ''}</div></div>`).join('')}
    </div>
    <div class="note">💡 ${d.tip}</div>
    ${d.extra ? `<div class="note">🏮 ${d.extra}</div>` : ''}
    ${d.snow ? `<div class="note snow">❄️ 下雪時：${d.snow}</div>` : ''}
    <h3>景點意義與注意事項</h3>
    ${d.spots.map((s) => `<details class="card spot"><summary><b>${s.name}</b>${s.badge ? `<span class="badge">${s.badge}</span>` : ''}</summary>
      <p>${s.why}</p><ul>${s.notes.map((x) => `<li>${x}</li>`).join('')}</ul></details>`).join('')}
    <h3>路線（點擊開啟 Google 地圖導航）</h3>
    ${d.routes.map((r, i) => `<a class="card route" href="${gmap(r)}" target="_blank" rel="noopener"><span class="rn">${i + 1}</span><span>${r.from} → ${r.to}</span><span class="rm">${r.m === 'walk' ? '🚶' : '🚗'} ${r.t}</span></a>`).join('')}
    <div class="muted small">Google 地圖一般路況估計，未含積雪，冬季請再加 30–50%。</div>
    <h3>路線截圖</h3>
    <div class="shots">${d.shots.map((s, i) => `<img data-zoom src="img/routes/shot${s}.jpg" alt="Day ${n} 路線 ${i + 1}" loading="lazy">`).join('')}</div>
  `, `${n === todayN() ? '📍今天 ' : ''}Day ${n}｜${d.title}`);
}

function openPlace(key) {
  const days = DAYS.filter((d) => d.stops.includes(key));
  world.selectPlace(key);
  world.flyToPlace(key, 18);
  if (days.length === 1) return openDay(days[0].n);
  lastPlace = key;
  const stay = STAYS.find((s) => s.place === key);
  const food = FOOD.find((f) => f.place === key);
  show('place', `
    ${stay ? `<div class="card stay"><div class="stay-h"><span class="badge">${stay.days}</span><span class="nights">${stay.nights} 晚</span></div>
      <a class="stay-n" href="${esc(stay.url)}" target="_blank" rel="noopener">🛏 ${stay.name} ↗</a><div class="price">${stay.price}</div><div class="muted">${stay.note}</div></div>` : ''}
    <h3>相關行程</h3>${days.map(dayCard).join('')}
    ${food ? `<h3>在地美食</h3>${food.items.map(([n, d]) => `<div class="card food"><b>${n}</b><small>${d}</small></div>`).join('')}` : ''}
  `, '📍 ' + PLACES[key].name);
}

// ---------- 左側選單 / 右側控制 ----------
document.querySelectorAll('.rail button').forEach((b) => (b.onclick = () => {
  if (current && current.split(':')[0] === b.dataset.view) return closePanel();
  world.highlightDay(null);
  if (b.dataset.view !== 'days') world.home();
  VIEWS[b.dataset.view]();
}));
$('#zin').onclick = () => world.zoom(0.7);
$('#zout').onclick = () => world.zoom(1.4);
$('#home').onclick = () => { world.home(); world.highlightDay(null); };
$('#play').onclick = (e) => { world.setAnimate(!world.animate); e.currentTarget.textContent = world.animate ? '⏸' : '▶'; };
const TOD = [['day', '☀️'], ['dusk', '🌆'], ['night', '🌙']];
$('#tod').onclick = (e) => { const i = (TOD.findIndex(([k]) => k === world.time) + 1) % 3; world.setTime(TOD[i][0]); e.currentTarget.textContent = TOD[i][1]; };
let snowOn = true;
$('#snowbtn').onclick = (e) => { snowOn = !snowOn; world.setSnow(snowOn); e.currentTarget.classList.toggle('off', !snowOn); };

// ---------- 搜尋 ----------
const index = [
  ...Object.entries(PLACES).map(([k, p]) => ({ label: p.name, sub: '地點', go: () => openPlace(k) })),
  ...DAYS.flatMap((d) => d.spots.map((s) => ({ label: s.name, sub: `Day ${d.n}・景點`, go: () => openDay(d.n) }))),
  ...STAYS.map((s) => ({ label: s.name, sub: `${s.days}・住宿`, go: () => openPlace(s.place) })),
  ...FOOD.flatMap((f) => f.items.map(([n]) => ({ label: n, sub: `${f.area}・美食`, go: () => VIEWS.food() }))),
];
const search = $('#search'), results = $('#results');
search.oninput = () => {
  const q = search.value.trim().toLowerCase();
  if (!q) { results.hidden = true; return; }
  const hits = index.filter((i) => i.label.toLowerCase().includes(q)).slice(0, 8);
  results.innerHTML = hits.length ? hits.map((h, i) => `<button data-i="${index.indexOf(h)}">${h.label}<small>${h.sub}</small></button>`).join('') : '<div class="empty">找不到</div>';
  results.hidden = false;
  results.querySelectorAll('button').forEach((b) => (b.onclick = () => { index[+b.dataset.i].go(); results.hidden = true; search.value = ''; }));
};
document.addEventListener('click', (e) => { if (!e.target.closest('.search')) results.hidden = true; });

// ---------- Lightbox ----------
function openLightbox(src, alt) {
  const lb = $('#lightbox');
  lb.innerHTML = `<img src="${src}" alt="${esc(alt)}"><div>${esc(alt)}</div>`;
  lb.hidden = false; lb.onclick = () => (lb.hidden = true);
}
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { $('#lightbox').hidden = true; } });

// ---------- 底部狀態列 ----------
const dayChips = $('#daychips');
dayChips.innerHTML = DAYS.map((d) => `<button data-day="${d.n}" style="--c:${DAY_COLORS[d.n - 1]}" title="${d.title}">D${d.n}</button>`).join('');
dayChips.querySelectorAll('button').forEach((b) => { b.onclick = () => openDay(+b.dataset.day); b.classList.toggle('today', +b.dataset.day === todayN()); });
let lastDay = 0;
world.onCarMove((t) => {
  const n = world.dayAtCar(t);
  if (n === lastDay) return;
  lastDay = n;
  dayChips.querySelectorAll('button').forEach((b) => b.classList.toggle('car', +b.dataset.day === n));
  $('#carinfo').textContent = `🚗 模擬中：Day ${n} ${DAYS[n - 1].title}`;
});
function renderStatus() {
  const pct = Math.round((doneSet.size / TASKS.length) * 100);
  $('#pct').textContent = pct + '%';
  $('#pctbar').style.width = pct + '%';
  const d = daysUntil(TRIP.start), g = daysUntil(TRIP.ghibliSale);
  const tn = todayN();
  $('#countdown').innerHTML = (tn ? `📍 旅行中・今天 <b>Day ${tn}</b>` : d > 0 ? `✈️ 距出發 <b>${d}</b> 天` : '🏠 旅程結束') + (g >= 0 && !doneSet.has('ghibli') ? `　🎟️ 吉卜力搶票 <b>${g}</b> 天後（11/10 13:00）` : '');
  const next = [...TASKS].filter((t) => !doneSet.has(t.id)).sort((a, b) => a.due.localeCompare(b.due))[0];
  $('#nexttask').textContent = next ? `下一件事：${next.text.split('（')[0]}（${next.due.slice(5).replace('-', '/')}）` : '行前任務全部完成 🎉';
  $('#taskdot').textContent = TASKS.length - doneSet.size;
}
$('#nexttask').onclick = () => VIEWS.tasks();
renderStatus();

// 打開別人分享的帳本連結：先問過再載入，然後把網址上的資料拿掉
{
  const shared = ledger.parse(location.hash);
  if (location.hash.includes('ledger=')) {
    history.replaceState(null, '', location.pathname + location.search);
    if (!shared) alert('這個帳本連結讀不出來，可能被截斷了。請對方重新分享一次。');
    else if (confirm(`載入分享的帳本？（${shared.items.length} 筆紀錄）\n這會取代這台手機上原本的 ${ledger.data.items.length} 筆紀錄。`)) { ledger.replace(shared); VIEWS.ledger(); }
  }
}

// 旅行期間：一打開就直接顯示今天，場景跟著日本時間切換白天／黃昏／夜晚
if (todayN() && current !== 'ledger') {
  back = { label: '每日行程', go: () => VIEWS.days() };
  openDay(todayN());
  $('#countdown').style.cursor = 'pointer';
  $('#countdown').onclick = () => openDay(todayN());
  if (!TODAY_Q) {
    const h = +new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Tokyo', hour: '2-digit', hour12: false }).format(new Date());
    const i = h >= 18 || h < 6 ? 2 : h >= 16 ? 1 : 0;
    world.setTime(TOD[i][0]); $('#tod').textContent = TOD[i][1];
  }
}

// ---------- 離線（Service Worker） ----------
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  // 新版 service worker 接手時自動重新整理一次，讓更新立刻生效
  const hadController = !!navigator.serviceWorker.controller;
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController && !reloaded) { reloaded = true; location.reload(); } });
  navigator.serviceWorker.register('sw.js');
}

// ---------- 旅行時光機（切換行程） ----------
const tripBtn = $('#tripBtn'), tripMenu = $('#tripMenu');
document.title = `Trip World — ${ACTIVE.title}`;
tripBtn.innerHTML = `<span class="flag" style="--fc:${ACTIVE.color}">${ACTIVE.country}</span><b>${ACTIVE.title}</b><span class="dates">${fmtRange(ACTIVE)}</span><em>${ACTIVE.length}</em><i class="caret">▾</i>`;
function renderTripMenu() {
  const years = [...new Set(TRIPS.map((t) => t.start.slice(0, 4)))].sort().reverse();
  const totalDays = TRIPS.reduce((a, t) => a + Math.round((new Date(t.end) - new Date(t.start)) / 86400000) + 1, 0);
  tripMenu.innerHTML = `
    <div class="tm-head"><b>🕰️ 旅行時光機</b><small>共 ${TRIPS.length} 趟・${totalDays} 天</small></div>
    ${years.map((y) => `<div class="tm-year">${y}</div>` + TRIPS.filter((t) => t.start.startsWith(y)).sort((a, b) => b.start.localeCompare(a.start)).map((t) => {
      const st = tripStatus(t), on = t.id === ACTIVE.id;
      return `<button class="tm-item ${on ? 'on' : ''}" role="option" aria-selected="${on}" data-trip="${t.id}">
        <span class="flag" style="--fc:${t.color}">${t.country}</span>
        <span class="tm-main"><b>${t.title}</b><small>${t.place}・${fmtRange(t)}・${t.length}</small></span>
        <span class="tm-st ${st.key}">${st.label}</span>${on ? '<span class="tm-check">✓</span>' : ''}
      </button>`;
    }).join('')).join('')}
    <div class="tm-add">＋ 下一趟旅程<small>把新的行程簡報交給 Claude，就會加進時光機</small></div>`;
  tripMenu.querySelectorAll('[data-trip]').forEach((b) => (b.onclick = () => {
    if (b.dataset.trip === ACTIVE.id) return toggleTripMenu(false);
    const u = new URL(location.href); u.searchParams.set('trip', b.dataset.trip); location.href = u.toString();
  }));
}
function toggleTripMenu(open = tripMenu.hidden) {
  if (open) renderTripMenu();
  tripMenu.hidden = !open; tripBtn.setAttribute('aria-expanded', String(open));
}
tripBtn.onclick = (e) => { e.stopPropagation(); toggleTripMenu(); };
document.addEventListener('click', (e) => { if (!e.target.closest('.trip-switch')) toggleTripMenu(false); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') toggleTripMenu(false); });
