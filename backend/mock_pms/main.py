from fastapi import FastAPI, Header, HTTPException, status
from pydantic import BaseModel
from datetime import date
from typing import List, Dict, Any
import uvicorn

app = FastAPI(title="Mock PMS API (Branch Emulator)", version="1.0.0")

# 簡單的 API Key 驗證
MOCK_API_KEY = "mock_pms_secret_token"

def verify_token(x_api_key: str = Header(...)):
    if x_api_key != MOCK_API_KEY:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="無效的 API 金鑰 (Invalid API Key)"
        )
    return x_api_key

# 模擬的房型與庫存資料
# 注意：分館 PMS 使用其自有的「原始房型名稱」而非 CRS 標準代碼
mock_inventory_db = [
    {"date": "2026-06-01", "room_type": "豪華雙人房", "available": 8, "price": 3800.0},
    {"date": "2026-06-01", "room_type": "精緻客房", "available": 5, "price": 2800.0},
    {"date": "2026-06-02", "room_type": "豪華雙人房", "available": 6, "price": 3800.0},
    {"date": "2026-06-02", "room_type": "精緻客房", "available": 3, "price": 2800.0},
    {"date": "2026-06-03", "room_type": "豪華雙人房", "available": 10, "price": 3600.0},
    {"date": "2026-06-03", "room_type": "精緻客房", "available": 12, "price": 2600.0},
]

class PriceUpdateRequest(BaseModel):
    room_type: str
    target_date: date
    price: float

@app.get("/api/v1/pms/inventory", response_model=List[Dict[str, Any]])
async def get_inventory(token: str = Header(..., alias="X-API-KEY")):
    verify_token(token)
    return mock_inventory_db

@app.post("/api/v1/pms/pricing")
async def update_price(request: PriceUpdateRequest, token: str = Header(..., alias="X-API-KEY")):
    verify_token(token)
    
    # 模擬更新分館的房價
    updated = False
    for item in mock_inventory_db:
        if item["room_type"] == request.room_type and item["date"] == str(request.target_date):
            item["price"] = request.price
            updated = True
            
    if not updated:
        # 如果不存在，則建立一筆新的模擬資料
        mock_inventory_db.append({
            "date": str(request.target_date),
            "room_type": request.room_type,
            "available": 5, # 預設可用房數
            "price": request.price
        })
        
    return {"status": "success", "message": f"成功更新 {request.room_type} 在 {request.target_date} 的價格為 {request.price}"}

if __name__ == "__main__":
    uvicorn.run("main:app", host="127.0.0.1", port=8001, reload=True)
