import sqlite3
from datetime import datetime

class SQLExecutor:
    def __init__(self, db):
        """
        Initialize SQL executor with support for both SQLite and PostgreSQL
        
        Args:
            db: Either a file path (SQLite) or connection string (PostgreSQL)
                Examples:
                - SQLite: "triniti_db.sqlite"
                - PostgreSQL: "postgresql://user@localhost:5432/dbname"
        """
        self.db_string = db
        
        # Detect database type
        if db.startswith('postgresql://') or db.startswith('postgres://'):
            self.db_type = 'postgresql'
            try:
                import psycopg2
                import psycopg2.extras
                self.conn = psycopg2.connect(db)
                self.conn.set_session(autocommit=True)
                print(f"Connected to PostgreSQL: {db}")
            except ImportError:
                raise ImportError("psycopg2 not installed. Run: pip install psycopg2-binary")
            except Exception as e:
                raise ConnectionError(f"Failed to connect to PostgreSQL: {e}")
        else:
            self.db_type = 'sqlite'
            self.conn = sqlite3.connect(db)
            self.conn.row_factory = sqlite3.Row
            print(f"Connected to SQLite: {db}")

    def execute(self, sql, params=()):
        """Execute SQL query and return results as list of dicts"""
        print(f"Executing SQL: {sql}", flush=True)
        try:
            if self.db_type == 'postgresql':
                import psycopg2.extras
                cur = self.conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor)
                # Escape % for psycopg2 if no params are provided (it uses % for interpolation)
                # If sql contains LIKE '%...%' it fails with tuple index out of range
                safe_sql = sql.replace('%', '%%') if not params else sql
                cur.execute(safe_sql, params)
                rows = []
                for r in cur.fetchall():
                    d = dict(r)
                    # Track null fields
                    nulls = [k for k, v in d.items() if v is None]
                    if nulls:
                        d["_null_fields"] = nulls
                    rows.append(d)
                cur.close()
                return rows
            else:
                # SQLite
                cur = self.conn.execute(sql, params)
                rows = []
                for r in cur.fetchall():
                    d = {}
                    nulls = []
                    for k in r.keys():
                        if r[k] is None:
                            d[k] = None
                            nulls.append(k)
                        else:
                            d[k] = r[k]
                    if nulls:
                        d["_null_fields"] = nulls
                    rows.append(d)
                return rows
        except Exception as e:
            raise Exception(f"SQL execution failed: {e}\nSQL: {sql}")

    def generate(self, table, mode):
        """Generate SQL queries for common operations"""
        if mode == "existence":
            return f"SELECT COUNT(*) as count FROM {table}", ()
        if mode == "raw":
            # Try timestamp column, fallback to no ORDER BY
            return f"SELECT * FROM {table} LIMIT 1000", ()
        return None, None

    def close(self):
        """Close database connection"""
        if self.conn:
            self.conn.close()
            print(f"Disconnected from {self.db_type}")
