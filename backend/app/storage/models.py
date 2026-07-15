import datetime

from sqlalchemy import Column, DateTime, Integer, LargeBinary, String
from sqlalchemy.orm import declarative_base

Base = declarative_base()


class User(Base):
    """A registered person. The embedding is stored as raw float32 bytes."""

    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, unique=True, index=True, nullable=False)
    embedding = Column(LargeBinary, nullable=False)
    embedding_dim = Column(Integer, nullable=False)
    backend = Column(String, nullable=False)  # which face engine produced this embedding
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
