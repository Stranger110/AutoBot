/**
 * Freerice Universal Bot (Human-like Random Delay)
 * Version: 1.3
 */
(function () {
    // --- CONFIGURATION ---
    const CONFIG = {
        // The bot will randomly pick one of these times (in seconds) to wait before answering
        timeArray: [4, 5, 6, 7, 8, 9],
        autoClick: true
    };

    let isRunning = true;
    const API_BASE = 'https://api.dictionaryapi.dev/api/v2/entries/en/';

    // UI Overlay
    const overlay = document.createElement('div');
    Object.assign(overlay.style, {
        position: 'fixed', bottom: '20px', right: '20px',
        backgroundColor: 'rgba(0,0,0,0.85)', color: '#00ff00',
        padding: '15px', borderRadius: '8px', zIndex: '99999',
        fontFamily: 'monospace', fontSize: '14px', pointerEvents: 'none',
        boxShadow: '0 4px 6px rgba(0,0,0,0.3)'
    });
    overlay.innerHTML = '<strong>🤖 Universal Bot</strong><br>Status: <span id="bot-status">Idle</span>';
    document.body.appendChild(overlay);

    const updateStatus = (text, color = '#00ff00') => {
        const el = document.getElementById('bot-status');
        if (el) { el.innerText = text; el.style.color = color; }
    };

    const sleep = (ms) => new Promise(r => setTimeout(r, ms));
    const cleanText = (text) => text ? text.toLowerCase().replace(' means:', '').replace(' means', '').replace('=', '').trim() : '';

    // --- SOLVERS ---
    function solveMath(text) {
        let expression = text.toLowerCase().replace(/x/g, '*').replace(/=/g, '').trim();
        if (/^[\d\s\+\-\*\/\(\)\.]+$/.test(expression)) {
            try { return Function('"use strict";return (' + expression + ')')(); } catch (e) { return null; }
        }
        return null;
    }

    async function solveVocab(word) {
        try {
            const res = await fetch(API_BASE + word);
            if (!res.ok) return null;
            const data = await res.json();
            const synonyms = new Set();
            data.forEach(entry => {
                (entry.meanings || []).forEach(m => {
                    (m.synonyms || []).forEach(s => synonyms.add(s.toLowerCase()));
                    (m.definitions || []).forEach(d => {
                        (d.synonyms || []).forEach(s => synonyms.add(s.toLowerCase()));
                    });
                });
            });
            return Array.from(synonyms);
        } catch (e) { return null; }
    }

    // --- MAIN LOOP ---
    async function runBot() {
        console.log("Bot Started...");
        while (isRunning) {
            updateStatus("Scanning...");
            await sleep(1000);

            const titleEl = document.querySelector('.card-title');
            if (!titleEl) {
                updateStatus("Waiting...", "yellow");
                await sleep(1000);
                continue;
            }

            const questionText = titleEl.innerText.trim();
            const btns = Array.from(document.querySelectorAll('.card-button'));
            const options = btns.map(b => ({ el: b, text: b.innerText.trim() }));

            if (options.length === 0) continue;

            let target = null;
            let mathResult = solveMath(questionText);

            if (mathResult !== null) {
                updateStatus(`Math: ${questionText} -> ${mathResult}`, "#00ffff");
                target = options.find(opt => parseFloat(opt.text) === mathResult);
            } else {
                let word = cleanText(questionText);
                updateStatus(`Vocab: Looking up "${word}"...`);
                let synonyms = await solveVocab(word);

                if (synonyms) {
                    target = options.find(opt => synonyms.includes(opt.text.toLowerCase()));
                    if (!target) target = options.find(opt => synonyms.some(s => s.includes(opt.text.toLowerCase()) || opt.text.toLowerCase().includes(s)));
                }
            }

            if (target) {
                updateStatus(`Found: ${target.text}`, "#00ff00");
                if (CONFIG.autoClick) target.el.click();
            } else {
                const random = options[Math.floor(Math.random() * options.length)];
                updateStatus(`Guessing: ${random.text}`, "orange");
                if (CONFIG.autoClick) random.el.click();
            }

            // Random delay from the specific array [4, 5, 6, 7, 8, 9]
            const seconds = CONFIG.timeArray[Math.floor(Math.random() * CONFIG.timeArray.length)];
            updateStatus(`Thinking (${seconds}s)...`, "#aaaaaa");
            await sleep(seconds * 1000);
        }
    }

    window.stopBot = () => { isRunning = false; overlay.remove(); console.log("Bot stopped"); };
    runBot();
})();
