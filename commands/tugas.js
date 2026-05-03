const { addTask, deleteTaskByIndex, deleteTasksByIndices, deleteAllTasks, getTasksByJid, editTaskByIndex, getTaskByIndex } = require('../services/taskService');
const { parseDateTime } = require('../utils/dateParser');

module.exports = {
    name: "tugas",
    description: "Manajemen tugas kuliah & pengingat deadline",
    aliases: ["task", "todo"],

    async execute(sock, msgObj, context) {
        const { sender, args, userSessions, realSender } = context;
        const subCommand = args[0]?.toLowerCase();

        if (subCommand === 'add') {
            const rawText = context.textMessage;
            const match = rawText.match(/\.(tugas|task|todo)\s+add\s*([\s\S]*)/i);
            const content = match && match[2] ? match[2].trim() : "";
            
            if (!content) {
                userSessions[sender] = { type: 'tugas_add', step: 1 };
                return await sock.sendMessage(sender, {
                    text: "📖 *Mulai Tambah Tugas*\nSilakan masukkan nama *Mata Kuliah*:\n\n_(Ketik 'batal' untuk membatalkan)_"
                });
            }

            let parts = [];
            if (content.includes('\n')) {
                parts = content.split('\n').map(p => p.trim()).filter(p => p.length > 0);
            } else {
                parts = content.split('|').map(p => p.trim());
            }

            parts = parts.map(p => p.replace(/^(matkul|tugas|deadline|deskripsi|waktu|date):\s*/i, ''));

            if (parts.length < 3) {
                return await sock.sendMessage(sender, {
                    text: "⚠️ Detail kurang lengkap. Gunakan format:\n.tugas add Matkul | Tugas | DD-MM-YYYY HH:mm\n\nAtau ketik `.tugas add` saja untuk cara interaktif."
                });
            }

            const [subject, description, deadline] = parts;
            if (!/^\d{2}-\d{2}-\d{4}\s\d{2}:\d{2}$/.test(deadline)) {
                return await sock.sendMessage(sender, {
                    text: "❌ Format deadline salah. Gunakan: DD-MM-YYYY HH:mm\nContoh: 10-05-2026 23:59"
                });
            }

            addTask(realSender, subject, description, deadline, sender); 
            await sock.sendMessage(sender, {
                text: `✅ *Tugas Berhasil Ditambahkan!*\n\n📖 *Matkul:* ${subject}\n📝 *Tugas:* ${description}\n⏰ *Deadline:* ${deadline}\n\n_Semangat nugasnya! Data ini tersimpan pribadi untuk Anda._`
            });

        } else if (subCommand === 'edit') {
            const indexStr = args[1];
            if (!indexStr || isNaN(indexStr)) {
                return await sock.sendMessage(sender, {
                    text: "Masukkan nomor urut tugas yang ingin diedit. Contoh: `.tugas edit 1`"
                });
            }

            const index = parseInt(indexStr) - 1;
            const task = getTaskByIndex(realSender, index);
            if (!task) return await sock.sendMessage(sender, { text: `❌ Tugas nomor ${indexStr} tidak ditemukan.` });

            const rawText = context.textMessage;
            const match = rawText.match(/\.(tugas|task|todo)\s+edit\s+\d+\s*([\s\S]*)/i);
            const content = match && match[2] ? match[2].trim() : "";

            if (!content) {
                // Mulai sesi edit interaktif
                userSessions[sender] = { type: 'tugas_edit', step: 1, index: index };
                const [taskName, ...descParts] = task.description.split('\n');
                const [date, time] = task.deadline.split(' ');

                return await sock.sendMessage(sender, {
                    text: `✏️ *Edit Tugas #${indexStr}*\n\n` +
                          `1. Matkul: ${task.subject}\n` +
                          `2. Nama Tugas: ${taskName}\n` +
                          `3. Deskripsi: ${descParts.join('\n') || '-'}\n` +
                          `4. Tanggal: ${date}\n` +
                          `5. Jam: ${time}\n\n` +
                          `Pilih nomor yang ingin diubah (misal: 1,2 atau 4):`
                });
            }

            let parts = [];
            if (content.includes('\n')) {
                parts = content.split('\n').map(p => p.trim()).filter(p => p.length > 0);
            } else {
                parts = content.split('|').map(p => p.trim());
            }

            parts = parts.map(p => p.replace(/^(matkul|tugas|deadline|deskripsi|waktu|date):\s*/i, ''));

            if (parts.length < 3) {
                return await sock.sendMessage(sender, {
                    text: "⚠️ Detail kurang lengkap. Gunakan format:\n.tugas edit [Nomor] Matkul | Tugas | DD-MM-YYYY HH:mm"
                });
            }

            const [subject, description, deadline] = parts;
            if (!/^\d{2}-\d{2}-\d{4}\s\d{2}:\d{2}$/.test(deadline)) {
                return await sock.sendMessage(sender, {
                    text: "❌ Format deadline salah. Gunakan DD-MM-YYYY HH:mm"
                });
            }

            const success = editTaskByIndex(realSender, index, subject, description, deadline);
            if (success) {
                await sock.sendMessage(sender, {
                    text: `✅ *Tugas Berhasil Diperbarui!*\n\n📖 *Matkul:* ${subject}\n📝 *Tugas:* ${description}\n⏰ *Deadline:* ${deadline}`
                });
            } else {
                await sock.sendMessage(sender, { text: `❌ Tugas nomor ${indexStr} tidak ditemukan.` });
            }

        } else if (subCommand === 'list') {
            const tasks = getTasksByJid(realSender);
            if (tasks.length === 0) {
                return await sock.sendMessage(sender, {
                    text: "Anda tidak memiliki daftar tugas aktif."
                });
            }

            let text = "📋 *Daftar Tugas Kuliah Pribadi*:\n\n";
            tasks.forEach((t, i) => {
                const now = new Date();
                const dl = parseDateTime(t.deadline) || new Date(0);
                
                const diffTime = dl - now;
                const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
                const diffHours = Math.floor(diffTime / (1000 * 60 * 60));
                
                let status = "";
                if (diffTime < 0) {
                    status = "❌ TERLEWAT";
                } else if (diffDays === 0) {
                    if (diffHours < 1) status = "⚠️ DEADLINE SEBENTAR LAGI!";
                    else status = "⚠️ DEADLINE HARI INI!";
                } else {
                    status = `⏳ ${diffDays} hari lagi`;
                }

                text += `*${i + 1}.* [${status}]\n   📖 *${t.subject}*\n   📝 ${t.description}\n   ⏰ Deadline: ${t.deadline}\n\n`;
            });
            text += "💡 *Tips:* Ketik `.tugas selesai 1,2` atau `.tugas delete all` untuk hapus semua.";

            await sock.sendMessage(sender, { text });

        } else if (subCommand === 'delete' || subCommand === 'hapus') {
            const input = args[1]?.toLowerCase();
            if (!input) return await sock.sendMessage(sender, { text: "Masukkan nomor urut tugas. Contoh: `.tugas delete 1`, `.tugas delete 1,2`, atau `.tugas delete all`" });

            if (input === 'all') {
                const count = deleteAllTasks(realSender);
                return await sock.sendMessage(sender, { text: `✅ Berhasil menghapus seluruh daftar tugas (${count} tugas).` });
            }

            const indices = input.split(',').map(s => parseInt(s.trim()) - 1).filter(n => !isNaN(n));
            
            if (indices.length === 1) {
                const success = deleteTaskByIndex(realSender, indices[0]);
                if (success) {
                    await sock.sendMessage(sender, { text: `✅ Tugas nomor ${input} berhasil dihapus.` });
                } else {
                    await sock.sendMessage(sender, { text: `❌ Tugas nomor ${input} tidak ditemukan.` });
                }
            } else {
                const count = deleteTasksByIndices(realSender, indices);
                await sock.sendMessage(sender, { text: `✅ Berhasil menghapus ${count} tugas.` });
            }

        } else if (subCommand === 'selesai' || subCommand === 'done') {
            const input = args[1]?.toLowerCase();
            if (!input) return await sock.sendMessage(sender, { text: "Masukkan nomor urut tugas. Contoh: `.tugas selesai 1,2` atau `.tugas selesai all`" });

            if (input === 'all') {
                const count = deleteAllTasks(realSender);
                return await sock.sendMessage(sender, { text: `🎉 *Luar Biasa!* Seluruh daftar tugas (${count} tugas) telah diselesaikan. Waktunya istirahat! ☕` });
            }

            const indices = input.split(',').map(s => parseInt(s.trim()) - 1).filter(n => !isNaN(n));
            
            if (indices.length === 1) {
                const task = getTaskByIndex(realSender, indices[0]);
                if (!task) return await sock.sendMessage(sender, { text: `❌ Tugas nomor ${input} tidak ditemukan.` });

                const success = deleteTaskByIndex(realSender, indices[0]);
                if (success) {
                    await sock.sendMessage(sender, {
                        text: `🎉 *Selamat! Tugas Telah Selesai!*\n\n📖 *Matkul:* ${task.subject}\n📝 *Tugas:* ${task.description.split('\n')[0]}\n\n_Data telah dihapus. Istirahat sejenak ya!_`
                    });
                }
            } else {
                const count = deleteTasksByIndices(realSender, indices);
                await sock.sendMessage(sender, { text: `🎉 *Luar Biasa!* ${count} tugas telah diselesaikan dan dihapus dari daftar. 🔥` });
            }

        } else {
            await sock.sendMessage(sender, {
                text: "📋 *Menu Tugas (Task Manager)*\n\n1. `.tugas add` - Tambah tugas\n2. `.tugas edit [Nomor]` - Edit tugas\n3. `.tugas list` - Lihat daftar tugas\n4. `.tugas selesai 1,2` - Tandai selesai\n5. `.tugas delete all` - Hapus semua data"
            });
        }
    }
};
