const fs = require('fs');
const path = require('path');

const configPath = path.join(__dirname, '../data/adminConfig.json');

const SUPERADMINS = [
    "62895800144346@s.whatsapp.net",
    "202121311965417@lid"
];

function readConfig() {
    if (!fs.existsSync(configPath)) {
        const initial = {
            allowedGroups: [],
            blockedUsers: [],
            authorizedAmbil: [],
            reminderSettings: {} 
        };
        fs.writeFileSync(configPath, JSON.stringify(initial, null, 2));
        return initial;
    }
    const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    if (!config.reminderSettings) config.reminderSettings = {};
    if (!config.authorizedAmbil) config.authorizedAmbil = [];
    return config;
}

function saveConfig(config) {
    fs.writeFileSync(configPath, JSON.stringify(config, null, 2));
}

function normalizeId(jid) {
    if (!jid) return "";
    return jid.split('@')[0].split(':')[0];
}

function isSuperAdmin(jid) {
    if (!jid) return false;
    const cleanId = normalizeId(jid);
    return SUPERADMINS.some(adminJid => {
        const adminCleanId = normalizeId(adminJid);
        return cleanId === adminCleanId;
    });
}

function isUserBlocked(jid) {
    const config = readConfig();
    return config.blockedUsers.includes(jid);
}

function isGroupAllowed(jid) {
    if (!jid.endsWith('@g.us')) return true;
    const config = readConfig();
    return config.allowedGroups.includes(jid);
}

function isAuthorizedAmbil(jid) {
    const config = readConfig();
    const cleanId = normalizeId(jid);
    return config.authorizedAmbil.includes(cleanId) || isSuperAdmin(jid);
}

function allowAmbil(jid) {
    const config = readConfig();
    const cleanId = normalizeId(jid);
    if (!config.authorizedAmbil.includes(cleanId)) {
        config.authorizedAmbil.push(cleanId);
        saveConfig(config);
    }
}

function disallowAmbil(jid) {
    const config = readConfig();
    const cleanId = normalizeId(jid);
    config.authorizedAmbil = config.authorizedAmbil.filter(id => id !== cleanId);
    saveConfig(config);
}

function blockUser(jid) {
    const config = readConfig();
    if (!config.blockedUsers.includes(jid)) {
        config.blockedUsers.push(jid);
        saveConfig(config);
    }
}

function unblockUser(jid) {
    const config = readConfig();
    config.blockedUsers = config.blockedUsers.filter(u => u !== jid);
    saveConfig(config);
}

function allowGroup(jid) {
    const config = readConfig();
    if (!config.allowedGroups.includes(jid)) {
        config.allowedGroups.push(jid);
        saveConfig(config);
    }
}

function disallowGroup(jid) {
    const config = readConfig();
    config.allowedGroups = config.allowedGroups.filter(g => g !== jid);
    saveConfig(config);
}

/**
 * userJid: Pemilik data
 * originJid: Tempat data ditambahkan (Grup atau PC)
 * targetJid: Tujuan pengiriman (Grup tersebut atau PC user)
 */
function setReminderTarget(userJid, originJid, targetJid) {
    const config = readConfig();
    const uId = normalizeId(userJid);
    const oId = normalizeId(originJid);
    
    // Paksa struktur menjadi objek jika sebelumnya string atau belum ada
    if (typeof config.reminderSettings[uId] !== 'object') {
        config.reminderSettings[uId] = {};
    }
    
    config.reminderSettings[uId][oId] = targetJid;
    saveConfig(config);
}

function getReminderTarget(userJid, originJid) {
    const config = readConfig();
    const uId = normalizeId(userJid);
    const oId = normalizeId(originJid);
    
    if (config.reminderSettings[uId] && typeof config.reminderSettings[uId] === 'object') {
        if (config.reminderSettings[uId][oId]) {
            return config.reminderSettings[uId][oId];
        }
    }
    
    return userJid; // Default ke Chat Pribadi (PC)
}

module.exports = {
    SUPERADMINS,
    isSuperAdmin,
    isUserBlocked,
    isGroupAllowed,
    isAuthorizedAmbil,
    blockUser,
    unblockUser,
    allowGroup,
    disallowGroup,
    allowAmbil,
    disallowAmbil,
    setReminderTarget,
    getReminderTarget,
    readConfig
};
