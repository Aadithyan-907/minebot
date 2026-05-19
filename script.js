document.addEventListener('DOMContentLoaded', () => {
  // Theme toggle handling
  const themeBtn = document.getElementById('themeToggle');
  const root = document.documentElement;
  const currentTheme = localStorage.getItem('theme') || 'dark';
  root.setAttribute('data-theme', currentTheme);
  themeBtn.addEventListener('click', () => {
    const newTheme = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', newTheme);
    localStorage.setItem('theme', newTheme);
  });
    const spawnForm = document.getElementById('spawnForm');
    const spawnMessage = document.getElementById('spawnMessage');
    const botsGrid = document.getElementById('botsGrid');

    // Load active bots on page load
    fetchBots();

    spawnForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const host = document.getElementById('host').value.trim();
        const port = document.getElementById('port').value.trim();
        const botName = document.getElementById('botName').value.trim();
        spawnMessage.classList.add('hidden');
        try {
            const res = await fetch('/api/spawn', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ host, port: port ? Number(port) : undefined, botName })
            });
            const data = await res.json();
            if (res.ok) {
                spawnMessage.textContent = data.message || 'Bot spawning...';
                spawnMessage.className = 'message success';
                spawnMessage.classList.remove('hidden');
                // refresh bot list after a short delay
                setTimeout(fetchBots, 2000);
            } else {
                spawnMessage.textContent = data.error || 'Failed to spawn bot';
                spawnMessage.className = 'message error';
                spawnMessage.classList.remove('hidden');
            }
        } catch (err) {
            spawnMessage.textContent = 'Network error: ' + err.message;
            spawnMessage.className = 'message error';
            spawnMessage.classList.remove('hidden');
        }
    });

    async function fetchBots() {
        try {
            const res = await fetch('/api/bots');
            const bots = await res.json();
            renderBots(bots);
        } catch (err) {
            console.error('Failed to fetch bots', err);
        }
    }

    function renderBots(bots) {
        botsGrid.innerHTML = '';
        if (bots.length === 0) {
            botsGrid.innerHTML = '<p class="empty-state">No active bots. Spawn one above!</p>';
            return;
        }
        bots.forEach(bot => {
            const card = document.createElement('div');
            card.className = 'bot-card';
            const name = document.createElement('h3');
            name.textContent = bot.name;
            const status = document.createElement('p');
            status.textContent = `Status: ${bot.status}`;
            const hostInfo = document.createElement('p');
            hostInfo.textContent = `Server: ${bot.host}:${bot.port || 25565}`;
            const stopBtn = document.createElement('button');
            stopBtn.textContent = 'Stop Bot';
            stopBtn.addEventListener('click', () => stopBot(bot.name));
            card.append(name, status, hostInfo, stopBtn);
            botsGrid.appendChild(card);
        });
    }

    async function stopBot(name) {
        try {
            const res = await fetch('/api/stop', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ botName: name })
            });
            const data = await res.json();
            if (res.ok) {
                alert(data.message);
            } else {
                alert(data.error || 'Failed to stop bot');
            }
            fetchBots();
        } catch (err) {
            alert('Network error: ' + err.message);
        }
    }
});
