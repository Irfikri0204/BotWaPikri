const {
    default: makeWASocket,
    useMultiFileAuthState,
    fetchLatestBaileysVersion,
    jidNormalizedUser
} = require("@whiskeysockets/baileys")
const pino = require("pino")
const readline = require("readline")
const fs = require("fs")
const path = require("path")
const { default: chalk } = require("chalk")

const commands = {}
const commandsPath = path.join(__dirname, "../commands")
const commandFiles = fs.readdirSync(commandsPath)

for (const file of commandFiles) {
    const command = require(path.join(commandsPath, file))
    commands[command.name] = command
}

function question(q){
    const rl = readline.createInterface({
        input: process.stdin,
        output: process.stdout
    })
    return new Promise(res => rl.question(q, ans=>{
        rl.close()
        res(ans)
    }))
}

const { getAllSchedules, updateLastNotified, getCurrentDayIndo, getScheduleByIndex, updateScheduleByIndex } = require('../services/scheduleService')
const { getAllTasks, updateTaskNotification, getTaskByIndex, updateTaskByIndex } = require('../services/taskService')
const { 
    isUserBlocked, 
    isGroupAllowed, 
    isSuperAdmin, 
    setReminderTarget, 
    getReminderTarget 
} = require('../services/adminService')
const { parseDateTime } = require('../utils/dateParser')

const userSessions = {};
const bulbulJid = "6287864999125@s.whatsapp.net";

function normalizeId(jid) {
    if (!jid) return "";
    return jid.split('@')[0].split(':')[0];
}

async function handleSession(sock, msgObj, text, from, sender, normalizedSender) {
    const session = userSessions[from];
    const isBulbul = normalizeId(normalizedSender) === normalizeId(bulbulJid);

    if (text.toLowerCase() === 'batal' || text.toLowerCase() === 'cancel') {
        delete userSessions[from];
        const msg = isBulbul ? "❌ Sayangku bulbul, sesinya sudah dibatalkan ya." : "❌ Sesi dibatalkan.";
        return await sock.sendMessage(from, { text: msg });
    }

    if (session.type === 'tugas_add') {
        if (session.step === 1) {
            session.subject = text;
            session.step = 2;
            const msg = isBulbul ? "📝 Oke bulbul sayang, sekarang masukkan nama Tugasnya ya:" : "📝 Masukkan nama Tugas:";
            return await sock.sendMessage(from, { text: msg });
        } else if (session.step === 2) {
            session.taskName = text;
            session.step = 3;
            const msg = isBulbul ? "📋 Masukkan deskripsi Tugasnya ya cintaku (atau ketik '-' jika tidak ada):" : "📋 Masukkan deskripsi Tugas (atau ketik '-' jika tidak ada):";
            return await sock.sendMessage(from, { text: msg });
        } else if (session.step === 3) {
            session.description = text === '-' ? "" : text;
            session.step = 4;
            const msg = isBulbul ? "📅 Masukkan Deadline Tanggalnya ya sayang (Format: DD-MM-YYYY, Contoh: 10-05-2026):" : "📅 Masukkan Deadline Tanggal (Format: DD-MM-YYYY, Contoh: 10-05-2026):";
            return await sock.sendMessage(from, { text: msg });
        } else if (session.step === 4) {
            if (!/^\d{2}-\d{2}-\d{4}$/.test(text)) {
                const msg = isBulbul ? "❌ Format tanggalnya salah bulbulku sayang. Gunakan DD-MM-YYYY ya:" : "❌ Format tanggal salah. Gunakan DD-MM-YYYY (Contoh: 10-05-2026):";
                return await sock.sendMessage(from, { text: msg });
            }
            session.date = text;
            session.step = 5;
            const msg = isBulbul ? "⏰ Terakhir, masukkan Deadline Jam-nya ya manis (Format: HH:mm, Contoh: 23:59):" : "⏰ Masukkan Deadline Jam (Format: HH:mm, Contoh: 23:59):";
            return await sock.sendMessage(from, { text: msg });
        } else if (session.step === 5) {
            if (!/^\d{2}:\d{2}$/.test(text)) {
                const msg = isBulbul ? "❌ Format jamnya salah sayangku. Gunakan HH:mm ya:" : "❌ Format jam salah. Gunakan HH:mm (Contoh: 23:59):";
                return await sock.sendMessage(from, { text: msg });
            }
            const deadline = `${session.date} ${text}`;
            const fullDescription = `${session.taskName}${session.description ? '\n' + session.description : ''}`;
            
            const { addTask } = require('../services/taskService');
            addTask(normalizedSender, session.subject, fullDescription, deadline, from);
            
            delete userSessions[from];
            const successMsg = isBulbul 
                ? `✅ *Tugas Berhasil Ditambahkan!*\n\n📖 *Matkul:* ${session.subject}\n📝 *Tugas:* ${fullDescription}\n⏰ *Deadline:* ${deadline}\n\n_Semangat nugasnya ya sayangku bulbul! ❤️_`
                : `✅ *Tugas Berhasil Ditambahkan!*\n\n📖 *Matkul:* ${session.subject}\n📝 *Tugas:* ${fullDescription}\n⏰ *Deadline:* ${deadline}\n\n_Catatan: Data ini tersimpan secara pribadi untuk Anda._`;
            
            return await sock.sendMessage(from, { text: successMsg });
        }
    } else if (session.type === 'tugas_edit') {
        if (session.step === 1) {
            const choices = text.split(',').map(s => parseInt(s.trim())).filter(n => n >= 1 && n <= 5);
            if (choices.length === 0) {
                const msg = isBulbul ? "❌ Pilihannya tidak valid sayangku. Ketik nomor (1-5) ya, contoh: 1,3" : "❌ Pilihan tidak valid. Ketik nomor (1-5), contoh: 1,3";
                return await sock.sendMessage(from, { text: msg });
            }
            
            session.fieldsToEdit = choices;
            session.currentFieldIndex = 0;
            session.step = 2;
            session.updates = {};

            const fieldMap = { 1: "Matkul", 2: "Nama Tugas", 3: "Deskripsi", 4: "Tanggal (DD-MM-YYYY)", 5: "Jam (HH:mm)" };
            const nextField = session.fieldsToEdit[0];
            const msg = isBulbul ? `✏️ Oke sayang, masukkan nilai baru untuk *${fieldMap[nextField]}* ya:` : `✏️ Masukkan nilai baru untuk *${fieldMap[nextField]}*:`;
            return await sock.sendMessage(from, { text: msg });

        } else if (session.step === 2) {
            const currentField = session.fieldsToEdit[session.currentFieldIndex];
            const fieldMap = { 1: "subject", 2: "taskName", 3: "description", 4: "date", 5: "time" };
            
            if (currentField === 4 && !/^\d{2}-\d{2}-\d{4}$/.test(text)) {
                const msg = isBulbul ? "❌ Format tanggalnya salah sayang. Gunakan DD-MM-YYYY ya. Masukkan ulang:" : "❌ Format tanggal salah (DD-MM-YYYY). Silakan input ulang:";
                return await sock.sendMessage(from, { text: msg });
            }
            if (currentField === 5 && !/^\d{2}:\d{2}$/.test(text)) {
                const msg = isBulbul ? "❌ Format jamnya salah manis. Gunakan HH:mm ya. Masukkan ulang:" : "❌ Format jam salah (HH:mm). Silakan input ulang:";
                return await sock.sendMessage(from, { text: msg });
            }

            session.updates[fieldMap[currentField]] = text;
            session.currentFieldIndex++;

            if (session.currentFieldIndex < session.fieldsToEdit.length) {
                const nextFieldId = session.fieldsToEdit[session.currentFieldIndex];
                const labelMap = { 1: "Matkul", 2: "Nama Tugas", 3: "Deskripsi", 4: "Tanggal (DD-MM-YYYY)", 5: "Jam (HH:mm)" };
                const msg = isBulbul ? `✏️ Masukkan nilai baru untuk *${labelMap[nextFieldId]}* ya sayang:` : `✏️ Masukkan nilai baru untuk *${labelMap[nextFieldId]}*:`;
                return await sock.sendMessage(from, { text: msg });
            } else {
                const task = getTaskByIndex(normalizedSender, session.index);
                const updates = {};
                if (session.updates.subject) updates.subject = session.updates.subject;
                
                if (session.updates.taskName || session.updates.description) {
                    const oldParts = task.description.split('\n');
                    const newName = session.updates.taskName || oldParts[0];
                    const newDesc = session.updates.description || oldParts.slice(1).join('\n') || "";
                    updates.description = `${newName}${newDesc ? '\n' + newDesc : ''}`;
                }

                if (session.updates.date || session.updates.time) {
                    const oldParts = task.deadline.split(' ');
                    const newDate = session.updates.date || oldParts[0];
                    const newTime = session.updates.time || oldParts[1];
                    updates.deadline = `${newDate} ${newTime}`;
                }

                updateTaskByIndex(normalizedSender, session.index, updates);
                delete userSessions[from];
                const msg = isBulbul ? "✅ *Tugas Berhasil Diperbarui Sayangku Bulbul!* ❤️" : "✅ *Tugas Berhasil Diperbarui!*";
                return await sock.sendMessage(from, { text: msg });
            }
        }
    } else if (session.type === 'jadwal_add') {
        if (session.step === 1) {
            session.day = text;
            session.step = 2;
            const msg = isBulbul ? "⏰ Sip sayang, sekarang masukkan Jam-nya ya (Format HH:mm, Contoh: 08:00):" : "⏰ Masukkan Jam (Format HH:mm, Contoh: 08:00):";
            return await sock.sendMessage(from, { text: msg });
        } else if (session.step === 2) {
            if (!/^\d{2}:\d{2}$/.test(text)) {
                const msg = isBulbul ? "❌ Format jamnya salah sayangku. Gunakan HH:mm ya:" : "❌ Format jam salah. Gunakan HH:mm:";
                return await sock.sendMessage(from, { text: msg });
            }
            session.time = text;
            session.step = 3;
            const msg = isBulbul ? "📖 Oke bulbul, sekarang masukkan nama Mata Kuliahnya ya:" : "📖 Masukkan nama Mata Kuliah:";
            return await sock.sendMessage(from, { text: msg });
        } else if (session.step === 3) {
            session.subject = text;
            session.step = 4;
            const msg = isBulbul ? "👤 Hampir selesai sayang, masukkan nama Dosennya ya:" : "👤 Masukkan nama Dosen:";
            return await sock.sendMessage(from, { text: msg });
        } else if (session.step === 4) {
            session.lecturer = text;
            session.step = 5;
            const msg = isBulbul ? "📍 Terakhir sayang, masukkan Lokasinya ya:" : "📍 Masukkan Lokasi:";
            return await sock.sendMessage(from, { text: msg });
        } else if (session.step === 5) {
            session.location = text;
            const { addSchedule } = require('../services/scheduleService');
            addSchedule(normalizedSender, session.day, session.time, session.subject, session.lecturer, session.location, from);
            delete userSessions[from];
            const msg = isBulbul 
                ? `✅ *Jadwal Berhasil Ditambahkan Untuk Bulbul Sayang!*\n\n📖 *Matkul:* ${session.subject}\n📅 *Hari:* ${session.day}\n⏰ *Jam:* ${session.time}\n👤 *Dosen:* ${session.lecturer}\n📍 *Lokasi:* ${session.location}\n\n_Semangat kuliahnya ya sayang! ❤️_`
                : `✅ *Jadwal Berhasil Ditambahkan!*\n\n📖 *Matkul:* ${session.subject}\n📅 *Hari:* ${session.day}\n⏰ *Jam:* ${session.time}\n👤 *Dosen:* ${session.lecturer}\n📍 *Lokasi:* ${session.location}\n\n_Catatan: Data ini tersimpan secara pribadi untuk Anda._`;
            return await sock.sendMessage(from, { text: msg });
        }
    } else if (session.type === 'jadwal_edit') {
        if (session.step === 1) {
            const choices = text.split(',').map(s => parseInt(s.trim())).filter(n => n >= 1 && n <= 5);
            if (choices.length === 0) {
                const msg = isBulbul ? "❌ Pilihannya tidak valid bulbulku. Ketik nomor (1-5) ya, contoh: 1,3" : "❌ Pilihan tidak valid. Ketik nomor (1-5), contoh: 1,3";
                return await sock.sendMessage(from, { text: msg });
            }
            
            session.fieldsToEdit = choices;
            session.currentFieldIndex = 0;
            session.step = 2;
            session.updates = {};

            const fieldMap = { 1: "Hari", 2: "Jam (HH:mm)", 3: "Mata Kuliah", 4: "Dosen", 5: "Lokasi" };
            const nextField = session.fieldsToEdit[0];
            const msg = isBulbul ? `✏️ Oke manis, masukkan nilai baru untuk *${fieldMap[nextField]}* ya:` : `✏️ Masukkan nilai baru untuk *${fieldMap[nextField]}*:`;
            return await sock.sendMessage(from, { text: msg });

        } else if (session.step === 2) {
            const currentField = session.fieldsToEdit[session.currentFieldIndex];
            const fieldKeyMap = { 1: "day", 2: "time", 3: "subject", 4: "lecturer", 5: "location" };
            
            if (currentField === 2 && !/^\d{2}:\d{2}$/.test(text)) {
                const msg = isBulbul ? "❌ Format jamnya salah sayang. Gunakan HH:mm ya. Masukkan ulang:" : "❌ Format jam salah (HH:mm). Silakan input ulang:";
                return await sock.sendMessage(from, { text: msg });
            }

            session.updates[fieldKeyMap[currentField]] = text;
            session.currentFieldIndex++;

            if (session.currentFieldIndex < session.fieldsToEdit.length) {
                const nextFieldId = session.fieldsToEdit[session.currentFieldIndex];
                const labelMap = { 1: "Hari", 2: "Jam (HH:mm)", 3: "Mata Kuliah", 4: "Dosen", 5: "Lokasi" };
                const msg = isBulbul ? `✏️ Masukkan nilai baru untuk *${labelMap[nextFieldId]}* ya sayangku:` : `✏️ Masukkan nilai baru untuk *${labelMap[nextFieldId]}*:`;
                return await sock.sendMessage(from, { text: msg });
            } else {
                updateScheduleByIndex(normalizedSender, session.index, session.updates);
                delete userSessions[from];
                const msg = isBulbul ? "✅ *Jadwal Berhasil Diperbarui Untuk Bulbul Sayang!* ❤️" : "✅ *Jadwal Berhasil Diperbarui!*";
                return await sock.sendMessage(from, { text: msg });
            }
        }
    }
}


async function startScheduleReminder(sock) {
    setInterval(async () => {
        const now = new Date();
        const currentDay = getCurrentDayIndo().toLowerCase();
        const currentTime = now.getHours().toString().padStart(2, '0') + ":" + now.getMinutes().toString().padStart(2, '0');
        const currentDateStr = now.toDateString();

        const schedules = getAllSchedules();
        for (const s of schedules) {
            if (s.day.toLowerCase() === currentDay) {
                const [sHour, sMin] = s.time.split(':').map(Number);
                const schedDate = new Date(now);
                schedDate.setHours(sHour, sMin, 0, 0);

                const hourBeforeDate = new Date(schedDate);
                hourBeforeDate.setHours(hourBeforeDate.getHours() - 1);
                const hourBeforeTime = hourBeforeDate.getHours().toString().padStart(2, '0') + ":" + hourBeforeDate.getMinutes().toString().padStart(2, '0');

                let stage = null;
                let messagePrefix = "";

                if (currentTime === hourBeforeTime) {
                    stage = "1h";
                    messagePrefix = "⏳ *1 JAM LAGI!* ";
                } else if (currentTime === s.time) {
                    stage = "0m";
                    messagePrefix = "🔔 *SAATNYA KULIAH!* ";
                }

                if (stage) {
                    const ln = s.lastNotified || {};
                    const notifiedToday = ln.date === currentDateStr && ln.stages && ln.stages.includes(stage);

                    if (!notifiedToday) {
                        const target = getReminderTarget(s.jid, s.originJid || s.jid);
                        const isGroupTarget = target.endsWith('@g.us');
                        const isBulbul = normalizeId(s.jid) === normalizeId(bulbulJid);
                        
                        let message = `${messagePrefix}\n\n`;
                        if (isGroupTarget) {
                            message += isBulbul ? `Halo sayangku bulbul @${s.jid.split('@')[0]}, ` : `Halo @${s.jid.split('@')[0]}, `;
                            message += `Waktunya matkul *${s.subject}*\n⏰ Jam: ${s.time}\n📍 Lokasi: ${s.location}`;
                        } else if (isBulbul) {
                            message = `❤️ *REMINDER UNTUK SAYANGKU BULBUL* ❤️\n\n${messagePrefix}Waktunya matkul *${s.subject}*\n⏰ Jam: ${s.time}\n📍 Lokasi: ${s.location}\n\n_Semangat ya sayang!_`;
                        } else {
                            message += `Waktunya matkul *${s.subject}*\n⏰ Jam: ${s.time}\n📍 Lokasi: ${s.location}`;
                        }
                        
                        try {
                            await sock.sendMessage(target, { text: message, mentions: isGroupTarget ? [s.jid] : [] });
                            updateLastNotified(s.id, currentDateStr, stage);
                        } catch (e) { 
                            console.error(`[REMINDER] FAILED to send matkul to ${target}. Error:`, e.message); 
                        }
                    }
                }
            }
        }

        const tasks = getAllTasks();
        for (const t of tasks) {
            const dl = parseDateTime(t.deadline);
            if (!dl) continue;
            
            const diffMs = dl - now;
            const diffMins = Math.floor(diffMs / 60000);
            const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

            let stage = null;
            let messagePrefix = "";
            let triggerByTime = false;

            if (diffDays === 3 && currentTime === "19:00") {
                stage = "3d";
                messagePrefix = "📅 *REMINDER H-3*";
                triggerByTime = true;
            } else if (diffDays === 1 && currentTime === "19:00") {
                stage = "1d";
                messagePrefix = "⚠️ *REMINDER H-1*";
                triggerByTime = true;
            } else if (diffMins <= 30 && diffMins > 0) {
                stage = "30m";
                messagePrefix = "🚨 *DEADLINE 30 MENIT LAGI!*";
                triggerByTime = false; 
            }

            if (stage) {
                const notified = t.notifiedStages && t.notifiedStages.includes(stage);
                const shouldSend = stage === "30m" ? !notified : (triggerByTime && !notified);

                if (shouldSend) {
                    const target = getReminderTarget(t.jid, t.originJid || t.jid);
                    const isGroupTarget = target.endsWith('@g.us');
                    const isBulbul = normalizeId(t.jid) === normalizeId(bulbulJid);

                    let message = `${messagePrefix}\n\n`;
                    if (isGroupTarget) {
                        message += isBulbul ? `Halo sayangku bulbul @${t.jid.split('@')[0]}, ` : `Halo @${t.jid.split('@')[0]}, `;
                    } else if (isBulbul) {
                        message = `❤️ *REMINDER TUGAS UNTUK BULBUL SAYANG* ❤️\n\n${messagePrefix}`;
                    }
                    
                    const timeContext = (stage === '3d' || stage === '1d') ? "ada deadline tugas untuk besok/lusa:" : "tugas Anda akan segera mencapai deadline:";
                    const finalTimeContext = isBulbul ? (stage === '30m' ? "tugasnya sebentar lagi deadline lho sayang:" : "ada tugas yang harus dikerjain sayang:") : timeContext;
                    
                    message += `${finalTimeContext}\n\n📖 Matkul: ${t.subject}\n📝 Tugas: ${t.description}\n⏰ Deadline: ${t.deadline}`;
                    if (isBulbul) message += `\n\n_Semangat ya sayangku bulbul, jangan sampai telat! ❤️_`;
                    
                    try {
                        await sock.sendMessage(target, { text: message, mentions: isGroupTarget ? [t.jid] : [] });
                        updateTaskNotification(t.id, stage);
                    } catch (e) { 
                        console.error(`[REMINDER] FAILED to send task to ${target}. Error:`, e.message); 
                    }
                }
            }
        }
    }, 60000); 
}

async function startBot() {
    const { state, saveCreds } = await useMultiFileAuthState("session")
    const { version } = await fetchLatestBaileysVersion()

    const sock = makeWASocket({
        auth: state,
        version,
        printQRInTerminal: false,
        logger: pino({ level: "silent" }),
        browser: ["Ubuntu","Chrome","20.0.04"]
    })

    sock.ev.on("creds.update", saveCreds)

    if (!sock.authState.creds.registered) {
        const number = await question("Masukkan nomor (628xxx): ")
        const code = await sock.requestPairingCode(number)
        console.log("Pairing Code:", code)
    }

    sock.ev.on("connection.update", ({ connection, lastDisconnect }) => {
        if (connection === "open") {
            console.log("Bot berhasil terhubung")
            startScheduleReminder(sock)
        }

        if (connection === "close") {
            const shouldReconnect = lastDisconnect?.error?.output?.statusCode !== 401
            console.log("Koneksi terputus")
            if (shouldReconnect) {
                console.log("Mencoba reconnect...")
                startBot()
            }
        }
    })

    sock.ev.on('messages.upsert', async ({ messages }) => {
        const msgObj = messages[0]
        if (!msgObj.message) return
        if (msgObj.key.fromMe) return

        const from = msgObj.key.remoteJid
        const isGroup = from.endsWith('@g.us')
        const sender = isGroup ? msgObj.key.participant : from
        const normalizedSender = jidNormalizedUser(sender)

        const msg = msgObj.message
        const text =
            msg.conversation ||
            msg.extendedTextMessage?.text ||
            msg.imageMessage?.caption ||
            msg.videoMessage?.caption ||
            ""

        if (isUserBlocked(normalizedSender)) return
        if (isGroup && !isGroupAllowed(from)) {
            if (!isSuperAdmin(normalizedSender) || !text.includes(".bot")) return
        }

        if (userSessions[from]) {
            return await handleSession(sock, msgObj, text, from, sender, normalizedSender);
        }

        // Cari command dengan mencari tanda "."
        const cmdMatch = text.match(/\.(\w+)/);
        if (!cmdMatch) return;

        const cmd = cmdMatch[1].toLowerCase();
        
        // Ambil teks mulai dari tanda "." untuk memproses args dengan benar
        const textFromCmd = text.slice(text.indexOf("." + cmdMatch[1]));
        const parts = textFromCmd.trim().split(/\s+/)
        const args = parts.slice(1)
        
        const context = { 
            sender: from, 
            args, 
            textMessage: text, 
            allCommands: commands, 
            realSender: normalizedSender,
            userSessions,
            setReminderTarget,
            getReminderTarget
        }

        const listColor = ["red","green","yellow","blue","magenta","cyan","white"]
        const randomColor = listColor[Math.floor(Math.random() * listColor.length)] 

        console.log(
            chalk.yellow.bold('Credit: @irfikri0204'),
            chalk.green.bold('[Whatsapp]'),
            chalk[randomColor](msgObj.pushName || "User"),
            chalk[randomColor](' : '),
            chalk.white(cmd)
        )
        let commandFile = commands[cmd]
        if (!commandFile) {
            commandFile = Object.values(commands).find(c => c.aliases?.includes(cmd))
        }

        if (commandFile) {
            try {
                await commandFile.execute(sock, msgObj, context)
            } catch(err) {
                console.log("Command error:", err)
            }
        }
    })
}

module.exports = { startBot }
