const express = require('express');
const mineflayer = require('mineflayer');
const { pathfinder, Movements, goals } = require('mineflayer-pathfinder');
const pvp = require('mineflayer-pvp').plugin;
const autoeat = require('mineflayer-auto-eat').plugin;
const armorManager = require('mineflayer-armor-manager');
const collectBlock = require('mineflayer-collectblock').plugin;

const app = express();
const port = 3000;

app.use(express.json());
app.use(express.static('public'));

const bots = {}; // Store active bots

app.post('/api/spawn', (req, res) => {
    const { host, port: serverPort, botName } = req.body;

    if (!host || !botName) {
        return res.status(400).json({ error: 'Host and Bot Name are required.' });
    }

    if (bots[botName]) {
        return res.status(400).json({ error: 'A bot with this name is already active.' });
    }

    try {
        const bot = mineflayer.createBot({
            host: host,
            port: serverPort ? parseInt(serverPort) : 25565,
            username: botName
        });

        // Load plugins
        bot.loadPlugin(pathfinder);
        bot.loadPlugin(pvp);
        bot.loadPlugin(autoeat);
        bot.loadPlugin(armorManager);
        bot.loadPlugin(collectBlock);

        bots[botName] = { status: 'Connecting...', host, port: serverPort, botInstance: bot };

        bot.on('spawn', () => {
            console.log(`Bot ${botName} spawned!`);
            bots[botName].status = 'Online';
            
            // Auto eat configuration
            bot.autoEat.options = {
                priority: 'foodPoints',
                startAt: 14,
                bannedFood: []
            };
        });

        bot.on('chat', (username, message) => {
            if (username === bot.username) return;

            // Command: fight me <BotName>
            if (message === `fight me ${bot.username}`) {
                const player = bot.players[username];
                if (!player || !player.entity) {
                    bot.chat("I can't see you!");
                    return;
                }
                bot.chat("En garde!");
                bot.pvp.attack(player.entity);
            }

            // Command: guard <BotName>
            if (message === `guard ${bot.username}`) {
                const player = bot.players[username];
                if (!player || !player.entity) {
                    bot.chat("I can't see you!");
                    return;
                }
                bot.chat("I will guard you!");
                bot.pvp.stop();
                const mcData = require('minecraft-data')(bot.version);
                const defaultMove = new Movements(bot, mcData);
                bot.pathfinder.setMovements(defaultMove);
                bot.pathfinder.setGoal(new goals.GoalFollow(player.entity, 2), true);
            }

            // Command: Help <BotName>
            if (message === `Help ${bot.username}`) {
                bot.chat("Commands: fight me, guard, Help, Hi, sleep, collect diamond");
            }

            // Command: Hi <BotName>
            if (message === `Hi ${bot.username}`) {
                const ping = bot.player ? bot.player.ping : 'unknown';
                bot.chat(`Hello ${username}! My ping is ${ping}ms.`);
            }

            // Command: sleep
            if (message === 'sleep' && message.includes(bot.username)) {
                // simple sleep command logic would go here
                // Note: "sleep" was requested, not specific to bot name, but usually it's better to target.
            }
            if (message === `sleep ${bot.username}`) {
                const bed = bot.findBlock({
                    matching: block => bot.isABed(block)
                });
                if (bed) {
                    bot.sleep(bed).catch(err => bot.chat("Can't sleep: " + err.message));
                } else {
                    bot.chat("I can't find a bed nearby!");
                }
            }

            // Command: collect diamond <BotName>
            if (message === `collect diamond ${bot.username}`) {
                bot.chat("Looking for nearby diamond blocks/ores...");
                const mcData = require('minecraft-data')(bot.version);
                const blocks = [
                    mcData.blocksByName.diamond_ore?.id,
                    mcData.blocksByName.deepslate_diamond_ore?.id,
                    mcData.blocksByName.diamond_block?.id
                ].filter(id => id !== undefined);

                if (blocks.length === 0) {
                    bot.chat("Diamond block data not found for this version.");
                    return;
                }

                const target = bot.findBlock({
                    matching: blocks,
                    maxDistance: 64
                });

                if (target) {
                    bot.collectBlock.collect(target, err => {
                        if (err) {
                            bot.chat("Failed to collect diamond: " + err.message);
                        } else {
                            bot.chat("Collected a diamond block!");
                        }
                    });
                } else {
                    bot.chat("No diamond blocks found nearby. Note: I only see blocks that are exposed/nearby.");
                }
            }
        });

        bot.on('error', (err) => {
            console.error(`Bot ${botName} error:`, err);
            if (bots[botName]) bots[botName].status = `Error: ${err.message}`;
        });

        bot.on('end', () => {
            console.log(`Bot ${botName} disconnected.`);
            if (bots[botName]) bots[botName].status = 'Offline';
        });

        res.json({ success: true, message: `Bot ${botName} is starting...` });

    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Failed to create bot: ' + err.message });
    }
});

app.get('/api/bots', (req, res) => {
    const botsList = Object.keys(bots).map(name => ({
        name,
        host: bots[name].host,
        port: bots[name].port,
        status: bots[name].status
    }));
    res.json(botsList);
});

app.post('/api/stop', (req, res) => {
    const { botName } = req.body;
    if (bots[botName] && bots[botName].botInstance) {
        bots[botName].botInstance.quit();
        delete bots[botName];
        res.json({ success: true, message: `Bot ${botName} stopped.` });
    } else {
        res.status(404).json({ error: 'Bot not found.' });
    }
});

app.listen(port, () => {
    console.log(`Minecraft Bot Web Host running at http://localhost:${port}`);
});
