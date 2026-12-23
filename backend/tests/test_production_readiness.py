import psycopg
from app.core.config import Settings, normalize_database_url


def test_psycopg3_installed():
    assert hasattr(psycopg, "connect")


def test_database_url_normalization():
    assert (
        normalize_database_url("postgres://user:pass@host:5432/db")
        == "postgresql+psycopg://user:pass@host:5432/db"
    )
    assert (
        normalize_database_url("postgresql://user:pass@host:5432/db")
        == "postgresql+psycopg://user:pass@host:5432/db"
    )
    assert normalize_database_url("sqlite:///./writewise.db") == "sqlite:///./writewise.db"


def test_cors_origins_includes_frontend_url():
    s = Settings(
        cors_origins="http://localhost:5173/",
        frontend_url="https://writewise-ai.vercel.app/",
    )
    assert "http://localhost:5173" in s.cors_origin_list
    assert "https://writewise-ai.vercel.app" in s.cors_origin_list


def test_health_and_db_health_endpoints(client):
    r1 = client.get("/api/health")
    assert r1.status_code == 200
    body = r1.json()
    assert body["status"] == "ok"
    assert "groq_configured" in body
    assert "groq_api_key" not in body

    r2 = client.get("/api/health/db")
    assert r2.status_code == 200
    assert r2.json() == {"status": "ok", "database": "connected"}
