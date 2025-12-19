
let db = null;
let SQL = null;
let dbInitialized = false;
    
function waitForSQL() {
    return new Promise((resolve, reject) => {
        if (typeof initSqlJs !== 'undefined') {
            resolve();
            return;
        }
        
        let attempts = 0;
        const checkInterval = setInterval(() => {
            attempts++;
            if (typeof initSqlJs !== 'undefined') {
                clearInterval(checkInterval);
                resolve();
            } else if (attempts > 50) {
                clearInterval(checkInterval);
                reject(new Error('SQL.js failed to load'));
            }
        }, 100);
    });
}

async function initDatabase() {
    if (db && dbInitialized) return db;
    
    try {
        await waitForSQL();
        
        SQL = await initSqlJs({
            locateFile: file => `https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.8.0/${file}`
        });
        
        const savedDb = localStorage.getItem('moodLogDatabase');
        
        if (savedDb) {
            try {
                const uint8Array = new Uint8Array(JSON.parse(savedDb));
                db = new SQL.Database(uint8Array);
                try {
                    db.exec('SELECT 1 FROM users LIMIT 1');
                } catch (e) {
                    createTables();
                }
            } catch (e) {
                db = new SQL.Database();
                createTables();
            }
        } else {
            db = new SQL.Database();
            createTables();
        }
        
        dbInitialized = true;
        return db;
    } catch (error) {
        console.error('Database initialization error:', error);
        if (SQL) {
            db = new SQL.Database();
            createTables();
            dbInitialized = true;
        }
        return db;
    }
}

function createTables() {
    if (!db) return;
    
    db.run(`
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT UNIQUE NOT NULL,
            password_hash TEXT NOT NULL,
            created_at TEXT NOT NULL
        )
    `);
    
    db.run(`
        CREATE TABLE IF NOT EXISTS mood_entries (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            mood_value INTEGER NOT NULL,
            date TEXT NOT NULL,
            created_at TEXT NOT NULL,
            FOREIGN KEY (user_id) REFERENCES users(id)
        )
    `);
    
    saveDatabase();
}

function saveDatabase() {
    if (!db) return;
    
    try {
        const data = db.export();
        const buffer = Array.from(data);
        localStorage.setItem('moodLogDatabase', JSON.stringify(buffer));
    } catch (error) {
        console.error('Error saving database:', error);
    }
}

function getCurrentUserId() {
    const currentUser = sessionStorage.getItem('currentUser');
    if (!currentUser) return null;
    
    const stmt = db.prepare('SELECT id FROM users WHERE username = ?');
    stmt.bind([currentUser]);
    const result = stmt.step();
    if (result) {
        const row = stmt.getAsObject();
        stmt.free();
        return row.id;
    }
    stmt.free();
    return null;
}

if (typeof window !== 'undefined') {
    window.addEventListener('load', () => {
        initDatabase().catch(console.error);
    });
}

