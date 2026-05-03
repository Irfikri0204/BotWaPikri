const { exec } = require('child_process')
const path = require('path')
const fs = require('fs')
const util = require('util')
const axios = require('axios')

const execPromise = util.promisify(exec)

const PLATFORM_CONFIG = [
    { name: 'TikTok', hosts: ['tiktok.com'], endpoint: 'tiktok' },
    { name: 'Facebook', hosts: ['facebook.com', 'fb.watch'], endpoint: 'facebook' },
    { name: 'Instagram', hosts: ['instagram.com'], endpoint: 'instagram' },
    { name: 'Twitter', hosts: ['twitter.com','x.com'], endpoint: 'twitter' },
    { name: 'YouTube', hosts: ['youtube.com','youtu.be'], endpoint: 'youtube' },
]

const bulbulJid = "6287864999125@s.whatsapp.net";

function normalizeId(jid) {
    if (!jid) return "";
    return jid.split('@')[0].split(':')[0];
}

module.exports = {
    
    name: "dl",
    aliases: ["download","ytdl"],
    description: "Download media dari berbagai platform",

    async execute(sock, msgObj, context) {

        const { sender, realSender } = context
        const isBulbul = normalizeId(realSender) === normalizeId(bulbulJid);

        let url = context.args

        if (Array.isArray(url)) {
            url = url.join(" ")
        }

        url = (url || "").trim()


        if(!url){
            const msg = isBulbul ? "Sayangku bulbul, masukkan URL medianya ya..." : "Usage: .dl [url]";
            return sock.sendMessage(sender,{
                text: msg
            },{ quoted: msgObj })
        }

        const tempDir = path.join(process.cwd(),"temp")
        if(!fs.existsSync(tempDir)) fs.mkdirSync(tempDir)

        const filename = `dl_${Date.now()}.mp4`
        const outputPath = path.join(tempDir,filename)

        try{

            await sock.sendMessage(sender,{
                react:{ text:"⏳", key: msgObj.key }
            })

            // =====================
            // API DOWNLOADER
            // =====================

            const platform = PLATFORM_CONFIG.find(p =>
                p.hosts.some(h => url.includes(h))
            )

            if(platform){

                try{

                    const apiKey = process.env.GIMITA_API_KEY

                    const res = await axios.get(
                        `https://api.gimita.id/api/downloader/${platform.endpoint}`,
                        {
                            params:{ url },
                            headers:{
                                Authorization:`Bearer ${apiKey}`
                            },
                            timeout:45000
                        }
                    )

                    const data = res.data?.data

                    if(data){

                        const videoUrl =
                            data.video?.hd ||
                            data.video?.sd ||
                            data.video?.url ||
                            data.video

                        if(videoUrl){

                            const video = await axios.get(videoUrl,{
                                responseType:"arraybuffer"
                            })

                            const caption = isBulbul 
                                ? `Ini videonya sayangku, cintaku, bulbul ❤️`
                                : `✅ ${platform.name} Download`;

                            await sock.sendMessage(sender,{
                                video:Buffer.from(video.data),
                                caption: caption
                            },{ quoted: msgObj })

                            await sock.sendMessage(sender,{
                                react:{ text:"✅", key: msgObj.key }
                            })

                            return
                        }
                    }

                }catch(err){
                    console.log("API Failed:",err.message)
                }

            }

            // =====================
            // FALLBACK YT-DLP
            // =====================

            const cmd = `yt-dlp -f mp4 --no-playlist --max-filesize 50M -o "${outputPath}" "${url}"`

            await execPromise(cmd)

            if(fs.existsSync(outputPath)){

                const caption = isBulbul 
                    ? `Ini videonya sayangku, cintaku, bulbul ❤️`
                    : `✅ Nih cuy videonya`;

                await sock.sendMessage(sender,{
                    video: fs.readFileSync(outputPath),
                    caption: caption
                },{ quoted: msgObj })

                await sock.sendMessage(sender,{
                    react:{ text:"✅", key: msgObj.key }
                })

            }else{

                throw new Error("Download gagal")

            }

        }catch(err){

            console.log(err)

            const errMsg = isBulbul 
                ? `Maaf ya sayangku bulbul, downloadnya gagal...\n${err.message}`
                : `❌ Gagal download\n${err.message}`;

            await sock.sendMessage(sender,{
                text: errMsg
            },{ quoted: msgObj })

            await sock.sendMessage(sender,{
                react:{ text:"❌", key: msgObj.key }
            })

        }finally{

            if(fs.existsSync(outputPath)){
                fs.unlinkSync(outputPath)
            }

        }

    }
}
