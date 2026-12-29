from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import User, Product, FamilyMember
from ..schemas import FamilyMemberCreate, FamilyMemberOut
from .auth import get_current_user

router = APIRouter(prefix="/api/family", tags=["family"])


@router.get("/", response_model=list[FamilyMemberOut])
def list_members(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    members = db.query(FamilyMember).filter(FamilyMember.user_id == user.id).all()
    result = []
    for m in members:
        count = db.query(Product).filter(
            Product.user_id == user.id, Product.assigned_to == m.name
        ).count()
        result.append(FamilyMemberOut(
            id=m.id, name=m.name, relationship_type=m.relationship_type,
            avatar_color=m.avatar_color, product_count=count,
        ))
    return result


@router.post("/", response_model=FamilyMemberOut)
def add_member(
    data: FamilyMemberCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    member = FamilyMember(
        user_id=user.id,
        name=data.name,
        relationship_type=data.relationship_type,
        avatar_color=data.avatar_color,
    )
    db.add(member)
    db.commit()
    db.refresh(member)
    return FamilyMemberOut(
        id=member.id, name=member.name,
        relationship_type=member.relationship_type,
        avatar_color=member.avatar_color, product_count=0,
    )


@router.delete("/{member_id}")
def remove_member(
    member_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    m = db.query(FamilyMember).filter(
        FamilyMember.id == member_id, FamilyMember.user_id == user.id
    ).first()
    if not m:
        raise HTTPException(404, "Member not found")
    db.delete(m)
    db.commit()
    return {"ok": True}


@router.get("/{member_name}/products")
def member_products(
    member_name: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    products = (
        db.query(Product)
        .filter(Product.user_id == user.id, Product.assigned_to == member_name)
        .all()
    )
    from .products import product_to_out
    return [product_to_out(p) for p in products]
