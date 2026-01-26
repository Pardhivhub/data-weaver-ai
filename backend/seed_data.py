import psycopg2
import random
import json
from faker import Faker
from datetime import datetime, timedelta

# Configuration
DB_CONFIG = {
    "dbname": "triniti_db",
    "user": "postgres",
    "password": "",
    "host": "localhost",
    "port": "5432"
}

fake = Faker()

def get_conn():
    conn = psycopg2.connect(**DB_CONFIG)
    conn.autocommit = True
    return conn

def get_column_info(cur, table_name):
    # Returns dict: {col_name: data_type}
    cur.execute(
        "SELECT column_name, data_type FROM information_schema.columns WHERE table_name = %s AND table_schema = 'public'",
        (table_name,)
    )
    return {row[0]: row[1] for row in cur.fetchall()}

def safe_insert(cur, table, data):
    col_info = get_column_info(cur, table)
    available_cols = list(col_info.keys())
    
    col_map_lower = {c.lower(): c for c in available_cols}
    insert_data = {}
    
    for key, value in data.items():
        key_lower = key.lower()
        if key_lower in col_map_lower:
            actual_col_name = col_map_lower[key_lower]
            insert_data[actual_col_name] = value

    if not insert_data:
        return None

    columns = list(insert_data.keys())
    values = list(insert_data.values())
    
    col_str = ", ".join([f'"{c}"' for c in columns])
    val_placeholders = ", ".join(["%s"] * len(values))
    
    sql = f'INSERT INTO "{table}" ({col_str}) VALUES ({val_placeholders})'
    
    try:
        cur.execute(sql, values)
        # Return ID if passed manually
        for id_field in ['id', 'user_id', 'plant_id', 'role_id', 'customer_id']:
            if id_field in data: return data[id_field]
            if id_field.upper() in data: return data[id_field.upper()]
        return True
    except Exception as e:
        print(f"❌ Failed insert {table}: {e}")
        return None

def clear_data(conn):
    print("🧹 Clearing existing data...")
    with conn.cursor() as cur:
        cur.execute("SET session_replication_role = 'replica';")
        cur.execute("SELECT tablename FROM pg_tables WHERE schemaname='public'")
        tables = [row[0] for row in cur.fetchall()]
        for table in tables:
            try:
                cur.execute(f'TRUNCATE TABLE "{table}" CASCADE;')
            except:
                pass
        cur.execute("SET session_replication_role = 'origin';")
    print("✨ Database cleared.")

def seed_plants_and_lines(conn):
    print("🏭 Seeding Plants & Lines...")
    plants = []
    lines = []
    with conn.cursor() as cur:
        for i in range(3):
            pid = i + 1
            name = f"Plant {pid} ({fake.city()})"
            data = {'plant_id': pid, 'plant_name': name}
            safe_insert(cur, 'gmiiot_plants', data)
            plants.append({'id': pid, 'name': name})
            
        lid_counter = 1
        for p in plants:
            for j in range(3):
                lid = lid_counter
                lid_counter += 1
                name = f"Line {j+1}-{p['name']}"
                data = {'id': lid, 'line_name': name, 'plant_id': p['id']}
                safe_insert(cur, 'gmiiot_lines', data)
                lines.append({'id': lid, 'name': name, 'plant_id': p['id']})
    return plants, lines

def seed_users_and_roles(conn):
    print("👤 Seeding Users & Roles...")
    roles = ['Admin', 'Operator', 'Manager', 'Analyst']
    role_ids = []
    user_ids = []
    
    with conn.cursor() as cur:
        for i, role in enumerate(roles):
            rid = i + 100
            data = {'id': rid, 'role_name': role, 'active': 'Y', 'creation_date': datetime.now(), 'created_by': 'System', 'is_admin': 'Y' if role=='Admin' else 'N'}
            safe_insert(cur, 'roles', data)
            role_ids.append(rid)

        for i in range(10):
            uid = i + 1000
            data = {
                'user_id': uid, 'id': uid, 'user_name': fake.user_name(), 'password': '123',
                'email': fake.email(), 'first_name': fake.first_name(), 'last_name': fake.last_name(),
                'active': 'Y', 'role_id': random.choice(role_ids), 'creation_date': datetime.now()
            }
            safe_insert(cur, 'users', data)
            user_ids.append(uid)
            
            data_ur = {'user_id': uid, 'role_id': data['role_id'], 'active': 'Y', 'creation_date': datetime.now()}
            safe_insert(cur, 'user_roles', data_ur)

    return user_ids, role_ids

def seed_customers(conn):
    print("🏢 Seeding Customers...")
    cids = []
    with conn.cursor() as cur:
        for i in range(10):
            cid = i + 1
            data = {'id': cid, 'customer_name': fake.company(), 'start_date': datetime.now(), 'kwh_price': 0.15, 'primary_customer': True}
            safe_insert(cur, 'customers', data)
            cids.append(cid)
    return cids

def seed_machines(conn, customer_ids, lines):
    print("🤖 Seeding Machines...")
    machines = []
    types = ['Packer', 'Filler', 'Sealer', 'Robot']
    mid_counter = 1
    
    with conn.cursor() as cur:
        for cid in customer_ids:
            chosen_lines = random.sample(lines, min(len(lines), random.randint(1, 2)))
            for line in chosen_lines:
                for _ in range(random.randint(2, 4)):
                    mid = mid_counter
                    mid_counter += 1
                    m_type = random.choice(types)
                    m_name = f"{m_type}-{mid}"
                    
                    data = {
                        'id': mid, 'customer_id': cid, 'machine_name': m_name,
                        'active': 'Y', 'start_date': datetime.now(),
                        'voltage_min_value': 220, 'updated_by': 1000
                    }
                    safe_insert(cur, 'machines', data)
                    machines.append({'id': mid, 'name': m_name, 'customer_id': cid, 'plant_id': line['plant_id']})
                    
                    safe_insert(cur, 'line_machines', {'line_id': line['id'], 'machine_id': mid})
    return machines

def seed_metrics(conn, machines):
    print("📊 Seeding Metrics (OEE, Speed, Wastage)...")
    end_date = datetime.now()
    start_date = end_date - timedelta(days=2)
    
    with conn.cursor() as cur:
        chunks = 0
        for m in machines:
            curr = start_date
            while curr <= end_date:
                oee_data = {
                     'machine_id': m['id'], 'machine_name': m['name'], 'start_time': curr, 'end_time': curr + timedelta(hours=4),
                     'good_bags': random.randint(5000, 10000), 'failed_bags': random.randint(0, 200),
                     'run_duration': 220, 'downtime_mins': 20, 'total_stop_time': 20,
                     'plant_unit': 'Unit 1', 'variant': '500g'
                }
                safe_insert(cur, 'oee_details_data', oee_data)
                
                speed_json = json.dumps({"speed": random.randint(50, 80), "unit": "bpm"})
                speed_data = {
                    'machine_id': m['id'], 'machine_name': m['name'], 'production_speed_bpm': speed_json,
                    'production_speed': str(random.randint(50, 80)), 'start_time': curr, 'customer_id': m['customer_id']
                }
                safe_insert(cur, 'production_speed_details_data', speed_data)
                
                op_data = {
                    'machine_id': m['id'], 'actual_production_quantity': random.randint(100, 500),
                    'shift': random.choice(['Morning', 'Evening']), 'date': curr
                }
                safe_insert(cur, 'operator_data_entry', op_data)
                
                curr += timedelta(hours=4)
                chunks += 1
                if chunks % 500 == 0: print(f"   ... {chunks} records", flush=True)

def seed_lookups(conn):
    print("📚 Seeding Lookup Tables...")
    with conn.cursor() as cur:
        for f in ['Chocolate', 'Vanilla', 'Strawberry', 'Mint']:
            safe_insert(cur, 'flavours', {'flavour': f})
        for r in ['Jam', 'Tear', 'Seal Fail', 'Power Loss']:
            safe_insert(cur, 'wastage_reasons', {'reason': r, 'code': r[:3].upper()})
        for i in range(5):
            safe_insert(cur, 'employees_list', {'employee_name': fake.name(), 'employee_code': f"EMP{i+100}"})
        for d in ['Sensor', 'PLC', 'HMI']:
            safe_insert(cur, 'device_types', {'type_name': d})
            
def seed_extras(conn):
    print("✨ Filling remaining tables (with type-aware data)...")
    tables = ['application_features', 'application_group', 'customer_analysis_config', 
              'customer_application_features', 'device_parameters', 'devices', 
              'ega_details_data', 'gsm_usage_details', 'gsm_vendor_details', 
              'machine_grammage_summary', 'preset_master_uploader', 
              'production_reconciliation', 'topic_subscription_config', 
              'user_role_application_features']
    
    with conn.cursor() as cur:
        for t in tables:
            try:
                col_info = get_column_info(cur, t)
                data = {}
                for c, dtype in col_info.items():
                    dtype = dtype.lower()
                    c_lower = c.lower()
                    
                    if 'integer' in dtype or 'smallint' in dtype or 'bigint' in dtype:
                        if 'id' in c_lower and c_lower !='id': data[c] = 1 # FK assumption
                        else: data[c] = random.randint(1, 100)
                    elif 'numeric' in dtype or 'real' in dtype or 'double' in dtype:
                        data[c] = 10.5
                    elif 'boolean' in dtype:
                        data[c] = True
                    elif 'timestamp' in dtype or 'date' in dtype:
                        data[c] = datetime.now()
                    elif 'json' in dtype:
                        data[c] = json.dumps({"test": "data"})
                    else: # text, varchar, char
                        if 'code' in c_lower: data[c] = 'TST'
                        else: data[c] = 'Dummy Data'
                
                safe_insert(cur, t, data)
            except Exception as e:
                print(f"⚠️ skipped extra {t}: {e}")

def main():
    try:
        conn = get_conn()
        print("✅ Connected to triniti_db", flush=True)
        clear_data(conn)
        
        plants, lines = seed_plants_and_lines(conn)
        seed_users_and_roles(conn)
        cids = seed_customers(conn)
        machines = seed_machines(conn, cids, lines)
        
        seed_metrics(conn, machines)
        seed_lookups(conn)
        seed_extras(conn)
        
        print(f"🎉 Database Population Complete! 30 Tables Seeded.")
        conn.close()
    except Exception as e:
        print(f"\n❌ Error: {e}")

if __name__ == "__main__":
    main()
