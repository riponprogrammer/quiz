// App State and Processing Logic

// --- SECURE STATE CONFIGURATION ---
let state = {
    apiKey: '',
    currentQuiz: [],
    userAnswers: [], // Indices of answers selected
    activeQuestionIndex: 0,
    originalConfig: {
        topic: '',
        difficulty: '',
        count: '5',
        type: 'Multiple Choice (4 options)',
        lang: 'English'
    }
};

// --- DOM REFERENCE DEFINITIONS ---
const stepApi = document.getElementById('step-api');
const stepDashboard = document.getElementById('step-dashboard');
const stepLoading = document.getElementById('step-loading');
const stepQuiz = document.getElementById('step-quiz');
const stepResults = document.getElementById('step-results');

const apiKeyInput = document.getElementById('api-key-input');
const togglePasswordBtn = document.getElementById('toggle-password-btn');
const eyeIcon = document.getElementById('eye-icon');
const saveApiBtn = document.getElementById('save-api-btn');
const apiNotification = document.getElementById('api-notification');
const apiStatusBadge = document.getElementById('api-status-badge');
const resetApiBtn = document.getElementById('reset-api-btn');

const quizTopic = document.getElementById('quiz-topic');
const quizDifficulty = document.getElementById('quiz-difficulty');
const quizCount = document.getElementById('quiz-count');
const quizType = document.getElementById('quiz-type');
const quizLang = document.getElementById('quiz-lang');
const generateBtn = document.getElementById('generate-btn');
const dashNotification = document.getElementById('dash-notification');

const quizTopicDisplay = document.getElementById('quiz-topic-display');
const quizTitleDisplay = document.getElementById('quiz-title-display');
const quizProgressText = document.getElementById('quiz-progress-text');
const quizProgressBar = document.getElementById('quiz-progress-bar');
const currentQuestionText = document.getElementById('current-question-text');
const optionsGrid = document.getElementById('options-grid');
const quizNextBtn = document.getElementById('quiz-next-btn');
const quizExitBtn = document.getElementById('quiz-exit-btn');

const scoreFraction = document.getElementById('score-fraction');
const scorePercent = document.getElementById('score-percent');
const scoreEmojiBadge = document.getElementById('score-emoji-badge');
const scoreFeedbackHeadline = document.getElementById('score-feedback-headline');
const scoreFeedbackDesc = document.getElementById('score-feedback-desc');
const breakdownList = document.getElementById('breakdown-list');
const restartBtn = document.getElementById('restart-btn');
const retrySameBtn = document.getElementById('retry-same-btn');

// Modals DOM
const customModalBackdrop = document.getElementById('custom-modal-backdrop');
const customModalBox = document.getElementById('custom-modal-box');
const modalIconWrapper = document.getElementById('modal-icon-wrapper');
const modalTitle = document.getElementById('modal-title');
const modalMessage = document.getElementById('modal-message');
const modalButtonsContainer = document.getElementById('modal-buttons-container');

// --- EVENT HANDLERS ---

// Check if API Key exists in session storage already
window.addEventListener('DOMContentLoaded', () => {
    const savedKey = sessionStorage.getItem('WIZARD_API_KEY');
    if (savedKey) {
        applyApiKey(savedKey);
    }
});

// Toggle Key Visibility
togglePasswordBtn.addEventListener('click', () => {
    const isPassword = apiKeyInput.type === 'password';
    apiKeyInput.type = isPassword ? 'text' : 'password';
    eyeIcon.className = isPassword ? 'fa-regular fa-eye-slash' : 'fa-regular fa-eye';
});

// Save and validation key callback
saveApiBtn.addEventListener('click', () => {
    const rawKey = apiKeyInput.value.trim();
    if (!rawKey) {
        showNotification(apiNotification, 'danger', 'Please enter an API Key to continue.');
        return;
    }
    if (!rawKey.startsWith('AIzaSy')) {
        showNotification(apiNotification, 'warning', 'Invalid structure. Gemini API keys generally begin with "AIzaSy". Proceeding with caution.');
    }
    
    applyApiKey(rawKey);
    showNotification(apiNotification, 'success', 'API Key applied successfully!');
    setTimeout(() => {
        transitionScreen(stepApi, stepDashboard);
    }, 800);
});

// Reset API Key option
resetApiBtn.addEventListener('click', () => {
    sessionStorage.removeItem('WIZARD_API_KEY');
    state.apiKey = '';
    apiKeyInput.value = '';
    apiStatusBadge.className = 'api-status';
    apiStatusBadge.innerHTML = `<span class="pulse-dot"></span>API Key Needed`;
    resetApiBtn.classList.add('hidden');
    transitionScreen(null, stepApi);
});

// Generate Quiz Event Handler
generateBtn.addEventListener('click', async () => {
    const topic = quizTopic.value.trim();
    if (!topic) {
        showNotification(dashNotification, 'danger', 'Please provide a valid topic, context, or theme.');
        return;
    }

    state.originalConfig = {
        topic: topic,
        difficulty: quizDifficulty.value,
        count: quizCount.value,
        type: quizType.value,
        lang: quizLang.value
    };

    await triggerQuizGeneration();
});

// Abort Game Engine
quizExitBtn.addEventListener('click', () => {
    showCustomConfirm(
        "Exit Current Quiz", 
        "Are you sure you want to abort? All current progress on this active assessment will be discarded.", 
        () => {
            transitionScreen(stepQuiz, stepDashboard);
        }
    );
});

// Proceed to next question / submit
quizNextBtn.addEventListener('click', () => {
    const selectedOption = document.querySelector('.quiz-option-active');
    if (!selectedOption) return;

    const selectedIndex = parseInt(selectedOption.getAttribute('data-index'));
    state.userAnswers.push(selectedIndex);

    if (state.activeQuestionIndex + 1 < state.currentQuiz.length) {
        state.activeQuestionIndex++;
        renderQuestion();
    } else {
        renderResults();
    }
});

// Reset app to parameters Screen
restartBtn.addEventListener('click', () => {
    transitionScreen(stepResults, stepDashboard);
});

// Retry same cached configuration
retrySameBtn.addEventListener('click', () => {
    state.userAnswers = [];
    state.activeQuestionIndex = 0;
    transitionScreen(stepResults, stepQuiz);
    renderQuestion();
});

// --- CORE FUNCTIONS AND UTILITIES ---

function applyApiKey(key) {
    state.apiKey = key;
    sessionStorage.setItem('WIZARD_API_KEY', key);
    apiStatusBadge.className = 'api-status connected';
    apiStatusBadge.innerHTML = `<span class="pulse-dot"></span>API Key Connected`;
    resetApiBtn.classList.remove('hidden');
    
    // Auto skip screen setup if we are in initial screen
    if (!stepApi.classList.contains('hidden')) {
        transitionScreen(stepApi, stepDashboard);
    }
}

function setTopic(text) {
    quizTopic.value = text;
}

function transitionScreen(fromScreen, toScreen) {
    // Smooth utility fade transition
    const allScreens = [stepApi, stepDashboard, stepLoading, stepQuiz, stepResults];
    allScreens.forEach(screen => {
        screen.classList.add('hidden');
    });
    toScreen.classList.remove('hidden');
}

function showNotification(container, level, text) {
    container.classList.remove('hidden', 'danger', 'warning', 'success');
    
    let icon = '';
    if (level === 'danger') {
        icon = '<i class="fa-solid fa-circle-exclamation"></i>';
    } else if (level === 'warning') {
        icon = '<i class="fa-solid fa-triangle-exclamation"></i>';
    } else {
        icon = '<i class="fa-solid fa-circle-check"></i>';
    }

    container.className = `notification-box ${level}`;
    container.innerHTML = `${icon} <span>${text}</span>`;
}

// --- CUSTOM MODALS LAYER SYSTEM (Alert / Confirm Box replacements) ---

function showCustomAlert(title, message, theme = 'danger') {
    modalTitle.textContent = title;
    modalMessage.textContent = message;

    // Configure Icon Theme
    if (theme === 'danger') {
        modalIconWrapper.className = 'modal-icon danger';
        modalIconWrapper.innerHTML = '<i class="fa-solid fa-circle-exclamation"></i>';
    } else if (theme === 'success') {
        modalIconWrapper.className = 'modal-icon success';
        modalIconWrapper.innerHTML = '<i class="fa-solid fa-circle-check"></i>';
    } else {
        modalIconWrapper.className = 'modal-icon warning';
        modalIconWrapper.innerHTML = '<i class="fa-solid fa-triangle-exclamation"></i>';
    }

    // Create buttons
    modalButtonsContainer.innerHTML = '';
    const okBtn = document.createElement('button');
    okBtn.className = 'btn btn-primary';
    okBtn.textContent = 'Acknowledge';
    okBtn.addEventListener('click', closeCustomModal);
    modalButtonsContainer.appendChild(okBtn);

    openCustomModal();
}

function showCustomConfirm(title, message, onConfirm) {
    modalTitle.textContent = title;
    modalMessage.textContent = message;
    modalIconWrapper.className = 'modal-icon confirm';
    modalIconWrapper.innerHTML = '<i class="fa-solid fa-circle-question"></i>';

    // Create confirm buttons
    modalButtonsContainer.innerHTML = '';
    
    const cancelBtn = document.createElement('button');
    cancelBtn.className = 'btn btn-secondary';
    cancelBtn.textContent = 'Cancel';
    cancelBtn.addEventListener('click', closeCustomModal);

    const confirmBtn = document.createElement('button');
    confirmBtn.className = 'btn btn-primary';
    confirmBtn.style.background = 'var(--danger)';
    confirmBtn.textContent = 'Confirm';
    confirmBtn.addEventListener('click', () => {
        closeCustomModal();
        onConfirm();
    });

    modalButtonsContainer.appendChild(cancelBtn);
    modalButtonsContainer.appendChild(confirmBtn);

    openCustomModal();
}

function openCustomModal() {
    customModalBackdrop.classList.remove('hidden');
    setTimeout(() => {
        customModalBox.classList.add('active');
    }, 10);
}

function closeCustomModal() {
    customModalBox.classList.remove('active');
    setTimeout(() => {
        customModalBackdrop.classList.add('hidden');
    }, 200);
}

// --- GEMINI API ADAPTATION LOGIC ---

async function triggerQuizGeneration() {
    transitionScreen(stepDashboard, stepLoading);
    
    const p = state.originalConfig;
    
    // Precise instructions for structuring JSON responses without markdown syntax wrapper
    const systemPrompt = "You are a professional educational assessment developer. Your role is to generate precise, factual, challenging quiz assessments based strictly on the parameters requested. You must always return responses as JSON array objects matching the exact formatting properties requested.";

    const userPrompt = `Generate a dynamic quiz based on the following specific requirements:
    - Topic: "${p.topic}"
    - Target Difficulty: "${p.difficulty}"
    - Number of Questions Required: ${p.count}
    - Question Structure: "${p.type}"
    - Output Language: "${p.lang}"

    Format structure requirement: You must output a JSON array of objects, containing exactly ${p.count} elements. Every object in the array must comply strictly with this model layout:
    {
        "question": "Clear and detailed question string written in ${p.lang}",
        "options": ["Option 1", "Option 2", "Option 3", "Option 4"], 
        "correctIndex": 0, // Integer referencing the correct element in the options array
        "explanation": "Brief, contextually educational explanation of why the correct option is indeed correct, also detailing the topic framework."
    }

    Note on formatting: If the question structure is 'True or False', provide exactly two options: ["True", "False"].
    Important Rule: Respond containing ONLY the raw, valid JSON array string. No preamble, no postscript, and absolutely NO markdown container indicators such as \`\`\`json. Valid structural JSON compliance is paramount.`;

    let success = false;
    let resultData = null;
    let attempts = 0;
    const maxAttempts = 3;

    while (attempts < maxAttempts && !success) {
        try {
            const response = await fetchWithExponentialBackoff(state.apiKey, systemPrompt, userPrompt);
            const parsedText = parseJSONResponse(response);
            
            if (Array.isArray(parsedText) && parsedText.length > 0) {
                resultData = parsedText;
                success = true;
            } else {
                throw new Error("Parsed data did not yield a valid quiz array structure.");
            }
        } catch (err) {
            attempts++;
            console.error(`Attempt ${attempts} failed:`, err);
            if (attempts >= maxAttempts) {
                transitionScreen(stepLoading, stepDashboard);
                showCustomAlert(
                    "AI Generation Failure",
                    `We encountered an error contacting Gemini API. Details: ${err.message || 'Check your internet connection, confirm your API key credentials are correct, and try again.'}`,
                    'danger'
                );
                return;
            }
        }
    }

    if (success && resultData) {
        state.currentQuiz = resultData;
        state.userAnswers = [];
        state.activeQuestionIndex = 0;
        
        // Switch interface smoothly to interactive Session
        transitionScreen(stepLoading, stepQuiz);
        renderQuestion();
    }
}

// Standard fetch API call wrapper with exponential backoff logic (up to 5 times)
async function fetchWithExponentialBackoff(apiKey, systemInstruction, promptText) {
    // Using stable standard production model endpoint, fallback to older stable branch if needed
    const modelNames = ["gemini-2.5-flash", "gemini-1.5-flash"];
    let fetchError = null;

    for (const modelName of modelNames) {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`;
        const payload = {
            contents: [{ parts: [{ text: promptText }] }],
            systemInstruction: { parts: [{ text: systemInstruction }] }
        };

        let delay = 1000;
        for (let i = 0; i < 3; i++) {
            try {
                const res = await fetch(url, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify(payload)
                });

                if (res.ok) {
                    const json = await res.json();
                    const content = json.candidates?.[0]?.content?.parts?.[0]?.text;
                    if (content) return content;
                    throw new Error("Empty candidate parts from Gemini API response");
                } else {
                    const errDetails = await res.text();
                    throw new Error(`HTTP ${res.status}: ${errDetails}`);
                }
            } catch (e) {
                fetchError = e;
                if (i === 2) break; // Proceed to next model option
                await new Promise(r => setTimeout(r, delay));
                delay *= 2; // exponential backing
            }
        }
    }
    throw fetchError || new Error("Failed to contact Gemini API models.");
}

// Robust parsing of JSON response using boundary bracket indexing
function parseJSONResponse(raw) {
    const cleanStr = raw.trim();
    
    // Look for first '[' and last ']' to extract JSON payload safely
    const startIdx = cleanStr.indexOf('[');
    const endIdx = cleanStr.lastIndexOf(']');
    
    if (startIdx !== -1 && endIdx !== -1 && endIdx > startIdx) {
        const jsonSubstring = cleanStr.substring(startIdx, endIdx + 1);
        return JSON.parse(jsonSubstring.trim());
    }
    
    // Fallback to standard stripping if array brackets are absent
    let rawStripped = cleanStr;
    if (rawStripped.startsWith("```json")) {
        rawStripped = rawStripped.substring(7);
    } else if (rawStripped.startsWith("```")) {
        rawStripped = rawStripped.substring(3);
    }
    if (rawStripped.endsWith("```")) {
        rawStripped = rawStripped.substring(0, rawStripped.length - 3);
    }
    
    return JSON.parse(rawStripped.trim());
}

// --- QUESTION RENDERING ENGINE ---

function renderQuestion() {
    const qIndex = state.activeQuestionIndex;
    const total = state.currentQuiz.length;
    const questionData = state.currentQuiz[qIndex];

    // Render Header metadata Info
    quizTopicDisplay.textContent = state.originalConfig.topic;
    quizTitleDisplay.textContent = `${state.originalConfig.difficulty} Assessment`;
    quizProgressText.textContent = `Question ${qIndex + 1} of ${total}`;
    
    const percentageProgress = ((qIndex + 1) / total) * 100;
    quizProgressBar.style.width = `${percentageProgress}%`;

    // Reset dynamic content parameters
    currentQuestionText.textContent = questionData.question;
    optionsGrid.innerHTML = '';
    quizNextBtn.disabled = true;
    quizNextBtn.className = 'btn btn-secondary';

    // Loop and render option structures
    questionData.options.forEach((option, idx) => {
        const optButton = document.createElement('button');
        optButton.type = 'button';
        optButton.className = 'quiz-opt-btn';
        optButton.setAttribute('data-index', idx);
        
        // Custom indicator node
        const indicator = document.createElement('span');
        indicator.className = 'opt-indicator';
        indicator.textContent = String.fromCharCode(65 + idx); // A, B, C, D...

        const textSpan = document.createElement('span');
        textSpan.className = 'opt-text';
        textSpan.textContent = option;

        optButton.appendChild(indicator);
        optButton.appendChild(textSpan);

        optButton.addEventListener('click', () => {
            selectOption(optButton);
        });

        optionsGrid.appendChild(optButton);
    });
}

function selectOption(selectedElement) {
    // Remove previous active options states
    const options = optionsGrid.querySelectorAll('.quiz-opt-btn');
    options.forEach(opt => {
        opt.classList.remove('quiz-option-active');
    });

    // Assign current selection state styling
    selectedElement.classList.add('quiz-option-active');

    // Active Next Button Action
    quizNextBtn.disabled = false;
    quizNextBtn.className = 'btn btn-primary';
}

// --- RESULTS ANALYSIS GENERATION ---

function renderResults() {
    transitionScreen(stepQuiz, stepResults);

    let score = 0;
    const total = state.currentQuiz.length;

    state.currentQuiz.forEach((q, idx) => {
        if (state.userAnswers[idx] === q.correctIndex) {
            score++;
        }
    });

    const percent = Math.round((score / total) * 100);

    // Populate metadata metrics
    scoreFraction.textContent = `${score}/${total}`;
    scorePercent.textContent = `${percent}% Correct`;

    // Setup dynamic emoji + text feedbacks
    let emoji = '😢';
    let headline = 'Keep Improving!';
    let desc = 'You scored lower than expected on this subject. Review the detailed solutions below and try again!';

    if (percent === 100) {
        emoji = '🏆';
        headline = 'Flawless Masterpiece!';
        desc = 'Absolute perfect execution! You possess flawless comprehension of this topic space.';
    } else if (percent >= 80) {
        emoji = '🎉';
        headline = 'Outstanding Achievement!';
        desc = 'Phenomenal evaluation metrics. You exhibit sound expertise on the subject.';
    } else if (percent >= 60) {
        emoji = '👍';
        headline = 'Well Done!';
        desc = 'You passed the benchmark successfully, although there is room to improve on nuanced criteria.';
    }

    scoreEmojiBadge.textContent = emoji;
    scoreFeedbackHeadline.textContent = headline;
    scoreFeedbackDesc.textContent = desc;

    // Generate breakdown accordion detail row lists
    breakdownList.innerHTML = '';
    state.currentQuiz.forEach((q, idx) => {
        const userAns = state.userAnswers[idx];
        const isCorrect = userAns === q.correctIndex;

        const wrapper = document.createElement('div');
        wrapper.className = `breakdown-item ${isCorrect ? 'correct' : 'incorrect'}`;

        // Status indicator
        const headerRow = document.createElement('div');
        headerRow.className = 'breakdown-item-header';

        const badge = document.createElement('span');
        badge.className = `status-badge ${isCorrect ? 'correct' : 'incorrect'}`;
        badge.innerHTML = isCorrect ? '<i class="fa-solid fa-check"></i> Correct' : '<i class="fa-solid fa-xmark"></i> Incorrect';

        const questionText = document.createElement('h4');
        questionText.className = 'breakdown-item-title';
        questionText.textContent = `${idx + 1}. ${q.question}`;

        headerRow.appendChild(questionText);
        headerRow.appendChild(badge);
        wrapper.appendChild(headerRow);

        // Options explanation section
        const comparisonBlock = document.createElement('div');
        comparisonBlock.className = 'comparison-container';

        const userText = document.createElement('div');
        userText.className = `selection-row ${isCorrect ? 'correct-selection' : 'wrong-selection'}`;
        userText.innerHTML = `<strong>Your Selection:</strong> ${q.options[userAns] || 'None'}`;
        comparisonBlock.appendChild(userText);

        if (!isCorrect) {
            const correctText = document.createElement('div');
            correctText.className = 'selection-row correct-selection';
            correctText.innerHTML = `<strong>Correct Answer:</strong> ${q.options[q.correctIndex]}`;
            comparisonBlock.appendChild(correctText);
        }

        wrapper.appendChild(comparisonBlock);

        // Explanation Paragraph panel
        const expBox = document.createElement('div');
        expBox.className = 'explanation-box';
        expBox.innerHTML = `<strong>Explanation:</strong> ${q.explanation}`;
        wrapper.appendChild(expBox);

        breakdownList.appendChild(wrapper);
    });
}
