
// ========================================
// STOCKRESCUE - FRONTEND + MYSQL API
// ========================================


const API_BASE_URL = "https://stockrescu.onrender.com";

const API_URL = `${API_BASE_URL}/api/products`;
const CHAT_API_URL = `${API_BASE_URL}/api/chats`;
const AUTH_URL = `${API_BASE_URL}/api/auth`;


// Products will be loaded from MySQL
let products = [];
let voiceReplyEnabled = false;
// Convert database records into frontend format
function formatProduct(p) {
    return {
        id: p.id,
        name: p.product_name,
        category: p.category,
        stock: Number(p.stock),
        sales: Number(p.monthly_sales),
        price: Number(p.purchase_price),
        sellingPrice: Number(p.selling_price),
        expiryDate: p.expiry_date
    };
}

// Fetch products from MySQL
async function loadProducts() {
    try {
       const response = await fetch(API_URL, {
    method: "GET",
    credentials: "include"
});
        const data = await response.json();

        if (!response.ok || data.status !== "success") {
            throw new Error(data.message || "Unable to load products");
        }

        products = data.products.map(formatProduct);

        updateDashboard();

        console.log("Products loaded from MySQL:", products);

    } catch (error) {
        console.error("Product loading error:", error);

        alert(
            "Unable to load products. Please check that your backend server is running."
        );
    }
}

// Stock calculations
function getCoverage(p) {
    return p.sales > 0 ? p.stock / p.sales : Infinity;
}

function getStatus(p) {
    const coverage = getCoverage(p);

    if (coverage > 4) return "Excess";
    if (coverage > 2) return "Monitor";

    return "Healthy";
}

function statusBadge(status) {
    if (status === "Excess") return "badge-excess";
    if (status === "Monitor") return "badge-monitor";

    return "badge-healthy";
}

// Dashboard calculations
function updateDashboard() {
    const totalStock = products.reduce(
        (sum, p) => sum + p.stock, 0
    );

    const totalValue = products.reduce(
        (sum, p) => sum + (p.stock * p.price), 0
    );

    const excess = products.filter(
        p => getStatus(p) === "Excess"
    ).length;

    document.getElementById("totalProducts").textContent =
        products.length;

    document.getElementById("totalStock").textContent =
        totalStock.toLocaleString("en-IN");

    document.getElementById("inventoryValue").textContent =
        "₹" + totalValue.toLocaleString("en-IN");

    document.getElementById("excessProducts").textContent =
        excess;

    renderDashboardTable();
    renderInventory();
    renderAnalysis();
    renderReports();
    updateCharts();
}

// Dashboard table
function renderDashboardTable() {
    document.getElementById("dashboardTable").innerHTML =
        products.slice(0, 5).map(p => `
        <tr>
            <td><b>${p.name}</b></td>
            <td>${p.stock}</td>
            <td>${p.sales}</td>
            <td>
                ${getCoverage(p) === Infinity
                    ? "N/A"
                    : getCoverage(p).toFixed(1) + " months"}
            </td>
            <td>
                <span class="${statusBadge(getStatus(p))}">
                    ${getStatus(p)}
                </span>
            </td>
        </tr>
    `).join("");
}

// Inventory table
function renderInventory() {
    const search =
        document.getElementById("searchProduct")?.value.toLowerCase() || "";

    const filtered = products.filter(p =>
        p.name.toLowerCase().includes(search)
    );

    document.getElementById("inventoryTable").innerHTML =
        filtered.map(p => `
        <tr>
            <td><b>${p.name}</b></td>
            <td>${p.stock}</td>
            <td>${p.sales}</td>
            <td>₹${p.price.toLocaleString("en-IN")}</td>
            <td>
                ${getCoverage(p) === Infinity
                    ? "N/A"
                    : getCoverage(p).toFixed(1) + " months"}
            </td>
            <td>
                <span class="${statusBadge(getStatus(p))}">
                    ${getStatus(p)}
                </span>
            </td>
        </tr>
    `).join("");
}

// Add product to MySQL

async function addProduct(event) {
    event.preventDefault();

    const name = document.getElementById("productName").value.trim();
    const category = document.getElementById("productCategory").value.trim() || "General";

    const stock = Number(document.getElementById("productStock").value);
    const sales = Number(document.getElementById("productSales").value);
    const price = Number(document.getElementById("purchasePrice").value);
    const sellingPrice = Number(document.getElementById("sellingPrice").value);

    if (
        !name ||
        !Number.isInteger(stock) ||
        !Number.isInteger(sales) ||
        !Number.isFinite(price) ||
        !Number.isFinite(sellingPrice) ||
        stock < 0 ||
        sales < 0 ||
        price < 0 ||
        sellingPrice < 0
    ) {
        alert("Please enter valid product details.");
        return;
    }

    try {
        const response = await fetch(API_URL, {
            method: "POST",
            credentials: "include",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                product_name: name,
                category: category,
                stock: stock,
                monthly_sales: sales,
                purchase_price: price,
                selling_price: sellingPrice
            })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Unable to add product");
        }

        alert("Product added successfully!");

        document.getElementById("addProductForm").reset();

        await loadProducts();

        showPage("inventory");

    } catch (error) {
        console.error("Add product error:", error);
        alert("Failed to save product: " + error.message);
    }
}



// MOBILE SIDEBAR TOGGLE
function toggleMobileMenu() {
    const sidebar = document.querySelector(".sidebar");
    const menuButton = document.getElementById("mobileMenuToggle");

    sidebar.classList.toggle("mobile-open");

    const isOpen = sidebar.classList.contains("mobile-open");

    menuButton.textContent = isOpen ? "✕" : "☰";
    menuButton.setAttribute("aria-expanded", String(isOpen));
}
// Navigation
function showPage(pageId, element) {
    document.querySelectorAll(".page").forEach(page => {
        page.classList.add("hidden");
    });

    document.getElementById(pageId).classList.remove("hidden");

    document.querySelectorAll(".sidebar nav a").forEach(a => {
        a.classList.remove("active");
    });

    if (element) element.classList.add("active");

    const titles = {
    dashboard: "Dashboard Overview",
    inventory: "Inventory Management",
    addProduct: "Add New Product",
    analysis: "Stock Analysis",
    recommendations: "AI Recommendations",
    reports: "Inventory Reports"
};

    document.getElementById("pageTitle").textContent =
        titles[pageId] || "STOCKRESCUE";

    // Close mobile menu after selecting a page
document.querySelector(".sidebar").classList.remove("mobile-open");

const menuButton = document.getElementById("mobileMenuToggle");

if (menuButton) {
    menuButton.textContent = "☰";
    menuButton.setAttribute("aria-expanded", "false");
}
}

// Stock analysis
function renderAnalysis() {
    const risky = products.filter(
        p => getStatus(p) !== "Healthy"
    );

    document.getElementById("analysisResults").innerHTML =
        risky.length ? risky.map(p => `
        <div class="border rounded p-3 mb-3">
            <h6>
                ${p.name}
                <span class="${statusBadge(getStatus(p))}">
                    ${getStatus(p)}
                </span>
            </h6>

            <p>
                Stock: ${p.stock} units |
                Monthly sales: ${p.sales}
            </p>

            <p>
                Coverage:
                ${getCoverage(p) === Infinity
                    ? "N/A"
                    : getCoverage(p).toFixed(1) + " months"}
            </p>
        </div>
    `).join("") : "<p>No risky products found.</p>";
}

// AI recommendation placeholder



// Send message when Enter is pressed
document.getElementById("aiQuestion").addEventListener("keydown", function(event) {

    if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        getAIRecommendation();
    }

});


// CSV import - saves products to MySQL

async function importCSV() {
    const file = document.getElementById("csvFile").files[0];

    if (!file) {
        alert("Please select a CSV file.");
        return;
    }

    const reader = new FileReader();

    reader.onload = async function(e) {
        try {
            const rows = e.target.result
                .replace(/^\uFEFF/, "")
                .trim()
                .split(/\r?\n/);

            const headers = rows[0]
                .split(",")
                .map(h => h.trim().toLowerCase());

            const imported = [];

            const getIndex = name => headers.indexOf(name);

            const nameIndex = getIndex("product_name");
            const categoryIndex = getIndex("category");
            const stockIndex = getIndex("stock");
            const salesIndex = getIndex("monthly_sales");
            const purchaseIndex = getIndex("purchase_price");
            const sellingIndex = getIndex("selling_price");

            if (
                nameIndex === -1 ||
                stockIndex === -1 ||
                salesIndex === -1 ||
                purchaseIndex === -1
            ) {
                alert("Invalid CSV headers. Please check the column names.");
                return;
            }

            rows.slice(1).forEach(row => {
                if (!row.trim()) return;

                const columns = row.split(",").map(v => v.trim());

                const name = columns[nameIndex];
                const category = categoryIndex !== -1
                    ? columns[categoryIndex] || "General"
                    : "General";

                const stock = Number(columns[stockIndex]);
                const sales = Number(columns[salesIndex]);
                const purchasePrice = Number(columns[purchaseIndex]);

                const sellingPrice = sellingIndex !== -1 &&
                    columns[sellingIndex] !== ""
                    ? Number(columns[sellingIndex])
                    : purchasePrice;

                if (
                    name &&
                    [stock, sales, purchasePrice, sellingPrice]
                        .every(Number.isFinite) &&
                    stock >= 0 &&
                    sales >= 0 &&
                    purchasePrice >= 0 &&
                    sellingPrice >= 0
                ) {
                    imported.push({
                        product_name: name,
                        category: category,
                        stock: stock,
                        monthly_sales: sales,
                        purchase_price: purchasePrice,
                        selling_price: sellingPrice
                    });
                }
            });

            if (imported.length === 0) {
                alert("No valid products found in CSV.");
                return;
            }

            const results = await Promise.all(
                imported.map(product =>
                    fetch(API_URL, {
    method: "POST",
    credentials: "include",
    headers: {
        "Content-Type": "application/json"
    },
    body: JSON.stringify(product)
})
                )
            );

            const failed = results.filter(r => !r.ok).length;

            await loadProducts();

            alert(
                (imported.length - failed) +
                " products imported successfully. " +
                failed + " failed."
            );

        } catch (error) {
            console.error("CSV import error:", error);
            alert("CSV import failed. Check your CSV file and backend.");
        }
    };

    reader.readAsText(file);
}


// Reports
function renderReports() {
    const total = products.reduce(
        (sum, p) => sum + p.stock * p.price, 0
    );

    const excess = products.filter(
        p => getStatus(p) === "Excess"
    );

    document.getElementById("reportContent").innerHTML = `
        <p>Total products: <b>${products.length}</b></p>

        <p>
            Total inventory value:
            <b>₹${total.toLocaleString("en-IN")}</b>
        </p>

        <p>
            Products requiring attention:
            <b>${excess.length}</b>
        </p>

        <p>
            Potential excess inventory units:
            <b>${
                excess.reduce(
                    (sum, p) =>
                        sum + Math.max(0, p.stock - (p.sales * 2)),
                    0
                )
            }</b>
        </p>
    `;
}

// Charts
let stockChart, distributionChart;

function updateCharts() {
    const stockCanvas = document.getElementById("stockChart");
    const distributionCanvas =
        document.getElementById("distributionChart");

    if (!stockCanvas || !distributionCanvas) return;

    const names = products.map(p => p.name);
    const stock = products.map(p => p.stock);

    const healthy = products.filter(
        p => getStatus(p) === "Healthy"
    ).length;

    const monitor = products.filter(
        p => getStatus(p) === "Monitor"
    ).length;

    const excess = products.filter(
        p => getStatus(p) === "Excess"
    ).length;

    if (stockChart) stockChart.destroy();
    if (distributionChart) distributionChart.destroy();

    stockChart = new Chart(stockCanvas, {
        type: "bar",
        data: {
            labels: names,
            datasets: [{
                label: "Available Stock",
                data: stock,
                backgroundColor: "#32c48d",
                borderRadius: 6
            }]
        },
        options: {
            responsive: true
        }
    });

    distributionChart = new Chart(distributionCanvas, {
        type: "doughnut",
        data: {
            labels: ["Healthy", "Monitor", "Excess"],
            datasets: [{
                data: [healthy, monitor, excess],
                backgroundColor: [
                    "#32c48d",
                    "#f3b84b",
                    "#ed6464"
                ]
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false
        }
    });
}


/* =====================================
   STOCKRESCUE AI CHAT SYSTEM
===================================== */
let CHAT_STORAGE_KEY = "stockrescue_chat_history";

let chatSessions = JSON.parse(
    localStorage.getItem(CHAT_STORAGE_KEY) || "[]"
);

let currentChatId = null;


// ========================================
// RETAILER-SPECIFIC CHAT HISTORY
// ========================================


async function loadUserChatHistory(userId) {

    const legacyKey = "stockrescue_chat_history";
    const userKey = `stockrescue_chat_history_${userId}`;

    // Select this retailer's local storage key
    CHAT_STORAGE_KEY = userKey;

    // Load old conversations from localStorage
    let localChats = JSON.parse(
        localStorage.getItem(userKey) || "[]"
    );

    // Migrate old shared history only to Retailer 1
    if (
        Number(userId) === 1 &&
        localStorage.getItem(userKey) === null
    ) {
        const legacyChats = localStorage.getItem(legacyKey);

        if (legacyChats !== null) {
            localChats = JSON.parse(legacyChats);
            localStorage.setItem(userKey, legacyChats);
        }
    }

    try {
        const response = await fetch(CHAT_API_URL, {
            method: "GET",
            credentials: "include"
        });

        if (!response.ok) {
            throw new Error("Unable to load chats from MySQL");
        }

        const data = await response.json();

        if (data.status !== "success") {
            throw new Error("Chat loading failed");
        }

        // Convert MySQL records into frontend chat format
        const mysqlChats = data.chats.map(chat => ({
            id: chat.client_chat_id,
            title: chat.title,
            createdAt: chat.created_at,
            messages: chat.messages.map(message => ({
                sender: message.sender,
                content: message.content,
                time: message.created_at
            }))
        }));

        // Merge local chats not yet present in MySQL
        const mysqlIds = new Set(
            mysqlChats.map(chat => chat.id)
        );

        const unsavedLocalChats = localChats.filter(
            chat => !mysqlIds.has(chat.id)
        );

        chatSessions = [...mysqlChats, ...unsavedLocalChats];

        currentChatId = null;

        renderChatHistory();
        renderChatMessages();

        // Save local-only conversations to MySQL
        for (const chat of unsavedLocalChats) {
            await fetch(
                `${CHAT_API_URL}/${encodeURIComponent(chat.id)}`,
                {
                    method: "PUT",
                    credentials: "include",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        title: chat.title,
                        messages: chat.messages
                    })
                }
            );
        }

        // Keep local backup until migration is verified
        localStorage.setItem(
            CHAT_STORAGE_KEY,
            JSON.stringify(chatSessions)
        );

    } catch (error) {
        console.error("Chat history loading error:", error);

        // Keep existing conversations available if MySQL fails
        chatSessions = localChats;

        currentChatId = null;

        renderChatHistory();
        renderChatMessages();
    }
}


let isSendingMessage = false;


// SAVE CHAT HISTORY

async function saveChatHistory() {

    // Keep a local backup
    localStorage.setItem(
        CHAT_STORAGE_KEY,
        JSON.stringify(chatSessions)
    );

    const chat = chatSessions.find(
        item => item.id === currentChatId
    );

    if (!chat) return;

    try {
        const response = await fetch(
            `${CHAT_API_URL}/${encodeURIComponent(chat.id)}`,
            {
                method: "PUT",
                credentials: "include",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    title: chat.title,
                    messages: chat.messages
                })
            }
        );

        if (!response.ok) {
            throw new Error("Failed to save chat to MySQL");
        }

        console.log("Chat saved to MySQL:", chat.id);

    } catch (error) {
        console.error("Chat save error:", error);
    }
}



// GET CURRENT CHAT
function getCurrentChat() {
    return chatSessions.find(
        chat => chat.id === currentChatId
    );
}


// CREATE NEW CHAT
function startNewChat() {
    currentChatId = null;

    document.getElementById("currentChatTitle").textContent =
        "New Conversation";

    renderChatMessages();
    renderChatHistory();

    document.getElementById("aiQuestion").focus();
}


// CREATE CHAT WHEN NEEDED
function createChat(firstMessage) {

    const newChat = {
        id: Date.now().toString(),
        title: firstMessage.substring(0, 35),
        messages: [],
        createdAt: new Date().toISOString()
    };

    chatSessions.unshift(newChat);

    currentChatId = newChat.id;

    saveChatHistory();

    return newChat;
}


// RENDER CHAT HISTORY
function renderChatHistory() {

    const historyList =
        document.getElementById("chatHistoryList");

    historyList.innerHTML = "";

    chatSessions.forEach(chat => {

        const item = document.createElement("div");

        item.className =
            "history-item" +
            (chat.id === currentChatId ? " active" : "");

        const title = document.createElement("span");
        title.className = "history-title";
        title.textContent = "💬 " + chat.title;

        const deleteButton = document.createElement("button");
        deleteButton.className = "delete-chat-btn";
        deleteButton.textContent = "×";
        deleteButton.title = "Delete conversation";

        deleteButton.onclick = function(event) {
            event.stopPropagation();
            deleteChat(chat.id);
        };

        item.appendChild(title);
        item.appendChild(deleteButton);

        item.onclick = function() {
            openChat(chat.id);
        };

        historyList.appendChild(item);

    });
}


// OPEN OLD CHAT
function openChat(chatId) {

    const chat = chatSessions.find(
        item => item.id === chatId
    );

    if (!chat) return;

    currentChatId = chatId;

    document.getElementById("currentChatTitle").textContent =
        chat.title;

    renderChatMessages();
    renderChatHistory();
}


// DELETE CHAT

async function deleteChat(chatId) {

    try {
        const response = await fetch(
            `${CHAT_API_URL}/${encodeURIComponent(chatId)}`,
            {
                method: "DELETE",
                credentials: "include"
            }
        );

        if (!response.ok && response.status !== 404) {
            throw new Error("Failed to delete chat from MySQL");
        }

        // Remove from frontend after successful deletion
        chatSessions = chatSessions.filter(
            chat => chat.id !== chatId
        );

        // Update local backup
        localStorage.setItem(
            CHAT_STORAGE_KEY,
            JSON.stringify(chatSessions)
        );

        if (currentChatId === chatId) {
            startNewChat();
        } else {
            renderChatHistory();
        }

        console.log("Chat deleted:", chatId);

    } catch (error) {
        console.error("Chat deletion error:", error);
        alert("Unable to delete chat. Please try again.");
    }
}



// ADD MESSAGE TO CURRENT CHAT
function addChatMessage(message, sender) {

    const chat = getCurrentChat();

    if (!chat) return;

    chat.messages.push({
        sender,
        content: message,
        time: new Date().toISOString()
    });

    saveChatHistory();

    renderChatMessages();
}


// RENDER CHAT MESSAGES
function renderChatMessages() {

    const chatMessages =
        document.getElementById("chatMessages");

    chatMessages.innerHTML = "";

    const chat = getCurrentChat();

    if (!chat || chat.messages.length === 0) {

        document.getElementById("currentChatTitle").textContent =
            "New Conversation";

        const welcome = document.createElement("div");

        welcome.id = "chatWelcome";
        welcome.className = "chat-welcome";

        welcome.innerHTML = `
            <div class="welcome-icon">📦</div>

            <h3>Welcome to STOCKRESCUE AI</h3>

            <p>
                Your intelligent inventory recovery assistant.
                Ask questions and discover smarter ways to manage stock.
            </p>

            <div class="suggestion-grid">

                <button onclick="sendSuggestedQuestion('Show my inventory summary')">
                    📊 Inventory Summary
                </button>

                <button onclick="sendSuggestedQuestion('Which products have excess stock?')">
                    📦 Excess Stock
                </button>

                <button onclick="sendSuggestedQuestion('How can I recover excess stock?')">
                    💡 Recovery Strategies
                </button>

                <button onclick="sendSuggestedQuestion('What is my total inventory value?')">
                    💰 Inventory Value
                </button>

            </div>
        `;

        chatMessages.appendChild(welcome);

        return;
    }

    document.getElementById("currentChatTitle").textContent =
        chat.title;

    chat.messages.forEach(message => {

        const messageDiv = document.createElement("div");

        messageDiv.className =
            `chat-message ${message.sender}`;

        const content = document.createElement("div");

        content.className = "message-content";

        if (message.sender === "assistant") {

            content.innerHTML = DOMPurify.sanitize(
                marked.parse(message.content)
            );

        } else {

            content.textContent = message.content;

        }

        messageDiv.appendChild(content);

        chatMessages.appendChild(messageDiv);

    });

    chatMessages.scrollTop = chatMessages.scrollHeight;
}


// SUGGESTION BUTTONS
function sendSuggestedQuestion(question) {

    document.getElementById("aiQuestion").value = question;

    getAIRecommendation();
}


// SEND MESSAGE

async function getAIRecommendation() {

    if (isSendingMessage) return;

    const inputBox = document.getElementById("aiQuestion");
    const question = inputBox.value.trim();

    const sendButton = document.getElementById("sendMessageBtn");

    if (!question) return;

    // Remember whether this question came from voice input
    const shouldSpeakResponse = voiceReplyEnabled;

    isSendingMessage = true;
    sendButton.disabled = true;

    inputBox.value = "";
    inputBox.style.height = "auto";

    try {

        // Create a conversation if needed
        if (!getCurrentChat()) {
            createChat(question);
        }

        // Display user message
        addChatMessage(question, "user");

        // Show loading message
        const chatMessages = document.getElementById("chatMessages");

        const loading = document.createElement("div");

        loading.id = "aiLoading";
        loading.className = "chat-message assistant";

        loading.innerHTML = `
            <div class="message-content">
                ⏳ STOCKRESCUE AI is thinking...
            </div>
        `;

        chatMessages.appendChild(loading);
        chatMessages.scrollTop = chatMessages.scrollHeight;

        // Get previous conversation messages
        const chat = getCurrentChat();

        const conversationHistory = chat
            ? chat.messages
                .slice(0, -1)
                .slice(-10)
                .map(message => ({
                    role: message.sender === "assistant"
                        ? "assistant"
                        : "user",
                    content: message.content
                }))
            : [];

        // Call existing backend
        const requestStartTime = performance.now();

       const response = await fetch(
    `${API_BASE_URL}/api/ai/analyze`,
    {
        method: "POST",
        credentials: "include",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            question: question,
            conversationHistory: conversationHistory
        })
    }
);

        const data = await response.json();

        const responseTime =
            ((performance.now() - requestStartTime) / 1000).toFixed(2);

        console.log(
            "STOCKRESCUE total response time:",
            responseTime,
            "seconds"
        );

        if (!response.ok || data.status !== "success") {
            throw new Error(data.message || "AI response failed.");
        }

        // Remove loading message
        loading.remove();

        // Display AI answer
        const aiAnswer =
            data.recommendation || "No response generated.";

        addChatMessage(aiAnswer, "assistant");

        // Speak the answer only for voice questions
        if (shouldSpeakResponse) {
            speakAIResponse(aiAnswer);
        }

        // Refresh chat history
        renderChatHistory();

    } catch (error) {

        console.error("STOCKRESCUE AI Error:", error);

        const loading = document.getElementById("aiLoading");

        if (loading) loading.remove();

        addChatMessage(
            "❌ Unable to generate response: " + error.message,
            "assistant"
        );

    } finally {

        isSendingMessage = false;
        voiceReplyEnabled = false;

        sendButton.disabled = false;
        inputBox.focus();

    }
}


// ENTER TO SEND
document.getElementById("aiQuestion")
    .addEventListener("keydown", function(event) {

        if (event.key === "Enter" && !event.shiftKey) {

            event.preventDefault();

            getAIRecommendation();

        }

    });


// AUTO RESIZE INPUT
document.getElementById("aiQuestion")
    .addEventListener("input", function() {

        this.style.height = "auto";

        this.style.height =
            Math.min(this.scrollHeight, 130) + "px";

    });


// LOAD SAVED CHATS WHEN PAGE OPENS
renderChatHistory();
renderChatMessages();


/* =====================================
   OPEN / CLOSE FULLSCREEN AI CHAT
===================================== */

let previousPage = "dashboard";

function openStockRescueChat() {

    // Remember the currently visible page
    const activePage = document.querySelector(".page:not(.hidden)");

    if (activePage && activePage.id !== "recommendations") {
        previousPage = activePage.id;
    }

    // Open recommendations page
    showPage("recommendations");

    const chatSection = document.getElementById("recommendations");

    chatSection.classList.remove("hidden");
    chatSection.classList.add("chat-fullscreen");

    // Hide floating button
    document.getElementById("aiFloatingButton")
        .classList.add("chat-open");

    // Render existing conversation history
    renderChatHistory();
    renderChatMessages();

    // Focus message input
    setTimeout(() => {
        document.getElementById("aiQuestion").focus();
    }, 100);
}


function closeStockRescueChat() {

    const chatSection =
        document.getElementById("recommendations");

    // Close fullscreen
    chatSection.classList.remove("chat-fullscreen");

    // Hide recommendations page
    chatSection.classList.add("hidden");

    // Show floating AI button
    document.getElementById("aiFloatingButton")
        .classList.remove("chat-open");

    // Return to previous page
    showPage(previousPage || "dashboard");

}


// ======================================
// STOCKRESCUE VOICE ASSISTANT
// ======================================

let speechRecognition = null;
let isListening = false;


// Start or stop microphone recognition

function toggleVoiceRecognition() {

    const micButton = document.getElementById("micButton");
    const voiceStatus = document.getElementById("voiceStatus");

    // If already listening, stop completely
    if (isListening && speechRecognition) {

        isListening = false;

        speechRecognition.stop();

        micButton.innerHTML = "🎤";
        micButton.title = "Start listening";

        voiceStatus.textContent =
            "Voice input stopped. Your text is preserved.";

        return;
    }

    const SpeechRecognition =
        window.SpeechRecognition ||
        window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
        alert("Please use Google Chrome for voice recognition.");
        return;
    }

    const language =
        document.getElementById("voiceLanguage").value;

    speechRecognition = new SpeechRecognition();

    speechRecognition.lang = language;
    speechRecognition.continuous = true;
    speechRecognition.interimResults = true;

    isListening = true;

    micButton.innerHTML = "⏹";
    micButton.title = "Stop listening";

    voiceStatus.textContent = "🎙️ Listening...";

    speechRecognition.onresult = function (event) {

        const inputBox = document.getElementById("aiQuestion");

        let finalTranscript = "";

        for (
            let i = event.resultIndex;
            i < event.results.length;
            i++
        ) {

            if (event.results[i].isFinal) {
                finalTranscript +=
                    event.results[i][0].transcript;
            }

        }

        if (finalTranscript.trim()) {

            const previousText = inputBox.value.trim();

            inputBox.value = previousText
                ? previousText + " " + finalTranscript.trim()
                : finalTranscript.trim();

            voiceReplyEnabled = true;
        }

    };

    speechRecognition.onerror = function (event) {

        console.error("Microphone error:", event.error);

        if (event.error === "not-allowed") {

            isListening = false;

            voiceStatus.textContent =
                "Please allow microphone permission.";

        }

    };

    speechRecognition.onend = function () {

        // Do not restart after the user clicks Stop
        if (isListening) {

            try {
                speechRecognition.start();
                return;
            } catch (error) {
                console.log("Recognition restart failed:", error);
            }

        }

        isListening = false;

        micButton.innerHTML = "🎤";
        micButton.title = "Start listening";

        voiceStatus.textContent =
            "Listening stopped. Your text is preserved.";

    };

    try {

        speechRecognition.start();

    } catch (error) {

        isListening = false;

        micButton.innerHTML = "🎤";

        voiceStatus.textContent =
            "Unable to start microphone.";

        console.error(error);

    }

}



// Speak the AI response
function speakAIResponse(message) {

    if (!("speechSynthesis" in window)) {
        console.warn("Speech synthesis is not supported.");
        return;
    }

    // Stop any previous speech
    window.speechSynthesis.cancel();

    // Remove basic Markdown formatting before speaking
    const plainText = message
        .replace(/```[\s\S]*?```/g, " ")
        .replace(/`([^`]+)`/g, "$1")
        .replace(/[#*_~]/g, "")
        .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");

    const utterance =
        new SpeechSynthesisUtterance(plainText);

    // Detect Telugu or English response
    const containsTelugu =
        /[\u0C00-\u0C7F]/.test(plainText);

    utterance.lang = containsTelugu
        ? "te-IN"
        : "en-IN";

    // Select a matching available voice if possible
    const voices =
        window.speechSynthesis.getVoices();

    const preferredVoice = voices.find(voice =>
        voice.lang.toLowerCase().startsWith(
            containsTelugu ? "te" : "en"
        )
    );

    if (preferredVoice) {
        utterance.voice = preferredVoice;
    }

    utterance.rate = 0.9;
    utterance.pitch = 1;

    utterance.onstart = function () {

        document.getElementById("voiceStatus")
            .textContent = "🔊 STOCKRESCUE AI is speaking...";

    };

    utterance.onend = function () {

        document.getElementById("voiceStatus")
            .textContent = "Click the microphone to speak.";

    };

    utterance.onerror = function (event) {

        console.error("Speech output error:", event.error);

        document.getElementById("voiceStatus")
            .textContent = "Unable to play the spoken response.";

    };

    window.speechSynthesis.speak(utterance);

}


// Stop AI speaking
function stopAISpeaking() {

    if ("speechSynthesis" in window) {

        window.speechSynthesis.cancel();

        document.getElementById("voiceStatus")
            .textContent = "Speech stopped.";

    }

}




// ========================================
// STOCKRESCUE AUTHENTICATION SYSTEM
// ========================================

// Switch between Login and Register
function showRegisterForm() {
    document.getElementById("loginForm").style.display = "none";
    document.getElementById("registerForm").style.display = "block";
    document.getElementById("authMessage").textContent = "";
}

function showLoginForm() {
    document.getElementById("registerForm").style.display = "none";
    document.getElementById("loginForm").style.display = "block";
    document.getElementById("authMessage").textContent = "";
}

// Display authentication messages
function displayAuthMessage(message, isError = true) {
    const messageElement = document.getElementById("authMessage");

    messageElement.textContent = message;
    messageElement.style.color = isError ? "red" : "green";
}

// Show dashboard after successful authentication
async function showAuthenticatedApp(user) {
    document.getElementById("authContainer").style.display = "none";
    document.getElementById("mainApp").style.display = "flex";

    document.getElementById("loggedInName").textContent = user.name;
    document.getElementById("userAvatar").textContent =
        user.name.charAt(0).toUpperCase();
    // Load chat history for the logged-in retailer
loadUserChatHistory(user.id);
console.log("Logged-in User ID:", user.id);
console.log("Current Chat Storage:", CHAT_STORAGE_KEY);
console.log("Chat Sessions:", chatSessions);

    // Load products belonging to this retailer
    await loadProducts();
}

// REGISTER
async function registerUser() {
    const name = document.getElementById("registerName").value.trim();
    const email = document.getElementById("registerEmail").value.trim();
    const password = document.getElementById("registerPassword").value;

    if (!name || !email || !password) {
        displayAuthMessage("Please fill in all fields.");
        return;
    }

    if (password.length < 8) {
        displayAuthMessage("Password must contain at least 8 characters.");
        return;
    }

    try {
        const response = await fetch(`${AUTH_URL}/register`, {
            method: "POST",
            credentials: "include",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ name, email, password })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Registration failed.");
        }

        displayAuthMessage("Account created successfully!", false);

        await showAuthenticatedApp(data.user);

    } catch (error) {
        console.error("Registration error:", error);
        displayAuthMessage(error.message);
    }
}

// LOGIN
async function loginUser() {
    const email = document.getElementById("loginEmail").value.trim();
    const password = document.getElementById("loginPassword").value;

    if (!email || !password) {
        displayAuthMessage("Please enter email and password.");
        return;
    }

    try {
        const response = await fetch(`${AUTH_URL}/login`, {
            method: "POST",
            credentials: "include",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ email, password })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Login failed.");
        }

        await showAuthenticatedApp(data.user);

    } catch (error) {
        console.error("Login error:", error);
        displayAuthMessage(error.message);
    }
}

// CHECK EXISTING LOGIN SESSION
async function checkAuth() {
    try {
        const response = await fetch(`${AUTH_URL}/me`, {
            method: "GET",
            credentials: "include"
        });

        if (!response.ok) {
            throw new Error("Not logged in");
        }

        const data = await response.json();

        await showAuthenticatedApp(data.user);

    } catch (error) {
        document.getElementById("authContainer").style.display = "block";
        document.getElementById("mainApp").style.display = "none";

        console.log("Please log in to access STOCKRESCUE.");
    }
}

// LOGOUT
async function logoutUser() {
    try {
        await fetch(`${AUTH_URL}/logout`, {
            method: "POST",
            credentials: "include"
        });

        products = [];

        document.getElementById("mainApp").style.display = "none";
        document.getElementById("authContainer").style.display = "block";

        document.getElementById("loginEmail").value = "";
        document.getElementById("loginPassword").value = "";

        showLoginForm();

        displayAuthMessage("You have logged out successfully.", false);

    } catch (error) {
        console.error("Logout error:", error);
        alert("Unable to log out. Please try again.");
    }
}

// START APPLICATION
document.addEventListener("DOMContentLoaded", checkAuth);


// =====================================
// MOBILE CHAT HISTORY DRAWER
// =====================================

function toggleChatHistory() {
    document
        .getElementById("recommendations")
        .classList.toggle("history-open");
}

function closeChatHistory() {
    document
        .getElementById("recommendations")
        .classList.remove("history-open");
}
