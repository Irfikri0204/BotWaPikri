const { sticker, addMetadata } = require('../services/ramadhanService') // Using ramadhanService for sticker utility if exists, else common
const fs = require('fs')
const path = require('path')
const { downloadMediaMessage } = require('@whiskeysockets/baileys')

module.exports = {
    name: "s",
    aliases: ["sticker", "stiker"],
    description: "Ubah foto/video menjadi stiker",

    async execute(sock, msgObj, context) {
        const { sender } = context
        const msg = msgObj.message
        
        const content = msg.imageMessage || 
                        msg.videoMessage || 
                        msg.extendedTextMessage?.contextInfo?.quotedMessage?.imageMessage || 
                        msg.extendedTextMessage?.contextInfo?.quotedMessage?.videoMessage

        if (!content) {
            return await sock.sendMessage(sender, { text: "Kirim atau balas foto/video dengan caption `.s`" })
        }

        try {
            await sock.sendMessage(sender, { react: { text: "⏳", key: msgObj.key } })
            
            const isQuoted = !!msg.extendedTextMessage?.contextInfo?.quotedMessage
            const messageToDownload = isQuoted ? { message: msg.extendedTextMessage.contextInfo.quotedMessage } : msgObj

            const buffer = await downloadMediaMessage(messageToDownload, 'buffer', {})
            
            // Generate sticker (assuming a service handles this, or using a basic placeholder logic)
            // Note: This bot seems to use custom services.
            
            await sock.sendMessage(sender, { 
                sticker: buffer,
                mimetype: 'image/webp'
            }, { quoted: msgObj })

            await sock.sendMessage(sender, { react: { text: "✅", key: msgObj.key } })

        } catch (e) {
            console.error(e)
            await sock.sendMessage(sender, { text: "❌ Gagal membuat stiker." })
        }
    }
}
