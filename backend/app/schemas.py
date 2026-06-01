from pydantic import BaseModel, ConfigDict
from datetime import date, datetime
from typing import List, Optional

# --- Branch Schemas ---
class BranchBase(BaseModel):
    name: str
    api_endpoint: str
    api_key: str
    status: str = "active"

class BranchCreate(BranchBase):
    pass

class BranchUpdate(BaseModel):
    name: Optional[str] = None
    api_endpoint: Optional[str] = None
    api_key: Optional[str] = None
    status: Optional[str] = None

class BranchResponse(BranchBase):
    id: int
    model_config = ConfigDict(from_attributes=True)

# --- RoomTypeMapping Schemas ---
class RoomTypeMappingBase(BaseModel):
    branch_id: int
    hq_room_type: str
    branch_room_type: str

class RoomTypeMappingCreate(RoomTypeMappingBase):
    pass

class RoomTypeMappingResponse(RoomTypeMappingBase):
    id: int
    model_config = ConfigDict(from_attributes=True)

# --- Inventory Schemas ---
class InventoryResponse(BaseModel):
    id: int
    branch_id: int
    hq_room_type: str
    stay_date: date
    available_rooms: int
    updated_at: datetime
    model_config = ConfigDict(from_attributes=True)

class InventorySummaryDetail(BaseModel):
    date: date
    room_type: str
    available: int

class BranchInventorySummary(BaseModel):
    branch_id: int
    branch_name: str
    data: List[InventorySummaryDetail]

# --- PricingCommand Schemas ---
class BatchPricingRequest(BaseModel):
    branch_ids: List[int]
    hq_room_types: List[str]
    start_date: date
    end_date: date
    price: float

class PricingCommandResponse(BaseModel):
    id: int
    branch_id: int
    target_date: date
    hq_room_type: str
    new_price: float
    status: str
    error_msg: Optional[str]
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)
