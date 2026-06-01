from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.database import engine, Base
from app.routers import branches, inventory, pricing

app = FastAPI(
    title="大型連鎖飯店中央庫存管理系統 (CRS) API",
    description="本 API 用作中央對接各分館 PMS 進行庫存聚合及批量房價調控",
    version="1.0.0"
)

# 設定 CORS 允許前端 React (Vite) 的跨網域請求
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # 生產環境應限制為具體網域
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 註冊 API 路由
app.include_router(branches.router, prefix="/api/v1", tags=["Branches & Mappings"])
app.include_router(inventory.router, prefix="/api/v1", tags=["Inventory Sync"])
app.include_router(pricing.router, prefix="/api/v1", tags=["Pricing Control"])

# 應用程式啟動事件：自動建立 SQLite 資料表
@app.on_event("startup")
async def startup_event():
    async with engine.begin() as conn:
        # 自動建立所有 Base 模型定義的資料表
        await conn.run_sync(Base.metadata.create_all)

@app.get("/")
def read_root():
    return {
        "status": "online",
        "system": "Hotel Central Reservation System (CRS) MVP",
        "docs": "/docs"
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True)
