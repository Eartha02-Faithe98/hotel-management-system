from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, delete
from typing import List
from app.database import get_db
from app.models import Branch, RoomTypeMapping
from app.schemas import BranchCreate, BranchResponse, BranchUpdate, RoomTypeMappingCreate, RoomTypeMappingResponse

router = APIRouter()

# --- Branches API ---

@router.post("/branches", response_model=BranchResponse, status_code=status.HTTP_201_CREATED)
async def create_branch(branch: BranchCreate, db: AsyncSession = Depends(get_db)):
    # 檢查是否有名稱重複的分館
    existing = await db.execute(select(Branch).where(Branch.name == branch.name))
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="分館名稱已存在")
        
    db_branch = Branch(**branch.model_dump())
    db.add(db_branch)
    await db.commit()
    await db.refresh(db_branch)
    return db_branch

@router.get("/branches", response_model=List[BranchResponse])
async def get_branches(db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Branch))
    return result.scalars().all()

@router.put("/branches/{branch_id}", response_model=BranchResponse)
async def update_branch(branch_id: int, branch_data: BranchUpdate, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Branch).where(Branch.id == branch_id))
    db_branch = result.scalar_one_or_none()
    if not db_branch:
        raise HTTPException(status_code=404, detail="找不到指定分館")
        
    for key, value in branch_data.model_dump(exclude_unset=True).items():
        setattr(db_branch, key, value)
        
    await db.commit()
    await db.refresh(db_branch)
    return db_branch

@router.delete("/branches/{branch_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_branch(branch_id: int, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Branch).where(Branch.id == branch_id))
    db_branch = result.scalar_one_or_none()
    if not db_branch:
        raise HTTPException(status_code=404, detail="找不到指定分館")
    await db.delete(db_branch)
    await db.commit()
    return None

# --- Mappings API ---

@router.post("/mappings", response_model=RoomTypeMappingResponse, status_code=status.HTTP_201_CREATED)
async def create_mapping(mapping: RoomTypeMappingCreate, db: AsyncSession = Depends(get_db)):
    # 檢查分館是否存在
    branch_check = await db.execute(select(Branch).where(Branch.id == mapping.branch_id))
    if not branch_check.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="找不到指定分館，無法建立映射")
        
    db_mapping = RoomTypeMapping(**mapping.model_dump())
    db.add(db_mapping)
    await db.commit()
    await db.refresh(db_mapping)
    return db_mapping

@router.get("/mappings", response_model=List[RoomTypeMappingResponse])
async def get_mappings(db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(RoomTypeMapping))
    return result.scalars().all()

@router.delete("/mappings/{mapping_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_mapping(mapping_id: int, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(RoomTypeMapping).where(RoomTypeMapping.id == mapping_id))
    db_mapping = result.scalar_one_or_none()
    if not db_mapping:
        raise HTTPException(status_code=404, detail="找不到指定映射關係")
    await db.delete(db_mapping)
    await db.commit()
    return None
