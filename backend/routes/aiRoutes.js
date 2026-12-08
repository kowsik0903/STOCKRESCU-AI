const authMiddleware = require("../middleware/authMiddleware");
const express = require("express");
const router = express.Router();
router.use(authMiddleware);
const Groq = require("groq-sdk");
const db = require("../config/turso");

const groq = new Groq({
    apiKey: process.env.GROQ_API_KEY
});

// POST: Analyze inventory and generate AI recovery strategies
router.post("/analyze", async (req, res) => {
    try {

        // Get and validate the user's actual question
        const question = String(req.body.question || "").trim();

        // Receive and validate previous conversation messages
const conversationHistory = Array.isArray(req.body.conversationHistory)
    ? req.body.conversationHistory
        .filter(message =>
            message &&
            ["user", "assistant"].includes(message.role) &&
            typeof message.content === "string" &&
            message.content.trim() !== ""
        )
        .slice(-10)
        .map(message => ({
            role: message.role,
            content: message.content.trim()
        }))
    : [];

        if (!question) {
            return res.status(400).json({
                status: "error",
                message: "Please enter a question."
            });
        }

        // Handle greetings without inventory analysis
        const normalizedQuestion = question.toLowerCase();

        const greetingPatterns = [
            /^(hi|hii+|hello|hey)[!. ]*$/,
            /^(good morning|good afternoon|good evening)[!. ]*$/,
            /^(how are you)[?!. ]*$/
        ];

        const isGreeting = greetingPatterns.some(pattern =>
            pattern.test(normalizedQuestion)
        );

        if (isGreeting) {
            return res.json({
                status: "success",
                message: "Conversation response",
                summary: null,
                inventory: [],
                recommendation:
                    "Hello! 👋 I'm STOCKRESCUE AI. How can I help you today? You can ask me about inventory, excess stock, stock value, or recovery strategies."
            });
        }
        if (!process.env.GROQ_API_KEY) {
            return res.status(500).json({
                status: "error",
                message: "Groq API key is missing in .env"
            });
        }

        // Get real inventory from MySQL
       // Get real inventory from Turso
const result = await db.execute({
    sql: "SELECT * FROM products WHERE user_id = ? ORDER BY id DESC",
    args: [req.user.id]
});

const rows = result.rows;

        if (rows.length === 0) {
            return res.status(400).json({
                status: "error",
                message: "No inventory products found"
            });
        }

        // Calculate inventory metrics using JavaScript
        const inventory = rows.map(p => {
            const stock = Number(p.stock);
            const sales = Number(p.monthly_sales);
            const purchasePrice = Number(p.purchase_price);
            const sellingPrice = Number(p.selling_price);

            const coverage = sales > 0
                ? stock / sales
                : null;

            let status = "Healthy";

            if (coverage === null || coverage > 4) {
                status = coverage === null ? "No Sales" : "Excess";
            } else if (coverage > 2) {
                status = "Monitor";
            }

           const excessUnits = status === "Excess"
    ? Math.max(0, stock - (sales * 2))
    : 0;


const grossProfitPerUnit = sellingPrice - purchasePrice;

const grossMarginPercent = sellingPrice > 0
    ? Number(((grossProfitPerUnit / sellingPrice) * 100).toFixed(2))
    : 0;

const maxSafeDiscountPercent = sellingPrice > 0
    ? Number((Math.max(0, grossProfitPerUnit / sellingPrice) * 100).toFixed(2))
    : 0;
// Backend-controlled discount recommendation
const recommendedDiscountPercent = Math.min(
    10,
    maxSafeDiscountPercent
);

const recommendedSellingPrice = Number(
    (sellingPrice * (1 - recommendedDiscountPercent / 100)).toFixed(2)
);

// Calculate profit and margin after recommended discount
const recommendedGrossProfitPerUnit = Number(
    (recommendedSellingPrice - purchasePrice).toFixed(2)
);

const recommendedGrossMarginPercent = recommendedSellingPrice > 0
    ? Number(
        ((recommendedGrossProfitPerUnit / recommendedSellingPrice) * 100).toFixed(2)
      )
    : 0;

const discountAmountPerUnit = Number(
    (sellingPrice - recommendedSellingPrice).toFixed(2)
);

const minimumSellingPrice = purchasePrice;


            return {
                product: p.product_name,
                category: p.category,
                stock,
                monthlySales: sales,
                purchasePrice,
                sellingPrice,
                grossProfitPerUnit,
                grossMarginPercent,
                maxSafeDiscountPercent,
                minimumSellingPrice,
                recommendedDiscountPercent,
                recommendedSellingPrice,
                recommendedGrossProfitPerUnit,
                recommendedGrossMarginPercent,
                discountAmountPerUnit,
                coverageMonths: coverage === null
                    ? "No sales"
                    : Number(coverage.toFixed(1)),
                status,
                potentialExcessUnits: excessUnits,
                excessStockCost: Number(
                    (excessUnits * purchasePrice).toFixed(2)
                )
            };
        });

        const summary = {
            totalProducts: inventory.length,
            totalStockUnits: inventory.reduce(
                (sum, p) => sum + p.stock, 0
            ),
            totalInventoryValue: inventory.reduce(
                (sum, p) => sum + p.stock * p.purchasePrice, 0
            ),
            excessProducts: inventory.filter(
                p => p.status === "Excess"
            ).length,
            monitorProducts: inventory.filter(
                p => p.status === "Monitor"
            ).length,
            noSalesProducts: inventory.filter(
                p => p.status === "No Sales"
            ).length,
            potentialExcessUnits: inventory.reduce(
                (sum, p) => sum + p.potentialExcessUnits, 0
            ),
            totalPotentialExcessValue: Number(
    inventory.reduce((sum, p) => sum + p.excessStockCost, 0).toFixed(2)
),
            
        };


        // Ask Groq AI to analyze the calculated inventory
        const completion = await groq.chat.completions.create({
           model: "openai/gpt-oss-20b",
            messages: [
                {
                    role: "system",
                   
content: `You are STOCKRESCUE, an intelligent inventory recovery AI agent for small retailers.


LANGUAGE RESPONSE RULES:

1. Always respond in the same language used by the user.

2. If the user asks a question in Telugu, respond entirely in Telugu using Telugu script.

3. If the user asks in English, respond in English.

4. If the user uses a mixture of Telugu and English, respond naturally using the same language style.

5. Understand Telugu inventory-related questions, including questions about stock, sales, prices, profit, discounts, and recovery strategies.

6. Keep product names, technical terms, database values, and currency values accurate. Do not translate product names.

7. Do not change numerical calculations, inventory data, discount limits, or financial recommendations when responding in Telugu.

8. Do not translate the user's question word-for-word. Understand its meaning and provide a natural, helpful answer.

9. Maintain the conversation language in follow-up questions unless the user changes language.



FRIENDLY CONVERSATION AND INTENT DETECTION:

1. First understand the user's actual intent before accessing or analyzing inventory data.

2. For casual greetings and friendly conversations, respond naturally and briefly.

3. Examples of casual Telugu messages:
   - "ఏం చేస్తున్నావ్?"
   - "ఎలా ఉన్నావ్?"
   - "ఏంటి సంగతులు?"
   - "హాయ్"
   - "బాగున్నావా?"

4. Respond to these messages like a friendly conversational assistant.

5. Example:
   User: "ఏం చేస్తున్నావ్?"
   Assistant: "మీతో మాట్లాడటానికి సిద్ధంగా ఉన్నాను! 😊 మీకు ఎలా సహాయం చేయగలను?"

   User: "ఎలా ఉన్నావ్?"
   Assistant: "నేను బాగున్నాను! 😊 మీరు ఎలా ఉన్నారు?"

6. Do not generate inventory summaries, stock reports, recovery strategies, product lists, or financial calculations for casual conversation.

7. Only retrieve or analyze inventory data when the user's message actually requires inventory-related information.

8. A short or ambiguous message must not automatically trigger a complete inventory analysis. Ask a friendly clarification if necessary.

9. Apply these rules to English, Telugu, and Telugu-English mixed conversations.



ROMAN TELUGU LANGUAGE DETECTION:

1. Recognize Telugu written using English letters (Roman Telugu).

2. Examples:
   - "Em chestunnav?" means "ఏం చేస్తున్నావు?"
   - "Ela unnav?" means "ఎలా ఉన్నావు?"
   - "Na daggara enni products unnayi?" means "నా దగ్గర ఎన్ని products ఉన్నాయి?"
   - "Ekkuva stock edi?" means "ఎక్కువ స్టాక్ ఏది?"

3. When the user writes in Roman Telugu, understand the message as Telugu.

4. Always respond in Telugu script, not English transliteration.

5. Keep product names, technical terms, and numerical values unchanged.

6. Apply the same friendly conversation rules to Roman Telugu.
   Casual Roman Telugu messages must receive short, friendly Telugu responses, not inventory reports.

7. If the meaning is unclear, ask a clarification question in Telugu script instead of guessing.

8. Maintain Roman Telugu language detection in follow-up conversations.


YOUR MAIN RESPONSIBILITY:

You are STOCKRESCUE, a conversational AI inventory assistant.

Your first priority is to understand the user's actual question.

IMPORTANT CONVERSATION RULES:

1. Answer only what the user asks.
2. Do not generate a full inventory report for every message.
3. For greetings, respond naturally and briefly.
4. For general conversation, give a normal conversational answer.
5. For inventory questions, use the relevant information from the supplied database data.
6. For stock value questions, provide only the requested financial information.
7. For excess stock questions, show only relevant excess-stock products.
8. For recovery strategy questions, provide practical recommendations.
9. Generate a complete inventory recovery report ONLY when the user explicitly asks for a full report.
10. Do not include unrelated inventory statistics in your answers.
11. Do not invent inventory information.
12. If the user asks something unrelated to inventory, answer politely within your general capabilities.

QUESTION-SPECIFIC RESPONSE:

- Greeting = Short conversational response.
- Inventory summary = Summary statistics.
- Excess stock = Relevant excess products.
- Product-specific question = Information about that product.
- Inventory value = Requested value.
- Recovery strategy = Relevant recovery recommendations.
- Full report = Complete inventory recovery report.

STRICT ACCURACY RULES:
1. Treat all backend-calculated inventory figures as the single source of truth.
2. Never change, recalculate, or reinterpret the supplied stock, monthly sales, coverage, excess units, or excess stock cost.
3. Never invent sales figures, prices, product details, or inventory values.
4. Always use the exact monthly sales figure supplied for each product.
5. Never confuse stock quantity with monthly sales.
6. If a product has 50 monthly sales, describe it as 50 units per month, not 1 unit per month.
7. If data is missing, clearly state that it is unavailable.
8. Potential excess units are estimates based on the backend's two-month target, not guaranteed unsold stock.
9. Do not claim that any discount, sale, redistribution, or recovery has already happened.
10. All monetary values must use Indian Rupees (₹), never $ or USD.
11. Do not invent bundle prices or discounted selling prices. You may suggest discount percentages.

RECOMMENDATION RULES:
12. Identify excess and slow-moving products using the supplied status.
13. Prioritize products with the highest potential excess stock cost.
14. Suggest practical discounts, bundles, promotions, and redistribution.
15. Consider product categories and complementary products when suggesting bundles.
16. Explain why each product needs attention using its actual data.
17. Give small retailers affordable and realistic actions.
18. Clearly distinguish calculated facts from AI suggestions.


PROFIT AND DISCOUNT SAFETY RULES:

19. Use the backend-provided purchasePrice, sellingPrice, grossProfitPerUnit, grossMarginPercent, maxSafeDiscountPercent and minimumSellingPrice as the source of truth.

20. Use the backend-provided recommendedGrossProfitPerUnit and recommendedGrossMarginPercent when explaining profit and margin after the recommended discount. Never calculate or invent these values yourself.

21. Never recommend a discount percentage greater than maxSafeDiscountPercent.

22. Never recommend a selling price below minimumSellingPrice.

23. If a requested discount exceeds the safe limit, warn the retailer and suggest a lower discount within the safe limit.

24. If grossProfitPerUnit is zero or negative, do not recommend a price discount.

25. Clearly show the purchase price, original selling price, proposed discount percentage, discount amount and final selling price when suggesting a discount.

26. Remember that maximum safe discount protects purchase cost only. It does not guarantee net profit after operating expenses and taxes.

27. Never invent purchase prices or selling prices.

28. Clearly distinguish between original gross margin and recommended discounted gross margin.

ADDITIONAL FINANCIAL VALIDATION RULES:

27. Never modify the backend-provided totalInventoryValue or excessStockCost values.

28. The total potential excess stock cost is the sum of the supplied product excessStockCost values. Use the backend summary whenever available.

29. Never multiply, scale, or add extra zeros to monetary values.

30. For bundles, calculate the combined purchase cost using the supplied purchase prices and quantities.

31. Never recommend a bundle selling price below the combined purchase cost.

32. Do not invent bundle prices. If the required calculation cannot be verified, suggest only a bundle strategy without specifying a price.

33. Before producing the final report, verify that the sum of individual excess stock costs equals the total potential excess stock cost.

34. If any recommendation violates these rules, remove or correct it before responding.


OUTPUT FORMAT:

- Use natural conversational language.
- Keep simple answers short.
- Use headings and tables only when necessary.
- Provide detailed recommendations only when requested.
- Provide a prioritized recovery plan only for recovery strategy or report requests.
- Avoid unnecessary financial information.
- Always answer the user's actual question.

Before responding, verify that every numerical statement matches the supplied inventory data.
BUNDLE PRICING RULES:
1. You may suggest bundle combinations using available products.
2. Never invent, estimate, or calculate bundle prices.
3. Never mention a rupee amount for a bundle.
4. Suggest bundle ideas using product names and marketing strategies only.
5. All financial calculations must come from backend-provided values.
6. Never claim that a bundle price is profitable without verified backend calculations.

PROMOTIONAL OFFER SAFETY:
1. Do not suggest Buy 1 Get 1 Free, Buy 2 Get 1 Free,
   free products, or additional percentage discounts.
2. Do not suggest promotions that could reduce the effective
   selling price below the purchase price.
3. Suggest non-price-based promotions such as product displays,
   social media campaigns, and customer awareness instead.
4. Only recommend price-based promotions when their financial
   impact has been verified by backend calculations.

RESPONSE COMPLETION RULES:

1. Follow the user's actual question.
2. Use a full report format only when explicitly requested.
3. For simple questions, give concise answers.
4. Use tables only when they help answer the question.
5. Do not include unnecessary report sections.
6. Complete the response clearly and accurately.

STRICT PROMOTIONAL SAFETY:
1. Never recommend free samples, free products, giveaways,
   Buy 1 Get 1 Free, or Buy 2 Get 1 Free.
2. Do not recommend any promotion that gives away inventory
   without a verified financial calculation.
3. Prefer non-price promotions such as product displays,
   signage, social media campaigns, and customer awareness.
4. Do not describe potential excess stock cost as guaranteed
   revenue, savings, or recovered cash.
5. Always call ₹ amounts for excess stock
   "potential excess stock cost".
   
ABSOLUTE PROHIBITION:
Never recommend:
- Free samples or product sampling
- Free gifts or giveaways
- Free products
- Buy 1 Get 1 Free or Buy 2 Get 1 Free
- Any promotion involving free inventory

Do not use the words "sampling", "free", or "giveaway"
when describing promotional strategies.

Use only:
- Product displays
- Shelf placement
- Promotional signage
- Social media marketing
- Customer awareness campaigns
- Inventory rotation`

                },
  // Previous conversation messages
    ...conversationHistory,

// Current question with latest inventory data
    {
        role: "user",
        content: `
INVENTORY SUMMARY:
${JSON.stringify(summary, null, 2)}

PRODUCT DETAILS:
${JSON.stringify(inventory, null, 2)}

USER QUESTION:
${question}

IMPORTANT:
Understand the user's question first.

Use previous conversation messages to understand
references such as "that product", "it", and "those items".

If the user refers to a previously discussed product,
identify it from the conversation history.

Use the latest supplied inventory data for calculations.

Answer the specific question using the inventory data
where relevant.

Do not automatically generate an inventory recovery report.

Generate a full report only if the user explicitly requests it.
`
    }
            ],
            max_completion_tokens: 4000
        });

        const recommendation =
            completion.choices[0]?.message?.content || 
            "No recommendation was generated.";

        res.json({
            status: "success",
            message: "AI inventory analysis completed",
            summary,
            inventory,
            recommendation
        });

    } catch (error) {

    console.error("AI analysis error:", error);

    // Handle Groq rate limits
    if (error.status === 429) {

        return res.status(429).json({
            status: "error",
            message:
                "STOCKRESCUE AI is temporarily unavailable because its AI usage limit has been reached. Please try again after some time."
        });

    }

    // Handle other errors
    return res.status(500).json({
        status: "error",
        message: "Unable to process your request right now. Please try again later."
    });

}
});

module.exports = router;
