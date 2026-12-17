const tg = window.Telegram.WebApp;
if (tg) {
  tg.ready();
  tg.expand();
  if (tg.setHeaderColor) tg.setHeaderColor('#09090b');
  if (tg.setBackgroundColor) tg.setBackgroundColor('#09090b');
}

// Ссылка на API (из ngrok)
const API_URL = "https://glider-hardening-shining.ngrok-free.dev";

const headers = {
  "ngrok-skip-browser-warning": "69420",
  "Content-Type": "application/json"
};

// --- ПРОФИЛЬ ---
try {
  const user = tg.initDataUnsafe?.user;
  if (user) {
    document.getElementById('user-name').textContent = user.username ? `@${user.username}` : (user.first_name || 'Пользователь');
    document.getElementById('user-id').textContent = `ID: ${user.id}`;
    const photoDiv = document.getElementById('user-photo');
    if (user.photo_url) {
      photoDiv.innerHTML = `<img src="${user.photo_url}" style="width:100%; height:100%; border-radius:50%; object-fit:cover;">`;
    } else {
      photoDiv.textContent = (user.first_name || 'U')[0].toUpperCase();
    }
  } else {
    document.getElementById('user-name').textContent = '@playerok_user';
    document.getElementById('user-id').textContent = 'ID: 123456789';
    document.getElementById('user-photo').textContent = 'P';
  }
} catch (e) { console.log("Ошибка профиля:", e); }

// --- БАЛАНС ---
let balances = { kzt: 0, rub: 0, uah: 0, usd: 0, stars: 0, ton: 0 };
const symbols = { kzt: '₸', rub: '₽', uah: '₴', usd: '$', stars: '★', ton: '♦' };
let current = 'kzt';

window.updateBalanceUI = function() {
  const amountEl = document.getElementById('balance-amount');
  const symbolEl = document.getElementById('balance-symbol');
  if (amountEl && symbolEl) {
    amountEl.textContent = new Intl.NumberFormat('ru-RU').format(balances[current]);
    symbolEl.textContent = symbols[current];
  }
};

async function loadBalance(userId) {
  try {
    const res = await fetch(`${API_URL}/api/balance/${userId}`, { headers });
    if (res.ok) balances = await res.json();
  } catch (e) { console.log("API для баланса выключено"); }
  window.updateBalanceUI();
}

const userId = tg.initDataUnsafe?.user?.id || 123456789;
loadBalance(userId);

document.querySelectorAll('.chip').forEach(chip => {
  chip.addEventListener('click', () => {
    document.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
    chip.classList.add('active');
    current = chip.dataset.curr;
    window.updateBalanceUI();
    if (tg && tg.HapticFeedback) tg.HapticFeedback.selectionChanged();
  });
});

// --- НАВИГАЦИЯ ---
window.switchScreen = function(screenName) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  const target = document.getElementById(`screen-${screenName}`);
  if (target) target.classList.add('active');
  
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  const activeNav = document.querySelector(`.nav-item[data-screen="${screenName}"]`);
  if (activeNav) activeNav.classList.add('active');
};

// --- МОДАЛКИ ---
window.openDealModal = function() {
  document.getElementById('modal-deal').classList.add('active');
  document.querySelectorAll('.deal-step').forEach(el => el.style.display = 'none');
  document.getElementById('deal-step-1').style.display = 'block';
};
window.openDepositModal = function() { document.getElementById('modal-deposit').classList.add('active'); };
window.openWithdrawModal = function() { document.getElementById('modal-withdraw').classList.add('active'); };
window.closeModal = function() { document.querySelectorAll('.modal-overlay').forEach(m => m.classList.remove('active')); };

document.querySelectorAll('.modal-overlay').forEach(overlay => {
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) window.closeModal();
  });
});

// --- МАСТЕР СДЕЛКИ ---
let dealData = { role: '', assetType: '', link: '', sellerUsername: '', price: '', currency: 'TON' };

window.nextDealStep = function(step, value) {
  document.querySelectorAll('.deal-step').forEach(el => el.style.display = 'none');
  if (step === 2 && value) {
    if (value === 'buyer' || value === 'seller') dealData.role = value;
    else dealData.assetType = value;
    const roleText = dealData.role === 'buyer' ? 'Я Покупатель' : 'Я Продавец';
    document.getElementById('summary-text').textContent = `${roleText} • ${dealData.assetType}`;
  }
  document.getElementById(`deal-step-${step}`).style.display = 'block';
};

document.getElementById('send-nft-btn').onclick = () => {
  const link = document.getElementById('asset-link').value.trim();
  const sellerUsername = document.getElementById('seller-username').value.trim().replace(/^@/, '').replace(/\s+/g, '');
  const price = document.getElementById('asset-price').value.trim();
  const currency = document.getElementById('asset-currency').value;
  if (!link || !sellerUsername || !price) return alert('Заполните все поля');

  dealData.link = link;
  dealData.sellerUsername = sellerUsername;
  dealData.price = price;
  dealData.currency = currency;
  
  if (tg && tg.sendData) {
    tg.sendData(JSON.stringify(dealData));
    if (tg.close) tg.close();
  } else {
    alert("Отправка доступна только в Telegram");
  }
};

// --- ЗАГРУЗКА СДЕЛОК ---
async function loadDeals() {
  const uid = tg.initDataUnsafe?.user?.id || 123456789;
  const dealsContainer = document.getElementById('deals-container');
  
  try {
    const res = await fetch(`${API_URL}/api/deals/${uid}`, { headers });
    if (!res.ok) throw new Error("Ошибка сервера");
    
    const deals = await res.json();
    
    if (deals.length === 0) {
      dealsContainer.innerHTML = '<p style="color:var(--muted);text-align:center;margin-top:20px;">Нет активных сделок</p>';
      return;
    }

    dealsContainer.innerHTML = '';
    deals.forEach(deal => {
      const badgeClass = deal.status === 'pending' ? 'status-active' : (deal.status === 'approved' ? 'status-done' : '');
      const badgeText = deal.status === 'pending' ? 'Ожидает' : (deal.status === 'approved' ? 'Завершена' : 'Спор');
      
      dealsContainer.innerHTML += `
        <div class="deal-card active-deal">
          <div class="deal-card-header">
            <span class="deal-badge ${badgeClass}">${badgeText}</span>
            <span class="deal-id">#${deal.id}</span>
          </div>
          <div class="deal-card-body">
            <h3 class="deal-title">${deal.asset_type}</h3>
            <p class="deal-subtitle">Ссылка: ${deal.asset_data}</p>
            <div class="deal-price-row">
              <span class="deal-price">${deal.price_ton} TON</span>
              ${deal.seller_id == uid && deal.status === 'pending' ? 
                `<button class="btn-small" onclick="window.sendNftToManager(${deal.id})">Передать NFT</button>` : ''}
            </div>
          </div>
        </div>
      `;
    });
  } catch (e) {
    console.log("Ошибка загрузки сделок", e);
    dealsContainer.innerHTML = '<p style="color:var(--muted);text-align:center;margin-top:20px;">Ошибка загрузки. Проверьте API.</p>';
  }
}

// --- ПЕРЕДАЧА NFT ---
window.sendNftToManager = function(dealId) {
  // 1. Отправляем данные боту
  if (tg && tg.sendData) {
    tg.sendData(JSON.stringify({ action: 'transfer_nft', deal_id: dealId }));
  }

  // 2. Открываем чат с менеджером
  try {
    if (tg && tg.openTelegramLink) {
      tg.openTelegramLink("https://t.me/PlayerookManager");
    } else {
      window.open("https://t.me/PlayerookManager", "_blank");
    }
  } catch (e) { console.log("Не удалось открыть чат:", e); }

  // 3. Красивое предупреждение
  const warningText = 
    "🎁 Передача NFT\n\n" +
    "Открыт чат с менеджером @PlayerookManager.\n\n" +
    "1. Нажмите на свой NFT-подарок в чате\n" +
    "2. Передайте его менеджеру\n" +
    "3. После передачи напишите ему «NFT передан»\n\n" +
    "Если чат не открылся — найдите @PlayerookManager вручную.";

  if (tg && tg.showAlert) {
    tg.showAlert(warningText);
  } else {
    alert(warningText);
  }
}

const urlParams = new URLSearchParams(window.location.search);
if (urlParams.has('deal_id')) {
  window.switchScreen('deals');
}
setTimeout(loadDeals, 500);