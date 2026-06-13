from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from . import models, seed
from .database import Base, engine
from .routers import auth, cashflow, credit_line, export, measures, pnl, scenarios

Base.metadata.create_all(bind=engine)
seed.run()

app = FastAPI(title="CashFlow & P&L Dashboard API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(pnl.router)
app.include_router(measures.router)
app.include_router(cashflow.router)
app.include_router(scenarios.router)
app.include_router(credit_line.router)
app.include_router(export.router)


@app.get("/api/health")
def health():
    return {"status": "ok"}
