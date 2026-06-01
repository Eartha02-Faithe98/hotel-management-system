import httpx
from datetime import date
from typing import List, Dict, Any, Optional

class PMSClient:
    """
    與分館 PMS 進行 API 通訊的 Client 類別
    """
    
    @staticmethod
    async def get_inventory(api_endpoint: str, api_key: str) -> List[Dict[str, Any]]:
        """
        向分館 PMS 獲取最新房量庫存
        """
        url = f"{api_endpoint.rstrip('/')}/api/v1/pms/inventory"
        headers = {"X-API-KEY": api_key}
        
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.get(url, headers=headers)
            response.raise_for_status()
            return response.json()

    @staticmethod
    async def update_price(
        api_endpoint: str, 
        api_key: str, 
        branch_room_type: str, 
        target_date: date, 
        price: float
    ) -> bool:
        """
        將調價指令下發至分館 PMS
        """
        url = f"{api_endpoint.rstrip('/')}/api/v1/pms/pricing"
        headers = {
            "X-API-KEY": api_key,
            "Content-Type": "application/json"
        }
        payload = {
            "room_type": branch_room_type,
            "target_date": target_date.isoformat(),
            "price": price
        }
        
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.post(url, headers=headers, json=payload)
            response.raise_for_status()
            data = response.json()
            return data.get("status") == "success"
