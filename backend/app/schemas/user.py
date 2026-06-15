from pydantic import BaseModel
from typing import Optional
from datetime import datetime


class UserCreate(BaseModel):
    username: str
    email: str
    password: str
    display_name: str = ""
    role: str = "viewer"


class UserUpdate(BaseModel):
    email: Optional[str] = None
    display_name: Optional[str] = None
    role: Optional[str] = None
    is_active: Optional[bool] = None
    password: Optional[str] = None


class UserDto(BaseModel):
    id: int
    username: str
    email: str
    display_name: str
    role: str
    is_active: bool
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class RoleCreate(BaseModel):
    name: str
    display_name: str
    description: str = ""


class RoleDto(BaseModel):
    id: int
    name: str
    display_name: str
    description: str
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class PermissionDto(BaseModel):
    id: int
    name: str
    resource: str
    action: str
    description: str

    class Config:
        from_attributes = True


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserDto


class LoginRequest(BaseModel):
    username: str
    password: str
