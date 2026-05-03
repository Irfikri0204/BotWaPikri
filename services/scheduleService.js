const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '../data/schedules.json');

const dayOrder = {
    'senin': 1,
    'selasa': 2,
    'rabu': 3,
    'kamis': 4,
    'jumat': 5,
    'sabtu': 6,
    'minggu': 7
};

function readSchedules() {
    if (!fs.existsSync(filePath)) {
        fs.writeFileSync(filePath, JSON.stringify([], null, 2));
        return [];
    }
    const data = fs.readFileSync(filePath, 'utf8');
    try {
        let schedules = JSON.parse(data);
        return sortSchedules(schedules);
    } catch (e) {
        return [];
    }
}

function sortSchedules(schedules) {
    return schedules.sort((a, b) => {
        const orderA = dayOrder[a.day.toLowerCase()] || 99;
        const orderB = dayOrder[b.day.toLowerCase()] || 99;
        if (orderA !== orderB) return orderA - orderB;
        return a.time.localeCompare(b.time);
    });
}

function saveSchedules(schedules) {
    fs.writeFileSync(filePath, JSON.stringify(sortSchedules(schedules), null, 2));
}

function addSchedule(jid, day, time, subject, lecturer, location, originJid = null) {
    const schedules = readSchedules();
    const newSched = {
        id: Date.now().toString(),
        jid,
        day: day.toLowerCase(),
        time,
        subject,
        lecturer,
        location,
        originJid: originJid || jid,
        lastNotified: { date: "", stages: [] }
    };
    schedules.push(newSched);
    saveSchedules(schedules);
    return newSched;
}

function deleteScheduleByIndex(jid, index) {
    let schedules = readSchedules();
    const userSchedules = schedules.filter(s => s.jid === jid);
    
    if (index < 0 || index >= userSchedules.length) return false;
    
    const targetId = userSchedules[index].id;
    const initialLength = schedules.length;
    schedules = schedules.filter(s => s.id !== targetId);
    
    saveSchedules(schedules);
    return schedules.length < initialLength;
}

function deleteSchedulesByIndices(jid, indices) {
    let schedules = readSchedules();
    const userSchedules = schedules.filter(s => s.jid === jid);
    
    const targetIds = indices
        .map(idx => userSchedules[idx]?.id)
        .filter(id => id !== undefined);
        
    if (targetIds.length === 0) return 0;
    
    const initialLength = schedules.length;
    schedules = schedules.filter(s => !targetIds.includes(s.id));
    
    saveSchedules(schedules);
    return initialLength - schedules.length;
}

function deleteAllSchedules(jid) {
    let schedules = readSchedules();
    const initialLength = schedules.length;
    schedules = schedules.filter(s => s.jid !== jid);
    saveSchedules(schedules);
    return initialLength - schedules.length;
}

function editScheduleByIndex(jid, index, day, time, subject, lecturer, location) {
    const schedules = readSchedules();
    const userSchedules = schedules.filter(s => s.jid === jid);

    if (index < 0 || index >= userSchedules.length) return false;

    const targetId = userSchedules[index].id;
    const schedIndex = schedules.findIndex(s => s.id === targetId);

    if (schedIndex !== -1) {
        schedules[schedIndex].day = day.toLowerCase();
        schedules[schedIndex].time = time;
        schedules[schedIndex].subject = subject;
        schedules[schedIndex].lecturer = lecturer;
        schedules[schedIndex].location = location;
        saveSchedules(schedules);
        return true;
    }
    return false;
}

function getScheduleByIndex(jid, index) {
    const userSchedules = readSchedules().filter(s => s.jid === jid);
    return userSchedules[index] || null;
}

function updateScheduleByIndex(jid, index, updates) {
    const schedules = readSchedules();
    const userSchedules = schedules.filter(s => s.jid === jid);

    if (index < 0 || index >= userSchedules.length) return false;

    const targetId = userSchedules[index].id;
    const schedIndex = schedules.findIndex(s => s.id === targetId);

    if (schedIndex !== -1) {
        schedules[schedIndex] = { ...schedules[schedIndex], ...updates };
        if (updates.day) schedules[schedIndex].day = updates.day.toLowerCase();
        saveSchedules(schedules);
        return true;
    }
    return false;
}

function getSchedulesByJid(jid) {
    return readSchedules().filter(s => s.jid === jid);
}

function getAllSchedules() {
    return readSchedules();
}

function updateLastNotified(id, dateStr, stage) {
    const schedules = readSchedules();
    const index = schedules.findIndex(s => s.id === id);
    if (index !== -1) {
        let ln = schedules[index].lastNotified;
        if (!ln || typeof ln !== 'object' || ln.date !== dateStr) {
            schedules[index].lastNotified = { date: dateStr, stages: [stage] };
        } else {
            if (!ln.stages.includes(stage)) {
                ln.stages.push(stage);
            }
        }
        saveSchedules(schedules);
    }
}

function getCurrentDayIndo() {
    const days = ['minggu', 'senin', 'selasa', 'rabu', 'kamis', 'jumat', 'sabtu'];
    const now = new Date();
    return days[now.getDay()];
}

module.exports = {
    addSchedule,
    deleteScheduleByIndex,
    deleteSchedulesByIndices,
    deleteAllSchedules,
    editScheduleByIndex,
    getScheduleByIndex,
    updateScheduleByIndex,
    getSchedulesByJid,
    getAllSchedules,
    updateLastNotified,
    getCurrentDayIndo
};
