module.exports = {
    name: "menu",
    description: "Menampilkan daftar perintah yang tersedia",
    async execute(sock, msgObj, context) {
        const { allCommands, sender } = context;

        let menu = `*Bot Keselek Whiskas*\n`;
        menu += `author: irfikri0204\n\n`;
        menu += `*Daftar Fitur Bot:*\n`;

        // Ambil command unik
        const uniqueCommands = Object.values(allCommands).filter(
            (cmd, index, self) => self.findIndex(c => c.name === cmd.name) === index
        );

        uniqueCommands.forEach((cmd, i) => {
            menu += `${i + 1}. .${cmd.name} | ${cmd.description || 'Tidak ada deskripsi'}\n`;
        });

        menu += `\nJangan lupa follow ig @irfikri0204`;

        await sock.sendMessage(sender, { text: menu }, { quoted: msgObj });
    }
}
