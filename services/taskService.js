const fs = require('fs');
const path = require('path');
const { parseDateTime } = require('../utils/dateParser');

const filePath = path.join(__dirname, '../data/tasks.json');

function readTasks() {
    if (!fs.existsSync(filePath)) {
        fs.writeFileSync(filePath, JSON.stringify([], null, 2));
        return [];
    }
    const data = fs.readFileSync(filePath, 'utf8');
    try {
        let tasks = JSON.parse(data);
        return sortTasks(tasks);
    } catch (e) {
        return [];
    }
}

function sortTasks(tasks) {
    return tasks.sort((a, b) => {
        const dateA = parseDateTime(a.deadline) || new Date(0);
        const dateB = parseDateTime(b.deadline) || new Date(0);
        return dateA - dateB;
    });
}

function saveTasks(tasks) {
    fs.writeFileSync(filePath, JSON.stringify(sortTasks(tasks), null, 2));
}

function addTask(jid, subject, description, deadlineStr, originJid = null) {
    const tasks = readTasks();
    const newTask = {
        id: Date.now().toString(),
        jid,
        subject,
        description,
        deadline: deadlineStr,
        originJid: originJid || jid,
        notifiedStages: []
    };
    tasks.push(newTask);
    saveTasks(tasks);
    return newTask;
}

function deleteTaskByIndex(jid, index) {
    let tasks = readTasks();
    const userTasks = tasks.filter(t => t.jid === jid);
    
    if (index < 0 || index >= userTasks.length) return false;
    
    const targetId = userTasks[index].id;
    const initialLength = tasks.length;
    tasks = tasks.filter(t => t.id !== targetId);
    
    saveTasks(tasks);
    return tasks.length < initialLength;
}

function deleteTasksByIndices(jid, indices) {
    let tasks = readTasks();
    const userTasks = tasks.filter(t => t.jid === jid);
    
    // Ambil ID dari index yang valid
    const targetIds = indices
        .map(idx => userTasks[idx]?.id)
        .filter(id => id !== undefined);
        
    if (targetIds.length === 0) return 0;
    
    const initialLength = tasks.length;
    tasks = tasks.filter(t => !targetIds.includes(t.id));
    
    saveTasks(tasks);
    return initialLength - tasks.length; // Mengembalikan jumlah yang terhapus
}

function deleteAllTasks(jid) {
    let tasks = readTasks();
    const initialLength = tasks.length;
    tasks = tasks.filter(t => t.jid !== jid);
    saveTasks(tasks);
    return initialLength - tasks.length;
}

function editTaskByIndex(jid, index, subject, description, deadlineStr) {
    const tasks = readTasks();
    const userTasks = tasks.filter(t => t.jid === jid);

    if (index < 0 || index >= userTasks.length) return false;

    const targetId = userTasks[index].id;
    const taskIndex = tasks.findIndex(t => t.id === targetId);

    if (taskIndex !== -1) {
        tasks[taskIndex].subject = subject;
        tasks[taskIndex].description = description;
        tasks[taskIndex].deadline = deadlineStr;
        saveTasks(tasks);
        return true;
    }
    return false;
}

function getTaskByIndex(jid, index) {
    const userTasks = readTasks().filter(t => t.jid === jid);
    return userTasks[index] || null;
}

function updateTaskByIndex(jid, index, updates) {
    const tasks = readTasks();
    const userTasks = tasks.filter(t => t.jid === jid);

    if (index < 0 || index >= userTasks.length) return false;

    const targetId = userTasks[index].id;
    const taskIndex = tasks.findIndex(t => t.id === targetId);

    if (taskIndex !== -1) {
        tasks[taskIndex] = { ...tasks[taskIndex], ...updates };
        saveTasks(tasks);
        return true;
    }
    return false;
}

function getTasksByJid(jid) {
    return readTasks().filter(t => t.jid === jid);
}

function getAllTasks() {
    return readTasks();
}

function updateTaskNotification(id, stage) {
    const tasks = readTasks();
    const index = tasks.findIndex(t => t.id === id);
    if (index !== -1) {
        if (!tasks[index].notifiedStages) tasks[index].notifiedStages = [];
        if (!tasks[index].notifiedStages.includes(stage)) {
            tasks[index].notifiedStages.push(stage);
            saveTasks(tasks);
        }
    }
}

module.exports = {
    addTask,
    deleteTaskByIndex,
    deleteTasksByIndices,
    deleteAllTasks,
    editTaskByIndex,
    getTaskByIndex,
    updateTaskByIndex,
    getTasksByJid,
    getAllTasks,
    updateTaskNotification
};
