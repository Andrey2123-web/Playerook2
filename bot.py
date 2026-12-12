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
        role = data.get('role')
        asset_type = data.get('assetType')
        link = data.get('link')
        seller_username = data.get('sellerUsername')
        price = data.get('price')
        currency = data.get('currency', 'TON')

        if role == 'buyer' and not seller_username:
            return await message.answer("❌ Ошибка: не указан юзернейм продавца.")

        async with aiosqlite.connect(DB_PATH) as db:
            cur = await db.execute(
                """INSERT INTO deals(seller_id, buyer_id, asset_type, asset_data, price_ton, status, created_at) 
                   VALUES(?, ?, ?, ?, ?, 'pending', datetime('now'))""",
                (
                    0 if role == 'buyer' else message.from_user.id,
                    message.from_user.id if role == 'buyer' else 0,
                    asset_type,
                    link,
                    float(price)
                )
            )
            deal_id = cur.lastrowid
            await db.commit()

        text = (
            f"🔔 <b>Новая заявка #{deal_id}</b>\n\n"
            f"👤 Покупатель: @{message.from_user.username or 'нет'}\n"
            f"🎁 Товар: {asset_type}\n"
            f"🔗 Ссылка: {link}\n"
            f"💰 Цена: {price} {currency}"
        )

        kb = InlineKeyboardMarkup(inline_keyboard=[
            [
                InlineKeyboardButton(text="✅ Принять", callback_data=f"accept_{deal_id}"),
                InlineKeyboardButton(text="❌ Отклонить", callback_data=f"reject_{deal_id}")
            ]
        ])

        if seller_username:
            async with aiosqlite.connect(DB_PATH) as db:
                cur = await db.execute("SELECT user_id FROM users WHERE username = ?", (seller_username,))
                row = await cur.fetchone()
                if row:
                    seller_id = row[0]
                    try:
                        await bot.send_message(seller_id, text, reply_markup=kb, parse_mode="HTML")
                        await message.answer(f"✅ Заявка #{deal_id} отправлена продавцу @{seller_username}.")
                    except Exception:
                        await message.answer("❌ Не удалось отправить сообщение продавцу. Возможно, он не запускал бота.")
                else:
                    await bot.send_message(chat_id="@PlayerookManager", text=f"⚠️ Продавец @{seller_username} не найден в боте.\n\n{text}", reply_markup=kb, parse_mode="HTML")
                    await message.answer("⚠️ Продавец не найден, заявка отправлена менеджеру.")
        else:
            await bot.send_message(chat_id="@PlayerookManager", text=text, reply_markup=kb, parse_mode="HTML")
            await message.answer(f"✅ Заявка #{deal_id} отправлена.")

    except Exception as e:
        await message.answer("❌ Ошибка при обработке заявки.")
        print(f"Ошибка: {e}")

@dp.callback_query(F.data.startswith("accept_"))
async def accept_deal(cb: CallbackQuery):
    deal_id = int(cb.data.split("_")[1])
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute("UPDATE deals SET status='escrow' WHERE id=?", (deal_id,))
        await db.commit()
    await cb.message.edit_text(f"✅ Вы приняли сделку #{deal_id}. Ожидайте оплату от покупателя.")
    await cb.answer("Сделка принята")

@dp.callback_query(F.data.startswith("reject_"))
async def reject_deal(cb: CallbackQuery):
    deal_id = int(cb.data.split("_")[1])
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute("UPDATE deals SET status='rejected' WHERE id=?", (deal_id,))
        await db.commit()
    await cb.message.edit_text(f"❌ Вы отклонили сделку #{deal_id}.")
    await cb.answer("Сделка отклонена")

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