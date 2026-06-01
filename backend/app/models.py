from datetime import datetime, date
from sqlalchemy import Column, Integer, String, ForeignKey, Date, DateTime, Float
from sqlalchemy.orm import relationship
from app.database import Base

class Branch(Base):
    """
    分館資訊表
    """
    __tablename__ = "branches"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, unique=True, nullable=False, index=True)
    api_endpoint = Column(String, nullable=False)
    api_key = Column(String, nullable=False)
    status = Column(String, nullable=False, default="active") # active, inactive

    # 關聯關係
    mappings = relationship("RoomTypeMapping", back_populates="branch", cascade="all, delete-orphan")
    inventories = relationship("Inventory", back_populates="branch", cascade="all, delete-orphan")
    pricing_commands = relationship("PricingCommand", back_populates="branch", cascade="all, delete-orphan")


class RoomTypeMapping(Base):
    """
    房型映射表
    將分館自定義房型 (如：豪華雙人房) 映射至總部標準代碼 (如：DLX)
    """
    __tablename__ = "room_type_mappings"

    id = Column(Integer, primary_key=True, index=True)
    branch_id = Column(Integer, ForeignKey("branches.id", ondelete="CASCADE"), nullable=False)
    hq_room_type = Column(String, nullable=False) # HQ 標準代碼，如 STD, DLX
    branch_room_type = Column(String, nullable=False) # 分館原始名稱，如 豪華雙人房

    # 關聯關係
    branch = relationship("Branch", back_populates="mappings")


class Inventory(Base):
    """
    庫存快照表
    """
    __tablename__ = "inventories"

    id = Column(Integer, primary_key=True, index=True)
    branch_id = Column(Integer, ForeignKey("branches.id", ondelete="CASCADE"), nullable=False)
    hq_room_type = Column(String, nullable=False)
    stay_date = Column(Date, nullable=False) # 住房日期
    available_rooms = Column(Integer, nullable=False, default=0) # 剩餘房量
    updated_at = Column(DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow) # 最後同步時間

    # 關聯關係
    branch = relationship("Branch", back_populates="inventories")


class PricingCommand(Base):
    """
    價格下發記錄表
    """
    __tablename__ = "pricing_commands"

    id = Column(Integer, primary_key=True, index=True)
    branch_id = Column(Integer, ForeignKey("branches.id", ondelete="CASCADE"), nullable=False)
    target_date = Column(Date, nullable=False) # 目標日期
    hq_room_type = Column(String, nullable=False) # 房型代碼
    new_price = Column(Float, nullable=False) # 設定價格
    status = Column(String, nullable=False, default="pending") # pending, success, failed
    error_msg = Column(String, nullable=True) # 失敗時的錯誤訊息
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)

    # 關聯關係
    branch = relationship("Branch", back_populates="pricing_commands")
