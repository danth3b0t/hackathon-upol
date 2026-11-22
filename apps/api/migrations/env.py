from alembic import context

from planner_api import models  # noqa: F401  (registers tables)
from planner_api.db import Base, make_engine
from planner_api.settings import get_settings

config = context.config
connection = config.attributes.get("connection")


def run(conn) -> None:
    context.configure(connection=conn, target_metadata=Base.metadata, render_as_batch=True)
    with context.begin_transaction():
        context.run_migrations()


if connection is not None:
    run(connection)
else:
    with make_engine(get_settings().db_path).connect() as conn:
        run(conn)
