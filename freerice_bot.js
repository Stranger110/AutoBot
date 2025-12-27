/**
 * Freerice Universal Bot (Learning Edition)
 * Version: 2.0
 * Features: Math Solver, Dictionary Lookup, Random Delays, Self-Learning
 */
(function () {
    // --- CONFIGURATION ---
    const CONFIG = {
        timeArray: [4, 5, 6, 7, 8, 9],
        autoClick: true
    };

    let isRunning = true;
    const API_BASE = 'https://api.dictionaryapi.dev/api/v2/entries/en/';

    // --- MEMORY SYSTEM ---
    const MEMORY_KEY = 'freerice_memory';
    function loadMemory() {
        try {
            return JSON.parse(localStorage.getItem(MEMORY_KEY) || '{}');
        } catch (e) { return {}; }
    }
    function saveMemory(key, value) {
        const mem = loadMemory();
        if (mem[key] !== value) {
            mem[key] = value;
            localStorage.setItem(MEMORY_KEY, JSON.stringify(mem));
            console.log(`[Bot] Learned: "${key}" -> "${value}"`);
        }
    }
    function getMemory(key) {
        return loadMemory()[key];
    }

    // --- UI OVERLAY ---
    const overlay = document.createElement('div');
    Object.assign(overlay.style, {
        position: 'fixed', bottom: '20px', right: '20px',
        backgroundColor: 'rgba(0,0,0,0.85)', color: '#00ff00',
        padding: '15px', borderRadius: '8px', zIndex: '99999',
        fontFamily: 'monospace', fontSize: '14px', pointerEvents: 'none',
        boxShadow: '0 4px 6px rgba(0,0,0,0.3)', width: '250px'
    });
    overlay.innerHTML = `
        <strong>🤖 Universal Bot v2</strong><br>
        Status: <span id="bot-status">Idle</span><br>
        <span style="font-size:11px; color:#aaa;">Learned Words: <span id="mem-count">0</span></span>
    `;
    document.body.appendChild(overlay);

    const updateStatus = (text, color = '#00ff00') => {
        const el = document.getElementById('bot-status');
        if (el) { el.innerText = text; el.style.color = color; }

        const memEl = document.getElementById('mem-count');
        if (memEl) memEl.innerText = Object.keys(loadMemory()).length;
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

    // --- LEARNING LOGIC ---
    function checkCorrection(lastQuestion) {
        // Look for the "Incorrect. The correct answer is: ..." text
        // Usually found in .sr-only or similar elements after an answer
        const feedbackEl = document.querySelector('.sr-only');
        if (feedbackEl && feedbackEl.innerText.includes('Incorrect')) {
            const text = feedbackEl.innerText;
            const match = text.match(/correct answer is:\s*(.*)/i);
            if (match && match[1]) {
                const correctAnswer = match[1].trim().toLowerCase();
                // Remove trailing punctuation if common
                if (correctAnswer.endsWith('.')) {
                    saveMemory(lastQuestion, correctAnswer.slice(0, -1));
                } else {
                    saveMemory(lastQuestion, correctAnswer);
                }
                return true;
            }
        }
        return false;
    }

    // --- MAIN LOOP ---
    async function runBot() {
        console.log("Bot Started...");
        let lastQuestion = null;

        while (isRunning) {
            updateStatus("Scanning...");

            // 1. Check for correction from previous turn
            if (lastQuestion) {
                checkCorrection(lastQuestion);
            }

            await sleep(1000);

            const titleEl = document.querySelector('.card-title');
            if (!titleEl) {
                updateStatus("Waiting...", "yellow");
                await sleep(1000);
                continue;
            }

            const questionText = titleEl.innerText.trim();
            lastQuestion = cleanText(questionText); // Cache for learning

            const btns = Array.from(document.querySelectorAll('.card-button'));
            const options = btns.map(b => ({ el: b, text: b.innerText.trim() }));

            if (options.length === 0) continue;

            let target = null;
            let source = "Guess";

            // A. Check Memory
            const memoryAns = getMemory(lastQuestion);
            if (memoryAns) {
                target = options.find(opt => opt.text.toLowerCase().includes(memoryAns) || memoryAns.includes(opt.text.toLowerCase()));
                if (target) source = "Memory";
            }

            // B. Check Math
            if (!target) {
                let mathResult = solveMath(questionText);
                if (mathResult !== null) {
                    target = options.find(opt => parseFloat(opt.text) === mathResult);
                    if (target) source = "Math";
                }
            }

            // C. Check Dictionary
            if (!target) {
                updateStatus(`Lookup: "${lastQuestion}"...`);
                let synonyms = await solveVocab(lastQuestion);
                if (synonyms) {
                    target = options.find(opt => synonyms.includes(opt.text.toLowerCase()));
                    if (!target) target = options.find(opt => synonyms.some(s => s.includes(opt.text.toLowerCase()) || opt.text.toLowerCase().includes(s)));
                    if (target) source = "Dictionary";
                }
            }

            // D. Action
            if (target) {
                updateStatus(`[${source}] ${target.text}`, "#00ff00");
                if (CONFIG.autoClick) target.el.click();
            } else {
                const random = options[Math.floor(Math.random() * options.length)];
                updateStatus(`Guessing: ${random.text}`, "orange");
                if (CONFIG.autoClick) random.el.click();
            }

            // Random delay
            const seconds = CONFIG.timeArray[Math.floor(Math.random() * CONFIG.timeArray.length)];
            updateStatus(`Thinking (${seconds}s)...`, "#aaaaaa");
            await sleep(seconds * 1000);
        }
    }

    window.stopBot = () => { isRunning = false; overlay.remove(); console.log("Bot stopped"); };
    runBot();
})();
