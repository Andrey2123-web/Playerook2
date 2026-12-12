from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import aiosqlite
from database import DB_PATH

app = FastAPI()
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

@app.get("/api/balance/{user_id}")
async def get_balance_api(user_id: int):
    async with aiosqlite.connect(DB_PATH) as db:
        db.row_factory = aiosqlite.Row
        cur = await db.execute("SELECT * FROM balances WHERE user_id=?", (user_id,))
        row = await cur.fetchone()
        if not row: return {"kzt": 0, "rub": 0, "uah": 0, "usd": 0, "stars": 0, "ton": 0}
        return {k: row[k] for k in ("kzt", "rub", "uah", "usd", "stars", "ton")}

@app.get("/api/deals/{user_id}")
async def get_user_deals(user_id: int):
    async with aiosqlite.connect(DB_PATH) as db:
        db.row_factory = aiosqlite.Row
        cur = await db.execute(
            "SELECT * FROM deals WHERE (seller_id=? OR buyer_id=?) AND status != 'rejected' ORDER BY id DESC",
            (user_id, user_id)
        )
        rows = await cur.fetchall()
        return [dict(r) for r in rows]