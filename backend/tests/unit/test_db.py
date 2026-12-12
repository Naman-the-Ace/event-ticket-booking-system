from pathlib import Path

from sqlalchemy import text

from app.db.session import create_db_engine, create_session_factory


def test_sqlite_engine_enables_foreign_keys_and_wal(tmp_path: Path) -> None:
    db_file = tmp_path / "test_pragmas.db"
    engine = create_db_engine(f"sqlite:///{db_file}")

    try:
        session_factory = create_session_factory(engine)
        with session_factory() as session:
            fk_enabled = session.execute(text("PRAGMA foreign_keys")).scalar_one()
            journal_mode = session.execute(text("PRAGMA journal_mode")).scalar_one()

        assert fk_enabled == 1
        assert str(journal_mode).lower() == "wal"
        assert db_file.exists()
    finally:
        engine.dispose()

