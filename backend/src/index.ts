import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

dotenv.config({ path: join(__dirname, '../.env') });

import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { query, getPool } from './db/pool.js';

const app = express();
const PORT = process.env.PORT || 3000;

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';
const SALT_ROUNDS = 10;

app.use(cors());
app.use(express.json());

// ============================================
// Auth Types & Middleware
// ============================================
interface AuthRequest extends Request {
  user?: {
    id: string;
    email: string;
    role: string;
    organization_id: string | null;
  };
}

const authMiddleware = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'No token provided' });
      return;
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, JWT_SECRET) as any;

    // Fetch fresh user data from DB
    const userResult = await query('SELECT id, email, role, organization_id FROM users WHERE id = $1', [decoded.userId]);
    if (userResult.rowCount === 0) {
      res.status(401).json({ error: 'User not found' });
      return;
    }

    req.user = userResult.rows[0];
    next();
  } catch (error) {
    res.status(401).json({ error: 'Invalid token' });
  }
};

const requireAdmin = (req: AuthRequest, res: Response, next: NextFunction) => {
  if (req.user?.role !== 'admin') {
    res.status(403).json({ error: 'Admin access required' });
    return;
  }
  next();
};

// ============================================
// Database Initialization
// ============================================
const initDatabase = async () => {
  // Create extension first
  await query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`);

  // ============================================
  // Multi-tenant SaaS: Core Tables with organization_id
  // ============================================

  // Product Templates
  await query(`
    CREATE TABLE IF NOT EXISTS product_templates (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
      category_name TEXT NOT NULL,
      fields_schema JSONB NOT NULL DEFAULT '[]',
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
  `);

  // Locations/Warehouses
  await query(`
    CREATE TABLE IF NOT EXISTS locations (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      address TEXT,
      is_active BOOLEAN DEFAULT TRUE,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
  `);

  // Migration: Add organization_id to existing tables (for backward compatibility)
  try {
    await query(`ALTER TABLE product_templates ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE`);
    await query(`ALTER TABLE locations ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE`);
    await query(`ALTER TABLE inventory_items ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE`);
    await query(`ALTER TABLE stock_transactions ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE`);
    await query(`ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE`);
    console.log('Migration: Added organization_id columns to existing tables');
  } catch (e) {
    console.log('Migration note: organization_id columns may already exist');
  }

  // Inventory Items - handle existing tables gracefully
  await query(`
    CREATE TABLE IF NOT EXISTS inventory_items (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
      item_name TEXT NOT NULL,
      sku_code TEXT NOT NULL,
      stock_quantity INTEGER NOT NULL DEFAULT 0,
      version INTEGER NOT NULL DEFAULT 1,
      custom_attributes JSONB NOT NULL DEFAULT '{}',
      low_stock_threshold INTEGER DEFAULT 10,
      location_id UUID REFERENCES locations(id) ON DELETE SET NULL,
      is_active BOOLEAN DEFAULT TRUE,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
  `);

  // Add new columns if they don't exist (migration)
  try {
    await query(`ALTER TABLE inventory_items ADD COLUMN IF NOT EXISTS low_stock_threshold INTEGER DEFAULT 10`);
    await query(`ALTER TABLE inventory_items ADD COLUMN IF NOT EXISTS location_id UUID REFERENCES locations(id) ON DELETE SET NULL`);
    await query(`ALTER TABLE inventory_items ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT TRUE`);
    // Change sku_code to non-unique at DB level (we'll enforce org-scoped uniqueness in app)
    await query(`ALTER TABLE inventory_items DROP CONSTRAINT IF EXISTS inventory_items_sku_code_key`);
  } catch (e) {
    console.log('Migration note: Some columns may already exist');
  }

  // Ensure SKU is unique per organization (composite constraint)
  try {
    await query(`CREATE UNIQUE INDEX IF NOT EXISTS idx_inventory_items_org_sku ON inventory_items(organization_id, sku_code) WHERE organization_id IS NOT NULL`);
  } catch (e) {
    console.log('Migration note: Unique index may already exist');
  }

  // Stock Transactions
  await query(`
    CREATE TABLE IF NOT EXISTS stock_transactions (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
      item_id UUID NOT NULL REFERENCES inventory_items(id) ON DELETE CASCADE,
      location_id UUID REFERENCES locations(id) ON DELETE SET NULL,
      transaction_type TEXT NOT NULL CHECK (transaction_type IN ('in', 'out', 'adjustment', 'transfer_in', 'transfer_out')),
      quantity INTEGER NOT NULL,
      previous_quantity INTEGER NOT NULL,
      new_quantity INTEGER NOT NULL,
      reference TEXT,
      notes TEXT,
      performed_by TEXT,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
  `);

  // Audit Logs
  await query(`
    CREATE TABLE IF NOT EXISTS audit_logs (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
      table_name TEXT NOT NULL,
      record_id UUID NOT NULL,
      action TEXT NOT NULL CHECK (action IN ('INSERT', 'UPDATE', 'DELETE')),
      old_data JSONB,
      new_data JSONB,
      performed_by TEXT,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
  `);

  // Multi-tenant SaaS: Organizations
  await query(`
    CREATE TABLE IF NOT EXISTS organizations (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      name TEXT NOT NULL,
      invite_code VARCHAR(6) UNIQUE NOT NULL,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
  `);

  // Multi-tenant SaaS: Users
  await query(`
    CREATE TABLE IF NOT EXISTS users (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      name TEXT NOT NULL,
      role VARCHAR(20) NOT NULL CHECK (role IN ('admin', 'employee')),
      organization_id UUID REFERENCES organizations(id) ON DELETE SET NULL,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
  `);

  // Multi-tenant SaaS: Join Requests
  await query(`
    CREATE TABLE IF NOT EXISTS join_requests (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
      status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
  `);

  // Indexes
  await query(`CREATE INDEX IF NOT EXISTS idx_inventory_items_custom_attributes ON inventory_items USING GIN (custom_attributes)`);
  await query(`CREATE INDEX IF NOT EXISTS idx_inventory_items_sku ON inventory_items(sku_code)`);
  await query(`CREATE INDEX IF NOT EXISTS idx_inventory_items_name ON inventory_items(item_name)`);
  await query(`CREATE INDEX IF NOT EXISTS idx_inventory_items_location ON inventory_items(location_id)`);
  await query(`CREATE INDEX IF NOT EXISTS idx_stock_transactions_item ON stock_transactions(item_id)`);
  await query(`CREATE INDEX IF NOT EXISTS idx_stock_transactions_created ON stock_transactions(created_at DESC)`);
  await query(`CREATE INDEX IF NOT EXISTS idx_audit_logs_record ON audit_logs(record_id)`);
  await query(`CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs(created_at DESC)`);
  await query(`CREATE INDEX IF NOT EXISTS idx_users_organization ON users(organization_id)`);
  await query(`CREATE INDEX IF NOT EXISTS idx_users_email ON users(email)`);
  await query(`CREATE INDEX IF NOT EXISTS idx_join_requests_org ON join_requests(organization_id)`);
  await query(`CREATE INDEX IF NOT EXISTS idx_join_requests_status ON join_requests(status)`);
  await query(`CREATE INDEX IF NOT EXISTS idx_organizations_invite ON organizations(invite_code)`);

  console.log('Database tables initialized');
};

app.get('/api/health', async (_req: Request, res: Response) => {
  try {
    await query('SELECT 1');
    res.json({ status: 'ok', database: 'connected', timestamp: new Date().toISOString() });
  } catch (error) {
    res.status(500).json({ status: 'error', database: 'disconnected', timestamp: new Date().toISOString() });
  }
});

// Template Routes - Protected
app.get('/api/templates', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const orgId = req.user?.organization_id;
    if (!orgId) {
      res.status(403).json({ error: 'You must be part of an organization to view templates' });
      return;
    }
    const result = await query(
      'SELECT * FROM product_templates WHERE organization_id = $1 ORDER BY created_at DESC',
      [orgId]
    );
    res.json({ templates: result.rows });
  } catch {
    res.status(500).json({ error: 'Failed to fetch templates' });
  }
});

app.post('/api/templates', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { category_name, fields_schema } = req.body;
    const orgId = req.user?.organization_id;

    if (!orgId) {
      res.status(403).json({ error: 'You must be part of an organization to create templates' });
      return;
    }

    if (!category_name || !fields_schema || !Array.isArray(fields_schema)) {
      res.status(400).json({ error: 'Invalid request body. category_name and fields_schema array required.' });
      return;
    }

    const result = await query(
      'INSERT INTO product_templates (organization_id, category_name, fields_schema) VALUES ($1, $2, $3) RETURNING *',
      [orgId, category_name, JSON.stringify(fields_schema)]
    );

    res.status(201).json({ template: result.rows[0] });
  } catch {
    res.status(500).json({ error: 'Failed to create template' });
  }
});

// Inventory Routes - Protected
app.get('/api/inventory', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const orgId = req.user?.organization_id;
    if (!orgId) {
      res.status(403).json({ error: 'You must be part of an organization to view inventory' });
      return;
    }
    const result = await query(
      'SELECT * FROM inventory_items WHERE organization_id = $1 ORDER BY created_at DESC',
      [orgId]
    );
    res.json({ items: result.rows });
  } catch {
    res.status(500).json({ error: 'Failed to fetch inventory' });
  }
});

app.post('/api/inventory', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { item_name, sku_code, stock_quantity, custom_attributes, low_stock_threshold, location_id } = req.body;
    const orgId = req.user?.organization_id;

    if (!orgId) {
      res.status(403).json({ error: 'You must be part of an organization to create items' });
      return;
    }

    if (!item_name || !sku_code) {
      res.status(400).json({ error: 'item_name and sku_code are required' });
      return;
    }

    const result = await query(
      `INSERT INTO inventory_items (organization_id, item_name, sku_code, stock_quantity, custom_attributes, low_stock_threshold, location_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      [orgId, item_name, sku_code, stock_quantity || 0, JSON.stringify(custom_attributes || {}), low_stock_threshold || 10, location_id || null]
    );

    res.status(201).json({ item: result.rows[0] });
  } catch (error: any) {
    if (error.code === '23505') {
      res.status(409).json({ error: 'SKU code already exists in your organization' });
      return;
    }
    res.status(500).json({ error: 'Failed to create inventory item' });
  }
});

app.get('/api/inventory/search', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { q } = req.query;
    const orgId = req.user?.organization_id;

    if (!orgId) {
      res.status(403).json({ error: 'You must be part of an organization to search' });
      return;
    }

    if (!q || typeof q !== 'string') {
      res.status(400).json({ error: 'Search query parameter "q" is required' });
      return;
    }

    const searchTerm = `%${q}%`;

    const result = await query(
      `SELECT * FROM inventory_items
       WHERE organization_id = $1
       AND (item_name ILIKE $2
       OR sku_code ILIKE $2
       OR custom_attributes::text ILIKE $2)
       ORDER BY created_at DESC`,
      [orgId, searchTerm]
    );

    res.json({ items: result.rows, query: q });
  } catch (error) {
    res.status(500).json({ error: 'Failed to search inventory' });
  }
});

app.put('/api/inventory/:id', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { item_name, sku_code, stock_quantity, low_stock_threshold, location_id, custom_attributes, version, performed_by } = req.body;
    const orgId = req.user?.organization_id;

    if (!orgId) {
      res.status(403).json({ error: 'You must be part of an organization to update items' });
      return;
    }

    // Get current item for audit log - verify it belongs to this org
    const currentItem = await query('SELECT * FROM inventory_items WHERE id = $1 AND organization_id = $2', [id, orgId]);
    if (currentItem.rowCount === 0) {
      res.status(404).json({ error: 'Item not found or does not belong to your organization' });
      return;
    }
    const oldData = currentItem.rows[0];

    // Check version for optimistic locking
    if (version !== undefined && oldData.version !== version) {
      res.status(409).json({
        error: 'Version mismatch. Item was modified by another user. Please refresh and try again.'
      });
      return;
    }

    // Build update query dynamically
    const updates: string[] = [];
    const values: any[] = [];
    let paramCount = 0;

    if (item_name !== undefined) { paramCount++; updates.push(`item_name = $${paramCount}`); values.push(item_name); }
    if (sku_code !== undefined) { paramCount++; updates.push(`sku_code = $${paramCount}`); values.push(sku_code); }
    if (stock_quantity !== undefined) { paramCount++; updates.push(`stock_quantity = $${paramCount}`); values.push(stock_quantity); }
    if (low_stock_threshold !== undefined) { paramCount++; updates.push(`low_stock_threshold = $${paramCount}`); values.push(low_stock_threshold); }
    if (location_id !== undefined) { paramCount++; updates.push(`location_id = $${paramCount}`); values.push(location_id); }
    if (custom_attributes !== undefined) { paramCount++; updates.push(`custom_attributes = $${paramCount}`); values.push(JSON.stringify(custom_attributes)); }

    // Always update version and timestamp
    updates.push(`version = version + 1`);
    updates.push(`updated_at = NOW()`);

    // Add ID parameter for WHERE clause
    paramCount++;
    values.push(id);

    const result = await query(
      `UPDATE inventory_items SET ${updates.join(', ')} WHERE id = $${paramCount}::uuid RETURNING *`,
      values
    );

    // Log audit
    await query(
      `INSERT INTO audit_logs (organization_id, table_name, record_id, action, old_data, new_data, performed_by) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [orgId, 'inventory_items', id, 'UPDATE', JSON.stringify(oldData), JSON.stringify(result.rows[0]), performed_by || req.user?.email || 'system']
    );

    res.json({ item: result.rows[0] });
  } catch (error: any) {
    console.error('Update inventory error:', error);
    if (error.code === '23505') {
      res.status(409).json({ error: 'SKU code already exists' });
      return;
    }
    res.status(500).json({ error: 'Failed to update inventory item', details: error.message });
  }
});

app.delete('/api/inventory/:id', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { performed_by } = req.body;
    const orgId = req.user?.organization_id;

    if (!orgId) {
      res.status(403).json({ error: 'You must be part of an organization to delete items' });
      return;
    }

    // Get item data before permanent deletion for audit log - verify it belongs to this org
    const itemResult = await query(
      'SELECT * FROM inventory_items WHERE id = $1 AND organization_id = $2',
      [id, orgId]
    );

    if (itemResult.rowCount === 0) {
      res.status(404).json({ error: 'Item not found or does not belong to your organization' });
      return;
    }

    const itemData = itemResult.rows[0];

    // Log audit before deletion (so the record exists in audit log)
    await query(
      `INSERT INTO audit_logs (organization_id, table_name, record_id, action, old_data, new_data, performed_by) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [orgId, 'inventory_items', id, 'DELETE', JSON.stringify(itemData), null, performed_by || req.user?.email || 'system']
    );

    // Permanent delete - stock_transactions has ON DELETE CASCADE, but we clean up first
    await query('DELETE FROM stock_transactions WHERE item_id = $1 AND organization_id = $2', [id, orgId]);
    await query('DELETE FROM inventory_items WHERE id = $1 AND organization_id = $2', [id, orgId]);

    res.json({ message: 'Item permanently deleted', item: itemData });
  } catch (error: any) {
    console.error('Delete error:', error);
    console.error('Error message:', error.message);
    console.error('Error detail:', error.detail);
    res.status(500).json({ error: 'Failed to delete inventory item', details: error.message });
  }
});

// Stock Transaction Routes
app.post('/api/inventory/:id/stock-movement', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { transaction_type, quantity, reference, notes, performed_by } = req.body;
    const orgId = req.user?.organization_id;

    if (!orgId) {
      res.status(403).json({ error: 'You must be part of an organization to record stock movements' });
      return;
    }

    if (!transaction_type || !quantity || !['in', 'out', 'adjustment', 'transfer_in', 'transfer_out'].includes(transaction_type)) {
      res.status(400).json({ error: 'Invalid transaction_type. Must be in, out, adjustment, transfer_in, or transfer_out' });
      return;
    }

    // Get current item - verify it belongs to this org
    const itemResult = await query('SELECT * FROM inventory_items WHERE id = $1 AND organization_id = $2 AND is_active = TRUE', [id, orgId]);
    if (itemResult.rowCount === 0) {
      res.status(404).json({ error: 'Item not found or does not belong to your organization' });
      return;
    }
    const item = itemResult.rows[0];

    // Calculate new quantity
    let newQuantity = item.stock_quantity;
    if (transaction_type === 'in' || transaction_type === 'transfer_in') {
      newQuantity += quantity;
    } else if (transaction_type === 'out' || transaction_type === 'transfer_out') {
      newQuantity -= quantity;
      if (newQuantity < 0) {
        res.status(400).json({ error: 'Insufficient stock for this operation' });
        return;
      }
    } else if (transaction_type === 'adjustment') {
      newQuantity = quantity; // Absolute value for adjustment
    }

    // Update item quantity - ensure it belongs to this org
    const updatedItem = await query(
      'UPDATE inventory_items SET stock_quantity = $1, version = version + 1, updated_at = NOW() WHERE id = $2 AND organization_id = $3 RETURNING *',
      [newQuantity, id, orgId]
    );

    // Create transaction record with org_id
    const transaction = await query(
      `INSERT INTO stock_transactions (organization_id, item_id, location_id, transaction_type, quantity, previous_quantity, new_quantity, reference, notes, performed_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING *`,
      [orgId, id, item.location_id, transaction_type, quantity, item.stock_quantity, newQuantity, reference, notes, performed_by || req.user?.email || 'system']
    );

    res.json({ item: updatedItem.rows[0], transaction: transaction.rows[0] });
  } catch (error: any) {
    console.error('Stock movement error:', error);
    res.status(500).json({ error: 'Failed to process stock movement', details: error.message });
  }
});

app.get('/api/inventory/:id/transactions', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { limit = '50' } = req.query;
    const orgId = req.user?.organization_id;

    if (!orgId) {
      res.status(403).json({ error: 'You must be part of an organization to view transactions' });
      return;
    }

    // Verify the item belongs to this org first
    const itemCheck = await query('SELECT id FROM inventory_items WHERE id = $1 AND organization_id = $2', [id, orgId]);
    if (itemCheck.rowCount === 0) {
      res.status(404).json({ error: 'Item not found or does not belong to your organization' });
      return;
    }

    const result = await query(
      `SELECT st.*, l.name as location_name
       FROM stock_transactions st
       LEFT JOIN locations l ON st.location_id = l.id
       WHERE st.item_id = $1 AND st.organization_id = $2
       ORDER BY st.created_at DESC
       LIMIT $3`,
      [id, orgId, parseInt(limit as string)]
    );

    res.json({ transactions: result.rows });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch transactions' });
  }
});

// Location Routes - Protected
app.get('/api/locations', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const orgId = req.user?.organization_id;
    if (!orgId) {
      res.status(403).json({ error: 'You must be part of an organization to view locations' });
      return;
    }
    const result = await query('SELECT * FROM locations WHERE organization_id = $1 ORDER BY created_at DESC', [orgId]);
    res.json({ locations: result.rows });
  } catch {
    res.status(500).json({ error: 'Failed to fetch locations' });
  }
});

app.post('/api/locations', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { name, address } = req.body;
    const orgId = req.user?.organization_id;

    if (!orgId) {
      res.status(403).json({ error: 'You must be part of an organization to create locations' });
      return;
    }

    if (!name) {
      res.status(400).json({ error: 'name is required' });
      return;
    }

    const result = await query(
      'INSERT INTO locations (organization_id, name, address) VALUES ($1, $2, $3) RETURNING *',
      [orgId, name, address || null]
    );

    res.status(201).json({ location: result.rows[0] });
  } catch {
    res.status(500).json({ error: 'Failed to create location' });
  }
});

app.put('/api/locations/:id', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { name, address, is_active } = req.body;
    const orgId = req.user?.organization_id;

    if (!orgId) {
      res.status(403).json({ error: 'You must be part of an organization to update locations' });
      return;
    }

    const result = await query(
      'UPDATE locations SET name = $1, address = $2, is_active = $3 WHERE id = $4 AND organization_id = $5 RETURNING *',
      [name, address, is_active, id, orgId]
    );

    if (result.rowCount === 0) {
      res.status(404).json({ error: 'Location not found or does not belong to your organization' });
      return;
    }

    res.json({ location: result.rows[0] });
  } catch {
    res.status(500).json({ error: 'Failed to update location' });
  }
});

// Low Stock Alerts - Protected
app.get('/api/inventory/low-stock', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const orgId = req.user?.organization_id;
    if (!orgId) {
      res.status(403).json({ error: 'You must be part of an organization to view low stock alerts' });
      return;
    }
    const result = await query(
      `SELECT i.*, l.name as location_name
       FROM inventory_items i
       LEFT JOIN locations l ON i.location_id = l.id
       WHERE i.organization_id = $1 AND i.is_active = TRUE AND i.stock_quantity <= i.low_stock_threshold
       ORDER BY i.stock_quantity ASC`,
      [orgId]
    );

    res.json({ items: result.rows });
  } catch {
    res.status(500).json({ error: 'Failed to fetch low stock items' });
  }
});

// Analytics Endpoints - Protected
app.get('/api/analytics/dashboard', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const orgId = req.user?.organization_id;
    if (!orgId) {
      res.status(403).json({ error: 'You must be part of an organization to view analytics' });
      return;
    }

    // Total items count
    const totalItems = await query('SELECT COUNT(*) as count FROM inventory_items WHERE organization_id = $1 AND is_active = TRUE', [orgId]);

    // Total stock value
    const totalStock = await query('SELECT COALESCE(SUM(stock_quantity), 0) as total FROM inventory_items WHERE organization_id = $1 AND is_active = TRUE', [orgId]);

    // Low stock count
    const lowStock = await query('SELECT COUNT(*) as count FROM inventory_items WHERE organization_id = $1 AND is_active = TRUE AND stock_quantity <= low_stock_threshold', [orgId]);

    // Recent transactions
    const recentTransactions = await query(
      `SELECT st.*, i.item_name
       FROM stock_transactions st
       JOIN inventory_items i ON st.item_id = i.id
       WHERE st.organization_id = $1
       ORDER BY st.created_at DESC
       LIMIT 10`,
      [orgId]
    );

    // Stock by location
    const stockByLocation = await query(
      `SELECT l.name, COALESCE(SUM(i.stock_quantity), 0) as total_stock, COUNT(i.id) as item_count
       FROM locations l
       LEFT JOIN inventory_items i ON l.id = i.location_id AND i.is_active = TRUE AND i.organization_id = $1
       WHERE l.organization_id = $1 AND l.is_active = TRUE
       GROUP BY l.id, l.name`,
      [orgId]
    );

    // Top moving items (most transactions in last 30 days)
    const topMovingItems = await query(
      `SELECT i.id, i.item_name, i.sku_code, COUNT(st.id) as transaction_count
       FROM inventory_items i
       JOIN stock_transactions st ON i.id = st.item_id
       WHERE i.organization_id = $1 AND st.created_at > NOW() - INTERVAL '30 days'
       GROUP BY i.id, i.item_name, i.sku_code
       ORDER BY transaction_count DESC
       LIMIT 10`,
      [orgId]
    );

    res.json({
      totalItems: parseInt(totalItems.rows[0].count),
      totalStock: parseInt(totalStock.rows[0].total),
      lowStockCount: parseInt(lowStock.rows[0].count),
      recentTransactions: recentTransactions.rows,
      stockByLocation: stockByLocation.rows,
      topMovingItems: topMovingItems.rows
    });
  } catch {
    res.status(500).json({ error: 'Failed to fetch analytics' });
  }
});

// Audit Logs - Protected
app.get('/api/audit-logs', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { table, limit = '50' } = req.query;
    const orgId = req.user?.organization_id;

    if (!orgId) {
      res.status(403).json({ error: 'You must be part of an organization to view audit logs' });
      return;
    }

    let sql = 'SELECT * FROM audit_logs WHERE organization_id = $1';
    const params: any[] = [orgId];

    if (table) {
      sql += ' AND table_name = $2';
      params.push(table);
    }

    sql += ' ORDER BY created_at DESC LIMIT $' + (params.length + 1);
    params.push(parseInt(limit as string));

    const result = await query(sql, params);
    res.json({ logs: result.rows });
  } catch {
    res.status(500).json({ error: 'Failed to fetch audit logs' });
  }
});

// Bulk Import Endpoint - Protected
app.post('/api/inventory/bulk', authMiddleware, async (req: AuthRequest, res: Response) => {
  const client = await getPool().connect();

  try {
    const { items, template_id, default_location_id } = req.body;
    const orgId = req.user?.organization_id;

    if (!orgId) {
      res.status(403).json({ error: 'You must be part of an organization to import items' });
      return;
    }

    if (!Array.isArray(items) || items.length === 0) {
      res.status(400).json({ error: 'Items array is required and must not be empty' });
      return;
    }

    // Validate required fields for each item
    const errors: { row: number; field: string; message: string }[] = [];
    items.forEach((item, index) => {
      if (!item.item_name || item.item_name.trim() === '') {
        errors.push({ row: index + 1, field: 'item_name', message: 'Product name is required' });
      }
      if (!item.sku_code || item.sku_code.trim() === '') {
        errors.push({ row: index + 1, field: 'sku_code', message: 'SKU code is required' });
      }
    });

    if (errors.length > 0) {
      res.status(400).json({ error: 'Validation failed', errors });
      return;
    }

    // Get template fields schema if template_id provided (must belong to this org)
    let templateSchema: { name: string; type: string }[] = [];
    if (template_id) {
      const templateResult = await client.query(
        'SELECT fields_schema FROM product_templates WHERE id = $1 AND organization_id = $2',
        [template_id, orgId]
      );
      if (templateResult.rowCount && templateResult.rowCount > 0) {
        templateSchema = templateResult.rows[0].fields_schema;
      }
    }

    // Begin transaction
    await client.query('BEGIN');

    const insertedItems: any[] = [];
    const failedItems: { row: number; sku: string; reason: string }[] = [];

    // Process each item
    for (let i = 0; i < items.length; i++) {
      const item = items[i];

      try {
        // Build custom_attributes from template schema
        const customAttributes: Record<string, string | number> = {};
        if (item.custom_attributes && typeof item.custom_attributes === 'object') {
          Object.assign(customAttributes, item.custom_attributes);
        }

        // Map template fields from item data
        templateSchema.forEach((field: { name: string; type: string }) => {
          if (item[field.name] !== undefined) {
            customAttributes[field.name] = field.type === 'number'
              ? parseFloat(item[field.name]) || 0
              : item[field.name];
          }
        });

        const result = await client.query(
          `INSERT INTO inventory_items (
            organization_id, item_name, sku_code, stock_quantity, low_stock_threshold,
            location_id, custom_attributes, version, is_active
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
          ON CONFLICT (organization_id, sku_code) WHERE organization_id IS NOT NULL DO UPDATE SET
            item_name = EXCLUDED.item_name,
            stock_quantity = EXCLUDED.stock_quantity,
            low_stock_threshold = EXCLUDED.low_stock_threshold,
            location_id = EXCLUDED.location_id,
            custom_attributes = EXCLUDED.custom_attributes,
            version = inventory_items.version + 1,
            updated_at = NOW()
          RETURNING *`,
          [
            orgId,
            item.item_name,
            item.sku_code,
            parseInt(item.stock_quantity) || 0,
            parseInt(item.low_stock_threshold) || 10,
            item.location_id || default_location_id || null,
            JSON.stringify(customAttributes),
            1,
            true
          ]
        );

        insertedItems.push(result.rows[0]);

        // Create audit log
        await client.query(
          `INSERT INTO audit_logs (organization_id, table_name, record_id, action, old_data, new_data, performed_by)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [orgId, 'inventory_items', result.rows[0].id, 'INSERT', null, JSON.stringify(result.rows[0]), req.user?.email || 'bulk-import']
        );

        // Create stock transaction record for initial stock
        if (parseInt(item.stock_quantity) > 0) {
          await client.query(
            `INSERT INTO stock_transactions (
              organization_id, item_id, location_id, transaction_type, quantity,
              previous_quantity, new_quantity, reference, notes, performed_by
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
            [
              orgId,
              result.rows[0].id,
              item.location_id || default_location_id || null,
              'in',
              parseInt(item.stock_quantity),
              0,
              parseInt(item.stock_quantity),
              'BULK_IMPORT',
              'Initial stock from bulk import',
              req.user?.email || 'bulk-import'
            ]
          );
        }
      } catch (itemError: any) {
        failedItems.push({
          row: i + 1,
          sku: item.sku_code,
          reason: itemError.message || 'Unknown error'
        });
      }
    }

    // If any items failed, rollback entire transaction
    if (failedItems.length > 0) {
      await client.query('ROLLBACK');
      res.status(400).json({
        error: 'Bulk import failed - all changes rolled back',
        failedItems,
        message: `${failedItems.length} of ${items.length} items failed. No changes were saved.`
      });
      return;
    }

    // Commit transaction
    await client.query('COMMIT');

    res.json({
      success: true,
      count: insertedItems.length,
      items: insertedItems,
      message: `Successfully imported ${insertedItems.length} items`
    });

  } catch (error: any) {
    await client.query('ROLLBACK');
    console.error('Bulk import error:', error);
    res.status(500).json({
      error: 'Failed to process bulk import',
      details: error.message || 'Unknown error'
    });
  } finally {
    client.release();
  }
});

// ============================================
// Multi-tenant SaaS: Auth Routes
// ============================================

// Generate random 6-character invite code
const generateInviteCode = () => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // Excluding confusing chars like I, O, 0, 1
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
};

// POST /api/auth/register/admin - Register admin and create organization
app.post('/api/auth/register/admin', async (req: Request, res: Response) => {
  try {
    const { email, password, name, organization_name } = req.body;

    if (!email || !password || !name || !organization_name) {
      res.status(400).json({ error: 'Email, password, name, and organization_name are required' });
      return;
    }

    // Check if email already exists
    const existingUser = await query('SELECT id FROM users WHERE email = $1', [email]);
    if (existingUser.rowCount && existingUser.rowCount > 0) {
      res.status(409).json({ error: 'Email already registered' });
      return;
    }

    // Hash password
    const password_hash = await bcrypt.hash(password, SALT_ROUNDS);

    // Generate unique invite code
    let invite_code = generateInviteCode();
    let codeExists = await query('SELECT id FROM organizations WHERE invite_code = $1', [invite_code]);
    while (codeExists.rowCount && codeExists.rowCount > 0) {
      invite_code = generateInviteCode();
      codeExists = await query('SELECT id FROM organizations WHERE invite_code = $1', [invite_code]);
    }

    // Create organization
    const orgResult = await query(
      'INSERT INTO organizations (name, invite_code) VALUES ($1, $2) RETURNING *',
      [organization_name, invite_code]
    );
    const organization = orgResult.rows[0];

    // Create admin user linked to organization
    const userResult = await query(
      'INSERT INTO users (email, password_hash, name, role, organization_id) VALUES ($1, $2, $3, $4, $5) RETURNING *',
      [email, password_hash, name, 'admin', organization.id]
    );
    const user = userResult.rows[0];

    // Generate JWT
    const token = jwt.sign(
      { userId: user.id, email: user.email, role: user.role, organization_id: user.organization_id },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.status(201).json({
      message: 'Admin registered successfully',
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        organization_id: user.organization_id,
        organization: {
          id: organization.id,
          name: organization.name,
          invite_code: organization.invite_code
        }
      }
    });
  } catch (error: any) {
    console.error('Register admin error:', error);
    res.status(500).json({ error: 'Failed to register admin', details: error.message });
  }
});

// POST /api/auth/register/employee - Register employee (no org initially)
app.post('/api/auth/register/employee', async (req: Request, res: Response) => {
  try {
    const { email, password, name } = req.body;

    if (!email || !password || !name) {
      res.status(400).json({ error: 'Email, password, and name are required' });
      return;
    }

    // Check if email already exists
    const existingUser = await query('SELECT id FROM users WHERE email = $1', [email]);
    if (existingUser.rowCount && existingUser.rowCount > 0) {
      res.status(409).json({ error: 'Email already registered' });
      return;
    }

    // Hash password
    const password_hash = await bcrypt.hash(password, SALT_ROUNDS);

    // Create employee user (no organization yet)
    const userResult = await query(
      'INSERT INTO users (email, password_hash, name, role, organization_id) VALUES ($1, $2, $3, $4, NULL) RETURNING *',
      [email, password_hash, name, 'employee']
    );
    const user = userResult.rows[0];

    // Generate JWT
    const token = jwt.sign(
      { userId: user.id, email: user.email, role: user.role, organization_id: null },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.status(201).json({
      message: 'Employee registered successfully',
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        organization_id: null
      }
    });
  } catch (error: any) {
    console.error('Register employee error:', error);
    res.status(500).json({ error: 'Failed to register employee', details: error.message });
  }
});

// POST /api/auth/login - Login user
app.post('/api/auth/login', async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required' });
      return;
    }

    // Find user
    const userResult = await query(
      'SELECT u.*, o.name as organization_name, o.invite_code FROM users u LEFT JOIN organizations o ON u.organization_id = o.id WHERE u.email = $1',
      [email]
    );

    if (userResult.rowCount === 0) {
      res.status(401).json({ error: 'Invalid credentials' });
      return;
    }

    const user = userResult.rows[0];

    // Verify password
    const isValidPassword = await bcrypt.compare(password, user.password_hash);
    if (!isValidPassword) {
      res.status(401).json({ error: 'Invalid credentials' });
      return;
    }

    // Generate JWT
    const token = jwt.sign(
      { userId: user.id, email: user.email, role: user.role, organization_id: user.organization_id },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.json({
      message: 'Login successful',
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        organization_id: user.organization_id,
        organization: user.organization_id ? {
          id: user.organization_id,
          name: user.organization_name,
          invite_code: user.invite_code
        } : null
      }
    });
  } catch (error: any) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Failed to login', details: error.message });
  }
});

// ============================================
// Multi-tenant SaaS: Organization Routes
// ============================================

// POST /api/organization/join - Employee submits join request
app.post('/api/organization/join', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { invite_code } = req.body;
    const userId = req.user?.id;

    if (!invite_code) {
      res.status(400).json({ error: 'Invite code is required' });
      return;
    }

    // Find organization by invite code
    const orgResult = await query('SELECT * FROM organizations WHERE invite_code = $1', [invite_code.toUpperCase()]);
    if (orgResult.rowCount === 0) {
      res.status(404).json({ error: 'Invalid invite code' });
      return;
    }
    const organization = orgResult.rows[0];

    // Check if user already has a pending request for this org
    const existingRequest = await query(
      'SELECT * FROM join_requests WHERE user_id = $1 AND organization_id = $2 AND status = $3',
      [userId, organization.id, 'pending']
    );
    if (existingRequest.rowCount && existingRequest.rowCount > 0) {
      res.status(409).json({ error: 'You already have a pending request for this organization' });
      return;
    }

    // Check if user is already in this org
    const userCheck = await query('SELECT organization_id FROM users WHERE id = $1', [userId]);
    if (userCheck.rows[0]?.organization_id === organization.id) {
      res.status(409).json({ error: 'You are already a member of this organization' });
      return;
    }

    // Create join request
    const requestResult = await query(
      'INSERT INTO join_requests (user_id, organization_id, status) VALUES ($1, $2, $3) RETURNING *',
      [userId, organization.id, 'pending']
    );

    res.status(201).json({
      message: 'Join request submitted successfully',
      request: requestResult.rows[0]
    });
  } catch (error: any) {
    console.error('Join organization error:', error);
    res.status(500).json({ error: 'Failed to submit join request', details: error.message });
  }
});

// GET /api/organization/requests - Admin fetches pending requests
app.get('/api/organization/requests', authMiddleware, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const organizationId = req.user?.organization_id;

    if (!organizationId) {
      res.status(400).json({ error: 'You must be part of an organization' });
      return;
    }

    const requestsResult = await query(
      `SELECT jr.*, u.email, u.name as user_name
       FROM join_requests jr
       JOIN users u ON jr.user_id = u.id
       WHERE jr.organization_id = $1 AND jr.status = 'pending'
       ORDER BY jr.created_at DESC`,
      [organizationId]
    );

    res.json({ requests: requestsResult.rows });
  } catch (error: any) {
    console.error('Fetch requests error:', error);
    res.status(500).json({ error: 'Failed to fetch requests', details: error.message });
  }
});

// POST /api/organization/requests/approve - Admin approves/rejects request
app.post('/api/organization/requests/approve', authMiddleware, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const { request_id, action } = req.body; // action: 'approve' or 'reject'
    const adminOrgId = req.user?.organization_id;

    if (!request_id || !action || !['approve', 'reject'].includes(action)) {
      res.status(400).json({ error: 'Request ID and action (approve/reject) are required' });
      return;
    }

    // Get the join request
    const requestResult = await query(
      'SELECT * FROM join_requests WHERE id = $1 AND organization_id = $2',
      [request_id, adminOrgId]
    );

    if (requestResult.rowCount === 0) {
      res.status(404).json({ error: 'Request not found' });
      return;
    }

    const joinRequest = requestResult.rows[0];

    if (action === 'approve') {
      // Update user's organization_id
      await query(
        'UPDATE users SET organization_id = $1 WHERE id = $2',
        [adminOrgId, joinRequest.user_id]
      );

      // Update request status
      await query(
        "UPDATE join_requests SET status = 'approved', updated_at = NOW() WHERE id = $1",
        [request_id]
      );

      res.json({ message: 'Request approved successfully' });
    } else {
      // Reject request
      await query(
        "UPDATE join_requests SET status = 'rejected', updated_at = NOW() WHERE id = $1",
        [request_id]
      );

      res.json({ message: 'Request rejected' });
    }
  } catch (error: any) {
    console.error('Approve request error:', error);
    res.status(500).json({ error: 'Failed to process request', details: error.message });
  }
});

// Protected route example - Get current user
app.get('/api/auth/me', authMiddleware, async (req: AuthRequest, res: Response) => {
  res.json({ user: req.user });
});

const startServer = async () => {
  try {
    await initDatabase();
    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
};

startServer();
