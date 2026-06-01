from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from typing import List
from app.database import get_db
from app.models import PricingCommand
from app.schemas import BatchPricingRequest, PricingCommandResponse
from app.services.pricing import PricingService

router = APIRouter()

@router.post("/pricing/batch")
async def trigger_batch_pricing(request: BatchPricingRequest, db: AsyncSession = Depends(get_db)):
    """
    發送批量價格調整指令至多個分館與房型
    """
    if not request.branch_ids:
        raise HTTPException(status_code=400, detail="必須指定至少一個分館 ID")
    if not request.hq_room_types:
        raise HTTPException(status_code=400, detail="必須指定至少一個標準房型代碼")
    if request.start_date > request.end_date:
        raise HTTPException(status_code=400, detail="開始日期不得大於結束日期")
        
    summary = await PricingService.execute_batch_pricing(db, request)
    return {"message": "調價作業已完成", "summary": summary}

@router.get("/pricing/logs", response_model=List[PricingCommandResponse])
async def get_pricing_logs(db: AsyncSession = Depends(get_db)):
    """
    獲取操作審計日誌
    """
    result = await db.execute(select(PricingCommand).order_by(PricingCommand.created_at.desc()))
    return result.scalars().all()
