
// ========================================
// STOCKRESCUE - FRONTEND + MYSQL API
// ========================================

const API_URL = "http://localhost:5000/api/products";

// Products will be loaded from MySQL
let products = [];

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
        const response = await fetch(API_URL);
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
async function addProduct() {
    const name = prompt("Enter product name:");

    if (!name || !name.trim()) return;

    const category = prompt("Enter product category:") || "General";

    const stock = Number(prompt("Enter available stock:"));
    const sales = Number(prompt("Enter monthly sales:"));
    const price = Number(prompt("Enter purchase price:"));
    const sellingPrice = Number(prompt("Enter selling price:"));

    if (
        !Number.isFinite(stock) ||
        !Number.isFinite(sales) ||
        !Number.isFinite(price) ||
        !Number.isFinite(sellingPrice) ||
        stock < 0 || sales < 0 ||
        price < 0 || sellingPrice < 0
    ) {
        alert("Please enter valid non-negative numbers.");
        return;
    }

    try {
        const response = await fetch(API_URL, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                product_name: name.trim(),
                category,
                stock,
                monthly_sales: sales,
                purchase_price: price,
                selling_price: sellingPrice
            })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Unable to add product");
        }

        alert("Product saved to MySQL successfully!");

        await loadProducts();

    } catch (error) {
        console.error("Add product error:", error);
        alert("Failed to save product: " + error.message);
    }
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
        analysis: "Stock Analysis",
        recommendations: "AI Recommendations",
        reports: "Inventory Reports"
    };

    document.getElementById("pageTitle").textContent =
        titles[pageId] || "STOCKRESCUE";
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

const CHAT_STORAGE_KEY = "stockrescue_chat_history";

let chatSessions = JSON.parse(
    localStorage.getItem(CHAT_STORAGE_KEY) || "[]"
);

let currentChatId = null;
let isSendingMessage = false;


// SAVE CHAT HISTORY
function saveChatHistory() {
    localStorage.setItem(
        CHAT_STORAGE_KEY,
        JSON.stringify(chatSessions)
    );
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
function deleteChat(chatId) {

    chatSessions = chatSessions.filter(
        chat => chat.id !== chatId
    );

    saveChatHistory();

    if (currentChatId === chatId) {
        startNewChat();
    } else {
        renderChatHistory();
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

    const sendButton =
        document.getElementById("sendMessageBtn");

    if (!question) return;

    isSendingMessage = true;
    sendButton.disabled = true;

    inputBox.value = "";
    inputBox.style.height = "auto";

    try {

        // Create a conversation if needed
        if (!getCurrentChat()) {
            createChat(question);
        }

        // Display user message on right
        addChatMessage(question, "user");

        // Show loading message
        const chatMessages =
            document.getElementById("chatMessages");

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

        // Call backend
       // Get previous messages from the current conversation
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

// Call backend with conversation history
const response = await fetch(
    "http://localhost:5000/api/ai/analyze",
    {
        method: "POST",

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

        if (!response.ok || data.status !== "success") {
            throw new Error(
                data.message || "AI response failed."
            );
        }

        // Remove loading message
        loading.remove();

        // Display only AI answer.
        // Never automatically display inventory analysis.
        const aiAnswer =
            data.recommendation || "No response generated.";

        addChatMessage(aiAnswer, "assistant");

        // Refresh chat history
        renderChatHistory();

    } catch (error) {

        console.error("STOCKRESCUE AI Error:", error);

        const loading =
            document.getElementById("aiLoading");

        if (loading) loading.remove();

        addChatMessage(
            "❌ Unable to generate response: " + error.message,
            "assistant"
        );

    } finally {

        isSendingMessage = false;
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



// Start application by loading database records
document.addEventListener("DOMContentLoaded", loadProducts);
