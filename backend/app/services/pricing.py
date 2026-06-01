import asyncio
from datetime import date, timedelta
from sqlalchemy import select, and_
from sqlalchemy.ext.asyncio import AsyncSession
from app.models import Branch, RoomTypeMapping, PricingCommand
from app.services.pms_client import PMSClient
from app.schemas import BatchPricingRequest
import logging

logger = logging.getLogger(__name__)

def retry_async(retries: int = 3, delay: float = 1.0):
    """
    簡單的重試裝飾器，用來對接外部 PMS 時避免網路瞬斷
    """
    def decorator(func):
        async def wrapper(*args, **kwargs):
            last_err = None
            curr_delay = delay
            for attempt in range(retries):
                try:
                    return await func(*args, **kwargs)
                except Exception as e:
                    last_err = e
                    logger.warning(f"嘗試執行 {func.__name__} 失敗 (次數 {attempt+1}/{retries}): {str(e)}")
                    if attempt < retries - 1:
                        await asyncio.sleep(curr_delay)
                        curr_delay *= 2 # 指數型退避
            raise last_err
        return wrapper
    return decorator

class PricingService:
    """
    房價管控核心模組
    """

    @classmethod
    @retry_async(retries=3, delay=1.0)
    async def _send_price_to_pms(
        cls, 
        api_endpoint: str, 
        api_key: str, 
        branch_room_type: str, 
        target_date: date, 
        price: float
    ) -> bool:
        """
        以重試機制下發價格給 PMS
        """
        return await PMSClient.update_price(
            api_endpoint=api_endpoint,
            api_key=api_key,
            branch_room_type=branch_room_type,
            target_date=target_date,
            price=price
        )

    @classmethod
    async def execute_batch_pricing(cls, db: AsyncSession, request: BatchPricingRequest) -> dict:
        """
        批量下發調價指令
        """
        summary = {
            "total_commands": 0,
            "success_count": 0,
            "failed_count": 0,
            "details": []
        }

        # 計算日期區間中的所有天數
        date_list = []
        curr_date = request.start_date
        while curr_date <= request.end_date:
            date_list.append(curr_date)
            curr_date += timedelta(days=1)

        # 遍歷所有選定的分館與房型
        for branch_id in request.branch_ids:
            # 1. 取得分館資訊
            result = await db.execute(select(Branch).where(Branch.id == branch_id))
            branch = result.scalar_one_or_none()
            if not branch or branch.status != "active":
                continue

            # 2. 獲取該分館的映射以得知對應的分館房型名稱
            mapping_result = await db.execute(
                select(RoomTypeMapping).where(
                    and_(
                        RoomTypeMapping.branch_id == branch_id,
                        RoomTypeMapping.hq_room_type.in_(request.hq_room_types)
                    )
                )
            )
            mappings = mapping_result.scalars().all()
            hq_to_branch_map = {m.hq_room_type: m.branch_room_type for m in mappings}

            for hq_type in request.hq_room_types:
                # 若該分館沒有對照該標準房型，則跳過該房型
                if hq_type not in hq_to_branch_map:
                    continue

                branch_room_type = hq_to_branch_map[hq_type]

                for target_date in date_list:
                    summary["total_commands"] += 1
                    
                    # 3. 建立並保存調價指令記錄 (狀態先設為 pending)
                    command = PricingCommand(
                        branch_id=branch_id,
                        target_date=target_date,
                        hq_room_type=hq_type,
                        new_price=request.price,
                        status="pending"
                    )
                    db.add(command)
                    await db.flush() # 取得 ID

                    try:
                        # 4. 下發調價指令至分館 PMS
                        success = await cls._send_price_to_pms(
                            api_endpoint=branch.api_endpoint,
                            api_key=branch.api_key,
                            branch_room_type=branch_room_type,
                            target_date=target_date,
                            price=request.price
                        )
                        
                        if success:
                            command.status = "success"
                            summary["success_count"] += 1
                        else:
                            command.status = "failed"
                            command.error_msg = "分館 PMS 未成功處理調價請求"
                            summary["failed_count"] += 1

                    except Exception as e:
                        command.status = "failed"
                        command.error_msg = f"下發過程中發生錯誤: {str(e)}"
                        summary["failed_count"] += 1

                    summary["details"].append({
                        "branch_name": branch.name,
                        "date": target_date.isoformat(),
                        "room_type": hq_type,
                        "status": command.status,
                        "error": command.error_msg
                    })

        await db.commit()
        return summary
