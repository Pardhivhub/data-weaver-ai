import { TableSchema } from '@/types/rag';

// Comprehensive demo database with realistic data for testing RAG
export const DEMO_SCHEMAS: TableSchema[] = [
  {
    tableName: 'users',
    rowCount: 15420,
    description: 'User accounts and authentication information',
    domain: 'identity',
    columns: [
      { name: 'id', type: 'uuid', nullable: false, isPrimaryKey: true },
      { name: 'email', type: 'varchar(255)', nullable: false },
      { name: 'name', type: 'varchar(100)', nullable: true },
      { name: 'created_at', type: 'timestamp', nullable: false },
      { name: 'updated_at', type: 'timestamp', nullable: false },
      { name: 'status', type: 'varchar(20)', nullable: false },
      { name: 'role', type: 'varchar(20)', nullable: false },
      { name: 'last_login', type: 'timestamp', nullable: true },
    ],
  },
  {
    tableName: 'orders',
    rowCount: 89234,
    description: 'Customer orders and transactions',
    domain: 'commerce',
    columns: [
      { name: 'id', type: 'uuid', nullable: false, isPrimaryKey: true },
      { name: 'user_id', type: 'uuid', nullable: false, isForeignKey: true },
      { name: 'order_number', type: 'varchar(50)', nullable: false },
      { name: 'total_amount', type: 'decimal(10,2)', nullable: false },
      { name: 'status', type: 'varchar(20)', nullable: false },
      { name: 'created_at', type: 'timestamp', nullable: false },
      { name: 'shipped_at', type: 'timestamp', nullable: true },
      { name: 'delivered_at', type: 'timestamp', nullable: true },
      { name: 'shipping_address_id', type: 'uuid', nullable: true, isForeignKey: true },
    ],
  },
  {
    tableName: 'order_items',
    rowCount: 234567,
    description: 'Individual items within orders',
    domain: 'commerce',
    columns: [
      { name: 'id', type: 'uuid', nullable: false, isPrimaryKey: true },
      { name: 'order_id', type: 'uuid', nullable: false, isForeignKey: true },
      { name: 'product_id', type: 'uuid', nullable: false, isForeignKey: true },
      { name: 'quantity', type: 'integer', nullable: false },
      { name: 'unit_price', type: 'decimal(10,2)', nullable: false },
      { name: 'discount', type: 'decimal(5,2)', nullable: true },
    ],
  },
  {
    tableName: 'products',
    rowCount: 3421,
    description: 'Product catalog with pricing and inventory',
    domain: 'commerce',
    columns: [
      { name: 'id', type: 'uuid', nullable: false, isPrimaryKey: true },
      { name: 'sku', type: 'varchar(50)', nullable: false },
      { name: 'name', type: 'varchar(200)', nullable: false },
      { name: 'description', type: 'text', nullable: true },
      { name: 'price', type: 'decimal(10,2)', nullable: false },
      { name: 'cost', type: 'decimal(10,2)', nullable: false },
      { name: 'category_id', type: 'uuid', nullable: true, isForeignKey: true },
      { name: 'stock_quantity', type: 'integer', nullable: false },
      { name: 'is_active', type: 'boolean', nullable: false },
      { name: 'created_at', type: 'timestamp', nullable: false },
    ],
  },
  {
    tableName: 'categories',
    rowCount: 48,
    description: 'Product categories and hierarchy',
    domain: 'commerce',
    columns: [
      { name: 'id', type: 'uuid', nullable: false, isPrimaryKey: true },
      { name: 'name', type: 'varchar(100)', nullable: false },
      { name: 'slug', type: 'varchar(100)', nullable: false },
      { name: 'parent_id', type: 'uuid', nullable: true, isForeignKey: true },
      { name: 'description', type: 'text', nullable: true },
    ],
  },
  {
    tableName: 'reviews',
    rowCount: 45678,
    description: 'Customer product reviews and ratings',
    domain: 'feedback',
    columns: [
      { name: 'id', type: 'uuid', nullable: false, isPrimaryKey: true },
      { name: 'product_id', type: 'uuid', nullable: false, isForeignKey: true },
      { name: 'user_id', type: 'uuid', nullable: false, isForeignKey: true },
      { name: 'rating', type: 'integer', nullable: false },
      { name: 'title', type: 'varchar(200)', nullable: true },
      { name: 'content', type: 'text', nullable: true },
      { name: 'is_verified', type: 'boolean', nullable: false },
      { name: 'helpful_votes', type: 'integer', nullable: false },
      { name: 'created_at', type: 'timestamp', nullable: false },
    ],
  },
  {
    tableName: 'inventory_transactions',
    rowCount: 156789,
    description: 'Stock movements and inventory changes',
    domain: 'inventory',
    columns: [
      { name: 'id', type: 'uuid', nullable: false, isPrimaryKey: true },
      { name: 'product_id', type: 'uuid', nullable: false, isForeignKey: true },
      { name: 'quantity_change', type: 'integer', nullable: false },
      { name: 'transaction_type', type: 'varchar(20)', nullable: false },
      { name: 'reference_id', type: 'uuid', nullable: true },
      { name: 'notes', type: 'text', nullable: true },
      { name: 'created_at', type: 'timestamp', nullable: false },
    ],
  },
  {
    tableName: 'customers',
    rowCount: 12345,
    description: 'Customer profiles and contact information',
    domain: 'crm',
    columns: [
      { name: 'id', type: 'uuid', nullable: false, isPrimaryKey: true },
      { name: 'user_id', type: 'uuid', nullable: true, isForeignKey: true },
      { name: 'first_name', type: 'varchar(100)', nullable: false },
      { name: 'last_name', type: 'varchar(100)', nullable: false },
      { name: 'email', type: 'varchar(255)', nullable: false },
      { name: 'phone', type: 'varchar(20)', nullable: true },
      { name: 'customer_tier', type: 'varchar(20)', nullable: false },
      { name: 'lifetime_value', type: 'decimal(12,2)', nullable: false },
      { name: 'created_at', type: 'timestamp', nullable: false },
    ],
  },
  {
    tableName: 'shipping_addresses',
    rowCount: 18765,
    description: 'Customer shipping addresses',
    domain: 'logistics',
    columns: [
      { name: 'id', type: 'uuid', nullable: false, isPrimaryKey: true },
      { name: 'customer_id', type: 'uuid', nullable: false, isForeignKey: true },
      { name: 'address_line1', type: 'varchar(200)', nullable: false },
      { name: 'address_line2', type: 'varchar(200)', nullable: true },
      { name: 'city', type: 'varchar(100)', nullable: false },
      { name: 'state', type: 'varchar(100)', nullable: true },
      { name: 'postal_code', type: 'varchar(20)', nullable: false },
      { name: 'country', type: 'varchar(2)', nullable: false },
      { name: 'is_default', type: 'boolean', nullable: false },
    ],
  },
  {
    tableName: 'payments',
    rowCount: 92345,
    description: 'Payment transactions and processing',
    domain: 'finance',
    columns: [
      { name: 'id', type: 'uuid', nullable: false, isPrimaryKey: true },
      { name: 'order_id', type: 'uuid', nullable: false, isForeignKey: true },
      { name: 'amount', type: 'decimal(10,2)', nullable: false },
      { name: 'currency', type: 'varchar(3)', nullable: false },
      { name: 'payment_method', type: 'varchar(50)', nullable: false },
      { name: 'status', type: 'varchar(20)', nullable: false },
      { name: 'transaction_id', type: 'varchar(100)', nullable: true },
      { name: 'processed_at', type: 'timestamp', nullable: true },
      { name: 'created_at', type: 'timestamp', nullable: false },
    ],
  },
  {
    tableName: 'coupons',
    rowCount: 234,
    description: 'Discount codes and promotional offers',
    domain: 'marketing',
    columns: [
      { name: 'id', type: 'uuid', nullable: false, isPrimaryKey: true },
      { name: 'code', type: 'varchar(50)', nullable: false },
      { name: 'discount_type', type: 'varchar(20)', nullable: false },
      { name: 'discount_value', type: 'decimal(10,2)', nullable: false },
      { name: 'min_order_value', type: 'decimal(10,2)', nullable: true },
      { name: 'max_uses', type: 'integer', nullable: true },
      { name: 'used_count', type: 'integer', nullable: false },
      { name: 'valid_from', type: 'timestamp', nullable: false },
      { name: 'valid_until', type: 'timestamp', nullable: true },
      { name: 'is_active', type: 'boolean', nullable: false },
    ],
  },
  {
    tableName: 'analytics_events',
    rowCount: 1234567,
    description: 'User behavior and analytics tracking',
    domain: 'analytics',
    columns: [
      { name: 'id', type: 'uuid', nullable: false, isPrimaryKey: true },
      { name: 'user_id', type: 'uuid', nullable: true, isForeignKey: true },
      { name: 'session_id', type: 'varchar(100)', nullable: false },
      { name: 'event_type', type: 'varchar(50)', nullable: false },
      { name: 'event_data', type: 'jsonb', nullable: true },
      { name: 'page_url', type: 'varchar(500)', nullable: true },
      { name: 'referrer', type: 'varchar(500)', nullable: true },
      { name: 'user_agent', type: 'text', nullable: true },
      { name: 'ip_address', type: 'varchar(45)', nullable: true },
      { name: 'created_at', type: 'timestamp', nullable: false },
    ],
  },
];

// Generate mock query results based on the query and table
export function generateMockResults(
  sql: string,
  table: TableSchema
): { data: Record<string, unknown>[]; rowCount: number; executionTime: number } {
  const startTime = Date.now();
  
  // Detect query type
  const isCount = /count\s*\(/i.test(sql);
  const isSum = /sum\s*\(/i.test(sql);
  const isAvg = /avg|average/i.test(sql);
  const isGroupBy = /group\s+by/i.test(sql);
  const limitMatch = sql.match(/limit\s+(\d+)/i);
  const limit = limitMatch ? parseInt(limitMatch[1]) : 10;
  
  let data: Record<string, unknown>[] = [];
  
  if (isCount && !isGroupBy) {
    data = [{ count: Math.floor(table.rowCount * 0.3 + Math.random() * 100) }];
  } else if (isSum) {
    data = [{ total: Math.floor(Math.random() * 100000) / 100 }];
  } else if (isAvg) {
    data = [{ average: Math.floor(Math.random() * 10000) / 100 }];
  } else if (isGroupBy) {
    // Generate grouped results
    const groupCount = Math.min(5, limit);
    data = Array.from({ length: groupCount }, (_, i) => {
      const row: Record<string, unknown> = {};
      // Add group column
      row[table.columns[0].name] = `Group ${i + 1}`;
      if (isCount) row['count'] = Math.floor(Math.random() * 1000);
      if (isSum) row['total'] = Math.floor(Math.random() * 10000) / 100;
      return row;
    });
  } else {
    // Generate sample rows
    const rowCount = Math.min(limit, 10);
    data = Array.from({ length: rowCount }, (_, i) => {
      const row: Record<string, unknown> = {};
      for (const col of table.columns.slice(0, 6)) {
        row[col.name] = generateMockValue(col.type, col.name, i);
      }
      return row;
    });
  }
  
  return {
    data,
    rowCount: data.length,
    executionTime: Date.now() - startTime + Math.floor(Math.random() * 50),
  };
}

function generateMockValue(type: string, name: string, index: number): unknown {
  const lowerType = type.toLowerCase();
  const lowerName = name.toLowerCase();
  
  if (lowerName === 'id') {
    return `${crypto.randomUUID().slice(0, 8)}`;
  }
  if (lowerName.includes('email')) {
    return `user${index + 1}@example.com`;
  }
  if (lowerName.includes('name')) {
    const names = ['Alice', 'Bob', 'Charlie', 'Diana', 'Eve', 'Frank', 'Grace', 'Henry'];
    return names[index % names.length];
  }
  if (lowerName.includes('status')) {
    const statuses = ['active', 'pending', 'completed', 'cancelled'];
    return statuses[index % statuses.length];
  }
  if (lowerType.includes('timestamp') || lowerType.includes('date')) {
    const date = new Date();
    date.setDate(date.getDate() - index);
    return date.toISOString().split('T')[0];
  }
  if (lowerType.includes('decimal') || lowerType.includes('float') || lowerName.includes('price') || lowerName.includes('amount')) {
    return Math.floor(Math.random() * 10000) / 100;
  }
  if (lowerType.includes('int') || lowerName.includes('count') || lowerName.includes('quantity')) {
    return Math.floor(Math.random() * 100);
  }
  if (lowerType.includes('bool')) {
    return Math.random() > 0.5;
  }
  
  return `value_${index + 1}`;
}
