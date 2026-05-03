const { isSuperAdmin, blockUser, unblockUser, allowGroup, disallowGroup, readConfig, setReminderTarget, getReminderTarget, allowAmbil, disallowAmbil } = require('../services/adminService');

module.exports = {
    name: "bot",
    description: "Pengaturan bot & administrasi (Superadmin)",
    async execute(sock, msgObj, context) {
        const { sender, args, realSender } = context;

        // Memeriksa superadmin menggunakan realSender agar lebih akurat
        if (!isSuperAdmin(realSender)) {
            return await sock.sendMessage(sender, { text: "Maaf, perintah ini hanya untuk Superadmin (Ir'fikri Anggara Hasbar)." });
        }

        const subCommand = args[0]?.toLowerCase();

        if (subCommand === 'on') {
            if (!sender.endsWith('@g.us')) return await sock.sendMessage(sender, { text: "Gunakan perintah ini di dalam grup." });
            allowGroup(sender);
            await sock.sendMessage(sender, { text: "✅ Bot telah diaktifkan untuk grup ini." });

        } else if (subCommand === 'off') {
            if (!sender.endsWith('@g.us')) return await sock.sendMessage(sender, { text: "Gunakan perintah ini di dalam grup." });
            disallowGroup(sender);
            await sock.sendMessage(sender, { text: "❌ Bot telah dinonaktifkan untuk grup ini." });

        } else if (subCommand === 'block') {
            let targets = msgObj.message.extendedTextMessage?.contextInfo?.mentionedJid || [];
            if (targets.length === 0 && args[1]) {
                let t = args[1];
                if (!t.includes('@')) t += '@s.whatsapp.net';
                targets.push(t);
            }
            if (targets.length === 0) return await sock.sendMessage(sender, { text: "Tag orangnya atau masukkan nomor (628xxx)." });
            targets.forEach(t => blockUser(t));
            await sock.sendMessage(sender, { text: `✅ Berhasil memblokir ${targets.length} pengguna.` });

        } else if (subCommand === 'unblock') {
            const config = readConfig();
            let targets = msgObj.message.extendedTextMessage?.contextInfo?.mentionedJid || [];
            
            // Cek jika input adalah angka (index)
            if (targets.length === 0 && args[1] && !isNaN(args[1])) {
                const idx = parseInt(args[1]) - 1;
                if (config.blockedUsers[idx]) {
                    targets.push(config.blockedUsers[idx]);
                }
            } else if (targets.length === 0 && args[1]) {
                let t = args[1];
                if (!t.includes('@')) t += '@s.whatsapp.net';
                targets.push(t);
            }

            if (targets.length === 0) return await sock.sendMessage(sender, { text: "Tag orangnya, masukkan nomor, atau urutan nomor dari `!bot listblock`." });
            
            targets.forEach(t => unblockUser(t));
            await sock.sendMessage(sender, { text: `✅ Berhasil membuka blokir ${targets.length} pengguna.` });

        } else if (subCommand === 'allowambil') {
            let targets = msgObj.message.extendedTextMessage?.contextInfo?.mentionedJid || [];
            if (targets.length === 0 && args[1]) {
                let t = args[1];
                if (!t.includes('@')) t += '@s.whatsapp.net';
                targets.push(t);
            }
            if (targets.length === 0) return await sock.sendMessage(sender, { text: "❌ Silakan tag orang atau masukkan nomornya." });
            targets.forEach(t => allowAmbil(t));
            await sock.sendMessage(sender, { text: `✅ Berhasil mengizinkan ${targets.length} pengguna untuk fitur !ambil.\n\n🔄 *Bot akan segera restart otomatis...*` });
            setTimeout(() => process.exit(0), 2000);

        } else if (subCommand === 'disallowambil') {
            const config = readConfig();
            let targets = msgObj.message.extendedTextMessage?.contextInfo?.mentionedJid || [];
            
            if (targets.length === 0 && args[1] && !isNaN(args[1])) {
                const idx = parseInt(args[1]) - 1;
                if (config.authorizedAmbil[idx]) {
                    targets.push(config.authorizedAmbil[idx] + "@s.whatsapp.net");
                }
            } else if (targets.length === 0 && args[1]) {
                let t = args[1];
                if (!t.includes('@')) t += '@s.whatsapp.net';
                targets.push(t);
            }

            if (targets.length === 0) return await sock.sendMessage(sender, { text: "❌ Silakan tag orang, masukkan nomor, atau urutan dari `!bot listambil`." });

            targets.forEach(t => disallowAmbil(t));
            await sock.sendMessage(sender, { text: `❌ Izin fitur !ambil telah dicabut untuk ${targets.length} pengguna.\n\n🔄 *Bot akan segera restart otomatis...*` });
            setTimeout(() => process.exit(0), 2000);

        } else if (subCommand === 'listambil') {
            const config = readConfig();
            if (config.authorizedAmbil.length === 0) return await sock.sendMessage(sender, { text: "Belum ada user yang diizinkan untuk !ambil." });
            let text = "📋 *Daftar User Izin !ambil*:\n\n";
            config.authorizedAmbil.forEach((id, i) => text += `${i+1}. ${id}\n`);
            text += "\nGunakan `!bot disallowambil [nomor urut]` untuk menghapus.";
            await sock.sendMessage(sender, { text });

        } else if (subCommand === 'listblock') {
            const config = readConfig();
            if (config.blockedUsers.length === 0) return await sock.sendMessage(sender, { text: "Belum ada user yang diblokir." });
            let text = "📋 *Daftar User Diblokir*:\n\n";
            config.blockedUsers.forEach((id, i) => text += `${i+1}. ${id.split('@')[0]}\n`);
            text += "\nGunakan `!bot unblock [nomor urut]` untuk menghapus.";
            await sock.sendMessage(sender, { text });

        } else if (subCommand === 'setreminder') {
            const type = args[1]?.toLowerCase();
            if (type === 'status') {
                const target = getReminderTarget(realSender, sender);
                const location = target.endsWith('@g.us') ? "Grup ini" : "Chat Pribadi (PC)";
                return await sock.sendMessage(sender, { text: `📊 *Status Pengingat Anda*\n\nLokasi pengingat untuk data dari chat ini: *${location}*` });
            }
            if (type === 'group') {
                if (!sender.endsWith('@g.us')) return await sock.sendMessage(sender, { text: "❌ Jalankan perintah ini di dalam grup tujuan." });
                setReminderTarget(realSender, sender, sender);
                await sock.sendMessage(sender, { text: `✅ Pengingat untuk data yang ditambahkan di *Grup ini* akan dikirimkan ke *Grup ini*.` });
            } else if (type === 'private') {
                setReminderTarget(realSender, sender, realSender);
                await sock.sendMessage(sender, { text: `✅ Pengingat untuk data yang ditambahkan di *${sender.endsWith('@g.us') ? 'Grup ini' : 'Chat ini'}* akan dikirimkan ke *Chat Pribadi (PC)*.` });
            } else {
                await sock.sendMessage(sender, { text: "❓ Pilih tipe: `!bot setreminder group`, `!bot setreminder private`, atau `!bot setreminder status`" });
            }

        } else if (subCommand === 'status') {
            const config = readConfig();
            let text = "*Status Administrasi Bot*\n\n";
            text += `*Grup Diizinkan:* ${config.allowedGroups.length}\n`;
            text += `*User Diblokir:* ${config.blockedUsers.length}\n`;
            text += `*User Izin !ambil:* ${config.authorizedAmbil.length}\n\n`;
            text += "Gunakan `!bot listambil` atau `!bot listblock` untuk melihat daftar.";
            await sock.sendMessage(sender, { text });

        } else {
            await sock.sendMessage(sender, {
                text: "Menu Superadmin:\n1. `!bot listambil` - List izin !ambil\n2. `!bot listblock` - List user blokir\n3. `!bot allowambil @tag` - Tambah izin\n4. `!bot disallowambil [nomor/urutan]` - Cabut izin\n5. `!bot block @tag` - Blokir user\n6. `!bot unblock [nomor/urutan]` - Buka blokir\n7. `!bot setreminder [group/private/status]`\n8. `!bot status` - Cek ringkasan"
            });
        }
    }
};
