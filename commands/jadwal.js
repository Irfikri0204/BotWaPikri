const { addSchedule, deleteScheduleByIndex, deleteSchedulesByIndices, deleteAllSchedules, getSchedulesByJid, editScheduleByIndex, getScheduleByIndex, updateScheduleByIndex } = require('../services/scheduleService');

module.exports = {
    name: "jadwal",
    description: "Manajemen jadwal kuliah & pengingat otomatis",
    aliases: ["schedule"],

    async execute(sock, msgObj, context) {
        const { sender, args, userSessions, realSender } = context;
        const subCommand = args[0]?.toLowerCase();

        if (subCommand === 'add') {
            const rawText = context.textMessage;
            const match = rawText.match(/\.(jadwal|schedule)\s+add\s*([\s\S]*)/i);
            const content = match && match[2] ? match[2].trim() : "";

            if (!content) {
                userSessions[sender] = { type: 'jadwal_add', step: 1 };
                return await sock.sendMessage(sender, {
                    text: "📅 *Mulai Tambah Jadwal*\nSilakan masukkan nama *Hari*:\n\n_(Ketik 'batal' untuk membatalkan)_"
                });
            }

            let parts = [];
            if (content.includes('\n')) {
                parts = content.split('\n').map(p => p.trim()).filter(p => p.length > 0);
            } else {
                parts = content.split('|').map(p => p.trim());
            }

            parts = parts.map(p => p.replace(/^(hari|jam|waktu|matkul|dosen|lokasi|tempat):\s*/i, ''));

            if (parts.length < 5) {
                return await sock.sendMessage(sender, {
                    text: "⚠️ Detail kurang lengkap. Pastikan ada: *Hari, Jam (HH:mm), Matkul, Dosen, dan Lokasi*."
                });
            }

            const [day, time, subject, lecturer, location] = parts;
            if (!/^\d{2}:\d{2}$/.test(time)) {
                return await sock.sendMessage(sender, {
                    text: "❌ Format jam salah. Gunakan HH:mm (contoh: 08:00)"
                });
            }

            addSchedule(realSender, day, time, subject, lecturer, location, sender); 
            await sock.sendMessage(sender, {
                text: `✅ *Jadwal Berhasil Ditambahkan!*\n\n📖 *Matkul:* ${subject}\n📅 *Hari:* ${day}\n⏰ *Jam:* ${time}\n👤 *Dosen:* ${lecturer}\n📍 *Lokasi:* ${location}\n\n_Catatan: Data ini tersimpan secara pribadi untuk Anda._`
            });

        } else if (subCommand === 'edit') {
            const indexStr = args[1];
            if (!indexStr || isNaN(indexStr)) {
                return await sock.sendMessage(sender, {
                    text: "Masukkan nomor urut jadwal yang ingin diedit. Contoh: `.jadwal edit 1`"
                });
            }

            const index = parseInt(indexStr) - 1;
            const sched = getScheduleByIndex(realSender, index);
            if (!sched) return await sock.sendMessage(sender, { text: `❌ Jadwal nomor ${indexStr} tidak ditemukan.` });

            const rawText = context.textMessage;
            const match = rawText.match(/\.(jadwal|schedule)\s+edit\s+\d+\s*([\s\S]*)/i);
            const content = match && match[2] ? match[2].trim() : "";

            if (!content) {
                // Mulai sesi edit interaktif
                userSessions[sender] = { type: 'jadwal_edit', step: 1, index: index };
                return await sock.sendMessage(sender, {
                    text: `✏️ *Edit Jadwal #${indexStr}*\n\n` +
                          `1. Hari: ${sched.day.toUpperCase()}\n` +
                          `2. Jam: ${sched.time}\n` +
                          `3. Matkul: ${sched.subject}\n` +
                          `4. Dosen: ${sched.lecturer}\n` +
                          `5. Lokasi: ${sched.location}\n\n` +
                          `Pilih nomor yang ingin diubah (misal: 2,5 atau 3):`
                });
            }

            let parts = [];
            if (content.includes('\n')) {
                parts = content.split('\n').map(p => p.trim()).filter(p => p.length > 0);
            } else {
                parts = content.split('|').map(p => p.trim());
            }

            parts = parts.map(p => p.replace(/^(hari|jam|waktu|matkul|dosen|lokasi|tempat):\s*/i, ''));

            if (parts.length < 5) {
                return await sock.sendMessage(sender, {
                    text: "⚠️ Detail kurang lengkap untuk edit."
                });
            }

            const [day, time, subject, lecturer, location] = parts;
            if (!/^\d{2}:\d{2}$/.test(time)) {
                return await sock.sendMessage(sender, {
                    text: "❌ Format jam salah."
                });
            }

            const success = editScheduleByIndex(realSender, index, day, time, subject, lecturer, location);
            if (success) {
                await sock.sendMessage(sender, {
                    text: `✅ *Jadwal Berhasil Diperbarui!*\n\n📖 *Matkul:* ${subject}\n📅 *Hari:* ${day}\n⏰ *Jam:* ${time}\n👤 *Dosen:* ${lecturer}\n📍 *Lokasi:* ${location}`
                });
            } else {
                await sock.sendMessage(sender, { text: `❌ Jadwal nomor ${indexStr} tidak ditemukan.` });
            }

        } else if (subCommand === 'list') {
            const schedules = getSchedulesByJid(realSender);
            if (schedules.length === 0) {
                return await sock.sendMessage(sender, {
                    text: "Anda belum memiliki jadwal pribadi."
                });
            }

            let text = "📋 *Daftar Jadwal Kuliah Pribadi*:\n\n";
            schedules.forEach((s, i) => {
                text += `*${i + 1}.* ${s.day.toUpperCase()} - ${s.time}\n   📖 ${s.subject}\n   👤 ${s.lecturer}\n   📍 ${s.location}\n\n`;
            });
            text += "💡 *Tips:* Ketik `.jadwal delete all` untuk menghapus semua data.";

            await sock.sendMessage(sender, { text });

        } else if (subCommand === 'delete' || subCommand === 'hapus') {
            const input = args[1]?.toLowerCase();
            if (!input) return await sock.sendMessage(sender, { text: "Masukkan nomor urut jadwal. Contoh: `.jadwal delete 1`, `.jadwal delete 1,2`, atau `.jadwal delete all`" });

            if (input === 'all') {
                const count = deleteAllSchedules(realSender);
                return await sock.sendMessage(sender, { text: `✅ Berhasil menghapus seluruh jadwal kuliah (${count} jadwal).` });
            }

            const indices = input.split(',').map(s => parseInt(s.trim()) - 1).filter(n => !isNaN(n));
            
            if (indices.length === 1) {
                const success = deleteScheduleByIndex(realSender, indices[0]);
                if (success) {
                    await sock.sendMessage(sender, { text: `✅ Jadwal nomor ${input} berhasil dihapus.` });
                } else {
                    await sock.sendMessage(sender, { text: `❌ Jadwal nomor ${indexStr} tidak ditemukan.` });
                }
            } else {
                const count = deleteSchedulesByIndices(realSender, indices);
                await sock.sendMessage(sender, { text: `✅ Berhasil menghapus ${count} jadwal kuliah.` });
            }

        } else {
            await sock.sendMessage(sender, {
                text: "📋 *Menu Jadwal (Schedule Manager)*\n\n1. `.jadwal add` - Tambah jadwal\n2. `.jadwal edit [Nomor]` - Edit jadwal\n3. `.jadwal list` - Lihat daftar jadwal\n4. `.jadwal delete all` - Hapus semua data"
            });
        }
    }
};
