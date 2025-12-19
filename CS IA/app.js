let moodChart = null;
(function() {
    const currentPage = window.location.pathname.split('/').pop() || 'index.html';
        
    if (isAuthenticated() && (currentPage === 'index.html' || currentPage === '' || currentPage === 'signup.html')) {
        window.location.replace('mood-logger.html');
        return;
    }
    
    if (!isAuthenticated() && (currentPage === 'mood-logger.html' || currentPage === 'summary.html')) {
        window.location.replace('index.html');
        return;
    }
})();

document.addEventListener('DOMContentLoaded', async () => {

    const currentPage = window.location.pathname.split('/').pop() || 'index.html';
    
    await initDatabase();
    
    if (currentPage === 'index.html' || currentPage === '') {
        if (isAuthenticated()) {
            window.location.replace('mood-logger.html');
            return;
        }
        initLoginPage();
    } else if (currentPage === 'signup.html') {
        if (isAuthenticated()) {
            window.location.replace('mood-logger.html');
            return;
        }
        initSignupPage();
    } else if (currentPage === 'mood-logger.html') {
        if (!isAuthenticated()) {
            window.location.replace('index.html');
            return;
        }
        initMoodLoggerPage();
    } else if (currentPage === 'summary.html') {
        if (!isAuthenticated()) {
            window.location.replace('index.html');
            return;
        }
        initSummaryPage();
    }
});

function initLoginPage() {
    const loginForm = document.getElementById('loginForm');
    const errorMessage = document.getElementById('errorMessage');
    
    if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            errorMessage.classList.remove('show');
            
            const username = document.getElementById('username').value.trim();
            const password = document.getElementById('password').value;
            
            if (!username || !password) {
                showError('Please enter both username and password.');
                return;
            }
            
            const result = await signIn(username, password);
            
            if (result.success) {
                window.location.href = 'mood-logger.html';
            } else {
                showError(result.message || 'Login failed. Please try again.');
            }
        });
    }
}

function initSignupPage() {
    const signupForm = document.getElementById('signupForm');
    const errorMessage = document.getElementById('errorMessage');
    const successMessage = document.getElementById('successMessage');
    
    if (signupForm) {
        signupForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            errorMessage.classList.remove('show');
            successMessage.classList.remove('show');
            
            const username = document.getElementById('newUsername').value.trim();
            const password = document.getElementById('newPassword').value;
            const confirmPassword = document.getElementById('confirmPassword').value;
            
            if (!username || !password || !confirmPassword) {
                showError('Please fill in all fields.');
                return;
            }
            
            if (password !== confirmPassword) {
                showError('Passwords do not match.');
                return;
            }
            
            const result = await signUp(username, password);
            
            if (result.success) {
                successMessage.textContent = result.message;
                successMessage.classList.add('show');
                setTimeout(() => {
                    window.location.href = 'index.html';
                }, 2000);
            } else {
                showError(result.message || 'Sign up failed. Please try again.');
            }
        });
    }
}

function initMoodLoggerPage() {
    const logoutBtn = document.getElementById('logoutBtn');
    const moodButtons = document.querySelectorAll('.mood-btn');
    const messageContainer = document.getElementById('messageContainer');
    
    if (logoutBtn) {
        logoutBtn.addEventListener('click', () => {
            signOut();
        });
    }
    
    moodButtons.forEach(button => {
        button.addEventListener('click', async () => {
            moodButtons.forEach(btn => btn.classList.remove('selected'));
            button.classList.add('selected');
            
            const moodValue = parseInt(button.dataset.mood);
            const emoji = button.dataset.emoji;
            
            await saveMoodEntry(moodValue);
            
            showMotivationalMessage(moodValue, emoji);
        });
    });
    
    checkTodayMoodEntry();
}

async function saveMoodEntry(moodValue) {
    if (!db) {
        await initDatabase();
    }
    
    const userId = getCurrentUserId();
    if (!userId) {
        console.error('User not found');
        return;
    }
    
    const today = new Date().toISOString().split('T')[0];
    const createdAt = new Date().toISOString();
    
    const checkStmt = db.prepare('SELECT id FROM mood_entries WHERE user_id = ? AND date = ?');
    checkStmt.bind([userId, today]);
    const exists = checkStmt.step();
    checkStmt.free();
    
    if (exists) {
        const updateStmt = db.prepare('UPDATE mood_entries SET mood_value = ?, created_at = ? WHERE user_id = ? AND date = ?');
        updateStmt.run([moodValue, createdAt, userId, today]);
        updateStmt.free();
    } else {
        const insertStmt = db.prepare('INSERT INTO mood_entries (user_id, mood_value, date, created_at) VALUES (?, ?, ?, ?)');
        insertStmt.run([userId, moodValue, today, createdAt]);
        insertStmt.free();
    }
    
    saveDatabase();
}

async function checkTodayMoodEntry() {
    if (!db) {
        await initDatabase();
    }
    
    const userId = getCurrentUserId();
    if (!userId) return;
    
    const today = new Date().toISOString().split('T')[0];
    const stmt = db.prepare('SELECT mood_value FROM mood_entries WHERE user_id = ? AND date = ?');
    stmt.bind([userId, today]);
    
    if (stmt.step()) {
        const row = stmt.getAsObject();
        const moodValue = row.mood_value;
        
        const moodButtons = document.querySelectorAll('.mood-btn');
        moodButtons.forEach(btn => {
            if (parseInt(btn.dataset.mood) === moodValue) {
                btn.classList.add('selected');
            }
        });
        
        const emoji = moodButtons[moodValue - 1]?.dataset.emoji || '😐';
        showMotivationalMessage(moodValue, emoji);
    }
    
    stmt.free();
}

function showMotivationalMessage(moodValue, emoji) {
    const messageContainer = document.getElementById('messageContainer');
    if (!messageContainer) return;
    
    const messages = {
        1: {
            text: "It's okay to feel sad. Remember that difficult days are temporary, and you're stronger than you think. Consider talking to someone you trust or doing something that brings you comfort. You're not alone in this.",
            class: "negative"
        },
        2: {
            text: "I see you're having a tough day. Be gentle with yourself. Sometimes taking a break, going for a walk, or doing something you enjoy can help. Remember, it's okay to ask for support when you need it.",
            class: "negative"
        },
        3: {
            text: "Neutral days are part of life too. Use this moment to reflect on what might help you feel better. Small acts of self-care, like listening to music or spending time in nature, can make a difference.",
            class: "neutral"
        },
        4: {
            text: "It's wonderful that you're feeling happy! Keep nurturing the things that bring you joy. Remember to celebrate these positive moments and share your good energy with others when you can.",
            class: "positive"
        },
        5: {
            text: "You're radiating positive energy! This is fantastic. Hold onto this feeling and remember what helped you get here. Your happiness is valuable, and you deserve to feel this way!",
            class: "positive"
        }
    };
    
    const message = messages[moodValue];
    messageContainer.innerHTML = `
        <div class="motivational-message ${message.class}">
            <span style="font-size: 2rem; display: block; margin-bottom: 10px;">${emoji}</span>
            <p>${message.text}</p>
        </div>
    `;
}

async function initSummaryPage() {
    const logoutBtn = document.getElementById('logoutBtn');
    
    if (logoutBtn) {
        logoutBtn.addEventListener('click', () => {
            signOut();
        });
    }
    
    await loadSummaryData();
}

async function loadSummaryData() {
    if (!db) {
        await initDatabase();
    }
    
    const userId = getCurrentUserId();
    if (!userId) return;
    
    // Check if current user is admin
    if (isAdmin()) {
        await loadAllUsersData();
        return;
    }
    
    // Regular user - load only their data
    const stmt = db.prepare('SELECT mood_value, date FROM mood_entries WHERE user_id = ? ORDER BY date DESC');
    stmt.bind([userId]);
    
    const entries = [];
    while (stmt.step()) {
        const row = stmt.getAsObject();
        entries.push({
            mood: row.mood_value,
            date: row.date
        });
    }
    stmt.free();
    
    updateStatistics(entries);
    
    displayMoodHistory(entries);
    
    createMoodChart(entries);
    
    checkMoodTrend(entries);
}

async function loadAllUsersData() {
    // Get all users
    const usersStmt = db.prepare('SELECT id, username FROM users ORDER BY username');
    const users = [];
    while (usersStmt.step()) {
        const row = usersStmt.getAsObject();
        users.push({ id: row.id, username: row.username });
    }
    usersStmt.free();
    
    // Get all mood entries grouped by user
    const allEntriesStmt = db.prepare('SELECT user_id, mood_value, date FROM mood_entries ORDER BY date DESC');
    const allEntries = [];
    while (allEntriesStmt.step()) {
        const row = allEntriesStmt.getAsObject();
        allEntries.push({
            userId: row.user_id,
            mood: row.mood_value,
            date: row.date
        });
    }
    allEntriesStmt.free();
    
    // Group entries by user
    const userDataMap = {};
    users.forEach(user => {
        userDataMap[user.id] = {
            username: user.username,
            entries: []
        };
    });
    
    allEntries.forEach(entry => {
        if (userDataMap[entry.userId]) {
            userDataMap[entry.userId].entries.push({
                mood: entry.mood,
                date: entry.date
            });
        }
    });
    
    // Update UI for admin view
    updateAdminUI(users);
    
    // Hide therapist alert for admin view
    const alertContainer = document.getElementById('therapistAlert');
    if (alertContainer) {
        alertContainer.style.display = 'none';
    }
    
    // Create chart with all users' data
    createAdminMoodChart(userDataMap);
    
    // Display all users' history
    displayAllUsersHistory(userDataMap);
    
    // Update statistics for all users combined
    const allEntriesFlat = allEntries.map(e => ({ mood: e.mood, date: e.date }));
    updateStatistics(allEntriesFlat);
}

function updateStatistics(entries) {
    const totalEntries = document.getElementById('totalEntries');
    const averageMood = document.getElementById('averageMood');
    const currentStreak = document.getElementById('currentStreak');
    
    if (totalEntries) {
        totalEntries.textContent = entries.length;
    }
    
    if (averageMood && entries.length > 0) {
        const sum = entries.reduce((acc, entry) => acc + entry.mood, 0);
        const avg = (sum / entries.length).toFixed(1);
        averageMood.textContent = avg;
    }
    
    if (currentStreak) {
        let streak = 0;
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        
        for (let i = 0; i < entries.length; i++) {
            const entryDate = new Date(entries[i].date);
            entryDate.setHours(0, 0, 0, 0);
            
            const daysDiff = Math.floor((today - entryDate) / (1000 * 60 * 60 * 24));
            
            if (daysDiff === i) {
                streak++;
            } else {
                break;
            }
        }
        
        currentStreak.textContent = `${streak} ${streak === 1 ? 'day' : 'days'}`;
    }
}

function displayMoodHistory(entries) {
    const historyContainer = document.getElementById('moodHistory');
    if (!historyContainer) return;
    
    if (entries.length === 0) {
        historyContainer.innerHTML = '<p style="text-align: center; color: var(--text-secondary); padding: 20px;">No mood entries yet. Start logging your mood to see your history here!</p>';
        return;
    }
    
    const moodEmojis = { 1: '😢', 2: '😟', 3: '😐', 4: '🙂', 5: '😄' };
    const moodLabels = { 1: 'Very Sad', 2: 'Sad', 3: 'Neutral', 4: 'Happy', 5: 'Very Happy' };
    
    historyContainer.innerHTML = entries.map(entry => {
        const date = new Date(entry.date);
        const formattedDate = date.toLocaleDateString('en-US', { 
            weekday: 'long', 
            year: 'numeric', 
            month: 'long', 
            day: 'numeric' 
        });
        
        return `
            <div class="history-item">
                <div class="history-item-left">
                    <span class="history-emoji">${moodEmojis[entry.mood]}</span>
                    <div>
                        <div style="font-weight: 500; color: var(--text-primary);">${moodLabels[entry.mood]}</div>
                        <div class="history-date">${formattedDate}</div>
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

function createMoodChart(entries) {
    const ctx = document.getElementById('moodChart');
    if (!ctx) return;
    
    if (moodChart) {
        moodChart.destroy();
    }
    
    if (entries.length === 0) {
        ctx.parentElement.innerHTML = '<p style="text-align: center; color: var(--text-secondary); padding: 40px;">No data to display. Start logging your mood to see trends!</p>';
        return;
    }
    
    const sortedEntries = [...entries].sort((a, b) => new Date(a.date) - new Date(b.date));
    
    const dates = sortedEntries.map(entry => {
        const date = new Date(entry.date);
        return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    });
    
    const moods = sortedEntries.map(entry => entry.mood);
    
    moodChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: dates,
            datasets: [{
                label: 'Mood Level',
                data: moods,
                borderColor: '#6B8E9F',
                backgroundColor: 'rgba(107, 142, 159, 0.1)',
                borderWidth: 3,
                fill: true,
                tension: 0.4,
                pointRadius: 5,
                pointHoverRadius: 7,
                pointBackgroundColor: '#6B8E9F',
                pointBorderColor: '#FFFFFF',
                pointBorderWidth: 2
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: true,
                    position: 'top',
                    labels: {
                        font: {
                            size: 14,
                            family: "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif"
                        },
                        color: '#2C3E50'
                    }
                },
                tooltip: {
                    backgroundColor: 'rgba(0, 0, 0, 0.8)',
                    padding: 12,
                    titleFont: {
                        size: 14
                    },
                    bodyFont: {
                        size: 13
                    },
                    callbacks: {
                        label: function(context) {
                            const moodLabels = { 1: 'Very Sad', 2: 'Sad', 3: 'Neutral', 4: 'Happy', 5: 'Very Happy' };
                            return `Mood: ${moodLabels[context.parsed.y]}`;
                        }
                    }
                }
            },
            scales: {
                y: {
                    beginAtZero: false,
                    min: 0.5,
                    max: 5.5,
                    ticks: {
                        stepSize: 1,
                        callback: function(value) {
                            const moodLabels = { 1: '😢', 2: '😟', 3: '😐', 4: '🙂', 5: '😄' };
                            return moodLabels[value] || '';
                        },
                        font: {
                            size: 16
                        }
                    },
                    grid: {
                        color: 'rgba(0, 0, 0, 0.05)'
                    }
                },
                x: {
                    grid: {
                        display: false
                    },
                    ticks: {
                        font: {
                            size: 12
                        },
                        color: '#5A6C7D'
                    }
                }
            }
        }
    });
}

function createAdminMoodChart(userDataMap) {
    const ctx = document.getElementById('moodChart');
    if (!ctx) return;
    
    if (moodChart) {
        moodChart.destroy();
    }
    
    // Get all unique dates across all users
    const allDates = new Set();
    Object.values(userDataMap).forEach(userData => {
        userData.entries.forEach(entry => {
            allDates.add(entry.date);
        });
    });
    
    if (allDates.size === 0) {
        ctx.parentElement.innerHTML = '<p style="text-align: center; color: var(--text-secondary); padding: 40px;">No data to display. Users need to start logging their mood to see trends!</p>';
        return;
    }
    
    // Sort dates
    const sortedDates = Array.from(allDates).sort((a, b) => new Date(a) - new Date(b));
    
    // Format dates for labels
    const dateLabels = sortedDates.map(date => {
        const d = new Date(date);
        return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    });
    
    // Generate colors for each user
    const colors = [
        { border: '#6B8E9F', bg: 'rgba(107, 142, 159, 0.1)' },
        { border: '#E74C3C', bg: 'rgba(231, 76, 60, 0.1)' },
        { border: '#3498DB', bg: 'rgba(52, 152, 219, 0.1)' },
        { border: '#2ECC71', bg: 'rgba(46, 204, 113, 0.1)' },
        { border: '#9B59B6', bg: 'rgba(155, 89, 182, 0.1)' },
        { border: '#F39C12', bg: 'rgba(243, 156, 18, 0.1)' },
        { border: '#1ABC9C', bg: 'rgba(26, 188, 156, 0.1)' },
        { border: '#E67E22', bg: 'rgba(230, 126, 34, 0.1)' }
    ];
    
    // Create datasets for each user
    const datasets = [];
    let colorIndex = 0;
    
    Object.values(userDataMap).forEach(userData => {
        if (userData.entries.length === 0) return;
        
        // Create a map of date -> mood for this user
        const userMoodMap = {};
        userData.entries.forEach(entry => {
            userMoodMap[entry.date] = entry.mood;
        });
        
        // Create data array matching sortedDates
        const moodData = sortedDates.map(date => userMoodMap[date] || null);
        
        const color = colors[colorIndex % colors.length];
        datasets.push({
            label: userData.username,
            data: moodData,
            borderColor: color.border,
            backgroundColor: color.bg,
            borderWidth: 2,
            fill: false,
            tension: 0.4,
            pointRadius: 4,
            pointHoverRadius: 6,
            pointBackgroundColor: color.border,
            pointBorderColor: '#FFFFFF',
            pointBorderWidth: 2
        });
        colorIndex++;
    });
    
    moodChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: dateLabels,
            datasets: datasets
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: true,
                    position: 'top',
                    labels: {
                        font: {
                            size: 12,
                            family: "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif"
                        },
                        color: '#2C3E50'
                    }
                },
                tooltip: {
                    backgroundColor: 'rgba(0, 0, 0, 0.8)',
                    padding: 12,
                    titleFont: {
                        size: 14
                    },
                    bodyFont: {
                        size: 13
                    },
                    callbacks: {
                        label: function(context) {
                            const moodLabels = { 1: 'Very Sad', 2: 'Sad', 3: 'Neutral', 4: 'Happy', 5: 'Very Happy' };
                            return `${context.dataset.label}: ${moodLabels[context.parsed.y] || 'N/A'}`;
                        }
                    }
                }
            },
            scales: {
                y: {
                    beginAtZero: false,
                    min: 0.5,
                    max: 5.5,
                    ticks: {
                        stepSize: 1,
                        callback: function(value) {
                            const moodLabels = { 1: '😢', 2: '😟', 3: '😐', 4: '🙂', 5: '😄' };
                            return moodLabels[value] || '';
                        },
                        font: {
                            size: 16
                        }
                    },
                    grid: {
                        color: 'rgba(0, 0, 0, 0.05)'
                    }
                },
                x: {
                    grid: {
                        display: false
                    },
                    ticks: {
                        font: {
                            size: 12
                        },
                        color: '#5A6C7D'
                    }
                }
            }
        }
    });
}

function updateAdminUI(users) {
    const title = document.querySelector('.summary-card h1');
    const subtitle = document.querySelector('.summary-card .subtitle');
    
    if (title) {
        title.textContent = 'All Users Mood Summary';
    }
    if (subtitle) {
        subtitle.textContent = 'View mood trends across all users';
    }
}

function displayAllUsersHistory(userDataMap) {
    const historyContainer = document.getElementById('moodHistory');
    if (!historyContainer) return;
    
    // Get all entries from all users, sorted by date
    const allEntries = [];
    Object.values(userDataMap).forEach(userData => {
        userData.entries.forEach(entry => {
            allEntries.push({
                username: userData.username,
                mood: entry.mood,
                date: entry.date
            });
        });
    });
    
    if (allEntries.length === 0) {
        historyContainer.innerHTML = '<p style="text-align: center; color: var(--text-secondary); padding: 20px;">No mood entries yet. Users need to start logging their mood to see history here!</p>';
        return;
    }
    
    // Sort by date descending
    allEntries.sort((a, b) => new Date(b.date) - new Date(a.date));
    
    const moodEmojis = { 1: '😢', 2: '😟', 3: '😐', 4: '🙂', 5: '😄' };
    const moodLabels = { 1: 'Very Sad', 2: 'Sad', 3: 'Neutral', 4: 'Happy', 5: 'Very Happy' };
    
    historyContainer.innerHTML = allEntries.map(entry => {
        const date = new Date(entry.date);
        const formattedDate = date.toLocaleDateString('en-US', { 
            weekday: 'long', 
            year: 'numeric', 
            month: 'long', 
            day: 'numeric' 
        });
        
        return `
            <div class="history-item">
                <div class="history-item-left">
                    <span class="history-emoji">${moodEmojis[entry.mood]}</span>
                    <div>
                        <div style="font-weight: 500; color: var(--text-primary);">${entry.username} - ${moodLabels[entry.mood]}</div>
                        <div class="history-date">${formattedDate}</div>
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

function checkMoodTrend(entries) {
    const alertContainer = document.getElementById('therapistAlert');
    if (!alertContainer) return;
    
    if (entries.length < 5) {
        alertContainer.style.display = 'none';
        return;
    }
    
    const recentEntries = entries.slice(0, Math.min(7, entries.length));
    
    const sortedEntries = [...recentEntries].sort((a, b) => new Date(a.date) - new Date(b.date));
    
    let decliningCount = 0;
    let totalDecline = 0;
    
    for (let i = 1; i < sortedEntries.length; i++) {
        const prevMood = sortedEntries[i - 1].mood;
        const currMood = sortedEntries[i].mood;
        
        if (currMood < prevMood) {
            decliningCount++;
            totalDecline += (prevMood - currMood);
        }
    }
    
    const threshold = Math.ceil(sortedEntries.length * 0.5);
    
    if (decliningCount >= threshold && totalDecline >= 2) {
        alertContainer.style.display = 'block';
    } else {
        alertContainer.style.display = 'none';
    }
}

function showError(message) {
    const errorMessage = document.getElementById('errorMessage');
    if (errorMessage) {
        errorMessage.textContent = message;
        errorMessage.classList.add('show');
    }
}

