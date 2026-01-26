import psycopg2
import json

DB_CONFIG = {
    "dbname": "triniti_db",
    "user": "postgres",
    "password": "",
    "host": "localhost",
    "port": "5432"
}

def get_db_schema():
    conn = psycopg2.connect(**DB_CONFIG)
    cur = conn.cursor()
    
    # Get all tables
    cur.execute("SELECT tablename FROM pg_tables WHERE schemaname = 'public'")
    tables = [row[0] for row in cur.fetchall()]
    
    schema_index = []
    
    for table in tables:
        # Get columns
        cur.execute(f"""
            SELECT column_name, data_type, is_nullable 
            FROM information_schema.columns 
            WHERE table_name = %s AND table_schema = 'public'
        """, (table,))
        columns = [row[0] for row in cur.fetchall()]
        
        # Get row count
        cur.execute(f'SELECT count(*) FROM "{table}"')
        row_count = cur.fetchone()[0]
        
        schema_index.append({
            "table_name": table,
            "schema": {
                "columns": columns
            },
            "metadata": {
                "row_count": row_count,
                "domain": "triniti_operations",
                "description": f"Operational data for {table}"
            }
        })
        
    cur.close()
    conn.close()
    return schema_index

if __name__ == "__main__":
    print("🔄 Introspecting database...")
    schema = get_db_schema()
    with open("backend/synthetic_schemas.json", "w") as f:
        json.dump(schema, f, indent=2)
    print(f"✅ Successfully updated backend/synthetic_schemas.json with {len(schema)} tables.")
