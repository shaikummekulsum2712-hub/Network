import socket
from fastapi import FastAPI
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

app = FastAPI(title="Internet Search Visualizer")
app.mount("/static", StaticFiles(directory="frontend"), name="static")

class ResolveRequest(BaseModel):
    engine: str = "google"

@app.get("/")
def index():
    return FileResponse("frontend/index.html")

@app.post("/api/resolve")
def resolve(payload: ResolveRequest):
    # A real DNS lookup from this computer. The returned IP can vary by
    # location, resolver, CDN routing, and time.
    host = "www.google.com" if payload.engine == "google" else "www.youtube.com"
    try:
        rows = socket.getaddrinfo(host, 443, type=socket.SOCK_STREAM)
        ips = sorted({row[4][0] for row in rows})
        return {"host": host, "ips": ips, "lookup": "success"}
    except Exception as exc:
        return {"host": host, "ips": [], "lookup": "failed", "error": str(exc)}
