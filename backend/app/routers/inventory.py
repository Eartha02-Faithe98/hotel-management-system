from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from typing import List
from app.database import get_db
from app.models import Branch, Inventory
from app.schemas import BranchInventorySummary, InventorySummaryDetail
from app.services.sync import SyncService

router = APIRouter()

@router.get("/inventory/summary", response_model=List[BranchInventorySummary])
async def get_inventory_summary(db: AsyncSession = Depends(get_db)):
    """
    取得所有分館已聚合的庫存資訊摘要，若資料庫為空則觸發同步
    """
    # 讀取分館資訊
    branches_result = await db.execute(select(Branch).where(Branch.status == "active"))
    active_branches = branches_result.scalars().all()
    
    # 讀取當前所有庫存快照
    inv_result = await db.execute(select(Inventory).order_by(Inventory.stay_date, Inventory.hq_room_type))
    all_inventories = inv_result.scalars().all()
    
    # 如果完全沒有庫存資料，主動進行一次同步
    if not all_inventories and active_branches:
        await SyncService.sync_all_branches(db)
        # 重新讀取
        inv_result = await db.execute(select(Inventory).order_by(Inventory.stay_date, Inventory.hq_room_type))
        all_inventories = inv_result.scalars().all()

    # 格式化輸出
    summary_map = {}
    for branch in active_branches:
        summary_map[branch.id] = {
            "branch_id": branch.id,
            "branch_name": branch.name,
            "data": []
        }
        
    for inv in all_inventories:
        if inv.branch_id in summary_map:
            summary_map[inv.branch_id]["data"].append(
                InventorySummaryDetail(
                    date=inv.stay_date,
                    room_type=inv.hq_room_type,
                    available=inv.available_rooms
                )
            )
            
    return list(summary_map.values())

@router.post("/sync/all")
async def trigger_sync_all(db: AsyncSession = Depends(get_db)):
    """
    手動觸發同步全部分館庫存
    """
    summary = await SyncService.sync_all_branches(db)
    return {"message": "同步任務完成", "summary": summary}

@router.post("/sync/{branch_id}")
async def trigger_sync_branch(branch_id: int, db: AsyncSession = Depends(get_db)):
    """
    手動同步特定分館庫存
    """
    success = await SyncService.sync_branch_inventory(db, branch_id)
    if not success:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="同步分館庫存失敗，請檢查 API 與對照設定"
        )
    return {"message": f"分館 {branch_id} 同步成功"}
