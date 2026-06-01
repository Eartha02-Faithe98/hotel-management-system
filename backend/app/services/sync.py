from datetime import datetime
from sqlalchemy import select, delete
from sqlalchemy.ext.asyncio import AsyncSession
from app.models import Branch, RoomTypeMapping, Inventory
from app.services.pms_client import PMSClient
import logging

logger = logging.getLogger(__name__)

class SyncService:
    """
    負責與各分館同步庫存資訊並透過房型映射儲存至 CRS 中央資料庫
    """

    @classmethod
    async def sync_branch_inventory(cls, db: AsyncSession, branch_id: int) -> bool:
        """
        執行單一分館的資料同步
        """
        try:
            # 1. 取得分館資訊
            result = await db.execute(select(Branch).where(Branch.id == branch_id))
            branch = result.scalar_one_or_none()
            if not branch or branch.status != "active":
                logger.warning(f"分館 ID {branch_id} 不存在或處於停用狀態")
                return False

            # 2. 獲取該分館的所有房型映射
            mapping_result = await db.execute(
                select(RoomTypeMapping).where(RoomTypeMapping.branch_id == branch_id)
            )
            mappings = mapping_result.scalars().all()
            # 建立對照字典: { branch_room_type: hq_room_type }
            mapping_dict = {m.branch_room_type: m.hq_room_type for m in mappings}

            if not mapping_dict:
                logger.warning(f"分館 ID {branch_id} ({branch.name}) 尚未設定任何房型對照 Mapping")
                return False

            # 3. 呼叫分館 PMS API 抓取庫存
            pms_data = await PMSClient.get_inventory(branch.api_endpoint, branch.api_key)

            # 4. 清除舊有的庫存快照
            await db.execute(delete(Inventory).where(Inventory.branch_id == branch_id))

            # 5. 資料標準化與持久化
            for item in pms_data:
                branch_room_type = item.get("room_type")
                # 尋找映射：如果分館傳過來的房型有設定對照，才匯入
                if branch_room_type in mapping_dict:
                    hq_room_type = mapping_dict[branch_room_type]
                    stay_date = datetime.strptime(item.get("date"), "%Y-%m-%d").date()
                    available_rooms = int(item.get("available", 0))

                    new_inv = Inventory(
                        branch_id=branch_id,
                        hq_room_type=hq_room_type,
                        stay_date=stay_date,
                        available_rooms=available_rooms,
                        updated_at=datetime.utcnow()
                    )
                    db.add(new_inv)

            await db.commit()
            logger.info(f"成功同步分館 {branch.name} (ID: {branch_id}) 的庫存資料")
            return True

        except Exception as e:
            await db.rollback()
            logger.error(f"同步分館 ID {branch_id} 庫存時發生錯誤: {str(e)}")
            return False

    @classmethod
    async def sync_all_branches(cls, db: AsyncSession) -> dict:
        """
        遍歷同步所有啟用的分館
        """
        result = await db.execute(select(Branch).where(Branch.status == "active"))
        active_branches = result.scalars().all()

        summary = {
            "total_active": len(active_branches),
            "success_count": 0,
            "failed_count": 0,
            "details": {}
        }

        for branch in active_branches:
            success = await cls.sync_branch_inventory(db, branch.id)
            if success:
                summary["success_count"] += 1
                summary["details"][branch.name] = "success"
            else:
                summary["failed_count"] += 1
                summary["details"][branch.name] = "failed"

        return summary
