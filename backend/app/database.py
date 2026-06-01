import os
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker, AsyncSession
from sqlalchemy.orm import declarative_base
from dotenv import load_dotenv

# 讀取環境變數
load_dotenv()

# 取得資料庫連線 URL，預設使用 SQLite 非同步連線 (aiosqlite)
DATABASE_URL = os.getenv("DATABASE_URL", "sqlite+aiosqlite:///./hotel_crs.db")

# 建立 SQLAlchemy 非同步引擎
engine = create_async_engine(
    DATABASE_URL,
    connect_args={"check_same_thread": False} if "sqlite" in DATABASE_URL else {},
    echo=True, # 開發階段輸出 SQL 指令以利排錯
)

# 建立非同步 Session 工廠
SessionLocal = async_sessionmaker(
    bind=engine,
    class_=AsyncSession,
    expire_on_commit=False,
)

# 定義 ORM 基礎模型
Base = declarative_base()

# 依賴注入：獲取資料庫 Session
async def get_db():
    async with SessionLocal() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise
        finally:
            await session.close()
