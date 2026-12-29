from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from .database import Base, engine
from .routes import auth, products, documents, agent, guides, qrcode_gen, maintenance, health_score, transfer, complaint, reminders, demo
from .config import settings

Base.metadata.create_all(bind=engine)

app = FastAPI(title="WarrantyVault API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount("/uploads", StaticFiles(directory=settings.UPLOAD_DIR), name="uploads")

app.include_router(auth.router)
app.include_router(products.router)
app.include_router(documents.router)
app.include_router(agent.router)
app.include_router(guides.router)
app.include_router(qrcode_gen.router)
app.include_router(maintenance.router)
app.include_router(health_score.router)
app.include_router(transfer.router)
app.include_router(complaint.router)
app.include_router(reminders.router)
app.include_router(demo.router)


@app.get("/api/health")
def health():
    return {"status": "ok", "app": settings.APP_NAME}
