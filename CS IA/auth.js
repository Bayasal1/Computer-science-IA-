function simpleHash(str) {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
        const char = str.charCodeAt(i);
        hash = ((hash << 5) - hash) + char;
        hash = hash & hash;
    }
    return hash.toString();
}

function isAuthenticated() {
    return sessionStorage.getItem('currentUser') !== null;
}

function requireAuth() {
    if (!isAuthenticated()) {
        window.location.href = 'index.html';
        return false;
    }
    return true;
}

async function signUp(username, password) {
    if (!db) {
        await initDatabase();
    }
    
    // Prevent anyone from creating an account with the admin username
    const ADMIN_USERNAME = 'School_Therapist';
    if (username === ADMIN_USERNAME) {
        return { success: false, message: 'This username is reserved and cannot be used.' };
    }
    
    const checkStmt = db.prepare('SELECT id FROM users WHERE username = ?');
    checkStmt.bind([username]);
    const exists = checkStmt.step();
    checkStmt.free();
    
    if (exists) {
        return { success: false, message: 'Username already exists. Please choose another.' };
    }
    
    if (password.length < 6) {
        return { success: false, message: 'Password must be at least 6 characters long.' };
    }
    
    const passwordHash = simpleHash(password);
    const createdAt = new Date().toISOString();
    
    try {
        const stmt = db.prepare('INSERT INTO users (username, password_hash, created_at) VALUES (?, ?, ?)');
        stmt.run([username, passwordHash, createdAt]);
        stmt.free();
        saveDatabase();
        
        return { success: true, message: 'Account created successfully!' };
    } catch (error) {
        console.error('Sign up error:', error);
        return { success: false, message: 'An error occurred. Please try again.' };
    }
}

async function signIn(username, password) {
    if (!db) {
        await initDatabase();
    }
    
    const passwordHash = simpleHash(password);
    
    try {
        const stmt = db.prepare('SELECT id, username FROM users WHERE username = ? AND password_hash = ?');
        stmt.bind([username, passwordHash]);
        const result = stmt.step();
        
        if (result) {
            const row = stmt.getAsObject();
            stmt.free();
            
            sessionStorage.setItem('currentUser', row.username);
            return { success: true };
        } else {
            stmt.free();
            return { success: false, message: 'Invalid username or password.' };
        }
    } catch (error) {
        console.error('Sign in error:', error);
        return { success: false, message: 'An error occurred. Please try again.' };
    }
}

function signOut() {
    sessionStorage.removeItem('currentUser');
    window.location.href = 'index.html';
}

function getCurrentUsername() {
    return sessionStorage.getItem('currentUser');
}

function isAdmin() {
    const username = getCurrentUsername();
    const ADMIN_USERNAME = 'School_Therapist'; // <-- Admin username
    return username === ADMIN_USERNAME;
}

