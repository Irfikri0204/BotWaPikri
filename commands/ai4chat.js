const axios = require('axios');

async function Ai4Chat(prompt) {
    const url = new URL("https://yw85opafq6.execute-api.us-east-1.amazonaws.com/default/boss_mode_15aug");
    url.search = new URLSearchParams({
        text: prompt,
        country: "Europe",
        user_id: "Av0SkyG00D" // Thanks To Avosky
    }).toString();

    try {
        const response = await axios.get(url.toString(), {
            headers: {
                "User-Agent": "Mozilla/5.0 (Linux; Android 11; Infinix) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/90.0.0.0 Mobile Safari/537.36",
                Referer: "https://www.ai4chat.co/pages/riddle-generator"
            }
        });

        if (response.status !== 200) {
            throw new Error(`Error: ${response.status}`);
        }

        return response.data;
    } catch (error) {
        console.error("Fetch error:", error.message);
        throw error;
    }
}

const bulbulJid = "6287864999125@s.whatsapp.net";

function normalizeId(jid) {
    if (!jid) return "";
    return jid.split('@')[0].split(':')[0];
}

module.exports = {
    name: "ai",
    description: "Tanya AI (AI4Chat)",
    aliases: ["ask", "tanya"],

    async execute(sock, msgObj, context) {
        const { sender, args, realSender } = context;
        const prompt = args.join(" ");
        const isBulbul = normalizeId(realSender) === normalizeId(bulbulJid);

        if (!prompt) {
            const msg = isBulbul ? "Sayangku bulbul, apa yang ingin ditanyakan ke AI?" : "Mau tanya apa ke AI? Contoh: `.ai apa itu coding?`";
            return await sock.sendMessage(sender, { text: msg }, { quoted: msgObj });
        }

        try {
            await sock.sendMessage(sender, { react: { text: "⏳", key: msgObj.key } });
            
            // Simulasi sedang mengetik
            await sock.sendPresenceUpdate('composing', sender);
            
            const result = await Ai4Chat(prompt);
            
            // Matikan status mengetik
            await sock.sendPresenceUpdate('paused', sender);

            // Format response
            let responseText = result;
            if (isBulbul) {
                responseText = `Ini jawabannya buat sayangku bulbul ❤️:\n\n${result}\n\n_Semoga membantu ya cintaku!_`;
            }

            await sock.sendMessage(sender, { text: responseText }, { quoted: msgObj });
            await sock.sendMessage(sender, { react: { text: "✅", key: msgObj.key } });

        } catch (error) {
            await sock.sendPresenceUpdate('paused', sender);
            const errMsg = isBulbul 
                ? "Maaf ya sayangku bulbul, AI sedang lelah. Coba lagi nanti ya ❤️" 
                : "❌ Terjadi kesalahan saat menghubungi AI.";
            await sock.sendMessage(sender, { text: errMsg }, { quoted: msgObj });
            await sock.sendMessage(sender, { react: { text: "❌", key: msgObj.key } });
        }
    }
};
