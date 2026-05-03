module.exports = {
    name: "ping",
    description: "Cek respon bot (Pong!)",

    async execute(sock, msgObj) {

        const from = msgObj.key.remoteJid

        await sock.sendMessage(from, {
            text: "Pong 🏓"
        })
    }
}
