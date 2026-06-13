import io

from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse
from openpyxl import Workbook
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.units import mm
from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph
from reportlab.lib.styles import getSampleStyleSheet
from sqlalchemy.orm import Session

from .. import constants
from ..database import get_db
from . import cashflow as cashflow_router
from . import pnl as pnl_router

router = APIRouter(prefix="/api/export", tags=["export"])


def _pnl_table_data(period: str, db: Session):
    report = pnl_router.get_pnl_report(period, db)
    header = ["Статья", "Бюджет", "Факт", "Отклонение, ₸", "Отклонение, %", "Статус"]
    data = [header]
    for row in report.rows:
        data.append(
            [
                row.name,
                f"{row.budget:,.2f}",
                f"{row.actual:,.2f}",
                f"{row.deviation_abs:,.2f}",
                f"{row.deviation_pct:.1f}%" if row.deviation_pct is not None else "-",
                row.status,
            ]
        )
    return data


@router.get("/pnl/{period}.xlsx")
def export_pnl_excel(period: str, db: Session = Depends(get_db)):
    data = _pnl_table_data(period, db)
    wb = Workbook()
    ws = wb.active
    ws.title = f"PnL {period}"
    for row in data:
        ws.append(row)

    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)
    return StreamingResponse(
        buf,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f"attachment; filename=pnl_{period}.xlsx"},
    )


@router.get("/pnl/{period}.pdf")
def export_pnl_pdf(period: str, db: Session = Depends(get_db)):
    data = _pnl_table_data(period, db)
    buf = io.BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=landscape(A4))
    styles = getSampleStyleSheet()
    elements = [Paragraph(f"P&L: Факт vs Бюджет — {period}", styles["Title"])]

    table = Table(data, repeatRows=1)
    table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#2c3e50")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTSIZE", (0, 0), (-1, -1), 8),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
                ("ALIGN", (1, 0), (-2, -1), "RIGHT"),
            ]
        )
    )
    elements.append(table)
    doc.build(elements)
    buf.seek(0)
    return StreamingResponse(
        buf,
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename=pnl_{period}.pdf"},
    )


def _cashflow_table_data(value_type: str, db: Session):
    report = cashflow_router.get_cashflow_report(value_type, db)
    header = ["Неделя", "Дата", "Поступления", "Опер. выплаты", "CAPEX", "Фин. потоки", "Остаток на конец", "Дефицит/профицит", "Реком. КЛ"]
    data = [header]
    for w in report.weeks:
        data.append(
            [
                w.week_number,
                w.week_start or "-",
                f"{w.total_inflow:,.2f}",
                f"{w.total_operating_outflow:,.2f}",
                f"{w.total_capex:,.2f}",
                f"{w.net_financial_flow:,.2f}",
                f"{w.closing_balance:,.2f}",
                f"{w.surplus_deficit:,.2f}",
                f"{w.recommended_draw:,.2f}",
            ]
        )
    return data, report.alert


@router.get("/cashflow/{value_type}.xlsx")
def export_cashflow_excel(value_type: str, db: Session = Depends(get_db)):
    data, alert = _cashflow_table_data(value_type, db)
    wb = Workbook()
    ws = wb.active
    ws.title = f"CashFlow {value_type}"
    for row in data:
        ws.append(row)
    ws.append([])
    ws.append(["Алерт", alert["message"]])

    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)
    return StreamingResponse(
        buf,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f"attachment; filename=cashflow_{value_type}.xlsx"},
    )


@router.get("/cashflow/{value_type}.pdf")
def export_cashflow_pdf(value_type: str, db: Session = Depends(get_db)):
    data, alert = _cashflow_table_data(value_type, db)
    buf = io.BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=landscape(A4))
    styles = getSampleStyleSheet()
    elements = [
        Paragraph(f"Cash Flow (13 недель) — {value_type}", styles["Title"]),
        Paragraph(alert["message"], styles["Normal"]),
    ]

    table = Table(data, repeatRows=1)
    table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#2c3e50")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTSIZE", (0, 0), (-1, -1), 7),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
                ("ALIGN", (2, 0), (-1, -1), "RIGHT"),
            ]
        )
    )
    elements.append(table)
    doc.build(elements)
    buf.seek(0)
    return StreamingResponse(
        buf,
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename=cashflow_{value_type}.pdf"},
    )
