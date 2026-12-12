const tg = window.Telegram.WebApp;
if (tg) {
  tg.ready();
  tg.expand();
  if (tg.setHeaderColor) tg.setHeaderColor('#09090b');
  if (tg.setBackgroundColor) tg.setBackgroundColor('#09090b');
}

// --- 1. ПРОФИЛЬ ---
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
} catch (e) {
  console.log("Ошибка профиля:", e);
}

// --- 2. БАЛАНС (Связь с API) ---
const API_URL = "https://glider-hardening-shining.ngrok-free.dev"; // Твоя ссылка ngrok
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

// Загружаем баланс с сервера (если сервер выключен, покажет 0)
async function loadBalance(userId) {
  try {
    const res = await fetch(`${API_URL}/api/balance/${userId}`);
    if (res.ok) {
      balances = await res.json();
    }
  } catch (e) {
    console.log("API недоступно, показываем 0");
  }
  window.updateBalanceUI();
}

const userId = tg.initDataUnsafe?.user?.id || 123456789;
loadBalance(userId);

// Переключение валют
document.querySelectorAll('.chip').forEach(chip => {
  chip.addEventListener('click', () => {
    document.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
    chip.classList.add('active');
    current = chip.dataset.curr;
    window.updateBalanceUI();
    if (tg && tg.HapticFeedback) tg.HapticFeedback.selectionChanged();
  });
});

// --- 3. НАВИГАЦИЯ (КНОПКИ СНИЗУ) ---
window.switchScreen = function(screenName) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  const target = document.getElementById(`screen-${screenName}`);
  if (target) target.classList.add('active');
  
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  const activeNav = document.querySelector(`.nav-item[data-screen="${screenName}"]`);
  if (activeNav) activeNav.classList.add('active');
};

// --- 4. МОДАЛКИ ---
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

// --- 5. МАСТЕР СДЕЛКИ ---
let dealData = { role: '', assetType: '', link: '', price: '', currency: 'TON' };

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

// Кнопка «Передать»
document.getElementById('send-nft-btn').onclick = () => {
  const link = document.getElementById('asset-link').value.trim();
  const price = document.getElementById('asset-price').value.trim();
  const currency = document.getElementById('asset-currency').value;
  if (!link || !price) return alert('Заполните поля');

  dealData.link = link;
  dealData.price = price;
  dealData.currency = currency;
  
  if (tg && tg.sendData) {
    tg.sendData(JSON.stringify(dealData));
    if (tg.close) tg.close();
  } else {
    alert("Отправка доступна только в Telegram");
  }
};