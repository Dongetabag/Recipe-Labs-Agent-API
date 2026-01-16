// User Authentication Service for Recipe Labs
// SQLite-based user management with profile persistence

const sqlite3 = require('better-sqlite3');
const crypto = require('crypto');
const path = require('path');

const DB_PATH = process.env.USER_DB_PATH || '/opt/recipe-labs-leadgen/data/users.db';

class UserAuthService {
  constructor() {
    this.db = null;
    this.initDatabase();
  }

  // Initialize database and create tables
  initDatabase() {
    try {
      this.db = sqlite3(DB_PATH);

      // Create users table
      this.db.exec(`
        CREATE TABLE IF NOT EXISTS users (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          email TEXT UNIQUE NOT NULL,
          password_hash TEXT NOT NULL,
          salt TEXT NOT NULL,
          name TEXT,
          avatar_url TEXT,
          role TEXT DEFAULT 'user',
          is_active INTEGER DEFAULT 1,
          email_verified INTEGER DEFAULT 0,
          created_at TEXT DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
          last_login TEXT
        )
      `);

      // Create user profiles table (stores module-specific data)
      this.db.exec(`
        CREATE TABLE IF NOT EXISTS user_profiles (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_id INTEGER NOT NULL,
          module TEXT NOT NULL,
          data TEXT NOT NULL,
          created_at TEXT DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (user_id) REFERENCES users(id),
          UNIQUE(user_id, module)
        )
      `);

      // Create sessions table
      this.db.exec(`
        CREATE TABLE IF NOT EXISTS sessions (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_id INTEGER NOT NULL,
          token TEXT UNIQUE NOT NULL,
          expires_at TEXT NOT NULL,
          created_at TEXT DEFAULT CURRENT_TIMESTAMP,
          ip_address TEXT,
          user_agent TEXT,
          FOREIGN KEY (user_id) REFERENCES users(id)
        )
      `);

      // Create user settings table
      this.db.exec(`
        CREATE TABLE IF NOT EXISTS user_settings (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_id INTEGER NOT NULL,
          key TEXT NOT NULL,
          value TEXT,
          created_at TEXT DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (user_id) REFERENCES users(id),
          UNIQUE(user_id, key)
        )
      `);

      // Create indexes
      this.db.exec(`
        CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
        CREATE INDEX IF NOT EXISTS idx_sessions_token ON sessions(token);
        CREATE INDEX IF NOT EXISTS idx_user_profiles_user_module ON user_profiles(user_id, module);
      `);

      console.log('[UserAuth] Database initialized at', DB_PATH);
    } catch (error) {
      console.error('[UserAuth] Database init error:', error.message);
    }
  }

  // Hash password with salt
  hashPassword(password, salt = null) {
    if (!salt) {
      salt = crypto.randomBytes(16).toString('hex');
    }
    const hash = crypto.pbkdf2Sync(password, salt, 10000, 64, 'sha512').toString('hex');
    return { hash, salt };
  }

  // Generate session token
  generateToken() {
    return crypto.randomBytes(32).toString('hex');
  }

  // Get current timestamp
  getNow() {
    return new Date().toISOString();
  }

  // Sign up new user
  signup(email, password, name = null) {
    try {
      // Check if email already exists
      const existing = this.db.prepare('SELECT id FROM users WHERE email = ?').get(email.toLowerCase());
      if (existing) {
        return { success: false, error: 'Email already registered' };
      }

      // Hash password
      const { hash, salt } = this.hashPassword(password);
      const now = this.getNow();

      // Insert user
      const result = this.db.prepare(`
        INSERT INTO users (email, password_hash, salt, name, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(email.toLowerCase(), hash, salt, name, now, now);

      const userId = result.lastInsertRowid;

      // Create session
      const token = this.generateToken();
      const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(); // 30 days

      this.db.prepare(`
        INSERT INTO sessions (user_id, token, expires_at, created_at)
        VALUES (?, ?, ?, ?)
      `).run(userId, token, expiresAt, now);

      // Initialize default profile data
      this.initUserProfile(userId);

      console.log(`[UserAuth] New user registered: ${email}`);

      return {
        success: true,
        user: {
          id: userId,
          email: email.toLowerCase(),
          name: name,
          role: 'user'
        },
        token,
        expiresAt
      };
    } catch (error) {
      console.error('[UserAuth] Signup error:', error.message);
      return { success: false, error: error.message };
    }
  }

  // Login user
  login(email, password, ipAddress = null, userAgent = null) {
    try {
      // Find user
      const user = this.db.prepare('SELECT * FROM users WHERE email = ? AND is_active = 1').get(email.toLowerCase());
      if (!user) {
        return { success: false, error: 'Invalid email or password' };
      }

      // Verify password
      const { hash } = this.hashPassword(password, user.salt);
      if (hash !== user.password_hash) {
        return { success: false, error: 'Invalid email or password' };
      }

      // Create new session
      const token = this.generateToken();
      const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
      const now = this.getNow();

      this.db.prepare(`
        INSERT INTO sessions (user_id, token, expires_at, created_at, ip_address, user_agent)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(user.id, token, expiresAt, now, ipAddress, userAgent);

      // Update last login
      this.db.prepare('UPDATE users SET last_login = ? WHERE id = ?').run(now, user.id);

      console.log(`[UserAuth] User logged in: ${email}`);

      return {
        success: true,
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          avatar_url: user.avatar_url,
          role: user.role
        },
        token,
        expiresAt
      };
    } catch (error) {
      console.error('[UserAuth] Login error:', error.message);
      return { success: false, error: error.message };
    }
  }

  // Validate session token
  validateToken(token) {
    try {
      const now = this.getNow();
      const session = this.db.prepare(`
        SELECT s.*, u.id as user_id, u.email, u.name, u.avatar_url, u.role
        FROM sessions s
        JOIN users u ON s.user_id = u.id
        WHERE s.token = ? AND s.expires_at > ? AND u.is_active = 1
      `).get(token, now);

      if (!session) {
        return { valid: false, error: 'Invalid or expired token' };
      }

      return {
        valid: true,
        user: {
          id: session.user_id,
          email: session.email,
          name: session.name,
          avatar_url: session.avatar_url,
          role: session.role
        }
      };
    } catch (error) {
      console.error('[UserAuth] Token validation error:', error.message);
      return { valid: false, error: error.message };
    }
  }

  // Logout (invalidate session)
  logout(token) {
    try {
      this.db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
      return { success: true };
    } catch (error) {
      console.error('[UserAuth] Logout error:', error.message);
      return { success: false, error: error.message };
    }
  }

  // Initialize default profile data for new user
  initUserProfile(userId) {
    const defaultModules = {
      dashboard: { widgets: [], layout: 'default', theme: 'dark' },
      leads: { filters: {}, sortBy: 'score', viewMode: 'table' },
      campaigns: { templates: [], drafts: [] },
      settings: { notifications: true, emailDigest: 'daily' },
      ai_agent: { history: [], preferences: {} },
      media_studio: { projects: [], favorites: [] }
    };

    const now = this.getNow();
    for (const [module, data] of Object.entries(defaultModules)) {
      this.db.prepare(`
        INSERT OR IGNORE INTO user_profiles (user_id, module, data, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?)
      `).run(userId, module, JSON.stringify(data), now, now);
    }
  }

  // Get user profile data for a specific module
  getModuleData(userId, module) {
    try {
      const row = this.db.prepare('SELECT data FROM user_profiles WHERE user_id = ? AND module = ?').get(userId, module);
      return row ? JSON.parse(row.data) : null;
    } catch (error) {
      console.error('[UserAuth] Get module data error:', error.message);
      return null;
    }
  }

  // Set user profile data for a specific module
  setModuleData(userId, module, data) {
    try {
      const jsonData = JSON.stringify(data);
      const now = this.getNow();
      this.db.prepare(`
        INSERT INTO user_profiles (user_id, module, data, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?)
        ON CONFLICT(user_id, module) DO UPDATE SET data = ?, updated_at = ?
      `).run(userId, module, jsonData, now, now, jsonData, now);
      return { success: true };
    } catch (error) {
      console.error('[UserAuth] Set module data error:', error.message);
      return { success: false, error: error.message };
    }
  }

  // Get all profile data for a user
  getAllProfileData(userId) {
    try {
      const rows = this.db.prepare('SELECT module, data FROM user_profiles WHERE user_id = ?').all(userId);
      const profiles = {};
      for (const row of rows) {
        profiles[row.module] = JSON.parse(row.data);
      }
      return profiles;
    } catch (error) {
      console.error('[UserAuth] Get all profile data error:', error.message);
      return {};
    }
  }

  // Update user info
  updateUser(userId, updates) {
    try {
      const allowedFields = ['name', 'avatar_url'];
      const fieldsToUpdate = [];
      const values = [];

      for (const [key, value] of Object.entries(updates)) {
        if (allowedFields.includes(key)) {
          fieldsToUpdate.push(`${key} = ?`);
          values.push(value);
        }
      }

      if (fieldsToUpdate.length === 0) {
        return { success: false, error: 'No valid fields to update' };
      }

      fieldsToUpdate.push('updated_at = ?');
      values.push(this.getNow());
      values.push(userId);

      this.db.prepare(`UPDATE users SET ${fieldsToUpdate.join(', ')} WHERE id = ?`).run(...values);

      const user = this.db.prepare('SELECT id, email, name, avatar_url, role FROM users WHERE id = ?').get(userId);
      return { success: true, user };
    } catch (error) {
      console.error('[UserAuth] Update user error:', error.message);
      return { success: false, error: error.message };
    }
  }

  // Change password
  changePassword(userId, currentPassword, newPassword) {
    try {
      const user = this.db.prepare('SELECT password_hash, salt FROM users WHERE id = ?').get(userId);
      if (!user) {
        return { success: false, error: 'User not found' };
      }

      // Verify current password
      const { hash } = this.hashPassword(currentPassword, user.salt);
      if (hash !== user.password_hash) {
        return { success: false, error: 'Current password is incorrect' };
      }

      // Hash new password
      const newHash = this.hashPassword(newPassword);
      const now = this.getNow();
      this.db.prepare('UPDATE users SET password_hash = ?, salt = ?, updated_at = ? WHERE id = ?')
        .run(newHash.hash, newHash.salt, now, userId);

      // Invalidate all sessions except current
      this.db.prepare('DELETE FROM sessions WHERE user_id = ?').run(userId);

      return { success: true, message: 'Password changed successfully' };
    } catch (error) {
      console.error('[UserAuth] Change password error:', error.message);
      return { success: false, error: error.message };
    }
  }

  // Get user settings
  getSetting(userId, key) {
    try {
      const row = this.db.prepare('SELECT value FROM user_settings WHERE user_id = ? AND key = ?').get(userId, key);
      return row ? row.value : null;
    } catch (error) {
      console.error('[UserAuth] Get setting error:', error.message);
      return null;
    }
  }

  // Set user setting
  setSetting(userId, key, value) {
    try {
      const now = this.getNow();
      this.db.prepare(`
        INSERT INTO user_settings (user_id, key, value, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?)
        ON CONFLICT(user_id, key) DO UPDATE SET value = ?, updated_at = ?
      `).run(userId, key, value, now, now, value, now);
      return { success: true };
    } catch (error) {
      console.error('[UserAuth] Set setting error:', error.message);
      return { success: false, error: error.message };
    }
  }

  // Get all users (admin)
  getAllUsers() {
    try {
      return this.db.prepare(`
        SELECT id, email, name, avatar_url, role, is_active, created_at, last_login
        FROM users ORDER BY created_at DESC
      `).all();
    } catch (error) {
      console.error('[UserAuth] Get all users error:', error.message);
      return [];
    }
  }

  // Clean expired sessions
  cleanExpiredSessions() {
    try {
      const now = this.getNow();
      const result = this.db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(now);
      if (result.changes > 0) {
        console.log(`[UserAuth] Cleaned ${result.changes} expired sessions`);
      }
      return { cleaned: result.changes };
    } catch (error) {
      console.error('[UserAuth] Clean sessions error:', error.message);
      return { cleaned: 0, error: error.message };
    }
  }
}

module.exports = new UserAuthService();
