from datetime import datetime

from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship

from .database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, unique=True, index=True, nullable=False)
    full_name = Column(String, nullable=False)
    hashed_password = Column(String, nullable=False)
    role = Column(String, nullable=False)  # cfo | finance_manager | treasurer | controller
    is_active = Column(Boolean, default=True)


class PnLEntry(Base):
    """Запись бюджета или факта по строке P&L за период (месяц)."""

    __tablename__ = "pnl_entries"
    __table_args__ = (
        UniqueConstraint("period", "line_code", "value_type", name="uq_pnl_entry"),
    )

    id = Column(Integer, primary_key=True, index=True)
    period = Column(String, index=True, nullable=False)  # "YYYY-MM"
    line_code = Column(String, nullable=False)
    value_type = Column(String, nullable=False)  # "budget" | "actual"
    value = Column(Float, nullable=False, default=0)
    updated_by = Column(String, nullable=True)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class CashFlowEntry(Base):
    """Запись по статье cash flow за неделю."""

    __tablename__ = "cashflow_entries"
    __table_args__ = (
        UniqueConstraint("week_number", "line_code", "value_type", name="uq_cf_entry"),
    )

    id = Column(Integer, primary_key=True, index=True)
    week_number = Column(Integer, nullable=False)  # 1..13
    line_code = Column(String, nullable=False)
    value_type = Column(String, nullable=False)  # "plan" | "actual"
    value = Column(Float, nullable=False, default=0)
    updated_by = Column(String, nullable=True)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class CashFlowWeekMeta(Base):
    """Метаданные недели: дата начала и остаток на начало недели (по выписке)."""

    __tablename__ = "cashflow_week_meta"

    id = Column(Integer, primary_key=True, index=True)
    week_number = Column(Integer, unique=True, nullable=False)  # 1..13
    week_start = Column(String, nullable=True)  # "YYYY-MM-DD"
    opening_balance = Column(Float, nullable=True)  # если задано — переопределяет расчёт


class CreditLineParams(Base):
    __tablename__ = "credit_line_params"

    id = Column(Integer, primary_key=True, index=True)
    limit_amount = Column(Float, default=0)  # лимит КЛ, млрд ₸
    rate_kzt = Column(Float, default=0)  # ставка KZT, %
    rate_usd = Column(Float, default=0)  # ставка USD, %
    avg_usage = Column(Float, default=0)  # среднее использование, млрд ₸
    debt_ebitda_current = Column(Float, default=0)
    debt_ebitda_threshold = Column(Float, default=0)
    coverage_current = Column(Float, default=0)
    coverage_threshold = Column(Float, default=0)
    updated_by = Column(String, nullable=True)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class AuditLog(Base):
    __tablename__ = "audit_log"

    id = Column(Integer, primary_key=True, index=True)
    timestamp = Column(DateTime, default=datetime.utcnow)
    username = Column(String, nullable=False)
    action = Column(String, nullable=False)  # create | update
    entity = Column(String, nullable=False)  # pnl_entry | cashflow_entry | credit_line
    entity_ref = Column(String, nullable=False)  # идентификатор строки (период/неделя+код)
    old_value = Column(Float, nullable=True)
    new_value = Column(Float, nullable=True)
