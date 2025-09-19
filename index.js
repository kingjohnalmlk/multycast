const { Client } = require('discord.js')
const dotenv = require('dotenv')
const { EmbedBuilder } = require('discord.js')
const db = require('pro.db')
const chalk = require('chalk')
dotenv.config()
const client = new Client({
    intents: [
        "Guilds",
        "GuildMembers",
        "GuildInvites",
        "GuildPresences",
        "MessageContent",
        "GuildMessages",
        "DirectMessages",
        "DirectMessageTyping",
    ],
    partials: [ 'CHANNEL', 'GUILD_MEMBER', 'MESSAGE', 'REACTION', 'USER' ],
})

const Prefix = process.env.PREFIX
client.on('ready', () => {  
    console.log(chalk.green.bold('Bot is ready'), chalk.blue(client.user.id))
})

client.on('messageCreate', async Message => {
    if (!Message.content.startsWith(Prefix + 'bc')) return;
    if (![process.env.OWNERS].includes(Message.author.id)) return;

    const args = Message.content.slice(Prefix.length).trim().split(/ +/);
    const messageSend = args.slice(1).join(' ');
    
    if (!messageSend) {
        return Message.reply('Please provide a message to broadcast.');
    }

    const tokens = await db.get('tokens') || [];
    if (tokens.length === 0) {
        return Message.reply('No tokens available for broadcasting.');
    }

    const guild = Message.guild;
    const members = await guild.members.fetch();
    const humanMembers = members.filter(member => !member.user.bot);
    const memberCount = humanMembers.size;

    const membersPerBot = Math.ceil(memberCount / tokens.length);

    let totalSent = 0;
    const botStats = tokens.map((_, index) => ({ botIndex: index + 1, sent: 0, total: 0 }));

    const statusMessage = await Message.channel.send('Broadcasting in progress...');

    const updateStatus = async () => {
        const statsMessage = botStats.map(stat => `bot ${stat.botIndex} : ${stat.sent}/${stat.total}`).join('\n');
        const embed = new EmbedBuilder()
            .setColor('#0099ff')
            .setTitle('Broadcast in Progress')
            .setDescription(`Total members: ${memberCount}\nTotal sent: ${totalSent}`)
            .addFields(
                { name: 'Detailed Stats', value: statsMessage }
            )
            .setTimestamp();

        await statusMessage.edit({ content: 'Broadcasting in progress...', embeds: [embed] });
    };

    const tokenClients = await Promise.all(tokens.map(async (token, index) => {
        const tokenClient = new Client({
            intents: [
                "Guilds",
                "GuildMembers",
                "GuildMessages",
                "DirectMessages",
            ],
        });

        try {
            await tokenClient.login(token);
            const startIndex = index * membersPerBot;
            const endIndex = Math.min((index + 1) * membersPerBot, memberCount);
            const botMembers = Array.from(humanMembers.values()).slice(startIndex, endIndex);
            botStats[index].total = botMembers.length;

            return { client: tokenClient, members: botMembers, index };
        } catch (error) {
            console.error(chalk.red(`Failed to login with token: ${error.message}`));
            return null;
        }
    }));

    const validClients = tokenClients.filter(client => client !== null);

    await Promise.all(validClients.map(async ({ client, members, index }) => {
        for (const member of members) {
            try {
                const user = await client.users.fetch(member.id);
                await user.send(messageSend);
                botStats[index].sent++;
                totalSent++;

                if (totalSent % 10 === 0) {
                    await updateStatus();
                }
            } catch (error) {
                console.error(chalk.yellow(`Failed to send message to ${member.user.tag}: ${error.message}`));
            }
        }
        client.destroy();
    }));

    await updateStatus();

    const finalEmbed = new EmbedBuilder()
        .setColor('#00FF00')
        .setTitle('Broadcast Completed')
        .setDescription(`Total members: ${memberCount}\nTotal sent: ${totalSent}\nUsing ${validClients.length} tokens.`)
        .addFields(
            { name: 'Final Stats', value: botStats.map(stat => `bot ${stat.botIndex} : ${stat.sent}/${stat.total}`).join('\n') }
        )
        .setTimestamp();

    await statusMessage.edit({ content: 'Broadcast completed.', embeds: [finalEmbed] });
});


client.on('messageCreate', async Message => {
    if (!Message.content.startsWith(Prefix + 'obc')) return;
    if (![process.env.OWNERS].includes(Message.author.id)) return;
    const args = Message.content.slice(Prefix.length).trim().split(/ +/);
    const messageSend = args.slice(1).join(' ');
    
    if (!messageSend) {
        return Message.reply('Please provide a message to broadcast.');
    }

    const tokens = await db.get('tokens') || [];
    if (tokens.length === 0) {
        return Message.reply('No tokens available for broadcasting.');
    }

    const guild = Message.guild;
    const members = await guild.members.fetch();
    const onlineMembers = members.filter(member => !member.user.bot && ['online', 'idle', 'dnd'].includes(member.presence?.status));
    const memberCount = onlineMembers.size;

    const membersPerBot = Math.ceil(memberCount / tokens.length);

    let totalSent = 0;
    const botStats = tokens.map((_, index) => ({ botIndex: index + 1, sent: 0, total: 0 }));

    const statusMessage = await Message.channel.send('Broadcasting to online members in progress...');

    const updateStatus = async () => {
        const statsMessage = botStats.map(stat => `bot ${stat.botIndex} : ${stat.sent}/${stat.total}`).join('\n');
        const embed = new EmbedBuilder()
            .setColor('#0099ff')
            .setTitle('Broadcast to Online Members in Progress')
            .setDescription(`Total online members: ${memberCount}\nTotal sent: ${totalSent}`)
            .addFields(
                { name: 'Detailed Stats', value: statsMessage }
            )
            .setTimestamp();

        await statusMessage.edit({ content: 'Broadcasting to online members in progress...', embeds: [embed] });
    };

    const tokenClients = await Promise.all(tokens.map(async (token, index) => {
        const tokenClient = new Client({
            intents: [
                "Guilds",
                "GuildMembers",
                "GuildMessages",
                "DirectMessages",
                "GuildPresences",
            ],
        });

        try {
            await tokenClient.login(token);
            const startIndex = index * membersPerBot;
            const endIndex = Math.min((index + 1) * membersPerBot, memberCount);
            const botMembers = Array.from(onlineMembers.values()).slice(startIndex, endIndex);
            botStats[index].total = botMembers.length;

            return { client: tokenClient, members: botMembers, index };
        } catch (error) {
            console.error(chalk.red(`Failed to login with token: ${error.message}`));
            return null;
        }
    }));

    const validClients = tokenClients.filter(client => client !== null);

    await Promise.all(validClients.map(async ({ client, members, index }) => {
        for (const member of members) {
            try {
                const user = await client.users.fetch(member.id);
                await user.send(messageSend);
                botStats[index].sent++;
                totalSent++;

                if (totalSent % 10 === 0) {
                    await updateStatus();
                }
            } catch (error) {
                console.error(chalk.yellow(`Failed to send message to ${member.user.tag}: ${error.message}`));
            }
        }
        client.destroy();
    }));

    await updateStatus();

    const finalEmbed = new EmbedBuilder()
        .setColor('#00FF00')
        .setTitle('Broadcast to Online Members Completed')
        .setDescription(`Total online members: ${memberCount}\nTotal sent: ${totalSent}\nUsing ${validClients.length} tokens.`)
        .addFields(
            { name: 'Final Stats', value: botStats.map(stat => `bot ${stat.botIndex} : ${stat.sent}/${stat.total}`).join('\n') }
        )
        .setTimestamp();

    await statusMessage.edit({ content: 'Broadcast to online members completed.', embeds: [finalEmbed] });
});

client.on('messageCreate', async Message => {
    if (Message.content.startsWith(Prefix + 'add-tokens')) {
    if (![process.env.OWNERS].includes(Message.author.id)) return;
        const args = Message.content.slice(Prefix.length).trim().split(/ +/)
        const tokens = args.slice(1).join(' ')
        const tokenArray = tokens.split('\n').map(token => token.trim());
        const validTokens = [];

        for (const token of tokenArray) {
            try {
                const clientTest = new Client({
                    intents: [
                        "Guilds",
                        "GuildMembers",
                        "GuildInvites",
                        "GuildPresences",
                        "MessageContent",
                        "GuildMessages",
                        "DirectMessages",
                        "DirectMessageTyping",
                    ],
                    partials: [ 'CHANNEL', 'GUILD_MEMBER', 'MESSAGE', 'REACTION', 'USER' ],
                });

                await clientTest.login(token);
                console.log(chalk.green(`Token ${token} is valid`));
                validTokens.push(token);
                await db.push('tokens', token);
                clientTest.destroy();
            } catch (error) {
                console.error(chalk.red(`Token ${token} is invalid:`, error.message));
            }
        }

        const addedCount = validTokens.length;
        const invalidCount = tokenArray.length - addedCount;

        Message.reply({ 
            content: `Added ${addedCount} valid token(s). ${invalidCount} token(s) were invalid.`, 
            ephemeral: true 
        });
    }
});

client.on('messageCreate', async Message => {
    if (Message.content.startsWith(Prefix + 'links')) {
    if (![process.env.OWNERS].includes(Message.author.id)) return;
        try {
            const tokens = await db.get('tokens') || [];
            let allLinks = [];

            for (const token of tokens) {
                try {
                    const tempClient = new Client({
                        intents: [
                            "Guilds",
                            "GuildMessages",
                        ]
                    });

                    await tempClient.login(token);
                    const user = tempClient.user;
                    const botInviteLink = `https://discord.com/oauth2/authorize?client_id=${user.id}&permissions=8&scope=bot`;
                    allLinks.push(`Bot ${user.tag}: ${botInviteLink}`);

                    tempClient.destroy();
                } catch (error) {
                    console.error(chalk.red(`Error fetching link for token: ${error.message}`));
                }
            }

            const linksMessage = allLinks.length > 0 
                ? `Here are the invite links for the bots:\n${allLinks.join('\n')}`
                : 'No bot invite links found.';

            await Message.reply({ content: linksMessage, split: true });
        } catch (error) {
            console.error(chalk.red('Error in links command:', error));
            await Message.reply('An error occurred while fetching the bot links.');
        }
    }
});


client.on('ready', async () => {

    try {
        const tokens = await db.get('tokens') || [];
        for (const token of tokens) {
            try {
                const tempClient = new Client({
                    intents: [
                        "Guilds",
                        "GuildMessages",
                    ]
                });
                tempClient.on('ready', () => {
                    tempClient.user.setStatus(process.env.BOTS_STATUS)
                    tempClient.user.setActivity(process.env.BOTS_ACTIVE)
                })
                await tempClient.login(token);
                console.log(chalk.cyan(`Bot ${tempClient.user.tag} is now online.`));
            } catch (error) {
                console.error(chalk.red(`Error logging in bot with token: ${error.message}`));
            }
        }
    } catch (error) {
        console.error(chalk.red('Error bringing bots online:', error));
    }
})


client.login(process.env.TOKEN)