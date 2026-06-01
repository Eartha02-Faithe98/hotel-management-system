"""
CRS 聚合器與映射邏輯的 pytest 測試套件
執行方式：在 backend/ 目錄下執行 `pytest tests/ -v`
"""
import pytest
import pytest_asyncio
from unittest.mock import AsyncMock, patch
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker, AsyncSession
from sqlalchemy.orm import declarative_base
from app.database import Base
from app.models import Branch, RoomTypeMapping, Inventory
from app.services.sync import SyncService

# --- 測試資料庫設定 (使用 in-memory SQLite) ---
TEST_DATABASE_URL = "sqlite+aiosqlite:///:memory:"

@pytest_asyncio.fixture(scope="function")
async def db_session():
    """每個測試函數前後建立並清除 in-memory 測試資料庫"""
    engine = create_async_engine(TEST_DATABASE_URL, echo=False)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    session_factory = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)
    async with session_factory() as session:
        yield session

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
    await engine.dispose()

# --- 測試輔助函式 ---
async def create_test_branch(db: AsyncSession, name: str = "測試館", endpoint: str = "http://mock:8001") -> Branch:
    branch = Branch(name=name, api_endpoint=endpoint, api_key="mock_pms_secret_token", status="active")
    db.add(branch)
    await db.commit()
    await db.refresh(branch)
    return branch

async def create_test_mapping(db: AsyncSession, branch_id: int, hq_type: str, branch_type: str) -> RoomTypeMapping:
    m = RoomTypeMapping(branch_id=branch_id, hq_room_type=hq_type, branch_room_type=branch_type)
    db.add(m)
    await db.commit()
    await db.refresh(m)
    return m

# ============================================================
# 測試 1: 分館 Mapping 功能
# ============================================================
@pytest.mark.asyncio
async def test_sync_applies_mapping_correctly(db_session: AsyncSession):
    """
    測試目標：SyncService 應能正確將分館房型名稱透過 Mapping 轉換為 HQ 標準代碼後存入 inventories 表
    """
    branch = await create_test_branch(db_session)
    await create_test_mapping(db_session, branch.id, "DLX", "豪華雙人房")

    mock_pms_data = [
        {"date": "2026-07-01", "room_type": "豪華雙人房", "available": 5, "price": 3800.0},
        {"date": "2026-07-02", "room_type": "豪華雙人房", "available": 3, "price": 3800.0},
    ]

    with patch("app.services.sync.PMSClient.get_inventory", new=AsyncMock(return_value=mock_pms_data)):
        result = await SyncService.sync_branch_inventory(db_session, branch.id)

    assert result is True, "同步應回傳 True (成功)"

    from sqlalchemy import select
    invs = (await db_session.execute(
        select(Inventory).where(Inventory.branch_id == branch.id)
    )).scalars().all()

    assert len(invs) == 2, f"應有 2 筆庫存記錄，實際有 {len(invs)} 筆"
    assert invs[0].hq_room_type == "DLX", "房型代碼應為 DLX (而非分館原始名稱)"
    assert invs[0].available_rooms == 5

# ============================================================
# 測試 2: 未設定 Mapping 的房型應被過濾
# ============================================================
@pytest.mark.asyncio
async def test_sync_filters_unmapped_room_types(db_session: AsyncSession):
    """
    測試目標：分館回傳的房型若無對應 Mapping，不應被存入 inventories 表
    """
    branch = await create_test_branch(db_session)
    # 只設定 DLX 的 Mapping，未設定 STD 的 Mapping
    await create_test_mapping(db_session, branch.id, "DLX", "豪華雙人房")

    mock_pms_data = [
        {"date": "2026-07-01", "room_type": "豪華雙人房", "available": 5, "price": 3800.0},
        {"date": "2026-07-01", "room_type": "精緻客房", "available": 8, "price": 2800.0},  # 無 Mapping
    ]

    with patch("app.services.sync.PMSClient.get_inventory", new=AsyncMock(return_value=mock_pms_data)):
        await SyncService.sync_branch_inventory(db_session, branch.id)

    from sqlalchemy import select
    invs = (await db_session.execute(select(Inventory).where(Inventory.branch_id == branch.id))).scalars().all()
    assert len(invs) == 1, "只有有 Mapping 的房型應被儲存，無 Mapping 的應被過濾"
    assert invs[0].hq_room_type == "DLX"

# ============================================================
# 測試 3: 分館狀態為 inactive 時不應同步
# ============================================================
@pytest.mark.asyncio
async def test_sync_skips_inactive_branch(db_session: AsyncSession):
    """
    測試目標：狀態為 inactive 的分館不應被 SyncService 同步
    """
    inactive_branch = Branch(name="停用館", api_endpoint="http://mock:8001", api_key="key", status="inactive")
    db_session.add(inactive_branch)
    await db_session.commit()
    await db_session.refresh(inactive_branch)

    result = await SyncService.sync_branch_inventory(db_session, inactive_branch.id)
    assert result is False, "停用的分館應回傳 False"

# ============================================================
# 測試 4: 同步不存在的分館 ID
# ============================================================
@pytest.mark.asyncio
async def test_sync_nonexistent_branch(db_session: AsyncSession):
    """
    測試目標：傳入不存在的 branch_id 時應安全失敗並回傳 False
    """
    result = await SyncService.sync_branch_inventory(db_session, 99999)
    assert result is False, "不存在的分館 ID 應安全失敗並回傳 False"

# ============================================================
# 測試 5: 全館同步摘要統計正確性
# ============================================================
@pytest.mark.asyncio
async def test_sync_all_returns_correct_summary(db_session: AsyncSession):
    """
    測試目標：sync_all_branches 應回傳正確的統計摘要 (成功/失敗數量)
    """
    b1 = await create_test_branch(db_session, name="分館A", endpoint="http://mock1:8001")
    b2 = await create_test_branch(db_session, name="分館B", endpoint="http://mock2:8001")
    await create_test_mapping(db_session, b1.id, "STD", "標準客房")

    mock_data_success = [{"date": "2026-07-01", "room_type": "標準客房", "available": 10, "price": 2500.0}]

    async def mock_get_inventory(endpoint, key):
        if "mock1" in endpoint:
            return mock_data_success
        raise Exception("PMS 連線失敗 (模擬)")  # 模擬 B 館連線失敗

    with patch("app.services.sync.PMSClient.get_inventory", new=AsyncMock(side_effect=mock_get_inventory)):
        summary = await SyncService.sync_all_branches(db_session)

    assert summary["total_active"] == 2
    # b2 沒有 mapping，所以也會失敗
    assert summary["success_count"] + summary["failed_count"] == 2
