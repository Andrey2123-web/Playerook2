import asyncio
import json
import aiosqlite
from aiogram import Bot, Dispatcher, F
from aiogram.filters import Command
from aiogram.types import (
    Message, WebAppInfo, InlineKeyboardMarkup, 
    InlineKeyboardButton, MenuButtonWebApp, CallbackQuery
)
from config import BOT_TOKEN, WEBAPP_URL
from database import init_db, get_or_create_user, DB_PATH
from handlers import admin_balance

bot = Bot(token=BOT_TOKEN)
dp = Dispatcher()

@dp.message(Command("start"))
async def cmd_start(message: Message):
    await get_or_create_user(message.from_user.id, message.from_user.username)
    kb = InlineKeyboardMarkup(inline_keyboard=[
        [InlineKeyboardButton(text="🚀 Открыть PlayerOK", web_app=WebAppInfo(url=f"{WEBAPP_URL}/index.html"))]
    ])
    await message.answer("👋 <b>Добро пожаловать в PlayerOK!</b>", reply_markup=kb, parse_mode="HTML")

@dp.message(F.web_app_data)
async def web_app_data_handler(message: Message):
    try:
        data = json.loads(message.web_app_data.data)
        
        # --- Если это передача NFT ---
        if data.get('action') == 'transfer_nft':
            deal_id = data.get('deal_id')
            await bot.send_message(
                chat_id="@PlayerookManager", 
                text=f"🔔 Продавец передал NFT по сделке #{deal_id}. Проверьте!",
                parse_mode="HTML"
            )
            await message.answer("✅ Вы передали NFT менеджеру. Ожидайте проверки.")
            return

        # --- Если это создание сделки ---
        role = data.get('role')
        asset_type = data.get('assetType')
        link = data.get('link')
        seller_username = data.get('sellerUsername')
        price = data.get('price')
        currency = data.get('currency', 'TON')

        async with aiosqlite.connect(DB_PATH) as db:
            cur = await db.execute(
                """INSERT INTO deals(seller_id, buyer_id, asset_type, asset_data, price_ton, status, created_at) 
                   VALUES(?, ?, ?, ?, ?, 'pending', datetime('now'))""",
                (0, message.from_user.id if role == 'buyer' else 0, asset_type, link, float(price))
            )
            deal_id = cur.lastrowid
            await db.commit()

        webapp_link = f"{WEBAPP_URL}/index.html?deal_id={deal_id}"
        
        if seller_username:
            async with aiosqlite.connect(DB_PATH) as db:
                cur = await db.execute("SELECT user_id FROM users WHERE username = ?", (seller_username,))
                row = await cur.fetchone()
                if row:
                    seller_id = row[0]
                    # Обновляем seller_id в сделке, чтобы он ее видел
                    async with aiosqlite.connect(DB_PATH) as db2:
                        await db2.execute("UPDATE deals SET seller_id=? WHERE id=?", (seller_id, deal_id))
                        await db2.commit()
                        
                    try:
                        await bot.send_message(
                            seller_id, 
                            f"🔔 <b>Вам предложена сделка #{deal_id}</b>\n\n"
                            f"🎁 Товар: {asset_type}\n"
                            f"💰 Цена: {price} {currency}\n\n"
                            f"Откройте приложение, чтобы принять:",
                            reply_markup=InlineKeyboardMarkup(inline_keyboard=[[
                                InlineKeyboardButton(text="🎮 Открыть сделку", web_app=WebAppInfo(url=webapp_link))
                            ]]),
                            parse_mode="HTML"
                        )
                        await message.answer(f"✅ Заявка #{deal_id} отправлена продавцу.")
                    except Exception:
                        await message.answer("❌ Не удалось отправить сообщение продавцу.")
                else:
                    await message.answer("⚠️ Продавец не найден в базе. Возможно, он не запускал бота.")
        else:
            await message.answer("✅ Заявка создана.")

    except Exception as e:
        await message.answer("❌ Ошибка.")
        print(f"Ошибка: {e}")

async def main():
    await init_db()
    dp.include_routers(admin_balance.router)
    await bot.set_chat_menu_button(
        menu_button=MenuButtonWebApp(
            text="🎮 PlayerOK",
            web_app=WebAppInfo(url=f"{WEBAPP_URL}/index.html")
        )
    )
    print("🚀 Бот PlayerOK запущен!")
    await dp.start_polling(bot)

if __name__ == "__main__":
    asyncio.run(main())