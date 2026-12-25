"""Database models. SQLite locally, Postgres on Render through DATABASE_URL."""
import os
from datetime import datetime, timezone
from pathlib import Path

from sqlalchemy import JSON, Boolean, DateTime, Float, ForeignKey, Integer, String, Text, create_engine
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship, scoped_session, sessionmaker


def now():
    return datetime.now(timezone.utc).replace(tzinfo=None)


class Base(DeclarativeBase):
    pass


class User(Base):
    __tablename__ = "users"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(80))
    email: Mapped[str] = mapped_column(String(160), unique=True, index=True)
    password: Mapped[str] = mapped_column(String(256))
    recovery: Mapped[str] = mapped_column(String(256))
    token_version: Mapped[int] = mapped_column(Integer, default=0)
    is_admin: Mapped[bool] = mapped_column(Boolean, default=False)
    region: Mapped[str] = mapped_column(String(60), default="Karnataka")
    language: Mapped[str] = mapped_column(String(5), default="en")
    save_photos: Mapped[bool] = mapped_column(Boolean, default=True)
    created: Mapped[datetime] = mapped_column(DateTime, default=now)
    scans: Mapped[list["Scan"]] = relationship(back_populates="user", cascade="all, delete-orphan")

    def public(self):
        return {"id": self.id, "name": self.name, "email": self.email, "is_admin": self.is_admin,
                "region": self.region, "language": self.language, "save_photos": self.save_photos,
                "created": self.created.isoformat() + "Z"}


class Scan(Base):
    __tablename__ = "scans"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=True)
    created: Mapped[datetime] = mapped_column(DateTime, default=now, index=True)
    source: Mapped[str] = mapped_column(String(10), default="upload")
    crop: Mapped[str] = mapped_column(String(40))
    disease: Mapped[str] = mapped_column(String(60))
    healthy: Mapped[bool] = mapped_column(Boolean)
    severity: Mapped[str] = mapped_column(String(10))
    confidence: Mapped[float] = mapped_column(Float)
    latency_ms: Mapped[float] = mapped_column(Float)
    memory_mb: Mapped[float] = mapped_column(Float)
    region: Mapped[str] = mapped_column(String(60))
    thumb: Mapped[str] = mapped_column(Text, default="")
    result: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    user: Mapped[User | None] = relationship(back_populates="scans")

    def row(self):
        return {"id": self.id, "created": self.created.isoformat() + "Z", "source": self.source, "crop": self.crop,
                "disease": self.disease, "healthy": self.healthy, "severity": self.severity,
                "confidence": self.confidence, "latency_ms": self.latency_ms, "memory_mb": self.memory_mb,
                "region": self.region, "thumb": self.thumb}


def connect(url=None):
    url = url or os.getenv("DATABASE_URL")
    if not url:
        folder = Path(__file__).resolve().parent.parent / "instance"
        folder.mkdir(exist_ok=True)
        url = f"sqlite:///{folder / 'cropscan.db'}"
    if url.startswith(("postgres://", "postgresql://")):
        url = "postgresql+psycopg://" + url.split("://", 1)[1]
    args = {"connect_args": {"check_same_thread": False}} if url.startswith("sqlite") else {}
    engine = create_engine(url, pool_pre_ping=True, **args)
    Base.metadata.create_all(engine)
    return engine, scoped_session(sessionmaker(engine, expire_on_commit=False))
