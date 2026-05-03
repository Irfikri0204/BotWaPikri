const { downloadMediaMessage } = require('@whiskeysockets/baileys');
const { isAuthorizedAmbil } = require('../services/adminService');

module.exports = {
    name: "ambil",
    description: "Ambil foto/video sekali lihat (View Once)",
    aliases: ["vv", "viewonce"],

    async execute(sock, msgObj, context) {
        const { sender, realSender } = context;

        // 1. Cek Izin
        if (!isAuthorizedAmbil(realSender)) {
            return await sock.sendMessage(sender, { 
                text: "❌ Maaf, Anda tidak memiliki izin untuk menggunakan fitur ini. Silakan hubungi Superadmin." 
            }, { quoted: msgObj });
        }

        // 2. Ambil Quoted Message
        const contextInfo = msgObj.message.extendedTextMessage?.contextInfo;
        const quotedMsg = contextInfo?.quotedMessage;
        
        if (!quotedMsg) {
            return await sock.sendMessage(sender, { 
                text: "Ketik .ambil dengan membalas (reply) ke foto atau video sekali lihat." 
            }, { quoted: msgObj });
        }

        // 3. Deteksi tipe media
        const content = quotedMsg.viewOnceMessageV2?.message || 
                        quotedMsg.viewOnceMessage?.message || 
                        quotedMsg;

        let mediaType = "";
        if (content.imageMessage) mediaType = "image";
        else if (content.videoMessage) mediaType = "video";

        if (!mediaType) {
            return await sock.sendMessage(sender, { 
                text: "❌ Pesan tersebut bukan foto atau video yang bisa diambil (Gunakan pada pesan sekali lihat)." 
            }, { quoted: msgObj });
        }

        try {
            await sock.sendMessage(sender, { react: { text: "⏳", key: msgObj.key } });

            // 4. Download media
            const buffer = await downloadMediaMessage(
                { message: quotedMsg },
                'buffer',
                {}
            );

            // 5. Kirim kembali sebagai media biasa
            if (mediaType === "image") {
                await sock.sendMessage(sender, { 
                    image: buffer, 
                    caption: "✅ Berhasil mengambil foto sekali lihat." 
                }, { quoted: msgObj });
            } else {
                await sock.sendMessage(sender, { 
                    video: buffer, 
                    caption: "✅ Berhasil mengambil video sekali lihat." 
                }, { quoted: msgObj });
            }

            await sock.sendMessage(sender, { react: { text: "✅", key: msgObj.key } });

        } catch (error) {
            console.error("[AMBIL] Error:", error);
            await sock.sendMessage(sender, { 
                text: `❌ Gagal mengambil media. Pastikan bot masih terhubung.\nError: ${error.message}` 
            }, { quoted: msgObj });
            await sock.sendMessage(sender, { react: { text: "❌", key: msgObj.key } });
        }
    }
};
